-- Planning cards: keep Notion's finer Format (kind stays the four post types) and a thumbnail link. Additive only.
ALTER TABLE content_plans ADD COLUMN format TEXT NOT NULL DEFAULT '';
ALTER TABLE content_plans ADD COLUMN thumbnail_url TEXT NOT NULL DEFAULT '';
