import { describe, expect, it } from 'vitest'
import { DEFAULT_NAME, ONLINE_RANKING_SIZE } from '../src/logic/ranking'
import { handleRequest } from './index'
import type { D1Database, D1PreparedStatement, D1Result, WorkerEnv } from './types'
import { MAX_PLAY_MS, MIN_PLAY_MS } from './validation'

interface ScoreRecord {
  id: string
  difficulty: string
  name: string
  correct: number
  miss: number
  qwerty_miss: number
  created_at: string
}

interface SessionRecord {
  token: string
  difficulty: string
  started_at: number
  used: number
}

/** テスト用のインメモリ D1 モック */
class MockD1 implements D1Database {
  scores: ScoreRecord[] = []
  sessions: SessionRecord[] = []
  failCleanup = false

  prepare(query: string): D1PreparedStatement {
    const normalized = query.replace(/\s+/g, ' ').trim()
    let params: unknown[] = []

    const execute = async <T>(): Promise<D1Result<T>> => {
      if (normalized.startsWith('INSERT INTO play_sessions')) {
        const [token, difficulty, started_at] = params as [string, string, number]
        this.sessions.push({ token, difficulty, started_at, used: 0 })
        return { results: [], success: true, meta: { changes: 1 } }
      }

      if (normalized.startsWith('SELECT token, difficulty, started_at, used FROM play_sessions')) {
        const [token] = params as [string]
        const found = this.sessions.find((s) => s.token === token)
        return { results: (found ? [{ ...found }] : []) as T[], success: true, meta: {} }
      }

      if (normalized.startsWith('UPDATE play_sessions SET used = 1 WHERE token = ? AND used = 0')) {
        const [token] = params as [string]
        const found = this.sessions.find((s) => s.token === token && s.used === 0)
        if (!found) return { results: [], success: true, meta: { changes: 0 } }
        found.used = 1
        return { results: [], success: true, meta: { changes: 1 } }
      }

      if (normalized.startsWith('DELETE FROM play_sessions WHERE started_at < ?')) {
        if (this.failCleanup) throw new Error('cleanup failed')
        const [cutoff] = params as [number]
        const before = this.sessions.length
        this.sessions = this.sessions.filter((s) => s.started_at >= cutoff)
        return { results: [], success: true, meta: { changes: before - this.sessions.length } }
      }

      if (normalized.startsWith('INSERT INTO scores')) {
        const [id, difficulty, name, correct, miss, qwerty_miss, created_at] = params as [
          string,
          string,
          string,
          number,
          number,
          number,
          string,
        ]
        this.scores.push({ id, difficulty, name, correct, miss, qwerty_miss, created_at })
        return { results: [], success: true, meta: { changes: 1 } }
      }

      if (normalized.startsWith('SELECT id, name, correct, miss, qwerty_miss, created_at FROM scores')) {
        const [difficulty, limit] = params as [string, number]
        const sorted = this.scores
          .filter((s) => s.difficulty === difficulty)
          .sort(
            (a, b) =>
              b.correct - a.correct ||
              a.miss - b.miss ||
              a.qwerty_miss - b.qwerty_miss ||
              a.created_at.localeCompare(b.created_at) ||
              a.id.localeCompare(b.id),
          )
          .slice(0, limit)
        return { results: sorted as T[], success: true, meta: {} }
      }

      if (normalized.startsWith('SELECT COUNT(*) AS total FROM scores')) {
        const [difficulty] = params as [string]
        const total = this.scores.filter((s) => s.difficulty === difficulty).length
        return { results: [{ total }] as T[], success: true, meta: {} }
      }

      if (normalized.startsWith('SELECT COUNT(*) AS ahead FROM scores')) {
        const [difficulty, correct, , miss, , , qwertyMiss, , , , createdAt, , id] = params as [
          string,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          string,
          string,
          string,
        ]
        const ahead = this.scores.filter((s) => {
          if (s.difficulty !== difficulty) return false
          if (s.correct > correct) return true
          if (s.correct === correct && s.miss < miss) return true
          if (s.correct === correct && s.miss === miss && s.qwerty_miss < qwertyMiss) return true
          if (s.correct === correct && s.miss === miss && s.qwerty_miss === qwertyMiss) {
            return s.created_at < createdAt || (s.created_at === createdAt && s.id < id)
          }
          return false
        }).length
        return { results: [{ ahead }] as T[], success: true, meta: {} }
      }

      throw new Error(`未対応の SQL: ${normalized}`)
    }

    const stmt: D1PreparedStatement = {
      bind(...values: unknown[]) {
        params = values
        return stmt
      },
      async first<T>() {
        const res = await execute<T>()
        return res.results[0] ?? null
      },
      all<T>() {
        return execute<T>()
      },
      run() {
        return execute<unknown>()
      },
    }
    return stmt
  }
}

