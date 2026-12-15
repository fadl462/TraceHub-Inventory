-- Blog comment moderation and language metadata.
-- Existing public comments remain approved; new submissions are explicitly pending.
ALTER TABLE blog_comments ADD COLUMN moderationStatus TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE blog_comments ADD COLUMN locale TEXT NOT NULL DEFAULT 'und';

UPDATE blog_comments
SET moderationStatus = CASE WHEN isApproved = 1 THEN 'approved' ELSE 'pending' END;

CREATE INDEX IF NOT EXISTS blog_comments_moderation_created
ON blog_comments (moderationStatus, createdAt DESC);
