-- Photos attached to a participant's wishlist (shrunk in the browser before upload).
CREATE TABLE wishlist_images (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_wishlist_images_participant ON wishlist_images(participant_id);
CREATE INDEX idx_wishlist_images_event ON wishlist_images(event_id);
