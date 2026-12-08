CREATE TABLE IF NOT EXISTS hulul_site_settings_history (
  revision INTEGER PRIMARY KEY CHECK (revision > 0),
  settings TEXT NOT NULL,
  changed_by TEXT NOT NULL,
  changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
