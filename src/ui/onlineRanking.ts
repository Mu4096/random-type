// オンラインランキング API との通信

import { ONLINE_RANKING_SIZE, sanitizeEntries, type RankingEntry } from '../logic/ranking'
import type { Difficulty } from '../logic/shuffle'

export interface OnlineRankingResult {
  difficulty: Difficulty
  entries: RankingEntry[]
  total: number
}

export interface SubmitOnlinePayload {
  token: string
  difficulty: Difficulty
  name: string
  correct: number
  miss: number
  qwertyMiss: number
}

export interface SubmitOnlineResult {
  entry: RankingEntry
  rank: number
  total: number
  entries: RankingEntry[]
}

/** プレイ開始時にセッションを発行する（失敗時やオフライン時は null） */
export async function startPlaySession(difficulty: Difficulty): Promise<string | null> {
  try {
    const res = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ difficulty }),
      cache: 'no-store',
    })
    if (!res.ok) return null
    const data = (await res.json()) as { token?: unknown }
    return typeof data.token === 'string' && data.token.length > 0 ? data.token : null
  } catch {
    return null
  }
}

/** 指定難易度のオンラインランキング（上位20件と総件数）を取得する */
export async function fetchOnlineRanking(difficulty: Difficulty): Promise<OnlineRankingResult> {
  const res = await fetch(`/api/ranking?difficulty=${encodeURIComponent(difficulty)}`, {
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`ランキングの取得に失敗しました (${res.status})`)
  }
  const data = (await res.json()) as { entries?: unknown; total?: unknown }
  if (!Array.isArray(data.entries)) {
    throw new Error('ランキングデータの形式が不正です')
  }
  const entries = sanitizeEntries(data.entries, ONLINE_RANKING_SIZE)
  const total = typeof data.total === 'number' && Number.isInteger(data.total) && data.total >= entries.length
    ? data.total
    : entries.length
  return { difficulty, entries, total }
}

/** オンラインランキングにスコアを登録し、自分の全体順位と最新の上位20件を受け取る */
export async function submitOnlineRanking(payload: SubmitOnlinePayload): Promise<SubmitOnlineResult> {
  const res = await fetch('/api/ranking', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  })
  let data: Record<string, unknown> | null = null
  try {
    data = (await res.json()) as Record<string, unknown>
  } catch {
    data = null
  }
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `登録に失敗しました (${res.status})`
    throw new Error(message)
  }
  const entries = sanitizeEntries(data?.entries, ONLINE_RANKING_SIZE)
  const [entry] = sanitizeEntries(data?.entry ? [data.entry] : [], 1)
  const rank = typeof data?.rank === 'number' && Number.isInteger(data.rank) && data.rank >= 1 ? data.rank : null
  const total = typeof data?.total === 'number' && Number.isInteger(data.total) && data.total >= entries.length
    ? data.total
    : entries.length
  if (!entry || rank === null) {
    throw new Error('登録結果の形式が不正です')
  }
  return { entry, rank, total, entries }
}
