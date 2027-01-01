// Cloudflare Workers / D1 用の最小限の型定義（追加 npm パッケージ不要にするため自前定義）

export interface D1Meta {
  changes?: number
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[]
  success: boolean
  meta: D1Meta
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
  run(): Promise<D1Result<unknown>>
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement
}

export interface Fetcher {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>
}

export interface WorkerEnv {
  DB: D1Database
  ASSETS: Fetcher
}
