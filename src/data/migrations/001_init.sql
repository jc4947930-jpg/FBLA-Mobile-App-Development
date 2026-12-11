-- Tagalong schema v1.
-- Money columns are integer cents. Every table carries sync columns:
-- created_at, updated_at, deleted_at, and dirty (1 means not yet pushed).

CREATE TABLE trips (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  destination TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('planning', 'active', 'completed')),
  invite_code TEXT NOT NULL,
  cover_emoji TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_trips_updated_at ON trips (updated_at);

CREATE TABLE members (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id),
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('organizer', 'traveler')),
  color_token TEXT NOT NULL,
  is_me INTEGER NOT NULL CHECK (is_me IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_members_trip_id ON members (trip_id);
CREATE INDEX idx_members_updated_at ON members (updated_at);

CREATE TABLE activities (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id),
  day TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  est_cost_cents INTEGER,
  created_by TEXT NOT NULL REFERENCES members (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_activities_trip_id ON activities (trip_id);
CREATE INDEX idx_activities_updated_at ON activities (updated_at);

CREATE TABLE activity_attendees (
  activity_id TEXT NOT NULL REFERENCES activities (id),
  member_id TEXT NOT NULL REFERENCES members (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1)),
  PRIMARY KEY (activity_id, member_id)
);
CREATE INDEX idx_activity_attendees_updated_at ON activity_attendees (updated_at);

CREATE TABLE polls (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id),
  question TEXT NOT NULL,
  closes_at TEXT,
  created_by TEXT NOT NULL REFERENCES members (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_polls_trip_id ON polls (trip_id);
CREATE INDEX idx_polls_updated_at ON polls (updated_at);

CREATE TABLE poll_options (
  id TEXT PRIMARY KEY,
  poll_id TEXT NOT NULL REFERENCES polls (id),
  label TEXT NOT NULL,
  activity_draft_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_poll_options_poll_id ON poll_options (poll_id);
CREATE INDEX idx_poll_options_updated_at ON poll_options (updated_at);

CREATE TABLE poll_votes (
  poll_id TEXT NOT NULL REFERENCES polls (id),
  option_id TEXT NOT NULL REFERENCES poll_options (id),
  member_id TEXT NOT NULL REFERENCES members (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1)),
  PRIMARY KEY (poll_id, member_id)
);
CREATE INDEX idx_poll_votes_updated_at ON poll_votes (updated_at);

CREATE TABLE expenses (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id),
  title TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  paid_by_member_id TEXT NOT NULL REFERENCES members (id),
  expense_date TEXT NOT NULL,
  category TEXT NOT NULL,
  split_mode TEXT NOT NULL CHECK (split_mode IN ('equal', 'custom', 'percent')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_expenses_trip_id ON expenses (trip_id);
CREATE INDEX idx_expenses_updated_at ON expenses (updated_at);

CREATE TABLE expense_shares (
  expense_id TEXT NOT NULL REFERENCES expenses (id),
  member_id TEXT NOT NULL REFERENCES members (id),
  share_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1)),
  PRIMARY KEY (expense_id, member_id)
);
CREATE INDEX idx_expense_shares_updated_at ON expense_shares (updated_at);

CREATE TABLE settlements (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id),
  from_member_id TEXT NOT NULL REFERENCES members (id),
  to_member_id TEXT NOT NULL REFERENCES members (id),
  amount_cents INTEGER NOT NULL,
  settled_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_settlements_trip_id ON settlements (trip_id);
CREATE INDEX idx_settlements_updated_at ON settlements (updated_at);

CREATE TABLE checklist_items (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id),
  text TEXT NOT NULL,
  "group" TEXT NOT NULL CHECK ("group" IN ('packing', 'todo')),
  assignee_member_id TEXT REFERENCES members (id),
  done INTEGER NOT NULL CHECK (done IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_checklist_items_trip_id ON checklist_items (trip_id);
CREATE INDEX idx_checklist_items_updated_at ON checklist_items (updated_at);

CREATE TABLE feed_posts (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id),
  author_member_id TEXT NOT NULL REFERENCES members (id),
  kind TEXT NOT NULL CHECK (kind IN ('announcement', 'update', 'poll_ref')),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_feed_posts_trip_id ON feed_posts (trip_id);
CREATE INDEX idx_feed_posts_updated_at ON feed_posts (updated_at);

CREATE TABLE vault_items (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id),
  label TEXT NOT NULL,
  body_encrypted TEXT NOT NULL,
  visibility TEXT NOT NULL CHECK (visibility IN ('all', 'organizer')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_vault_items_trip_id ON vault_items (trip_id);
CREATE INDEX idx_vault_items_updated_at ON vault_items (updated_at);

CREATE TABLE sync_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1 CHECK (dirty IN (0, 1))
);
CREATE INDEX idx_sync_state_updated_at ON sync_state (updated_at);
