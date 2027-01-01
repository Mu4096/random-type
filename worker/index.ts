// Cloudflare Workers エントリーポイント（オンラインランキング API ＋ 静的アセット配信）

import { ONLINE_RANKING_SIZE, type RankingEntry } from '../src/logic/ranking'
import type { Difficulty } from '../src/logic/shuffle'
import type { D1Database, WorkerEnv } from './types'
import { isDifficulty, isPlayDurationValid, validateSessionPayload, validateSubmitPayload } from './validation'

/** 古いプレイセッションを削除する基準（1時間前より古いもの） */
const SESSION_CLEANUP_MS = 60 * 60 * 1000

interface ScoreRow {
  id: string
  name: string
  correct: number
  miss: number
  qwerty_miss: number
  created_at: string
}

interface SessionRow {
  token: string
  difficulty: string
  started_at: number
  used: number
}

interface CountRow {
  total?: number
  ahead?: number
}

/** API 用の JSON レスポンスを作る（常に UTF-8 と no-store を付与） */
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

/** リクエスト本文を JSON として読み込む（壊れていれば null） */
async function readJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

/** 指定難易度の上位20件と総件数を取得する */
async function fetchTopRanking(
  db: D1Database,
  difficulty: Difficulty,
): Promise<{ entries: RankingEntry[]; total: number }> {
  const { results } = await db
    .prepare(
      `SELECT id, name, correct, miss, qwerty_miss, created_at
       FROM scores
       WHERE difficulty = ?
       ORDER BY correct DESC, miss ASC, qwerty_miss ASC, created_at ASC, id ASC
       LIMIT ?`,
    )
    .bind(difficulty, ONLINE_RANKING_SIZE)
    .all<ScoreRow>()

  const countRow = await db
    .prepare('SELECT COUNT(*) AS total FROM scores WHERE difficulty = ?')
    .bind(difficulty)
    .first<CountRow>()

  const entries: RankingEntry[] = results.map((row) => ({
    id: row.id,
    name: row.name,
    correct: Number(row.correct),
    miss: Number(row.miss),
    qwertyMiss: Number(row.qwerty_miss),
    date: row.created_at,
  }))

  return { entries, total: Number(countRow?.total ?? entries.length) }
}

/** POST /api/session: プレイ開始トークンを発行して保存する */
async function handleCreateSession(request: Request, env: WorkerEnv, now: number): Promise<Response> {
  const body = await readJsonBody(request)
  if (body === null) return json({ error: 'JSON の形式が不正です' }, 400)

  const parsed = validateSessionPayload(body)
  if (!parsed.ok) return json({ error: parsed.error }, 400)

  const token = crypto.randomUUID()
  await env.DB.prepare('INSERT INTO play_sessions (token, difficulty, started_at, used) VALUES (?, ?, ?, 0)')
    .bind(token, parsed.value.difficulty, now)
    .run()

  return json({ token })
}

/** GET /api/ranking?difficulty=...: 難易度別の上位20件と総件数を返す */
async function handleGetRanking(url: URL, env: WorkerEnv): Promise<Response> {
  const difficulty = url.searchParams.get('difficulty')
  if (!isDifficulty(difficulty)) {
    return json({ error: '難易度が不正です' }, 400)
  }

  const { entries, total } = await fetchTopRanking(env.DB, difficulty)
  return json({ difficulty, entries, total })
}

