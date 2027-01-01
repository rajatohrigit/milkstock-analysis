CREATE TABLE IF NOT EXISTS access_requests (
 email TEXT PRIMARY KEY,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','revoked','denied')),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
