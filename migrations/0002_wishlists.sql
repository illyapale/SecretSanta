-- Wishlists, and a private link token for each participant.
ALTER TABLE participants ADD COLUMN wishlist TEXT;
ALTER TABLE participants ADD COLUMN token TEXT;
UPDATE participants SET token = lower(hex(randomblob(16))) WHERE token IS NULL;
CREATE UNIQUE INDEX idx_participants_token ON participants(token);
