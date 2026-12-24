export const DATABASE_NAME = 'siteproof.db';
export const SCHEMA_VERSION = 2;

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY NOT NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL DEFAULT '',
  client_email TEXT NOT NULL DEFAULT '',
  site_address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  hst_enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS job_photos (
  id TEXT PRIMARY KEY NOT NULL,
  job_id TEXT NOT NULL,
  local_uri TEXT NOT NULL,
  remote_path TEXT,
  caption TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS price_items (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  default_rate_cents INTEGER NOT NULL,
  category TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY NOT NULL,
  job_id TEXT NOT NULL UNIQUE,
  hst_enabled INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  locked INTEGER NOT NULL DEFAULT 0,
  customer_name TEXT,
  signature_svg TEXT,
  signed_at_utc TEXT,
  signed_at_local TEXT,
  content_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quote_line_items (
  id TEXT PRIMARY KEY NOT NULL,
  quote_id TEXT NOT NULL,
  price_item_id TEXT,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS change_orders (
  id TEXT PRIMARY KEY NOT NULL,
  job_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_delta_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  locked INTEGER NOT NULL DEFAULT 0,
  customer_name TEXT,
  signature_svg TEXT,
  signed_at_utc TEXT,
  signed_at_local TEXT,
  content_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS change_order_photos (
  id TEXT PRIMARY KEY NOT NULL,
  change_order_id TEXT NOT NULL,
  local_uri TEXT NOT NULL,
  remote_path TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (change_order_id) REFERENCES change_orders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_outbox (
  id TEXT PRIMARY KEY NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_job_photos_job ON job_photos(job_id);
CREATE INDEX IF NOT EXISTS idx_quotes_job ON quotes(job_id);
CREATE INDEX IF NOT EXISTS idx_quote_lines_quote ON quote_line_items(quote_id);
CREATE INDEX IF NOT EXISTS idx_change_orders_job ON change_orders(job_id);
CREATE INDEX IF NOT EXISTS idx_change_photos_co ON change_order_photos(change_order_id);
CREATE INDEX IF NOT EXISTS idx_outbox_status ON sync_outbox(status, created_at);
`;

export const QUOTE_SIGNATURE_MIGRATION_SQL = `
ALTER TABLE quotes ADD COLUMN status TEXT NOT NULL DEFAULT 'draft';
ALTER TABLE quotes ADD COLUMN locked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE quotes ADD COLUMN customer_name TEXT;
ALTER TABLE quotes ADD COLUMN signature_svg TEXT;
ALTER TABLE quotes ADD COLUMN signed_at_utc TEXT;
ALTER TABLE quotes ADD COLUMN signed_at_local TEXT;
ALTER TABLE quotes ADD COLUMN content_hash TEXT;
`;
