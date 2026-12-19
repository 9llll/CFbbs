-- 本文件由 scripts/gen-seed.mjs 自动生成，请勿手工修改。
-- 生成时间戳：1797661352
DELETE FROM notifications;
DELETE FROM credit_logs;
DELETE FROM checkins;
DELETE FROM friend_links;
DELETE FROM settings;
DELETE FROM resource_unlocks;
DELETE FROM resource_downloads;
DELETE FROM thread_resources;
DELETE FROM poll_votes;
DELETE FROM poll_options;
DELETE FROM polls;
DELETE FROM favorites;
DELETE FROM follows;
DELETE FROM likes;
DELETE FROM replies;
DELETE FROM thread_tags;
DELETE FROM threads;
DELETE FROM boards;
DELETE FROM sections;
DELETE FROM sessions;
DELETE FROM users;
DELETE FROM sqlite_sequence WHERE name IN ('users','sections','boards','threads','replies','poll_options','poll_votes','notifications','credit_logs','friend_links','thread_resources','resource_downloads');

-- 用户
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (1, '羡鱼', 'pbkdf2$100000$dczwWjWNUgzVMJMFyMsh4g==$CkKhfwL0JQ4I+ylXTPX2zEX+A+bhaXGEX1MatLWF1aE=', '夫唯不争，故天下莫能与之争。', '但行好事，莫问前程。', 'admin', '#3b82f6', 136, 1763101352, 1797661215);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (2, '林深', 'pbkdf2$100000$LFw/TAVfqK2SYe2Ee7rNPw==$yrf+y0zTBjkbfyBspcrOAEGQFCLanuJAZJIhaz4ENP4=', '前端划水选手，Astro 爱好者。', 'Astro / Cloudflare Pages 折腾中，博客缓慢更新。', 'user', '#10b981', 87, 1764570152, 1797661078);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (3, '晚风', 'pbkdf2$100000$bA+t9uk8LN7kEYvbUuGdzw==$qcfB2GTEdvYY4LsfVrxRQodVti8ifTQaaHW4siZfi3U=', '白天写业务代码，晚上折腾服务器。', '服务器只是手段，早睡才是目的。', 'user', '#f59e0b', 59, 1766038952, 1797660941);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (4, '阿澈', 'pbkdf2$100000$hxiWC3J6CWUKU8Iom5Z3aA==$krix3RGiCABK8nSqtWW0Icaw9ez/z48L+Upv+dxWOfo=', 'Cloudflare 全家桶重度用户。', '', 'user', '#8b5cf6', 82, 1767507752, 1797660804);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (5, '橘子汽水', 'pbkdf2$100000$j4E7+q8Z0u05tPMUOYNdEA==$v8U4OotJsMuJvcUhiHO4hhNp/ge9khW4/viSvNDnB/s=', '资源收集癖，看到好东西就想分享。', '收藏了就等于学会了。', 'user', '#ec4899', 31, 1768976552, 1797660667);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (6, '木子', 'pbkdf2$100000$FOyjZ6mgjsNmU+xdcGooxQ==$DalxBTl8JvFMiuoPrlfTS35nb8CKMyvmNoBEMBw9luU=', 'Typecho 老用户，主题折腾十年。', 'Typecho 主题与插件，用爱发电。', 'user', '#14b8a6', 52, 1770445352, 1797660530);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (7, 'Kevin', 'pbkdf2$100000$oNHvu7K19ZTXYQGlwQEAyw==$nwlr9hRfSOsko6gJdTHyLd8iKzsExk3M35Jl7qDuNWQ=', 'Full-stack developer / 独立开发者。', '', 'user', '#f97316', 49, 1771914152, 1797660393);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (8, '小鹿', 'pbkdf2$100000$5hh2GlSJmhsXZxccVgD1wA==$15SUOfkIdU6jtMxuMuuTEqkpZcXWx1s81vXujoxftG0=', '视觉传达在读，喜欢干净的界面。', '少即是多，留白也是设计。', 'user', '#06b6d4', 75, 1773382952, 1797660256);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (9, '云帆', 'pbkdf2$100000$LbCFRSVFtIpIegfy3FaUNw==$E+h0dqtJgCwOHhZJnhp9ToWSG/VUiMZ5hmYqJJX8zJ4=', '运维工程师，专注省钱与自动化。', '', 'user', '#6366f1', 59, 1774851752, 1797660119);
INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (10, '半夏', 'pbkdf2$100000$PoCMUyrJ53cKjAXxzrBPMQ==$otwqGeCiOyLEYACiagBXWSjGhJU10G1Ix3VEEgG/zMI=', '运营新人，技术是业余爱好。', '', 'user', '#ef4444', 51, 1776320552, 1797659982);