function createEnv(db = new MockD1()) {
  const assetRequests: string[] = []
  const env: WorkerEnv = {
    DB: db,
    ASSETS: {
      async fetch(input: Request | string) {
        const url = typeof input === 'string' ? input : input.url
        assetRequests.push(url)
        return new Response('<html>asset</html>', { headers: { 'Content-Type': 'text/html' } })
      },
    },
  }
  return { db, env, assetRequests }
}

function jsonRequest(path: string, method: string, body?: unknown): Request {
  return new Request(`https://random-type.mahoubin.com${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

const BASE_TIME = Date.parse('2027-01-01T12:00:00.000Z')

describe('Worker API', () => {
  it('POST /api/session でトークンを発行できる', async () => {
    const { db, env } = createEnv()
    const res = await handleRequest(jsonRequest('/api/session', 'POST', { difficulty: 'easy' }), env, BASE_TIME)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8')
    expect(res.headers.get('Cache-Control')).toBe('no-store')

    const data = (await res.json()) as { token: string }
    expect(typeof data.token).toBe('string')
    expect(data.token.length).toBeGreaterThan(0)
    expect(db.sessions).toHaveLength(1)
    expect(db.sessions[0]).toMatchObject({ token: data.token, difficulty: 'easy', started_at: BASE_TIME, used: 0 })
  })

  it('POST /api/session は不正な難易度を拒否する', async () => {
    const { env } = createEnv()
    const res = await handleRequest(jsonRequest('/api/session', 'POST', { difficulty: 'extreme' }), env, BASE_TIME)
    expect(res.status).toBe(400)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })

  it('GET /api/ranking は指定難易度の上位20件と総件数を並び順どおりに返す', async () => {
    const { db, env } = createEnv()
    // 25件の normal スコアと、別難易度 easy を混ぜる
    for (let i = 1; i <= 25; i++) {
      db.scores.push({
        id: `n-${i}`,
        difficulty: 'normal',
        name: `player${i}`,
        correct: i * 10,
        miss: i % 3,
        qwerty_miss: i % 2,
        created_at: new Date(BASE_TIME + i * 1000).toISOString(),
      })
    }
    db.scores.push({
      id: 'e-1',
      difficulty: 'easy',
      name: 'easyPlayer',
      correct: 999,
      miss: 0,
      qwerty_miss: 0,
      created_at: new Date(BASE_TIME).toISOString(),
    })

    const res = await handleRequest(jsonRequest('/api/ranking?difficulty=normal', 'GET'), env, BASE_TIME)
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    const data = (await res.json()) as {
      difficulty: string
      entries: { id: string; correct: number; miss: number; qwertyMiss: number; date: string }[]
      total: number
    }
    expect(data.difficulty).toBe('normal')
    expect(data.total).toBe(25)
    expect(data.entries).toHaveLength(ONLINE_RANKING_SIZE)
    expect(data.entries[0].id).toBe('n-25')
    expect(data.entries[0].correct).toBe(250)
    expect(data.entries[19].id).toBe('n-6')
  })

  it('GET /api/ranking は不正な難易度を 400 で拒否する', async () => {
    const { env } = createEnv()
    const res = await handleRequest(jsonRequest('/api/ranking?difficulty=unknown', 'GET'), env, BASE_TIME)
    expect(res.status).toBe(400)
  })

  it('POST /api/ranking でスコア登録・全体順位計算・20件制限・名前整形が行われる', async () => {
    const { db, env } = createEnv()
    // すでに上位20件を超える22件を入れておく（打鍵数 100〜310）
    for (let i = 0; i < 22; i++) {
      db.scores.push({
        id: `seed-${i}`,
        difficulty: 'chaos',
        name: `p${i}`,
        correct: 100 + i * 10,
        miss: 1,
        qwerty_miss: 0,
        created_at: new Date(BASE_TIME - 10_000 + i * 100).toISOString(),
      })
    }

    // 1時間以上前の期限切れセッションも混ぜておく（掃除されることを確認）
    db.sessions.push({
      token: 'expired-old-session',
      difficulty: 'chaos',
      started_at: BASE_TIME - 2 * 60 * 60 * 1000,
      used: 0,
    })

    const sessionRes = await handleRequest(jsonRequest('/api/session', 'POST', { difficulty: 'chaos' }), env, BASE_TIME)
    const { token } = (await sessionRes.json()) as { token: string }

    // 通常ミス 0・QWERTY ミス 4 のように独立カウントの正常スコアを、20位圏外の打鍵数で登録する
    const submitTime = BASE_TIME + 95_000
    const submitRes = await handleRequest(
      jsonRequest('/api/ranking', 'POST', {
        token,
        difficulty: 'chaos',
        name: '  \u0000チャレンジャー12345  ',
        correct: 50,
        miss: 0,
        qwertyMiss: 4,
      }),
      env,
      submitTime,
    )
    expect(submitRes.status).toBe(200)
    expect(submitRes.headers.get('Cache-Control')).toBe('no-store')

    const body = (await submitRes.json()) as {
      entry: { id: string; name: string; correct: number; miss: number; qwertyMiss: number; date: string }
      rank: number
      total: number
      entries: unknown[]
    }
    expect(body.entry.name).toBe('チャレンジャー123')
    expect(body.entry.correct).toBe(50)
    expect(body.entry.miss).toBe(0)
    expect(body.entry.qwertyMiss).toBe(4)
    expect(body.entry.date).toBe(new Date(submitTime).toISOString())
    expect(body.rank).toBe(23)
    expect(body.total).toBe(23)
    expect(body.entries).toHaveLength(ONLINE_RANKING_SIZE)
    // 期限切れセッションが掃除されていること
    expect(db.sessions.some((s) => s.token === 'expired-old-session')).toBe(false)
  })

  it('POST /api/ranking で名前が空や未指定なら既定名になり、同点は先登録が上位になる', async () => {
    const { env } = createEnv()
    const s1 = (await (await handleRequest(jsonRequest('/api/session', 'POST', { difficulty: 'easy' }), env, BASE_TIME)).json()) as {
      token: string
    }
    const s2 = (await (await handleRequest(jsonRequest('/api/session', 'POST', { difficulty: 'easy' }), env, BASE_TIME)).json()) as {
      token: string
    }

    const r1 = (await (
      await handleRequest(
        jsonRequest('/api/ranking', 'POST', { token: s1.token, difficulty: 'easy', correct: 120, miss: 2, qwertyMiss: 1 }),
        env,
        BASE_TIME + 90_000,
      )
    ).json()) as { entry: { name: string }; rank: number }

    const r2 = (await (
      await handleRequest(
        jsonRequest('/api/ranking', 'POST', { token: s2.token, difficulty: 'easy', name: '   ', correct: 120, miss: 2, qwertyMiss: 1 }),
        env,
        BASE_TIME + 91_000,
      )
    ).json()) as { entry: { name: string }; rank: number }

    expect(r1.entry.name).toBe(DEFAULT_NAME)
    expect(r1.rank).toBe(1)
    expect(r2.entry.name).toBe(DEFAULT_NAME)
    expect(r2.rank).toBe(2)
  })

  it('POST /api/ranking は不正値・時間不足・時間超過・難易度不一致・トークン再利用を拒否する', async () => {
    const { env } = createEnv()
    const sessionRes = await handleRequest(jsonRequest('/api/session', 'POST', { difficulty: 'normal' }), env, BASE_TIME)
    const { token } = (await sessionRes.json()) as { token: string }

    // 不正スコア（負数・上限超過・小数）
    for (const bad of [
      { token, difficulty: 'normal', correct: -1, miss: 0, qwertyMiss: 0 },
      { token, difficulty: 'normal', correct: 1501, miss: 0, qwertyMiss: 0 },
      { token, difficulty: 'normal', correct: 10.5, miss: 0, qwertyMiss: 0 },
      { token, difficulty: 'normal', correct: 100, miss: 2001, qwertyMiss: 0 },
      { token, difficulty: 'normal', correct: 100, miss: 0, qwertyMiss: 2001 },
    ]) {
      const res = await handleRequest(jsonRequest('/api/ranking', 'POST', bad), env, BASE_TIME + 95_000)
      expect(res.status).toBe(400)
    }

    // 難易度不一致
    const wrongDiff = await handleRequest(
      jsonRequest('/api/ranking', 'POST', { token, difficulty: 'easy', correct: 100, miss: 0, qwertyMiss: 0 }),
      env,
      BASE_TIME + 95_000,
    )
    expect(wrongDiff.status).toBe(400)

    // プレイ時間不足（85秒未満）
    const tooShort = await handleRequest(
      jsonRequest('/api/ranking', 'POST', { token, difficulty: 'normal', correct: 100, miss: 0, qwertyMiss: 0 }),
      env,
      BASE_TIME + MIN_PLAY_MS - 1,
    )
    expect(tooShort.status).toBe(400)

    // プレイ時間超過（30分超）
    const tooLong = await handleRequest(
      jsonRequest('/api/ranking', 'POST', { token, difficulty: 'normal', correct: 100, miss: 0, qwertyMiss: 0 }),
      env,
      BASE_TIME + MAX_PLAY_MS + 1,
    )
    expect(tooLong.status).toBe(400)

    // 正常登録（1回目）
    const ok = await handleRequest(
      jsonRequest('/api/ranking', 'POST', { token, difficulty: 'normal', name: 'ok', correct: 100, miss: 1, qwertyMiss: 0 }),
      env,
      BASE_TIME + 95_000,
    )
    expect(ok.status).toBe(200)

    // トークン再利用（2回目は 409 で拒否）
    const reused = await handleRequest(
      jsonRequest('/api/ranking', 'POST', { token, difficulty: 'normal', name: 'dup', correct: 100, miss: 1, qwertyMiss: 0 }),
      env,
      BASE_TIME + 96_000,
    )
    expect(reused.status).toBe(409)
  })

  it('期限切れセッション掃除が失敗してもスコア登録自体は成功する', async () => {
    const { db, env } = createEnv()
    db.failCleanup = true
    const sessionRes = await handleRequest(jsonRequest('/api/session', 'POST', { difficulty: 'easy' }), env, BASE_TIME)
    const { token } = (await sessionRes.json()) as { token: string }

    const res = await handleRequest(
      jsonRequest('/api/ranking', 'POST', { token, difficulty: 'easy', name: 't', correct: 80, miss: 2, qwertyMiss: 1 }),
      env,
      BASE_TIME + 95_000,
    )
    expect(res.status).toBe(200)
  })

  it('未定義の /api/* は 404、それ以外は静的アセットにフォールバックする', async () => {
    const { env, assetRequests } = createEnv()
    const notFound = await handleRequest(jsonRequest('/api/unknown', 'GET'), env, BASE_TIME)
    expect(notFound.status).toBe(404)
    expect(notFound.headers.get('Cache-Control')).toBe('no-store')
    expect(await notFound.json()).toEqual({ error: 'Not Found' })

    const asset = await handleRequest(new Request('https://random-type.mahoubin.com/'), env, BASE_TIME)
    expect(asset.status).toBe(200)
    expect(await asset.text()).toBe('<html>asset</html>')
    expect(assetRequests).toEqual(['https://random-type.mahoubin.com/'])
  })
})
