CREATE TABLE IF NOT EXISTS cms_sections (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
  updated_at INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1
);
INSERT OR IGNORE INTO cms_sections (slug,title,summary,sort_order) VALUES
('noor','نظام نور','التسجيل والنقل • النتائج والشهادات • الحسابات',10),
('madrasati','منصة مدرستي','الدروس والواجبات • الفصول الافتراضية • الدخول',20),
('huduri','تطبيق حضوري','الحضور والانصراف • الموقع • الدعم للمعلمين',30);
CREATE TABLE IF NOT EXISTS cms_media (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL CHECK(mime IN ('image/jpeg','image/png','image/webp')),
  data BLOB NOT NULL,
  byte_length INTEGER NOT NULL CHECK(byte_length BETWEEN 12 AND 327680),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS cms_media_status_idx ON cms_media(status,updated_at);
