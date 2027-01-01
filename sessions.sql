CREATE TABLE IF NOT EXISTS login_sessions (
 token_hash TEXT PRIMARY KEY,
 email TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_access_tokens (
 token_hash TEXT PRIMARY KEY,
 session_hash TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
