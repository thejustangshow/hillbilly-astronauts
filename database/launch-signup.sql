CREATE TABLE IF NOT EXISTS launch_subscribers (
  email TEXT PRIMARY KEY NOT NULL,
  subscribed_at TEXT NOT NULL DEFAULT (datetime('now'))
);
