CREATE TABLE IF NOT EXISTS hulul_admin_members (
  email TEXT PRIMARY KEY NOT NULL CHECK (length(email) BETWEEN 3 AND 254 AND email = lower(trim(email))),
  role TEXT NOT NULL CHECK (role IN ('manager', 'editor', 'reader')),
  active INTEGER NOT NULL CHECK (active IN (0, 1)),
  changed_by TEXT NOT NULL,
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
