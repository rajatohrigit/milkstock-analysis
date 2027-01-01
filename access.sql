CREATE TABLE IF NOT EXISTS access_requests (
 email TEXT PRIMARY KEY,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','revoked','denied')),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS viewer_activity (
 email TEXT PRIMARY KEY,
 last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
