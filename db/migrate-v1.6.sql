-- v1.6：主题支持发布后再次编辑（作者 / 管理员），记录最后编辑时间
ALTER TABLE threads ADD COLUMN edited_at INTEGER;
