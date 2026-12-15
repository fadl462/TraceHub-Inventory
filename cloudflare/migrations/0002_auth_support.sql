-- TraceHub Worker support tables, aligned with the existing staging D1 schema.
-- IF NOT EXISTS preserves existing tables and their data.
CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  refreshTokenHash TEXT NOT NULL,
  expiresAt TEXT NOT NULL,
  revokedAt TEXT,
  createdAt TEXT NOT NULL,
  lastUsedAt TEXT,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_active
  ON auth_sessions(userId, revokedAt, expiresAt);

-- Existing staging uses bucketKey/attempts/windowStartedAt/blockedUntil/updatedAt.
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucketKey TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  windowStartedAt TEXT NOT NULL,
  blockedUntil TEXT,
  updatedAt TEXT NOT NULL
);
-- Do not create an expiresAt index: this table has no expiresAt column.
