// オンラインランキング API 向けの入力バリデーション（純粋関数）

import { normalizeName } from '../src/logic/ranking'
import type { Difficulty } from '../src/logic/shuffle'

/** 登録を受け付ける正しい打鍵数の上限（90秒の現実的な上限） */
export const MAX_CORRECT = 1500
/** 登録を受け付ける通常ミス数の上限 */
export const MAX_MISS = 2000
/** 登録を受け付ける QWERTY 位置ミス数の上限（通常ミスとは独立に集計される） */
export const MAX_QWERTY_MISS = 2000
/** セッション開始から登録までの最短経過時間（カウントダウン3秒＋プレイ90秒に余裕を見た値） */
export const MIN_PLAY_MS = 85_000
/** セッション開始から登録までの最長経過時間（30分） */
export const MAX_PLAY_MS = 30 * 60_000

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'chaos']

export interface ValidatedSubmitPayload {
  token: string
  difficulty: Difficulty
  name: string
  correct: number
  miss: number
  qwertyMiss: number
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string }

/** 難易度の文字列か判定する */
export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value)
}

/** 指定範囲内の整数か判定する */
function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

/** セッション発行リクエスト（POST /api/session）の本文を検証する */
export function validateSessionPayload(body: unknown): ValidationResult<{ difficulty: Difficulty }> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: 'リクエスト形式が不正です' }
  }
  const { difficulty } = body as Record<string, unknown>
  if (!isDifficulty(difficulty)) {
    return { ok: false, error: '難易度が不正です' }
  }
  return { ok: true, value: { difficulty } }
}

/** スコア登録リクエスト（POST /api/ranking）の本文を検証・整形する */
export function validateSubmitPayload(body: unknown): ValidationResult<ValidatedSubmitPayload> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: 'リクエスト形式が不正です' }
  }
  const raw = body as Record<string, unknown>

  if (typeof raw.token !== 'string' || raw.token.trim().length === 0 || raw.token.length > 128) {
    return { ok: false, error: 'セッショントークンが不正です' }
  }
  if (!isDifficulty(raw.difficulty)) {
    return { ok: false, error: '難易度が不正です' }
  }
  if (raw.name !== undefined && typeof raw.name !== 'string') {
    return { ok: false, error: 'ニックネームが不正です' }
  }
  if (!isIntInRange(raw.correct, 0, MAX_CORRECT)) {
    return { ok: false, error: '打鍵数が範囲外です' }
  }
  if (!isIntInRange(raw.miss, 0, MAX_MISS)) {
    return { ok: false, error: 'ミス数が範囲外です' }
  }
  if (!isIntInRange(raw.qwertyMiss, 0, MAX_QWERTY_MISS)) {
    return { ok: false, error: 'QWERTY ミス数が範囲外です' }
  }

  return {
    ok: true,
    value: {
      token: raw.token.trim(),
      difficulty: raw.difficulty,
      name: normalizeName(raw.name ?? ''),
      correct: raw.correct,
      miss: raw.miss,
      qwertyMiss: raw.qwertyMiss,
    },
  }
}

/** プレイ開始時刻から現在時刻までの経過時間が妥当か判定する */
export function isPlayDurationValid(startedAt: number, now: number): boolean {
  if (!Number.isFinite(startedAt) || !Number.isFinite(now)) return false
  const elapsed = now - startedAt
  return elapsed >= MIN_PLAY_MS && elapsed <= MAX_PLAY_MS
}
