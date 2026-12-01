-- Wishlist items: a description, an optional product link and an optional photo each.
CREATE TABLE wishlist_items (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT,
  image_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_wishlist_items_participant ON wishlist_items(participant_id);
CREATE INDEX idx_wishlist_items_event ON wishlist_items(event_id);

-- Turn photos uploaded before this change into items of their own.
INSERT INTO wishlist_items (id, event_id, participant_id, description, image_id, created_at)
  SELECT lower(hex(randomblob(16))), event_id, participant_id, '', id, created_at FROM wishlist_images;
