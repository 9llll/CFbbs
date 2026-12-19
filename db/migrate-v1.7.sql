-- v1.7：用户头像（data URL 与版本号）
ALTER TABLE users ADD COLUMN avatar TEXT;
ALTER TABLE users ADD COLUMN avatar_ver INTEGER NOT NULL DEFAULT 0;
