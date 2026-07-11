// server/db/index.js
// SQLite database setup using better-sqlite3 (synchronous, file-based, zero external service).
// The DB file lives at server/db/meety.db and is created automatically on first run.

const Database = require('better-sqlite3');
const path = require('path');

// On Railway/Render, mount a persistent volume and set DB_PATH to a file
// inside it (e.g. /data/meety.db), otherwise the DB resets on every deploy.
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'meety.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL'); // better concurrent read/write behavior for multi-user access

db.exec(`
  -- A room is created ad-hoc when the first person visits /room/:id.
  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,          -- room id used in the URL, e.g. nanoid
    name TEXT,
    created_at INTEGER NOT NULL,
    current_youtube_url TEXT,     -- last-loaded watch-party video (for late joiners)
    current_youtube_state TEXT,   -- JSON: { playing, seconds, updated_at } for late-join sync
    active_document_id INTEGER    -- currently pinned/open document for the room
  );

  -- A "member" row represents one person's presence in one room (persisted so
  -- their color/name stays consistent if they reload or rejoin).
  CREATE TABLE IF NOT EXISTS room_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    client_id TEXT NOT NULL,      -- stable id stored in the browser (localStorage)
    display_name TEXT NOT NULL,
    color TEXT NOT NULL,          -- assigned once, persists across sessions
    joined_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    UNIQUE(room_id, client_id)
  );

  -- Uploaded documents (PDFs) per room.
  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    filename TEXT NOT NULL,       -- stored filename on disk (uploads/)
    original_name TEXT NOT NULL,  -- name as uploaded by the user
    uploaded_by TEXT NOT NULL,    -- client_id
    uploaded_at INTEGER NOT NULL
  );

  -- Highlights on a document page, synced live and persisted.
  CREATE TABLE IF NOT EXISTS highlights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    document_id INTEGER NOT NULL,
    page INTEGER NOT NULL,
    client_id TEXT NOT NULL,
    color TEXT NOT NULL,
    rects TEXT NOT NULL,          -- JSON array of {x, y, width, height} in PDF-page-relative coords (0-1)
    text_snippet TEXT,            -- extracted text under the highlight, if available
    created_at INTEGER NOT NULL
  );

  -- Chat messages per room.
  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    display_name TEXT NOT NULL,
    color TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_members_room ON room_members(room_id);
  CREATE INDEX IF NOT EXISTS idx_documents_room ON documents(room_id);
  CREATE INDEX IF NOT EXISTS idx_highlights_room_doc ON highlights(room_id, document_id);
  CREATE INDEX IF NOT EXISTS idx_chat_room ON chat_messages(room_id);
`);

module.exports = db;