-- 签到与积分流水
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (1, '2026-12-14', 1, 2, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (1, '2026-12-15', 2, 3, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (1, '2026-12-16', 3, 4, 1797402152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (1, '2026-12-17', 4, 5, 1797488552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (1, '2026-12-18', 5, 6, 1797574952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (2, '2026-12-12', 1, 2, 1797056552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (2, '2026-12-13', 2, 3, 1797142952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (2, '2026-12-14', 3, 4, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (2, '2026-12-15', 4, 5, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (2, '2026-12-16', 5, 6, 1797402152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (2, '2026-12-17', 6, 7, 1797488552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (3, '2026-12-10', 1, 2, 1796883752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (3, '2026-12-11', 2, 3, 1796970152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (3, '2026-12-12', 3, 4, 1797056552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (3, '2026-12-13', 4, 5, 1797142952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (3, '2026-12-14', 5, 6, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (3, '2026-12-15', 6, 7, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (3, '2026-12-16', 7, 7, 1797402152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (4, '2026-12-08', 1, 2, 1796710952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (4, '2026-12-09', 2, 3, 1796797352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (4, '2026-12-10', 3, 4, 1796883752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (4, '2026-12-11', 4, 5, 1796970152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (4, '2026-12-12', 5, 6, 1797056552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (4, '2026-12-13', 6, 7, 1797142952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (4, '2026-12-14', 7, 7, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (4, '2026-12-15', 8, 7, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (5, '2026-12-14', 1, 2, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (5, '2026-12-15', 2, 3, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (5, '2026-12-16', 3, 4, 1797402152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (5, '2026-12-17', 4, 5, 1797488552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (5, '2026-12-18', 5, 6, 1797574952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (6, '2026-12-12', 1, 2, 1797056552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (6, '2026-12-13', 2, 3, 1797142952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (6, '2026-12-14', 3, 4, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (6, '2026-12-15', 4, 5, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (6, '2026-12-16', 5, 6, 1797402152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (6, '2026-12-17', 6, 7, 1797488552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (7, '2026-12-10', 1, 2, 1796883752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (7, '2026-12-11', 2, 3, 1796970152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (7, '2026-12-12', 3, 4, 1797056552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (7, '2026-12-13', 4, 5, 1797142952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (7, '2026-12-14', 5, 6, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (7, '2026-12-15', 6, 7, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (7, '2026-12-16', 7, 7, 1797402152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (8, '2026-12-08', 1, 2, 1796710952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (8, '2026-12-09', 2, 3, 1796797352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (8, '2026-12-10', 3, 4, 1796883752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (8, '2026-12-11', 4, 5, 1796970152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (8, '2026-12-12', 5, 6, 1797056552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (8, '2026-12-13', 6, 7, 1797142952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (8, '2026-12-14', 7, 7, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (8, '2026-12-15', 8, 7, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (9, '2026-12-14', 1, 2, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (9, '2026-12-15', 2, 3, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (9, '2026-12-16', 3, 4, 1797402152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (9, '2026-12-17', 4, 5, 1797488552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (9, '2026-12-18', 5, 6, 1797574952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (10, '2026-12-12', 1, 2, 1797056552);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (10, '2026-12-13', 2, 3, 1797142952);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (10, '2026-12-14', 3, 4, 1797229352);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (10, '2026-12-15', 4, 5, 1797315752);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (10, '2026-12-16', 5, 6, 1797402152);
INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (10, '2026-12-17', 6, 7, 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 2, '每日签到（连续 1 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 3, '每日签到（连续 2 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 4, '每日签到（连续 3 天）', 1797402152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 5, '每日签到（连续 4 天）', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 6, '每日签到（连续 5 天）', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 2, '每日签到（连续 1 天）', 1797056552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 3, '每日签到（连续 2 天）', 1797142952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 4, '每日签到（连续 3 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 5, '每日签到（连续 4 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 6, '每日签到（连续 5 天）', 1797402152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 7, '每日签到（连续 6 天）', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 2, '每日签到（连续 1 天）', 1796883752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 3, '每日签到（连续 2 天）', 1796970152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 4, '每日签到（连续 3 天）', 1797056552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 5, '每日签到（连续 4 天）', 1797142952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 6, '每日签到（连续 5 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 7, '每日签到（连续 6 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 7, '每日签到（连续 7 天）', 1797402152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 2, '每日签到（连续 1 天）', 1796710952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 3, '每日签到（连续 2 天）', 1796797352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 4, '每日签到（连续 3 天）', 1796883752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 5, '每日签到（连续 4 天）', 1796970152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 6, '每日签到（连续 5 天）', 1797056552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 7, '每日签到（连续 6 天）', 1797142952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 7, '每日签到（连续 7 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 7, '每日签到（连续 8 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, 2, '每日签到（连续 1 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, 3, '每日签到（连续 2 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, 4, '每日签到（连续 3 天）', 1797402152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, 5, '每日签到（连续 4 天）', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, 6, '每日签到（连续 5 天）', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 2, '每日签到（连续 1 天）', 1797056552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 3, '每日签到（连续 2 天）', 1797142952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 4, '每日签到（连续 3 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 5, '每日签到（连续 4 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 6, '每日签到（连续 5 天）', 1797402152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 7, '每日签到（连续 6 天）', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 2, '每日签到（连续 1 天）', 1796883752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 3, '每日签到（连续 2 天）', 1796970152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 4, '每日签到（连续 3 天）', 1797056552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 5, '每日签到（连续 4 天）', 1797142952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 6, '每日签到（连续 5 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 7, '每日签到（连续 6 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 7, '每日签到（连续 7 天）', 1797402152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 2, '每日签到（连续 1 天）', 1796710952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 3, '每日签到（连续 2 天）', 1796797352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 4, '每日签到（连续 3 天）', 1796883752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 5, '每日签到（连续 4 天）', 1796970152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 6, '每日签到（连续 5 天）', 1797056552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 7, '每日签到（连续 6 天）', 1797142952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 7, '每日签到（连续 7 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 7, '每日签到（连续 8 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (9, 2, '每日签到（连续 1 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (9, 3, '每日签到（连续 2 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (9, 4, '每日签到（连续 3 天）', 1797402152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (9, 5, '每日签到（连续 4 天）', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (9, 6, '每日签到（连续 5 天）', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 2, '每日签到（连续 1 天）', 1797056552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 3, '每日签到（连续 2 天）', 1797142952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 4, '每日签到（连续 3 天）', 1797229352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 5, '每日签到（连续 4 天）', 1797315752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 6, '每日签到（连续 5 天）', 1797402152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 7, '每日签到（连续 6 天）', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 20, '发布主题 ×4', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 7, '发表回复 ×7', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 29, '内容获赞 ×29', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 20, '发布主题 ×4', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 17, '发表回复 ×17', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 18, '内容获赞 ×18', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 15, '发布主题 ×3', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 11, '发表回复 ×11', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, 9, '内容获赞 ×9', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 10, '发布主题 ×2', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 20, '发表回复 ×20', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, 21, '内容获赞 ×21', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, 10, '发布主题 ×2', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, 8, '发表回复 ×8', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, 8, '内容获赞 ×8', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 15, '发布主题 ×3', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 10, '发表回复 ×10', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, 10, '内容获赞 ×10', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 15, '发布主题 ×3', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 4, '发表回复 ×4', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, 6, '内容获赞 ×6', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 20, '发布主题 ×4', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 8, '发表回复 ×8', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, 11, '内容获赞 ×11', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (9, 10, '发布主题 ×2', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (9, 13, '发表回复 ×13', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (9, 16, '内容获赞 ×16', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 20, '发布主题 ×4', 1797488552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 2, '发表回复 ×2', 1797574952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, 7, '内容获赞 ×7', 1797618152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, -5, '下载资源：Fuwari 二次开发补丁包（含示例配置）', 1797322952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 5, '资源被下载：Fuwari 二次开发补丁包（含示例配置）', 1797322952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (10, -5, '下载资源：Fuwari 二次开发补丁包（含示例配置）', 1797330152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 5, '资源被下载：Fuwari 二次开发补丁包（含示例配置）', 1797330152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (8, -5, '下载资源：Fuwari 二次开发补丁包（含示例配置）', 1797337352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, 5, '资源被下载：Fuwari 二次开发补丁包（含示例配置）', 1797337352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (2, -10, '下载资源：资源下载主题合集（源码 + 选型对比表）', 1796286152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 10, '资源被下载：资源下载主题合集（源码 + 选型对比表）', 1796286152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (3, -10, '下载资源：资源下载主题合集（源码 + 选型对比表）', 1796293352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 10, '资源被下载：资源下载主题合集（源码 + 选型对比表）', 1796293352);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (4, -10, '下载资源：资源下载主题合集（源码 + 选型对比表）', 1796300552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 10, '资源被下载：资源下载主题合集（源码 + 选型对比表）', 1796300552);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (6, -10, '下载资源：资源下载主题合集（源码 + 选型对比表）', 1796307752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 10, '资源被下载：资源下载主题合集（源码 + 选型对比表）', 1796307752);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (7, -10, '下载资源：资源下载主题合集（源码 + 选型对比表）', 1796314952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 10, '资源被下载：资源下载主题合集（源码 + 选型对比表）', 1796314952);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (5, -10, '下载资源：资源下载主题合集（源码 + 选型对比表）', 1796322152);
INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (1, 10, '资源被下载：资源下载主题合集（源码 + 选型对比表）', 1796322152);

-- 分区与版块
INSERT INTO sections (id, name, slug, color, sort) VALUES (1, '综合讨论', 'general', '#3b82f6', 1);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (1, 1, '社区公告', 'announce', '社区公告、活动与规则', 'megaphone', '#3b82f6', 1);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (2, 1, '闲聊灌水', 'chat', '天南海北，随便聊聊', 'coffee', '#0ea5e9', 2);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (3, 1, '新人报到', 'intro', '新朋友来这里打个招呼', 'sparkles', '#6366f1', 3);
INSERT INTO sections (id, name, slug, color, sort) VALUES (2, '技术交流', 'tech', '#10b981', 2);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (4, 2, '前端开发', 'frontend', 'HTML / CSS / JS / Astro', 'code', '#10b981', 1);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (5, 2, '后端与运维', 'backend', '服务器、数据库与部署', 'server', '#14b8a6', 2);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (6, 2, 'Cloudflare 玩法', 'cloudflare', 'Pages、Workers、D1 与 CDN', 'cloud', '#f97316', 3);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (7, 2, 'Typecho 专区', 'typecho', '主题、插件与二次开发', 'layers', '#8b5cf6', 4);
INSERT INTO sections (id, name, slug, color, sort) VALUES (3, '资源分享', 'share', '#f59e0b', 3);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (8, 3, '软件工具', 'tools', '好用的软件与效率工具', 'box', '#f59e0b', 1);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (9, 3, '源码模板', 'source', '开源项目、主题与模板', 'package', '#ef4444', 2);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (10, 3, '教程文档', 'docs', '图文教程与写作文档', 'book', '#eab308', 3);
INSERT INTO sections (id, name, slug, color, sort) VALUES (4, '互动互助', 'community', '#ec4899', 4);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (11, 4, '问答求助', 'help', '遇到问题？在这里提问', 'help', '#ec4899', 1);
INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (12, 4, '站务反馈', 'feedback', '对社区的建议与反馈', 'flag', '#f43f5e', 2);

-- 主题、标签、回复、点赞
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (1, 1, 1, '【公告】羡鱼社区正式上线：发帖前请先读这份社区公约', '欢迎来到 **羡鱼社区**！这里是一个围绕技术折腾、资源分享与日常交流的小而美的社区。

无论你是从 3x3 资源站一路跟过来的老朋友，还是偶然路过的新面孔，都希望你能在这里找到有用的内容，也愿意把自己的经验分享出来。

## 我们鼓励
- 真诚分享：原创教程、踩坑记录、好用的工具，都值得被看见
- 友善讨论：对事不对人，不同观点可以好好说
- 提问前先搜索：清晰的描述 + 复现步骤，会让你更快得到答案

## 我们不欢迎
- 任何违法违规、侵权或引流诈骗的内容
- 无意义的灌水刷屏、复制粘贴水回复
- 人身攻击与地域歧视

## 发帖小贴士
发帖时选择合适的**版块**，正文支持 Markdown：**加粗**、*斜体*、`行内代码`、代码块、引用和列表，写起来很顺手。封面图不填也没关系，系统会按版块自动生成一张。

> 夫唯不争，故天下莫能与之争。愿这里的每一次交流都有收获。

有任何建议欢迎到「站务反馈」发帖，我们会认真看每一条。', NULL, '["公告","社区公约"]', 1, 0, 0, 4820, 8, 4, 1796106152, 1797350216);
INSERT INTO thread_tags (thread_id, tag) VALUES (1, '公告');
INSERT INTO thread_tags (thread_id, tag) VALUES (1, '社区公约');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (1, 1, 2, '支持！界面好清爽，祝社区越办越好 🎉', NULL, 2, 1, 1796417168);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (2, 1, 3, '来了来了，先占个前排。公约写得很实在，尤其是「提问前先搜索」那一条。', NULL, 0, 2, 1796728184);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (3, 1, 5, '终于有论坛了，比群聊舒服多了，内容能沉淀下来。', NULL, 0, 3, 1797039200);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (4, 1, 10, '新人报到，已经认真读完～', NULL, 0, 4, 1797350216);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (2, 1, 1, '【活动】12 月分享季：晒出你的年度折腾清单', '2026 年马上要翻篇了，这个十二月，想邀请大家做一件小事：**晒出你今年折腾过最满意的一样东西**。

它可以是：
1. 一个自己写的项目或主题
2. 一次成功的部署、迁移或省钱操作
3. 一件用起来很顺手的软件或硬件
4. 一段值得记录的踩坑经历

## 参与方式
在「闲聊灌水」版块发帖，标题加上 **【年度折腾】** 前缀，正文说清楚它是什么、解决了什么问题、你的真实体验即可，字数不限。

## 活动时间
即日起至 12 月 31 日 24:00。

所有参与帖都会获得「分享季」专属标签，优质内容会被置顶加精，并收录进年度合集。期待你的分享！', NULL, '["活动","分享季"]', 1, 0, 0, 1890, 4, 4, 1797142952, 1797557576);
INSERT INTO thread_tags (thread_id, tag) VALUES (2, '活动');
INSERT INTO thread_tags (thread_id, tag) VALUES (2, '分享季');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (5, 2, 4, '必须参加，今年最满意的就是把博客迁到了 Cloudflare Pages，一分钱不花。', NULL, 1, 1, 1797246608);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (6, 2, 6, '我写一篇 Typecho 插件清单，正好整理一下。', NULL, 0, 2, 1797350264);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (7, 2, 8, '设计党可以参加吗，想分享今年换的一套工作流。', NULL, 0, 3, 1797453920);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (8, 2, 1, '@小鹿 当然可以，任何让自己变顺手的东西都算。', '小鹿', 1, 4, 1797557576);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (3, 1, 1, '社区等级与徽章规则说明（2026 版）', '为了让社区的氛围更清晰，这里说明一下目前的等级与徽章规则。

## 等级
等级只看你在社区里的真实贡献，不设付费加速：

| 等级 | 名称 | 达成条件 |
| --- | --- | --- |
| Lv.1 | 初来乍到 | 注册即得 |
| Lv.2 | 常驻居民 | 发布 3 篇主题或 10 条回复 |
| Lv.3 | 社区熟人 | 发布 10 篇主题或 50 条回复 |
| Lv.4 | 资深折腾家 | 获得 100 个点赞 |
| Lv.5 | 社区之光 | 由管理员手动授予 |

## 徽章
- **精华作者**：主题被加精
- **热心答主**：在问答区被采纳多次
- **分享达人**：在资源区持续分享原创内容

社区不显示在线人数、签到金币之类的虚数，所有统计都来自真实数据。用心的内容，自然会被看见。

如果你觉得规则有不合理的地方，欢迎到站务反馈一起讨论。', NULL, '["规则","徽章"]', 0, 0, 0, 2310, 3, 3, 1794032552, 1796754062);
INSERT INTO thread_tags (thread_id, tag) VALUES (3, '规则');
INSERT INTO thread_tags (thread_id, tag) VALUES (3, '徽章');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (9, 3, 6, '不搞签到金币这点好评，清净。', NULL, 0, 1, 1794939722);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (10, 3, 7, '等级条件挺合理的，不逼氪也不逼肝。', NULL, 0, 2, 1795846892);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (11, 3, 9, 'Lv.4 需要 100 个赞，看来得认真写点干货了。', NULL, 0, 3, 1796754062);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (4, 2, 2, '你们现在主力浏览器是啥？Edge 还是 Chrome', '前段时间把主力浏览器从 Chrome 换成了 Edge，同步和侧边栏都挺顺手，但最近又有点想折腾回 Chrome，主要是扩展生态还是更习惯。

想问问大家现在主力用哪个：
- Edge
- Chrome
- Firefox
- Arc 或其他

顺便说说理由，我最近在纠结要不要试试 Firefox 的分屏功能。', NULL, '["浏览器","日常"]', 0, 0, 0, 960, 2, 5, 1797402152, 1797618052);
INSERT INTO thread_tags (thread_id, tag) VALUES (4, '浏览器');
INSERT INTO thread_tags (thread_id, tag) VALUES (4, '日常');
INSERT INTO polls (thread_id, is_multi, created_at) VALUES (4, 0, 1797402152);
INSERT INTO poll_options (id, thread_id, text, sort) VALUES (1, 4, 'Edge', 1);
INSERT INTO poll_options (id, thread_id, text, sort) VALUES (2, 4, 'Chrome', 2);
INSERT INTO poll_options (id, thread_id, text, sort) VALUES (3, 4, 'Firefox', 3);
INSERT INTO poll_options (id, thread_id, text, sort) VALUES (4, 4, 'Arc', 4);
INSERT INTO poll_options (id, thread_id, text, sort) VALUES (5, 4, '其他 / 都用', 5);
INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (1, 4, 2, 3, 1797403952);
INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (2, 4, 4, 4, 1797405752);
INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (3, 4, 3, 5, 1797407552);
INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (4, 4, 2, 6, 1797409352);
INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (5, 4, 2, 7, 1797411152);
INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (6, 4, 4, 8, 1797412952);
INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (7, 4, 2, 9, 1797414752);
INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (8, 4, 3, 10, 1797416552);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (12, 4, 3, '主力 Chrome，工作电脑用 Edge，公司策略装不了别的。', NULL, 0, 1, 1797445332);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (13, 4, 4, 'Arc，用了就回不去了，侧边栏标签页太舒服。', NULL, 1, 2, 1797488512);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (14, 4, 5, 'Firefox 分屏确实好用，但个别站点兼容还是差点意思。', NULL, 0, 3, 1797531692);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (15, 4, 2, '@阿澈 Arc 不是停止功能更新了吗，现在还在用？', '阿澈', 0, 4, 1797574872);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (16, 4, 4, '@林深 还在维护，日常用没啥问题，主要是习惯了。', '林深', 0, 5, 1797618052);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (5, 2, 5, '十二月了，今年折腾过最值的一件数码产品是什么', '先抛砖引玉：今年买了一块 1TB 的移动固态，把几台电脑的资料终于理顺了，剪辑素材也不用反复拷来拷去，属于是买了就后悔没早买。

你们的年度最值是什么？可以是键盘、显示器、路由器、NAS，也可以是一个软件订阅。', NULL, '["数码","年度折腾"]', 0, 0, 0, 740, 2, 3, 1797229352, 1797553262);
INSERT INTO thread_tags (thread_id, tag) VALUES (5, '数码');
INSERT INTO thread_tags (thread_id, tag) VALUES (5, '年度折腾');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (17, 5, 9, '家里换了 2.5G 软路由，内网传文件终于跑满千兆了。', NULL, 0, 1, 1797337322);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (18, 5, 3, '一把静音轴键盘，办公室和谐了很多。', NULL, 0, 2, 1797445292);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (19, 5, 8, '27 寸 4K 显示器，看字终于不糊了。', NULL, 2, 3, 1797553262);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (6, 2, 10, '有没有人和我一样，收藏夹永远比阅读速度快', '每次看到好文章、好教程，第一反应就是先收藏，心里想着「周末一定看」。结果周末过去了，收藏夹又厚了一层。

刚才翻了一下，收藏夹里躺着两百多个教程，真正打开读完的不到三成。

大家是怎么管理收藏的？有没有什么真正用得下去的办法。', NULL, '["收藏夹","共鸣"]', 0, 0, 0, 320, 3, 4, 1797574952, 1797643976);
INSERT INTO thread_tags (thread_id, tag) VALUES (6, '收藏夹');
INSERT INTO thread_tags (thread_id, tag) VALUES (6, '共鸣');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (20, 6, 6, '我是收藏完立刻看，看不完就直接删，逼自己做选择。', NULL, 0, 1, 1797592208);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (21, 6, 4, '每周固定一个时间清收藏，看完就记两句话摘要。', NULL, 0, 2, 1797609464);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (22, 6, 2, '同款焦虑，后来干脆只收藏能马上用上的，世界清净了。', NULL, 0, 3, 1797626720);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (23, 6, 9, '丢进稍后读工具，三个月没动的批量删掉。', NULL, 1, 4, 1797643976);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (7, 3, 10, '新人报到，从 3x3 资源站一路跟过来的', '大家好，我是半夏，做运营的，技术是业余爱好。

从 3x3 找资源的时候发现了这个社区，看了一圈帖子氛围挺好，就注册了。

平时主要折腾个人博客、笔记工具和一些效率小玩意儿。水平很菜，但很喜欢动手试。

请大家多多关照，希望以后也能贡献点有用的帖子。', NULL, '["新人","报到"]', 0, 0, 0, 410, 3, 3, 1797488552, 1797618062);
INSERT INTO thread_tags (thread_id, tag) VALUES (7, '新人');
INSERT INTO thread_tags (thread_id, tag) VALUES (7, '报到');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (24, 7, 1, '欢迎欢迎，社区就是因为有愿意动手的人才有意思。', NULL, 1, 1, 1797531722);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (25, 7, 8, '欢迎～可以先去闲聊版块转转，大家都很随意。', NULL, 0, 2, 1797574892);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (26, 7, 5, '同运营岗，握爪。', NULL, 0, 3, 1797618062);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (8, 3, 8, '萌新报到～视觉设计方向，来学点 Cloudflare', 'Hi，大家叫我小鹿就行，视觉传达在读，平时喜欢做界面和排版。

注册主要是想学学怎么用 Cloudflare Pages 放自己的作品集，顺便看看大家怎么做个人站点。代码水平一般，但审美在线（大概）。

如果大家对界面设计有疑问，也可以来问我，互相帮忙～', NULL, '["新人","设计"]', 0, 0, 0, 530, 2, 3, 1796883752, 1797466862);
INSERT INTO thread_tags (thread_id, tag) VALUES (8, '新人');
INSERT INTO thread_tags (thread_id, tag) VALUES (8, '设计');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (27, 8, 4, '欢迎！部署站点遇到问题直接发 Cloudflare 版块，很快有人回。', NULL, 0, 1, 1797078122);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (28, 8, 2, '审美在线太重要了，前端欢迎你。', NULL, 1, 2, 1797272492);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (29, 8, 8, '@阿澈 好嘞，已经看了一圈帖子，周末就动手试。', '阿澈', 0, 3, 1797466862);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (9, 4, 2, 'Astro 5 + Fuwari 主题二次开发踩坑记录', '给自己的资源站做了套新皮，基于 Astro 5 和 Fuwari 主题改的，记录几个踩过的坑，给后来人省点时间。

## 1. 三栏布局的写法
桌面端是典型的三列：左边分类导航，中间内容，右边资料卡。用 CSS Grid 一行搞定：

```css
.layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr) 264px;
  gap: 1rem;
}
```

注意中间那一列一定要写 **minmax(0, 1fr)**，否则内容里的长标题会把网格撑爆。

## 2. 主题色用 oklch
Fuwari 的配色都基于一个 hue 变量，换一个数字整站的气质就变了，深色模式只需要换亮度，非常好维护。

## 3. 图片占位
卡片图片较多时，先渲染渐变底色占位，图片加载完再淡入，列表的视觉抖动会少很多。

## 小结
Astro 的构建速度确实快，改一行热更新几乎无感。准备下一步把评论和搜索接一下，有同在做资源站的朋友欢迎交流。', NULL, '["Astro","Fuwari","主题"]', 0, 1, 0, 1280, 5, 5, 1797315752, 1797603652);
INSERT INTO thread_tags (thread_id, tag) VALUES (9, 'Astro');
INSERT INTO thread_tags (thread_id, tag) VALUES (9, 'Fuwari');
INSERT INTO thread_tags (thread_id, tag) VALUES (9, '主题');
INSERT INTO thread_resources (id, thread_id, user_id, name, url, mode, cost, note, downloads, created_at) VALUES (9, 9, 2, 'Fuwari 二次开发补丁包（含示例配置）', 'https://github.com/9llll/Xy-blog/releases/latest', 'credits', 5, '包含文中提到的全部配置片段与样式补丁，适配 Astro 5 + Fuwari，兑换后可反复下载。', 31, 1797316052);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (30, 9, 4, 'minmax(0, 1fr) 这个坑我也踩过，长链接直接撑破布局。', NULL, 1, 1, 1797373332);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (31, 9, 3, 'oklch 换 hue 确实好玩，回头拿我博客试试。', NULL, 0, 2, 1797430912);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (32, 9, 8, '排版很干净！右边资料卡的渐变色和头像叠层处理得很舒服。', NULL, 1, 3, 1797488492);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (33, 9, 2, '@小鹿 谢谢！参考了你的配色建议。', '小鹿', 0, 4, 1797546072);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (34, 9, 6, '搜索和评论接上了吗？想看看方案。', NULL, 0, 5, 1797603652);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (10, 4, 3, '2026 年了，还值得用的轻量 CSS 方案有哪些', '最近要把一个老后台重写，不想上重型框架，想听听大家现在写样式的主流选择：

- 原生 CSS + 变量，手写少量工具类
- Tailwind CSS
- UnoCSS
- 其他原子化或 CSS-in-JS

我的诉求很简单：包体积小、类名可读、团队新人容易上手。大家实际项目里都在用哪种？', NULL, '["CSS","方案"]', 0, 0, 0, 860, 2, 3, 1796970152, 1797488462);
INSERT INTO thread_tags (thread_id, tag) VALUES (10, 'CSS');
INSERT INTO thread_tags (thread_id, tag) VALUES (10, '方案');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (35, 10, 2, '小项目原生 CSS 变量 + 少量工具类就够了，我现在连 Tailwind 都懒得装。', NULL, 0, 1, 1797142922);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (36, 10, 4, 'UnoCSS 按需生成，体积很友好，配置也灵活。', NULL, 1, 2, 1797315692);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (37, 10, 8, '设计还原多的项目我还是推荐 Tailwind，设计 token 对得很齐。', NULL, 0, 3, 1797488462);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (11, 4, 4, '用原生 JS 写 SPA 路由，其实没想象中那么难', '上个月用原生 JS 写了一个小站，没用任何框架，记录一下 History 路由的核心逻辑，其实二十行就能跑起来。

核心就三件事：
1. 拦截站内链接点击，用 `history.pushState` 改地址
2. 监听 `popstate` 处理后进退
3. 根据 `location.pathname` 渲染对应视图

```js
document.addEventListener(''click'', (e) => {
  const a = e.target.closest(''a[href^="/"]'')
  if (!a || a.target === ''_blank'' || e.metaKey) return
  e.preventDefault()
  history.pushState(null, '''', a.href)
  render(location.pathname)
})
```

如果部署在 Cloudflare Pages，只要没有 404.html，未匹配的路径会自动回落到 index.html，服务端不用做任何配置。

当然复杂交互还是交给框架，但小站用原生真的轻快。', NULL, '["JavaScript","路由"]', 0, 0, 0, 700, 3, 3, 1796624552, 1797402062);
INSERT INTO thread_tags (thread_id, tag) VALUES (11, 'JavaScript');
INSERT INTO thread_tags (thread_id, tag) VALUES (11, '路由');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (38, 11, 2, 'Pages 的 SPA 回落这点确实省心，之前还专门配 _redirects，后来发现不需要。', NULL, 0, 1, 1796883722);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (39, 11, 7, '建议再补一个滚动位置恢复，不然后退体验会差一点。', NULL, 1, 2, 1797142892);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (40, 11, 4, '@Kevin 对，我后来加了 scrollRestoration，好多了。', 'Kevin', 0, 3, 1797402062);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (12, 5, 9, 'D1 数据库本地开发和线上迁移的完整流程', '最近几个小项目都用 D1，把本地开发和线上同步的流程整理了一下，照着做基本不会出错。

## 初始化
```bash
wrangler d1 create my-db
wrangler d1 execute my-db --local --file=schema.sql
```

## 分页查询
D1 的 SQL 就是 SQLite，分页用 LIMIT 和 OFFSET 即可，记得另外查一次总数：

```sql
SELECT id, title, replies_count FROM threads ORDER BY created_at DESC LIMIT 12 OFFSET 0
```

## 线上执行
```bash
wrangler d1 execute my-db --remote --file=schema.sql
```

## 几个注意点
- D1 单次查询最多返回 1000 行左右，列表务必分页
- 批量写入用 batch，比循环单条快很多
- 建表语句写成幂等的 CREATE TABLE IF NOT EXISTS，重复执行不慌
- 本地的 sqlite 文件在 .wrangler/state 目录下，删掉就是重置

目前用下来免费额度对中小站点完全够用。', NULL, '["D1","SQLite","开发"]', 0, 1, 0, 1150, 5, 4, 1797229352, 1797574856);
INSERT INTO thread_tags (thread_id, tag) VALUES (12, 'D1');
INSERT INTO thread_tags (thread_id, tag) VALUES (12, 'SQLite');
INSERT INTO thread_tags (thread_id, tag) VALUES (12, '开发');
INSERT INTO thread_resources (id, thread_id, user_id, name, url, mode, cost, note, downloads, created_at) VALUES (12, 12, 9, 'D1 迁移命令速查表（Markdown）', 'https://github.com/9llll/CFbbs/blob/main/db/migrate-v1.5.sql', 'direct', 0, '把文中用到的 wrangler 命令整理成一页速查表，无需登录、无需积分，点击即可下载。', 46, 1797229652);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (41, 12, 4, 'batch 这点很关键，之前循环插入被限流了。', NULL, 1, 1, 1797315728);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (42, 12, 7, '想问下本地数据能直接导到线上吗？', NULL, 0, 2, 1797402104);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (43, 12, 9, '@Kevin 用 wrangler d1 export 导出 sql，再 --remote --file 执行就行。', 'Kevin', 1, 3, 1797488480);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (44, 12, 3, '收藏了，回头照着迁一下我的旧数据。', NULL, 0, 4, 1797574856);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (13, 5, 3, '自建服务器迁移到 Serverless：成本从 60/月 降到 0', '之前博客和一个下载站放在一台 2C2G 的 VPS 上，每月 60 块，还要操心续费和备份。上个月索性全迁到了 Cloudflare 的免费套餐。

## 迁了什么
- 静态站点迁到 Pages，构建部署自动完成
- 评论和数据迁到 D1，免费额度对小站绰绰有余
- 定时任务交给 Cron Triggers
- 图片压缩后直接进仓库，不折腾对象存储

## 实际体验
访问速度比原来单线 VPS 稳，尤其是晚高峰。唯一要适应的是调试方式变了，本地用 wrangler 起服务，和线上环境基本一致。

## 代价
- 强依赖 Cloudflare，要有心理准备
- 国内访问速度看线路，这个见仁见智
- 免费额度虽香，但要有用量监控

总体算下来一年省 700 多，还不用半夜担心服务器宕机。', NULL, '["服务器","成本","迁移"]', 0, 0, 0, 1420, 4, 4, 1796797352, 1797488456);
INSERT INTO thread_tags (thread_id, tag) VALUES (13, '服务器');
INSERT INTO thread_tags (thread_id, tag) VALUES (13, '成本');
INSERT INTO thread_tags (thread_id, tag) VALUES (13, '迁移');
INSERT INTO thread_resources (id, thread_id, user_id, name, url, mode, cost, note, downloads, created_at) VALUES (13, 13, 3, 'Serverless 迁移检查清单（PDF）', 'https://github.com/9llll/CFbbs/releases/latest', 'reply', 0, '从域名解析、环境变量到回滚预案共 18 项，回复本帖后即可获取下载链接。', 52, 1796797652);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (45, 13, 9, '同路线，省下来的钱拿去续域名了。', NULL, 1, 1, 1796970128);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (46, 13, 4, '国内访问的话建议配个自定义域名，比 pages.dev 稳。', NULL, 0, 2, 1797142904);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (47, 13, 5, '下载站的大文件放哪？直接进仓库会不会太大？', NULL, 0, 3, 1797315680);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (48, 13, 3, '@橘子汽水 大文件我走对象存储，小文件才进仓库，仓库别塞超过几百 MB。', '橘子汽水', 0, 4, 1797488456);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (14, 5, 6, 'Nginx 反代踩坑：WebSocket 频繁断开', '帮朋友配一个反代，前端页面都正常，就是 WebSocket 连接隔几十秒就断一次，重连后又能用一会儿，非常规律。

后来抓包发现是 Nginx 默认的 proxy_read_timeout 只有 60 秒，空闲连接直接被掐了。在 location 里补了几行就好了：

```nginx
proxy_http_version 1.1
proxy_set_header Upgrade $http_upgrade
proxy_set_header Connection "upgrade"
proxy_read_timeout 3600s
```

记录一下，给后面遇到同样问题的朋友省点时间。如果还断，可以再检查一下上游服务自己的心跳配置。', NULL, '["Nginx","WebSocket"]', 0, 0, 0, 680, 2, 2, 1796365352, 1797229272);
INSERT INTO thread_tags (thread_id, tag) VALUES (14, 'Nginx');
INSERT INTO thread_tags (thread_id, tag) VALUES (14, 'WebSocket');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (49, 14, 9, '经典问题，我一般还会顺手把 proxy_buffering 关掉。', NULL, 1, 1, 1796797312);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (50, 14, 2, '收藏，之前也遇到过，以为是服务端 bug 排查了半天。', NULL, 0, 2, 1797229272);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (15, 6, 4, 'Pages Functions + D1 从零搭一个论坛，需要几步？', '最近在折腾用 Cloudflare 全家桶搭一个轻论坛，不用买服务器，也不用管数据库运维。把整体思路写下来，给同样想动手的朋友参考。

## 技术选型
- **前端**：纯静态 HTML + CSS + 原生 JS，不需要构建
- **接口**：Pages Functions，放在仓库的 functions 目录，文件路径就是路由
- **数据**：D1，本质是 SQLite，绑定名叫 DB

## 目录大概长这样
```
public/              静态页面和资源
functions/
  api/[[path]].js    所有 /api/* 请求
  feed.xml.js        RSS
db/schema.sql
wrangler.toml
```

## 最关键的三件事
1. 在 wrangler.toml 里声明 D1 绑定和 pages_build_output_dir，本地和线上共用一份配置
2. 会话用 HttpOnly Cookie，数据库里只存 token 的哈希
3. 所有用户输入先转义再渲染，Markdown 自己写一个小的安全渲染器

## 部署
```bash
wrangler pages deploy public --project-name 你的项目名
```

后面有空把我写的几个接口细节也发出来，包括分页、点赞和楼中楼。', NULL, '["Pages","D1","教程"]', 0, 1, 0, 1680, 6, 6, 1797402152, 1797624221);
INSERT INTO thread_tags (thread_id, tag) VALUES (15, 'Pages');
INSERT INTO thread_tags (thread_id, tag) VALUES (15, 'D1');
INSERT INTO thread_tags (thread_id, tag) VALUES (15, '教程');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (51, 15, 9, '纯原生不构建这个思路好，改完直接推，省心。', NULL, 1, 1, 1797439163);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (52, 15, 2, '蹲一个点赞去重的实现，之前一直没想好表怎么设计。', NULL, 0, 2, 1797476175);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (53, 15, 4, '@林深 就是一张 likes 表，用户 + 类型 + 目标 id 做联合主键，插之前查一下就行。', '林深', 2, 3, 1797513186);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (54, 15, 6, 'Functions 的冷启动怎么样？体感上有延迟吗？', NULL, 0, 4, 1797550198);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (55, 15, 4, '@木子 免费版第一次请求可能要几百毫秒，之后基本无感。', '木子', 0, 5, 1797587209);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (56, 15, 1, '写得清楚，加精了，期待后续。', NULL, 1, 6, 1797624221);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (16, 6, 9, 'Workers 免费额度到底够不够用？实测一个月的数据', '站点挂在 Workers 上跑了一个月，把用量面板的数据记了一下，给纠结免费额度够不够的朋友一个参考。

## 我的用量
- 日均请求：约 2000 次
- 月请求总量：约 6 万次，免费额度是每天 10 万次
- CPU 时间：单次请求平均 3 毫秒左右，离上限还非常远

## 结论
对个人博客、小型论坛这个量级，免费额度基本用不完。真正需要注意的是 **D1 的读写行数**，如果列表接口每次都全表扫描，消耗会快很多，所以要老老实实建索引、做分页。

## 什么情况会超
- 图片或大文件直接走 Worker 代理（走 CDN 缓存可以缓解）
- 接口被爬虫高频刷（加个简单的限流或缓存）
- 循环里逐条查数据库（改成一次 JOIN 或 IN 查询）

如果你也在用，欢迎贴出自己的用量，大家一起参考。', NULL, '["Workers","实测"]', 0, 0, 0, 1340, 3, 3, 1797056552, 1797510062);
INSERT INTO thread_tags (thread_id, tag) VALUES (16, 'Workers');
INSERT INTO thread_tags (thread_id, tag) VALUES (16, '实测');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (57, 16, 4, '循环单条查询是最容易踩的，我一开始就是这么把额度吃掉的。', NULL, 1, 1, 1797207722);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (58, 16, 3, '列表接口加个 Cache API 缓存 60 秒，基本就稳了。', NULL, 0, 2, 1797358892);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (59, 16, 2, '干货，收藏了。', NULL, 0, 3, 1797510062);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (17, 6, 7, '优选 IP 现在还有用吗？聊聊国内访问的几种做法', '以前为了国内访问速度，很多人会用优选 IP 或者自选节点，这几年环境变了不少，想开个帖聊聊大家现在的做法。

我自己试过的几种：
1. 直接默认线路，访问稍慢但省心
2. 自定义域名 + 某些线路优化
3. 套一层第三方加速

体验下来其实差别没有想象中大，可能和地区运营商关系更大。想听听大家现在是怎么配的，尤其是移动和电信的差异。', NULL, '["CDN","优选"]', 0, 0, 0, 2010, 2, 3, 1796451752, 1797358862);
INSERT INTO thread_tags (thread_id, tag) VALUES (17, 'CDN');
INSERT INTO thread_tags (thread_id, tag) VALUES (17, '优选');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (60, 17, 4, '看地区，我这边电信直连还行，移动晚高峰会慢一些。', NULL, 0, 1, 1796754122);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (61, 17, 9, '静态资源做好缓存比折腾线路收益更大。', NULL, 0, 2, 1797056492);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (62, 17, 7, '@云帆 有道理，回源少了体验自然稳定。', '云帆', 0, 3, 1797358862);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (18, 6, 8, '用 Cloudflare Access 给后台加一层门禁，比想象中简单', '给自己部署的后台管理页面加了一层保护，用的 Cloudflare Access，免费版支持 50 个用户，个人用足够了。

配置流程大概是：
1. 域名接入 Cloudflare
2. 在 Zero Trust 里新建一个 Self-hosted 应用，指向后台路径
3. 建一条策略，允许指定邮箱验证码登录
4. 保存，访问后台路径时就会先跳到验证页

整个过程十几分钟，代码一行没改。再也不用把后台地址藏在奇怪路径里了。', NULL, '["Access","安全"]', 0, 0, 0, 620, 2, 2, 1795933352, 1797085272);
INSERT INTO thread_tags (thread_id, tag) VALUES (18, 'Access');
INSERT INTO thread_tags (thread_id, tag) VALUES (18, '安全');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (63, 18, 4, 'Access 是真的省事，还能和 GitHub 登录打通。', NULL, 1, 1, 1796509312);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (64, 18, 9, '注意保持一个应急通道，万一验证服务出问题不至于把自己锁在外面。', NULL, 0, 2, 1797085272);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (19, 7, 6, 'Joe 主题 2.0.14 升级后，付费阅读的兼容问题', '昨天把站点的 Joe 主题升到了 2.0.14，升级后付费阅读那块显示有点问题：未付费的文章摘要后面多出了一段空白，移动端更明显。

排查下来是旧版插件里替换摘要的过滤钩子优先级和新版主题冲突了，调整一下优先级就好了：

```php
add_filter(''the_content'', ''your_paywall_filter'', 12)
```

把优先级从默认的 10 改成 12，让它在主题处理之后执行，空白就消失了。

如果你们升级后也遇到类似现象，可以先检查一下钩子顺序。有遇到其他问题的也欢迎补充分享。', NULL, '["Joe","付费阅读","升级"]', 0, 0, 0, 980, 2, 3, 1797315752, 1797574862);
INSERT INTO thread_tags (thread_id, tag) VALUES (19, 'Joe');
INSERT INTO thread_tags (thread_id, tag) VALUES (19, '付费阅读');
INSERT INTO thread_tags (thread_id, tag) VALUES (19, '升级');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (65, 19, 3, '正打算升级，先收藏避坑。', NULL, 1, 1, 1797402122);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (66, 19, 1, '优先级冲突是升级时的老问题了，可以顺手把插件里所有钩子都过一遍。', NULL, 0, 2, 1797488492);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (67, 19, 6, '@羡鱼 确实，已经全部检查了一遍。', '羡鱼', 0, 3, 1797574862);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (20, 7, 6, '分享一套自用的 Typecho 插件清单（持续更新）', '玩 Typecho 这么多年，插件装装卸卸，最后留下来一直在用的其实就这几个，分享给有需要的人：

## 内容增强
- 代码高亮：主题自带就够用，没带的装一个轻量的
- 图片灯箱：点开大图，体验提升明显
- 文章目录：长文必备

## 功能向
- 付费阅读与付费下载：按需启用
- 下载链接检测：资源站必备，失效链接能及时提示
- 邮件通知：有人评论时提醒一下

## 维护向
- 数据库备份：定时导出，心里踏实
- 访问统计：不追求花哨，看个大概就行

原则就是能少装就少装，插件越多升级越头疼。大家有什么私藏的好插件，也欢迎补充。', NULL, '["插件","清单"]', 0, 0, 0, 1120, 3, 3, 1796710952, 1797423662);
INSERT INTO thread_tags (thread_id, tag) VALUES (20, '插件');
INSERT INTO thread_tags (thread_id, tag) VALUES (20, '清单');
INSERT INTO thread_resources (id, thread_id, user_id, name, url, mode, cost, note, downloads, created_at) VALUES (20, 20, 6, '自用 Typecho 插件合集（打包）', 'https://github.com/9llll/CFbbs/releases/latest', 'reply', 0, '清单里全部插件的最新版压缩包，回复本帖后即可下载，解压密码见正文末尾。', 38, 1796711252);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (68, 20, 5, '下载链接检测确实刚需，之前的资源失效了大半年才发现。', NULL, 0, 1, 1796948522);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (69, 20, 1, '同感，插件贵精不贵多，装之前先想清楚是不是真的需要。', NULL, 1, 2, 1797186092);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (70, 20, 2, '备份插件有推荐吗？我想自动传到对象存储。', NULL, 0, 3, 1797423662);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (21, 7, 7, '整理了一份主题数据库表结构，方便二次开发', '最近在做一个自己的主题，把数据库里常用的表结构整理了一遍，写在这里备查，也方便想二次开发的朋友。

核心就几张表：配置、文章、分类、标签、评论、用户、附件。更麻烦的是主题自带的业务表，比如订单、下载记录、链接分组这些，表名一般不统一，需要看具体主题的 install 文件。

我的建议是：
1. 先画一张 ER 图，搞清楚表之间的关联
2. 业务表统一用前缀，避免和核心表混淆
3. 新加字段先想好默认值，升级时不容易出事

如果大家有整理过自己主题的表结构，欢迎贴在回复里，互相参考。', NULL, '["数据库","二次开发"]', 0, 0, 0, 760, 2, 2, 1795760552, 1797027672);
INSERT INTO thread_tags (thread_id, tag) VALUES (21, '数据库');
INSERT INTO thread_tags (thread_id, tag) VALUES (21, '二次开发');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (71, 21, 6, '前缀统一这点太重要了，之前几个主题的表混在一起，排查起来要命。', NULL, 1, 1, 1796394112);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (72, 21, 3, '建议再加一条：给常用查询字段建索引，数据量上来后差别很明显。', NULL, 0, 2, 1797027672);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (22, 8, 5, '推荐几个这两年一直在用的效率小工具', '不是广告，纯粹是用了两年以上、到现在还在每天打开的软件，按用途分类：

## 截图与贴图
**Snipaste**：截图、贴图到屏幕上，写教程或者对照资料时特别顺手，免费版就够用。

## 文本与剪贴板
**Ditto**：剪贴板历史，复制过的内容随时翻出来，支持搜索，Windows 上用了好多年。

## 快速启动
**PowerToys Run**：装完 PowerToys 自带的启动器，`Alt + 空格` 直接搜程序、文件，几乎替代了开始菜单。

## 文件搜索
**Everything**：本地文件秒搜，配合快捷键，找文件再也不用一层层点进去。

你们的常驻工具有哪些？欢迎补充，我最近还想找个好用的笔记软件。', NULL, '["效率","软件"]', 0, 0, 0, 880, 4, 4, 1797488552, 1797626696);
INSERT INTO thread_tags (thread_id, tag) VALUES (22, '效率');
INSERT INTO thread_tags (thread_id, tag) VALUES (22, '软件');
INSERT INTO thread_resources (id, thread_id, user_id, name, url, mode, cost, note, downloads, created_at) VALUES (22, 22, 5, '效率工具清单与配置备份', 'https://github.com/9llll/CFbbs/releases/latest', 'direct', 0, '包含文中所有工具的官网地址、便携版说明与我的配置文件，所有人可直接下载。', 64, 1797488852);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (73, 22, 3, 'PowerToys 的窗口布局也很香，分屏一键搞定。', NULL, 1, 1, 1797523088);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (74, 22, 8, '设计向补一个，压缩图片用 Squoosh 网页版就够，不用装软件。', NULL, 0, 2, 1797557624);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (75, 22, 10, '笔记可以试试 Obsidian，本地 markdown 存着很安心。', NULL, 0, 3, 1797592160);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (76, 22, 5, '@半夏 一直想试 Obsidian，就是怕插件装太多又折腾半天。', '半夏', 1, 4, 1797626696);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (23, 8, 3, 'Windows 右键菜单增强，哪家最不臃肿？', '系统重装后想装个右键菜单工具，主要诉求：新建 Markdown 文件、复制文件路径、偶尔转换一下图片格式。

看了几个，有的功能很全但要装一堆服务，有的又太简陋。大家现在用的都是什么？最好是轻量、不弹广告，国产软件也能接受。', NULL, '["Windows","右键菜单"]', 0, 0, 0, 590, 1, 2, 1796538152, 1797286872);
INSERT INTO thread_tags (thread_id, tag) VALUES (23, 'Windows');
INSERT INTO thread_tags (thread_id, tag) VALUES (23, '右键菜单');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (77, 23, 5, '一直用系统自带的，需要的功能用 PowerToys 补，装太多右键项反而更乱。', NULL, 1, 1, 1796912512);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (78, 23, 2, '同楼上，右键菜单越简洁越好。', NULL, 0, 2, 1797286872);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (24, 9, 1, '整理了一份资源下载主题合集，持续更新（附选型建议）', '经常有朋友问资源站用什么主题好，干脆开个帖长期整理。先说我自己的选型原则：

1. **看维护频率**：作者还在更新的优先，不然升级 PHP 就是噩梦
2. **看功能必要性**：付费下载、下载限速、链接检测这些是不是刚需
3. **看性能**：主题自带一堆外部资源的，加载会很难看

## 目前整理到的类型
- **综合型**：功能全面，适合起步
- **轻量型**：只保留核心功能，适合做内容
- **资源下载型**：围绕下载链接、演示图和付费做设计

后续会把用过的主题逐一补上优缺点和适用场景。也欢迎大家在回复里推荐自己用过的，我整理到主楼里。

## 整理好的清单与下载
[hide]
- 主题合集仓库（持续更新）：https://github.com/9llll/Xy-blog
- 选型对比表：按维护频率、功能、性能三个维度打分
- 本地部署笔记：Pages + D1 一套跑通只要半小时

下载压缩包解压密码：`xianyu`
[/hide]', NULL, '["开源","主题","下载"]', 0, 0, 0, 1560, 7, 3, 1796278952, 1797315662);
INSERT INTO thread_tags (thread_id, tag) VALUES (24, '开源');
INSERT INTO thread_tags (thread_id, tag) VALUES (24, '主题');
INSERT INTO thread_tags (thread_id, tag) VALUES (24, '下载');
INSERT INTO thread_resources (id, thread_id, user_id, name, url, mode, cost, note, downloads, created_at) VALUES (24, 24, 1, '资源下载主题合集（源码 + 选型对比表）', 'https://github.com/9llll/Xy-blog/releases/latest', 'credits', 10, '含主题压缩包、三维度选型对比表与本地部署笔记，解压密码 xianyu，兑换一次永久可下载。', 57, 1796279252);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (79, 24, 6, '补充一点：资源站一定要有失效链接反馈机制，不然维护成本很高。', NULL, 1, 1, 1796624522);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (80, 24, 4, '性能那块深有体会，有的主题首屏加载几十个外部请求。', NULL, 0, 2, 1796970092);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (81, 24, 5, '蹲一个更新，最近正想换主题。', NULL, 0, 3, 1797315662);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (25, 9, 7, '用 Astro 重写了自己的博客，顺便开源了主题', '之前的博客是好几年前用框架写的，依赖升级一次崩一次，索性用 Astro 整个重写了一遍，现在构建一次只要几秒，页面也是纯静态。

几个改动：
- 全部页面静态生成，文章用 Markdown 管理
- 深色模式纯 CSS 变量实现，不闪屏
- 评论换成了轻量的自托管方案

代码已经放到了自己的仓库里，等整理完文档就开源出来。想问问大家开源前会准备哪些东西？许可证、README、示例站点？还是直接仓库一放就行？', NULL, '["开源","博客"]', 0, 0, 0, 690, 1, 3, 1796019752, 1797250862);
INSERT INTO thread_tags (thread_id, tag) VALUES (25, '开源');
INSERT INTO thread_tags (thread_id, tag) VALUES (25, '博客');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (82, 25, 2, '至少要有 README 和截图，能让人一眼看懂长什么样、怎么跑起来。', NULL, 1, 1, 1796430122);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (83, 25, 4, '许可证别忘了选，不然别人不敢用。', NULL, 0, 2, 1796840492);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (84, 25, 6, '期待开源，到时候一定来试用。', NULL, 0, 3, 1797250862);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (26, 10, 2, '手把手：用 GitHub Actions 自动部署到 Cloudflare Pages', '代码托管在 GitHub，又想让每次推送自动上线，有两条路：Cloudflare 控制台直接连仓库，或者自己写 GitHub Actions。前者省事，后者灵活，这篇讲后者的最小配置。

## 第一步：准备两个密钥
在 Cloudflare 控制台创建一个 API Token（权限选 Pages 编辑），再拿到账号 ID。把它们存到 GitHub 仓库的 Secrets 里：`CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`。

## 第二步：写 workflow
```yaml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy public --project-name cfbbs
```

## 第三步：检查 wrangler 配置
项目根目录放好 `wrangler.toml`，写清 `pages_build_output_dir` 和 D1 绑定，Actions 里就不用重复配置绑定关系了。

推送一次代码，看到 Actions 绿了，站点也就更新了。首次部署后记得在 Cloudflare 控制台把 D1 绑定再核对一眼。', NULL, '["GitHub Actions","Pages","部署"]', 0, 1, 0, 1450, 4, 4, 1797142952, 1797557576);
INSERT INTO thread_tags (thread_id, tag) VALUES (26, 'GitHub Actions');
INSERT INTO thread_tags (thread_id, tag) VALUES (26, 'Pages');
INSERT INTO thread_tags (thread_id, tag) VALUES (26, '部署');
INSERT INTO thread_resources (id, thread_id, user_id, name, url, mode, cost, note, downloads, created_at) VALUES (26, 26, 2, 'GitHub Actions 部署 workflow 模板', 'https://github.com/9llll/CFbbs/blob/main/.github/workflows/deploy.yml', 'direct', 0, '复制即可用的最小 workflow，替换项目名与分支就能跑，直接下载。', 73, 1797143252);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (85, 26, 9, 'wrangler-action 记得锁一下版本，之前用 latest 遇到过一次不兼容。', NULL, 1, 1, 1797246608);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (86, 26, 3, '如果同时用控制台连仓库和 Actions 部署会不会冲突？', NULL, 0, 2, 1797350264);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (87, 26, 2, '@晚风 会，二选一就行，不然两边互相覆盖。', '晚风', 0, 3, 1797453920);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (88, 26, 4, '收藏，回头把现有的手动部署换成 Actions。', NULL, 1, 4, 1797557576);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (27, 10, 8, 'Markdown 写作规范：让排版稳定又好看', '写东西久了发现，排版乱往往不是工具的问题，而是没有约定。分享几条我自己坚持的小习惯：

1. **标题只用两级**：正文里用二级和三级标题，结构最清晰
2. **段落之间空一行**：很多渲染器不空行就不换段
3. **列表前空一行**：否则可能被识别成段落的一部分
4. **代码块标语言**：高亮更好看，也方便别人复制
5. **引用用来放结论**：一段话里最想让人记住的，放进引用块

另外，中英文之间加空格、句子末尾统一用中文标点，观感会好很多。这些都不是硬性规定，但坚持下来，文章读起来确实更舒服。', NULL, '["Markdown","写作"]', 0, 0, 0, 540, 2, 2, 1796192552, 1797171672);
INSERT INTO thread_tags (thread_id, tag) VALUES (27, 'Markdown');
INSERT INTO thread_tags (thread_id, tag) VALUES (27, '写作');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (89, 27, 6, '中英文之间加空格这条太真实了，排版强迫症福音。', NULL, 1, 1, 1796682112);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (90, 27, 2, '第 3 条踩过，列表紧贴段落结果全乱了。', NULL, 0, 2, 1797171672);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (28, 11, 10, '求问：D1 查询超过 100 条记录要怎么分页才优雅？', '在照着教程做一个列表页，数据一多就懵了。现在写的是：

```sql
SELECT * FROM threads ORDER BY created_at DESC LIMIT 12 OFFSET 0
```

想请教三个问题：
1. 总条数是不是每次都要单独 COUNT 一次？
2. OFFSET 很大时会不会很慢？
3. 有没有推荐的分页参数校验方式？

第一次用 D1，之前只写过一点点 MySQL，求大佬们指点。', NULL, '["D1","分页","求助"]', 0, 0, 0, 260, 0, 3, 1797626792, 1797652622);
INSERT INTO thread_tags (thread_id, tag) VALUES (28, 'D1');
INSERT INTO thread_tags (thread_id, tag) VALUES (28, '分页');
INSERT INTO thread_tags (thread_id, tag) VALUES (28, '求助');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (91, 28, 9, '1. 需要单独 count，但可以接受；2. 数据量大时 OFFSET 确实会慢，不过几千条内还好；3. page 取正整数，limit 设个上限比如 50。', NULL, 2, 1, 1797635402);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (92, 28, 4, '补充一下，前面查列表时别 SELECT *，把正文这种大字段排除掉，会快不少。', NULL, 1, 2, 1797644012);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (93, 28, 9, '@阿澈 对，列表页只查标题和统计字段最省。', '阿澈', 0, 3, 1797652622);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (29, 11, 2, '网站被恶意刷接口，Cloudflare 上怎么限流最省事？', '昨晚接口突然多了很多奇怪的请求，像是脚本在批量试探登录，日志里 IP 换得很快。

现在临时把接口加了个人机验证，但体验不太好。想问下 Cloudflare 上有没有更合适的做法：
- WAF 的自定义规则？
- 限流规则？
- 还是在代码里自己计数？

预算有限，最好在免费额度内能解决，谢谢大家。', NULL, '["限流","安全","求助"]', 0, 0, 0, 720, 2, 3, 1796883752, 1797466862);
INSERT INTO thread_tags (thread_id, tag) VALUES (29, '限流');
INSERT INTO thread_tags (thread_id, tag) VALUES (29, '安全');
INSERT INTO thread_tags (thread_id, tag) VALUES (29, '求助');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (94, 29, 4, '免费计划有一条限流规则可以用，按路径 + IP 做阈值，够用。', NULL, 1, 1, 1797078122);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (95, 29, 9, '代码里也可以对登录失败做计数和延迟，双保险。', NULL, 0, 2, 1797272492);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (96, 29, 2, '@阿澈 @云帆 明白了，我去把限流规则配上，再给登录接口加个失败次数限制。', '阿澈', 1, 3, 1797466862);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (30, 12, 10, '手机上看两列卡片有点挤，建议小屏改成一列', '用手机刷帖子的时候发现卡片是两列排的，标题稍微长一点就换行成好几行，看着有点挤。

建议小屏直接一列，封面图缩小一点或者做成左右结构都行。纯个人感受，供参考。', NULL, '["建议","移动端"]', 0, 0, 0, 380, 1, 2, 1797549032, 1797623832);
INSERT INTO thread_tags (thread_id, tag) VALUES (30, '建议');
INSERT INTO thread_tags (thread_id, tag) VALUES (30, '移动端');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (97, 30, 8, '同感，小屏一列阅读节奏会舒服很多。', NULL, 1, 1, 1797586432);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (98, 30, 1, '收到，已经排在这次迭代里了，感谢反馈。', NULL, 2, 2, 1797623832);
INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (31, 12, 8, '希望深色模式可以跟随系统自动切换', '现在深色模式要手动点右上角的按钮切换，晚上忘了切会被亮瞎。

如果能默认跟随系统，再允许手动覆盖（记住选择），就完美了。', NULL, '["建议","深色模式"]', 0, 0, 0, 450, 1, 2, 1795846952, 1797056472);
INSERT INTO thread_tags (thread_id, tag) VALUES (31, '建议');
INSERT INTO thread_tags (thread_id, tag) VALUES (31, '深色模式');
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (99, 31, 1, '已经加上了：首次访问跟随系统，手动切换后会记住你的选择。', NULL, 1, 1, 1796451712);
INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (100, 31, 2, '效率真高，赞。', NULL, 0, 2, 1797056472);

-- 点赞记录
INSERT OR IGNORE INTO likes (user_id, target_type, target_id, created_at) VALUES (2, 'thread', 1, 1796109752), (3, 'thread', 1, 1796109752), (4, 'thread', 1, 1796109752), (6, 'thread', 1, 1796109752), (7, 'thread', 1, 1796109752), (8, 'thread', 1, 1796109752), (9, 'thread', 1, 1796109752), (5, 'thread', 1, 1796109752), (2, 'thread', 2, 1797146552), (5, 'thread', 2, 1797146552), (8, 'thread', 2, 1797146552), (9, 'thread', 2, 1797146552), (6, 'thread', 3, 1794036152), (7, 'thread', 3, 1794036152), (9, 'thread', 3, 1794036152), (3, 'thread', 4, 1797405752), (5, 'thread', 4, 1797405752), (2, 'thread', 5, 1797232952), (10, 'thread', 5, 1797232952), (2, 'thread', 6, 1797578552), (3, 'thread', 6, 1797578552), (5, 'thread', 6, 1797578552), (1, 'thread', 7, 1797492152), (2, 'thread', 7, 1797492152), (8, 'thread', 7, 1797492152), (2, 'thread', 8, 1796887352), (5, 'thread', 8, 1796887352), (3, 'thread', 9, 1797319352), (4, 'thread', 9, 1797319352), (6, 'thread', 9, 1797319352), (9, 'thread', 9, 1797319352), (8, 'thread', 9, 1797319352), (2, 'thread', 10, 1796973752), (8, 'thread', 10, 1796973752), (2, 'thread', 11, 1796628152), (3, 'thread', 11, 1796628152), (7, 'thread', 11, 1796628152), (2, 'thread', 12, 1797232952), (4, 'thread', 12, 1797232952), (7, 'thread', 12, 1797232952);
INSERT OR IGNORE INTO likes (user_id, target_type, target_id, created_at) VALUES (3, 'thread', 12, 1797232952), (10, 'thread', 12, 1797232952), (9, 'thread', 13, 1796800952), (4, 'thread', 13, 1796800952), (6, 'thread', 13, 1796800952), (5, 'thread', 13, 1796800952), (9, 'thread', 14, 1796368952), (3, 'thread', 14, 1796368952), (2, 'thread', 15, 1797405752), (3, 'thread', 15, 1797405752), (9, 'thread', 15, 1797405752), (6, 'thread', 15, 1797405752), (7, 'thread', 15, 1797405752), (1, 'thread', 15, 1797405752), (4, 'thread', 16, 1797060152), (3, 'thread', 16, 1797060152), (2, 'thread', 16, 1797060152), (4, 'thread', 17, 1796455352), (9, 'thread', 17, 1796455352), (4, 'thread', 18, 1795936952), (9, 'thread', 18, 1795936952), (3, 'thread', 19, 1797319352), (1, 'thread', 19, 1797319352), (2, 'thread', 20, 1796714552), (5, 'thread', 20, 1796714552), (9, 'thread', 20, 1796714552), (6, 'thread', 21, 1795764152), (3, 'thread', 21, 1795764152), (2, 'thread', 22, 1797492152), (3, 'thread', 22, 1797492152), (8, 'thread', 22, 1797492152), (10, 'thread', 22, 1797492152), (5, 'thread', 23, 1796541752), (2, 'thread', 24, 1796282552), (3, 'thread', 24, 1796282552), (4, 'thread', 24, 1796282552), (6, 'thread', 24, 1796282552), (7, 'thread', 24, 1796282552), (5, 'thread', 24, 1796282552), (9, 'thread', 24, 1796282552);
INSERT OR IGNORE INTO likes (user_id, target_type, target_id, created_at) VALUES (2, 'thread', 25, 1796023352), (3, 'thread', 26, 1797146552), (4, 'thread', 26, 1797146552), (9, 'thread', 26, 1797146552), (6, 'thread', 26, 1797146552), (2, 'thread', 27, 1796196152), (6, 'thread', 27, 1796196152), (10, 'thread', 29, 1796887352), (9, 'thread', 29, 1796887352), (8, 'thread', 30, 1797552632), (2, 'thread', 31, 1795850552), (3, 'reply', 1, 1796418968), (4, 'reply', 1, 1796418968), (1, 'reply', 5, 1797248408), (8, 'reply', 8, 1797559376), (8, 'reply', 13, 1797490312), (5, 'reply', 19, 1797555062), (2, 'reply', 19, 1797555062), (10, 'reply', 23, 1797645776), (10, 'reply', 24, 1797533522), (8, 'reply', 28, 1797274292), (2, 'reply', 30, 1797375132), (2, 'reply', 32, 1797490292), (3, 'reply', 36, 1797317492), (4, 'reply', 39, 1797144692), (9, 'reply', 41, 1797317528), (7, 'reply', 43, 1797490280), (3, 'reply', 45, 1796971928), (6, 'reply', 49, 1796799112), (4, 'reply', 51, 1797440963), (2, 'reply', 53, 1797514986), (9, 'reply', 53, 1797514986), (4, 'reply', 56, 1797626021), (9, 'reply', 57, 1797209522), (8, 'reply', 63, 1796511112), (6, 'reply', 65, 1797403922), (6, 'reply', 69, 1797187892), (7, 'reply', 71, 1796395912), (5, 'reply', 73, 1797524888), (10, 'reply', 76, 1797628496);
INSERT OR IGNORE INTO likes (user_id, target_type, target_id, created_at) VALUES (3, 'reply', 77, 1796914312), (1, 'reply', 79, 1796626322), (7, 'reply', 82, 1796431922), (2, 'reply', 85, 1797248408), (2, 'reply', 88, 1797559376), (8, 'reply', 89, 1796683912), (10, 'reply', 91, 1797637202), (2, 'reply', 91, 1797637202), (10, 'reply', 92, 1797645812), (2, 'reply', 94, 1797079922), (9, 'reply', 96, 1797468662), (10, 'reply', 97, 1797588232), (10, 'reply', 98, 1797625632), (8, 'reply', 98, 1797625632), (8, 'reply', 99, 1796453512);

-- 积分下载解锁记录
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (9, 5, 5, 1797322952);
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (9, 10, 5, 1797330152);
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (9, 8, 5, 1797337352);
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (24, 2, 10, 1796286152);
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (24, 3, 10, 1796293352);
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (24, 4, 10, 1796300552);
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (24, 6, 10, 1796307752);
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (24, 7, 10, 1796314952);
INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (24, 5, 10, 1796322152);
-- 关注与收藏
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (2, 1, 1797445352);
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (3, 2, 1797448952);
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (4, 9, 1797452552);
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (8, 1, 1797456152);
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (10, 2, 1797459752);
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (5, 8, 1797463352);
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (6, 1, 1797466952);
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (1, 2, 1797470552);
INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (9, 4, 1797474152);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (2, 1, 1797589352);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (2, 9, 1797591152);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (2, 15, 1797592952);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (3, 4, 1797594752);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (3, 12, 1797596552);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (4, 15, 1797598352);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (10, 27, 1797600152);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (5, 24, 1797601952);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (8, 1, 1797603752);
INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (6, 20, 1797605552);

-- 站内通知（3 天前的标为已读）
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 2, 'reply', 1, 1, '支持！界面好清爽，祝社区越办越好 🎉', 1, 1796417168);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 3, 'reply', 1, 2, '来了来了，先占个前排。公约写得很实在，尤其是「提问前先搜索」那一条。', 1, 1796728184);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 5, 'reply', 1, 3, '终于有论坛了，比群聊舒服多了，内容能沉淀下来。', 1, 1797039200);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 10, 'reply', 1, 4, '新人报到，已经认真读完～', 1, 1797350216);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 4, 'reply', 2, 5, '必须参加，今年最满意的就是把博客迁到了 Cloudflare Pages，一分钱不花。', 1, 1797246608);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 6, 'reply', 2, 6, '我写一篇 Typecho 插件清单，正好整理一下。', 1, 1797350264);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 8, 'reply', 2, 7, '设计党可以参加吗，想分享今年换的一套工作流。', 0, 1797453920);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 1, 'mention', 2, 8, '@小鹿 当然可以，任何让自己变顺手的东西都算。', 0, 1797557576);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 6, 'reply', 3, 9, '不搞签到金币这点好评，清净。', 1, 1794939722);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 7, 'reply', 3, 10, '等级条件挺合理的，不逼氪也不逼肝。', 1, 1795846892);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 9, 'reply', 3, 11, 'Lv.4 需要 100 个赞，看来得认真写点干货了。', 1, 1796754062);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 3, 'reply', 4, 12, '主力 Chrome，工作电脑用 Edge，公司策略装不了别的。', 0, 1797445332);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 4, 'reply', 4, 13, 'Arc，用了就回不去了，侧边栏标签页太舒服。', 0, 1797488512);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 5, 'reply', 4, 14, 'Firefox 分屏确实好用，但个别站点兼容还是差点意思。', 0, 1797531692);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 2, 'mention', 4, 15, '@阿澈 Arc 不是停止功能更新了吗，现在还在用？', 0, 1797574872);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 4, 'reply', 4, 16, '@林深 还在维护，日常用没啥问题，主要是习惯了。', 0, 1797618052);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (5, 9, 'reply', 5, 17, '家里换了 2.5G 软路由，内网传文件终于跑满千兆了。', 1, 1797337322);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (5, 3, 'reply', 5, 18, '一把静音轴键盘，办公室和谐了很多。', 0, 1797445292);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (5, 8, 'reply', 5, 19, '27 寸 4K 显示器，看字终于不糊了。', 0, 1797553262);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 6, 'reply', 6, 20, '我是收藏完立刻看，看不完就直接删，逼自己做选择。', 0, 1797592208);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 4, 'reply', 6, 21, '每周固定一个时间清收藏，看完就记两句话摘要。', 0, 1797609464);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 2, 'reply', 6, 22, '同款焦虑，后来干脆只收藏能马上用上的，世界清净了。', 0, 1797626720);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 9, 'reply', 6, 23, '丢进稍后读工具，三个月没动的批量删掉。', 0, 1797643976);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 1, 'reply', 7, 24, '欢迎欢迎，社区就是因为有愿意动手的人才有意思。', 0, 1797531722);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 8, 'reply', 7, 25, '欢迎～可以先去闲聊版块转转，大家都很随意。', 0, 1797574892);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 5, 'reply', 7, 26, '同运营岗，握爪。', 0, 1797618062);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 4, 'reply', 8, 27, '欢迎！部署站点遇到问题直接发 Cloudflare 版块，很快有人回。', 1, 1797078122);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 2, 'reply', 8, 28, '审美在线太重要了，前端欢迎你。', 1, 1797272492);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 8, 'mention', 8, 29, '@阿澈 好嘞，已经看了一圈帖子，周末就动手试。', 0, 1797466862);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 4, 'reply', 9, 30, 'minmax(0, 1fr) 这个坑我也踩过，长链接直接撑破布局。', 1, 1797373332);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 3, 'reply', 9, 31, 'oklch 换 hue 确实好玩，回头拿我博客试试。', 0, 1797430912);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 8, 'reply', 9, 32, '排版很干净！右边资料卡的渐变色和头像叠层处理得很舒服。', 0, 1797488492);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 2, 'mention', 9, 33, '@小鹿 谢谢！参考了你的配色建议。', 0, 1797546072);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 6, 'reply', 9, 34, '搜索和评论接上了吗？想看看方案。', 0, 1797603652);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 2, 'reply', 10, 35, '小项目原生 CSS 变量 + 少量工具类就够了，我现在连 Tailwind 都懒得装。', 1, 1797142922);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 4, 'reply', 10, 36, 'UnoCSS 按需生成，体积很友好，配置也灵活。', 1, 1797315692);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 8, 'reply', 10, 37, '设计还原多的项目我还是推荐 Tailwind，设计 token 对得很齐。', 0, 1797488462);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 2, 'reply', 11, 38, 'Pages 的 SPA 回落这点确实省心，之前还专门配 _redirects，后来发现不需要。', 1, 1796883722);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 7, 'reply', 11, 39, '建议再补一个滚动位置恢复，不然后退体验会差一点。', 1, 1797142892);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 4, 'mention', 11, 40, '@Kevin 对，我后来加了 scrollRestoration，好多了。', 1, 1797402062);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 4, 'reply', 12, 41, 'batch 这点很关键，之前循环插入被限流了。', 1, 1797315728);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 7, 'reply', 12, 42, '想问下本地数据能直接导到线上吗？', 1, 1797402104);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 9, 'mention', 12, 43, '@Kevin 用 wrangler d1 export 导出 sql，再 --remote --file 执行就行。', 0, 1797488480);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 3, 'reply', 12, 44, '收藏了，回头照着迁一下我的旧数据。', 0, 1797574856);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 9, 'reply', 13, 45, '同路线，省下来的钱拿去续域名了。', 1, 1796970128);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 4, 'reply', 13, 46, '国内访问的话建议配个自定义域名，比 pages.dev 稳。', 1, 1797142904);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 5, 'reply', 13, 47, '下载站的大文件放哪？直接进仓库会不会太大？', 1, 1797315680);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (5, 3, 'mention', 13, 48, '@橘子汽水 大文件我走对象存储，小文件才进仓库，仓库别塞超过几百 MB。', 0, 1797488456);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (6, 9, 'reply', 14, 49, '经典问题，我一般还会顺手把 proxy_buffering 关掉。', 1, 1796797312);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (6, 2, 'reply', 14, 50, '收藏，之前也遇到过，以为是服务端 bug 排查了半天。', 1, 1797229272);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 9, 'reply', 15, 51, '纯原生不构建这个思路好，改完直接推，省心。', 0, 1797439163);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 2, 'reply', 15, 52, '蹲一个点赞去重的实现，之前一直没想好表怎么设计。', 0, 1797476175);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 4, 'mention', 15, 53, '@林深 就是一张 likes 表，用户 + 类型 + 目标 id 做联合主键，插之前查一下就行。', 0, 1797513186);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 6, 'reply', 15, 54, 'Functions 的冷启动怎么样？体感上有延迟吗？', 0, 1797550198);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (6, 4, 'mention', 15, 55, '@木子 免费版第一次请求可能要几百毫秒，之后基本无感。', 0, 1797587209);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 1, 'reply', 15, 56, '写得清楚，加精了，期待后续。', 0, 1797624221);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 4, 'reply', 16, 57, '循环单条查询是最容易踩的，我一开始就是这么把额度吃掉的。', 1, 1797207722);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 3, 'reply', 16, 58, '列表接口加个 Cache API 缓存 60 秒，基本就稳了。', 1, 1797358892);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 2, 'reply', 16, 59, '干货，收藏了。', 0, 1797510062);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 4, 'reply', 17, 60, '看地区，我这边电信直连还行，移动晚高峰会慢一些。', 1, 1796754122);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 9, 'reply', 17, 61, '静态资源做好缓存比折腾线路收益更大。', 1, 1797056492);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 7, 'mention', 17, 62, '@云帆 有道理，回源少了体验自然稳定。', 1, 1797358862);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 4, 'reply', 18, 63, 'Access 是真的省事，还能和 GitHub 登录打通。', 1, 1796509312);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 9, 'reply', 18, 64, '注意保持一个应急通道，万一验证服务出问题不至于把自己锁在外面。', 1, 1797085272);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (6, 3, 'reply', 19, 65, '正打算升级，先收藏避坑。', 1, 1797402122);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (6, 1, 'reply', 19, 66, '优先级冲突是升级时的老问题了，可以顺手把插件里所有钩子都过一遍。', 0, 1797488492);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 6, 'mention', 19, 67, '@羡鱼 确实，已经全部检查了一遍。', 0, 1797574862);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (6, 5, 'reply', 20, 68, '下载链接检测确实刚需，之前的资源失效了大半年才发现。', 1, 1796948522);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (6, 1, 'reply', 20, 69, '同感，插件贵精不贵多，装之前先想清楚是不是真的需要。', 1, 1797186092);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (6, 2, 'reply', 20, 70, '备份插件有推荐吗？我想自动传到对象存储。', 0, 1797423662);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 6, 'reply', 21, 71, '前缀统一这点太重要了，之前几个主题的表混在一起，排查起来要命。', 1, 1796394112);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 3, 'reply', 21, 72, '建议再加一条：给常用查询字段建索引，数据量上来后差别很明显。', 1, 1797027672);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (5, 3, 'reply', 22, 73, 'PowerToys 的窗口布局也很香，分屏一键搞定。', 0, 1797523088);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (5, 8, 'reply', 22, 74, '设计向补一个，压缩图片用 Squoosh 网页版就够，不用装软件。', 0, 1797557624);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (5, 10, 'reply', 22, 75, '笔记可以试试 Obsidian，本地 markdown 存着很安心。', 0, 1797592160);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 5, 'mention', 22, 76, '@半夏 一直想试 Obsidian，就是怕插件装太多又折腾半天。', 0, 1797626696);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 5, 'reply', 23, 77, '一直用系统自带的，需要的功能用 PowerToys 补，装太多右键项反而更乱。', 1, 1796912512);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 2, 'reply', 23, 78, '同楼上，右键菜单越简洁越好。', 1, 1797286872);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 6, 'reply', 24, 79, '补充一点：资源站一定要有失效链接反馈机制，不然维护成本很高。', 1, 1796624522);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 4, 'reply', 24, 80, '性能那块深有体会，有的主题首屏加载几十个外部请求。', 1, 1796970092);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 5, 'reply', 24, 81, '蹲一个更新，最近正想换主题。', 1, 1797315662);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 2, 'reply', 25, 82, '至少要有 README 和截图，能让人一眼看懂长什么样、怎么跑起来。', 1, 1796430122);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 4, 'reply', 25, 83, '许可证别忘了选，不然别人不敢用。', 1, 1796840492);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (7, 6, 'reply', 25, 84, '期待开源，到时候一定来试用。', 1, 1797250862);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 9, 'reply', 26, 85, 'wrangler-action 记得锁一下版本，之前用 latest 遇到过一次不兼容。', 1, 1797246608);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 3, 'reply', 26, 86, '如果同时用控制台连仓库和 Actions 部署会不会冲突？', 1, 1797350264);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (3, 2, 'mention', 26, 87, '@晚风 会，二选一就行，不然两边互相覆盖。', 0, 1797453920);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 4, 'reply', 26, 88, '收藏，回头把现有的手动部署换成 Actions。', 0, 1797557576);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 6, 'reply', 27, 89, '中英文之间加空格这条太真实了，排版强迫症福音。', 1, 1796682112);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 2, 'reply', 27, 90, '第 3 条踩过，列表紧贴段落结果全乱了。', 1, 1797171672);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 9, 'reply', 28, 91, '1. 需要单独 count，但可以接受；2. 数据量大时 OFFSET 确实会慢，不过几千条内还好；3. page 取正整数，limit 设个上限比如 50。', 0, 1797635402);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 4, 'reply', 28, 92, '补充一下，前面查列表时别 SELECT ，把正文这种大字段排除掉，会快不少。', 0, 1797644012);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 9, 'reply', 28, 93, '@阿澈 对，列表页只查标题和统计字段最省。', 0, 1797652622);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 9, 'mention', 28, 93, '@阿澈 对，列表页只查标题和统计字段最省。', 0, 1797652622);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 4, 'reply', 29, 94, '免费计划有一条限流规则可以用，按路径 + IP 做阈值，够用。', 1, 1797078122);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 9, 'reply', 29, 95, '代码里也可以对登录失败做计数和延迟，双保险。', 1, 1797272492);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 2, 'mention', 29, 96, '@阿澈 @云帆 明白了，我去把限流规则配上，再给登录接口加个失败次数限制。', 0, 1797466862);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 2, 'mention', 29, 96, '@阿澈 @云帆 明白了，我去把限流规则配上，再给登录接口加个失败次数限制。', 0, 1797466862);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 8, 'reply', 30, 97, '同感，小屏一列阅读节奏会舒服很多。', 0, 1797586432);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (10, 1, 'reply', 30, 98, '收到，已经排在这次迭代里了，感谢反馈。', 0, 1797623832);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 1, 'reply', 31, 99, '已经加上了：首次访问跟随系统，手动切换后会记住你的选择。', 1, 1796451712);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 2, 'reply', 31, 100, '效率真高，赞。', 1, 1797056472);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 2, 'follow', NULL, NULL, '', 0, 1797445352);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 3, 'follow', NULL, NULL, '', 0, 1797448952);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (9, 4, 'follow', NULL, NULL, '', 0, 1797452552);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 8, 'follow', NULL, NULL, '', 0, 1797456152);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 10, 'follow', NULL, NULL, '', 0, 1797459752);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (8, 5, 'follow', NULL, NULL, '', 0, 1797463352);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (1, 6, 'follow', NULL, NULL, '', 0, 1797466952);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (2, 1, 'follow', NULL, NULL, '', 0, 1797470552);
INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (4, 9, 'follow', NULL, NULL, '', 0, 1797474152);

-- 站点设置与友情链接
INSERT INTO settings (key, value) VALUES ('site_name', '羡鱼社区');
INSERT INTO settings (key, value) VALUES ('site_tagline', '分享 · 交流 · 互助');
INSERT INTO settings (key, value) VALUES ('site_summary', '一个安静的技术交流社区，聊技术、分享资源、记录日常折腾。');
INSERT INTO settings (key, value) VALUES ('site_description', '羡鱼社区是一个围绕技术折腾、资源分享与日常交流的小而美的论坛，涵盖 Cloudflare、Typecho、前端开发、资源分享与互助问答。');
INSERT INTO settings (key, value) VALUES ('footer_text', '© 2026 羡鱼社区. All Rights Reserved.');
INSERT INTO settings (key, value) VALUES ('announcement', '欢迎来到羡鱼社区！发帖前请先阅读置顶的社区公约，友善交流、认真分享。');
INSERT INTO friend_links (id, name, url, description, sort, created_at) VALUES (1, '3x3 资源站', 'https://www.3x3.top/', '资源与工具分享站', 1, 1795933352);
INSERT INTO friend_links (id, name, url, description, sort, created_at) VALUES (2, 'Xy-blog', 'https://x.3x3.top/', 'Astro + Fuwari 资源下载博客', 2, 1796019752);
INSERT INTO friend_links (id, name, url, description, sort, created_at) VALUES (3, 'CFbbs 源码', 'https://github.com/9llll/CFbbs', '本项目开源仓库', 3, 1796106152);

