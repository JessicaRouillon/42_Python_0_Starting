-- ============================================================
-- Matcha - Initial schema
-- ============================================================
-- This file is automatically executed by PostgreSQL when the
-- container starts for the first time (via docker-entrypoint-initdb.d).
-- It will NOT re-run if the data volume already exists.
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- for fuzzy text search

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username      VARCHAR(30)  UNIQUE NOT NULL,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT         NOT NULL,
  first_name    VARCHAR(50)  NOT NULL,
  last_name     VARCHAR(50)  NOT NULL,

  -- Account status
  is_verified   BOOLEAN      NOT NULL DEFAULT FALSE,
  verify_token  TEXT,
  reset_token   TEXT,
  reset_token_expires_at TIMESTAMPTZ,

  -- Profile completeness
  gender              VARCHAR(20),  -- 'male', 'female', 'other'
  sexual_preference   VARCHAR(20) DEFAULT 'bisexual', -- 'male', 'female', 'bisexual'
  biography           TEXT,
  fame_rating         INT         NOT NULL DEFAULT 0,

  -- Location
  latitude            FLOAT,
  longitude           FLOAT,
  city                VARCHAR(100),
  location_consent    BOOLEAN     NOT NULL DEFAULT FALSE,

  -- Activity
  is_online           BOOLEAN     NOT NULL DEFAULT FALSE,
  last_seen_at        TIMESTAMPTZ,

  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PICTURES
-- ============================================================
CREATE TABLE IF NOT EXISTS pictures (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  url         TEXT NOT NULL,
  is_profile  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce max 5 pictures per user at DB level via trigger
CREATE OR REPLACE FUNCTION check_picture_limit()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM pictures WHERE user_id = NEW.user_id) >= 5 THEN
    RAISE EXCEPTION 'User cannot have more than 5 pictures';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_picture_limit
  BEFORE INSERT ON pictures
  FOR EACH ROW EXECUTE FUNCTION check_picture_limit();

-- ============================================================
-- TAGS (interests e.g. #vegan, #geek)
-- ============================================================
CREATE TABLE IF NOT EXISTS tags (
  id    SERIAL PRIMARY KEY,
  name  VARCHAR(50) UNIQUE NOT NULL
);

-- Junction table: many users can have many tags.
CREATE TABLE IF NOT EXISTS user_tags (
  user_id UUID    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tag_id  INTEGER NOT NULL REFERENCES tags(id)  ON DELETE CASCADE,
  PRIMARY KEY (user_id, tag_id)
);

-- ============================================================
-- LIKES
-- ============================================================
CREATE TABLE IF NOT EXISTS likes (
  liker_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  liked_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (liker_id, liked_id),
  CHECK (liker_id <> liked_id)
);

-- ============================================================
-- PROFILE VIEWS (visit history)
-- ============================================================
CREATE TABLE IF NOT EXISTS profile_views (
  viewer_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewed_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (viewer_id, viewed_id)
);

-- ============================================================
-- BLOCKS & REPORTS
-- ============================================================
CREATE TABLE IF NOT EXISTS blocks (
  blocker_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE TABLE IF NOT EXISTS reports (
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (reporter_id, reported_id),
  CHECK (reporter_id <> reported_id)
);

-- ============================================================
-- MESSAGES
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (sender_id <> receiver_id)
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TYPE notification_type AS ENUM (
  'like',
  'unlike',
  'match',
  'profile_view',
  'message'
);

CREATE TABLE IF NOT EXISTS notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  type        notification_type NOT NULL,
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- Indexes speed up lookups but slow down writes — only add them
-- on columns that are frequently used in WHERE or JOIN clauses.
-- ============================================================
CREATE INDEX idx_users_username        ON users(username);
CREATE INDEX idx_users_email           ON users(email);
CREATE INDEX idx_users_location        ON users(latitude, longitude);
CREATE INDEX idx_users_fame_rating     ON users(fame_rating DESC);
CREATE INDEX idx_pictures_user_id      ON pictures(user_id);
CREATE INDEX idx_likes_liker           ON likes(liker_id);
CREATE INDEX idx_likes_liked           ON likes(liked_id);
CREATE INDEX idx_messages_sender       ON messages(sender_id);
CREATE INDEX idx_messages_receiver     ON messages(receiver_id);
CREATE INDEX idx_messages_created      ON messages(created_at DESC);
CREATE INDEX idx_notifications_user    ON notifications(user_id, is_read);
CREATE INDEX idx_profile_views_viewed  ON profile_views(viewed_id);
CREATE INDEX idx_blocks_blocker        ON blocks(blocker_id);
