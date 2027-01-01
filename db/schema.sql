-- オンラインランキング用スキーマ（Cloudflare D1）

CREATE TABLE IF NOT EXISTS scores (
  id TEXT PRIMARY KEY,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'normal', 'chaos')),
  name TEXT NOT NULL,
  correct INTEGER NOT NULL,
  miss INTEGER NOT NULL,
  qwerty_miss INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scores_ranking
  ON scores (difficulty, correct DESC, miss ASC, qwerty_miss ASC, created_at ASC, id ASC);

CREATE TABLE IF NOT EXISTS play_sessions (
  token TEXT PRIMARY KEY,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'normal', 'chaos')),
  started_at INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_play_sessions_started_at
  ON play_sessions (started_at);