/** POST /api/ranking: セッションを検証してスコアを登録し、全体順位と上位20件を返す */
async function handleSubmitRanking(request: Request, env: WorkerEnv, now: number): Promise<Response> {
  const body = await readJsonBody(request)
  if (body === null) return json({ error: 'JSON の形式が不正です' }, 400)

  const parsed = validateSubmitPayload(body)
  if (!parsed.ok) return json({ error: parsed.error }, 400)
  const payload = parsed.value

  const session = await env.DB.prepare('SELECT token, difficulty, started_at, used FROM play_sessions WHERE token = ?')
    .bind(payload.token)
    .first<SessionRow>()

  if (!session) {
    return json({ error: 'セッションが見つかりません' }, 400)
  }
  if (Number(session.used) !== 0) {
    return json({ error: 'この記録はすでに登録されています' }, 409)
  }
  if (session.difficulty !== payload.difficulty) {
    return json({ error: 'セッションの難易度が一致しません' }, 400)
  }
  if (!isPlayDurationValid(Number(session.started_at), now)) {
    return json({ error: 'プレイ時間が不正です' }, 400)
  }

  // 二重登録を防ぐため、先にトークンを使用済みに更新して変更件数を確認する
  const consumed = await env.DB.prepare('UPDATE play_sessions SET used = 1 WHERE token = ? AND used = 0')
    .bind(payload.token)
    .run()
  if ((consumed.meta?.changes ?? 0) !== 1) {
    return json({ error: 'この記録はすでに登録されています' }, 409)
  }

  const id = crypto.randomUUID()
  const createdAt = new Date(now).toISOString()

  await env.DB.prepare(
    `INSERT INTO scores (id, difficulty, name, correct, miss, qwerty_miss, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, payload.difficulty, payload.name, payload.correct, payload.miss, payload.qwertyMiss, createdAt)
    .run()

  // 同難易度で自分より上位の件数を数えて全体順位を出す（同点時は先登録、同時刻は id 昇順が上位）
  const rankRow = await env.DB.prepare(
    `SELECT COUNT(*) AS ahead
     FROM scores
     WHERE difficulty = ?
       AND (
         correct > ?
         OR (correct = ? AND miss < ?)
         OR (correct = ? AND miss = ? AND qwerty_miss < ?)
         OR (correct = ? AND miss = ? AND qwerty_miss = ? AND (created_at < ? OR (created_at = ? AND id < ?)))
       )`,
  )
    .bind(
      payload.difficulty,
      payload.correct,
      payload.correct,
      payload.miss,
      payload.correct,
      payload.miss,
      payload.qwertyMiss,
      payload.correct,
      payload.miss,
      payload.qwertyMiss,
      createdAt,
      createdAt,
      id,
    )
    .first<CountRow>()

  const rank = Number(rankRow?.ahead ?? 0) + 1
  const { entries, total } = await fetchTopRanking(env.DB, payload.difficulty)

  // 期限切れセッションを掃除する（失敗しても登録処理自体は成功として返す）
  try {
    await env.DB.prepare('DELETE FROM play_sessions WHERE started_at < ?')
      .bind(now - SESSION_CLEANUP_MS)
      .run()
  } catch {
    // 掃除の失敗は無視する
  }

  const entry: RankingEntry = {
    id,
    name: payload.name,
    correct: payload.correct,
    miss: payload.miss,
    qwertyMiss: payload.qwertyMiss,
    date: createdAt,
  }

  return json({ entry, rank, total, entries })
}

/** リクエストを振り分ける（テスト用に now を差し替え可能） */
export async function handleRequest(request: Request, env: WorkerEnv, now: number = Date.now()): Promise<Response> {
  const url = new URL(request.url)
  if (!url.pathname.startsWith('/api/')) {
    return env.ASSETS.fetch(request)
  }

  try {
    if (url.pathname === '/api/session') {
      if (request.method === 'POST') return await handleCreateSession(request, env, now)
      return json({ error: 'Method Not Allowed' }, 405)
    }
    if (url.pathname === '/api/ranking') {
      if (request.method === 'GET') return await handleGetRanking(url, env)
      if (request.method === 'POST') return await handleSubmitRanking(request, env, now)
      return json({ error: 'Method Not Allowed' }, 405)
    }
    return json({ error: 'Not Found' }, 404)
  } catch {
    return json({ error: 'サーバーエラーが発生しました' }, 500)
  }
}

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleRequest(request, env)
  },
}
