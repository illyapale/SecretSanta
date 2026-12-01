CREATE TABLE events (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  name TEXT NOT NULL,
  budget TEXT,
  exchange_date TEXT,
  message TEXT,
  match_by_gender INTEGER NOT NULL DEFAULT 0,
  drawn_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_events_owner ON events(owner_email);

CREATE TABLE participants (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('male', 'female') OR gender IS NULL),
  assigned_to TEXT,
  notified_at TEXT,
  notify_error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (event_id, email)
);
CREATE INDEX idx_participants_event ON participants(event_id);

-- Couples: two participants who must never draw each other.
CREATE TABLE pairs (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  a_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  b_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, a_id, b_id)
);
