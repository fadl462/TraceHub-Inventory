-- TraceHub Worker support tables. These are separate from the Sequelize-derived
-- business schema and are required by the Cloudflare authentication layer.
CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  refreshTokenHash TEXT NOT NULL,
  expiresAt TEXT NOT NULL,
  revokedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_active ON auth_sessions(userId, revokedAt, expiresAt);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  id TEXT PRIMARY KEY NOT NULL,
  action TEXT NOT NULL,
  windowStart TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  expiresAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_expiry ON auth_rate_limits(expiresAt);
