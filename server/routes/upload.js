// server/routes/upload.js
// Handles PDF upload via multipart/form-data. Files are saved to
// server/uploads/<roomId>/<generatedFilename>.pdf. Metadata is written to
// the documents table. The actual "push to all connected members" happens
// in the route handler by emitting a socket event via the shared io instance
// (passed in from index.js), so the REST upload and the WS broadcast are one
// atomic step from the client's point of view.

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');

const UPLOAD_ROOT = process.env.UPLOADS_PATH || path.join(__dirname, '..', 'uploads');

function makeUploadRouter(io) {
  const router = express.Router();

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const roomDir = path.join(UPLOAD_ROOT, req.params.roomId);
      fs.mkdirSync(roomDir, { recursive: true });
      cb(null, roomDir);
    },
    filename: (req, file, cb) => {
      const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}.pdf`;
      cb(null, safeName);
    },
  });

  const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
      if (file.mimetype !== 'application/pdf') {
        return cb(new Error('Only PDF files are allowed'));
      }
      cb(null, true);
    },
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  });

  // POST /api/upload/:roomId  (multipart form field: "file", plus "clientId")
  router.post('/:roomId', upload.single('file'), (req, res) => {
    const { roomId } = req.params;
    const clientId = req.body.clientId || 'unknown';

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const now = Date.now();
    const info = db
      .prepare(
        `INSERT INTO documents (room_id, filename, original_name, uploaded_by, uploaded_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(roomId, req.file.filename, req.file.originalname, clientId, now);

    const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(info.lastInsertRowid);

    // Set as the room's active document so late joiners see it too.
    db.prepare('UPDATE rooms SET active_document_id = ? WHERE id = ?').run(doc.id, roomId);

    // Push live to everyone in the room, including the uploader (for consistency).
    // Payload: { document: { id, room_id, filename, original_name, uploaded_by, uploaded_at } }
    io.to(roomId).emit('document:new', { document: doc });

    res.json({ document: doc });
  });

  return router;
}

module.exports = makeUploadRouter;
