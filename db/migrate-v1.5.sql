-- v1.4 -> v1.5 增量迁移：主题资源下载（直接下载 / 积分下载 / 回复下载）
-- 执行： npx wrangler d1 execute cfbbs-db --remote --file=db/migrate-v1.5.sql
-- 可重复执行（IF NOT EXISTS）。

CREATE TABLE IF NOT EXISTS thread_resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id INTEGER NOT NULL UNIQUE REFERENCES threads(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'direct',
  cost INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  downloads INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS resource_unlocks (
  resource_id INTEGER NOT NULL REFERENCES thread_resources(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  credits INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (resource_id, user_id)
);

CREATE TABLE IF NOT EXISTS resource_downloads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resource_id INTEGER NOT NULL REFERENCES thread_resources(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_thread_resources_user ON thread_resources(user_id);
CREATE INDEX IF NOT EXISTS idx_resource_unlocks_user ON resource_unlocks(user_id);
CREATE INDEX IF NOT EXISTS idx_resource_downloads_resource ON resource_downloads(resource_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_resource_downloads_user ON resource_downloads(user_id);
