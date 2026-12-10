import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { db, ITEM_CATEGORIES } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { runAgentForNewReport } from '../services/agentWorkflow.js';

const router = express.Router();

const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `item-${unique}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (allowed.includes(ext) || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (JPG, PNG, WEBP, GIF, SVG) are allowed.'));
    }
  },
});

function sanitizeItemForViewer(item, viewer, type) {
  const isOwnerOrAdmin = viewer && (viewer.role === 'admin' || viewer.id === item.user_id);
  const base = {
    id: item.id,
    user_id: item.user_id,
    reporter_name: item.reporter_name || 'Community Member',
    title: item.title,
    category: item.category,
    description: item.description,
    photo_url: item.photo_url,
    image_features: (() => {
      try {
        return JSON.parse(item.image_features_json || '{}');
      } catch {
        return {};
      }
    })(),
    location_name: item.location_name,
    latitude: item.latitude,
    longitude: item.longitude,
    status: item.status,
    is_flagged: Boolean(item.is_flagged),
    created_at: item.created_at,
    report_type: type,
  };

  if (type === 'lost') {
    base.lost_date = item.lost_date;
    base.lost_time = item.lost_time;
    base.reward_offered = item.reward_offered;
    if (isOwnerOrAdmin) {
      base.unique_identifiers = item.unique_identifiers;
      base.contact_info = item.contact_info;
    } else {
      base.has_private_identifiers = Boolean(item.unique_identifiers);
    }
  } else {
    base.found_date = item.found_date;
    base.found_time = item.found_time;
    base.custody_note = item.custody_note;
    if (isOwnerOrAdmin) {
      base.identifying_details = item.identifying_details;
      base.contact_info = item.contact_info;
    } else {
      base.has_private_details = Boolean(item.identifying_details);
    }
  }
  return base;
}

router.get('/categories', (_req, res) => {
  res.json({ categories: ITEM_CATEGORIES });
});

router.get('/lost', optionalAuth, (req, res) => {
  const { mine, category, q } = req.query;
  let sql = `
    SELECT l.*, u.name AS reporter_name
    FROM lost_items l
    JOIN users u ON u.id = l.user_id
    WHERE 1=1
  `;
  const params = [];

  if (mine === 'true') {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    sql += ' AND l.user_id = ?';
    params.push(req.user.id);
  }
  if (category && category !== 'All') {
    sql += ' AND l.category = ?';
    params.push(category);
  }
  if (q && q.trim()) {
    sql += ' AND (l.title LIKE ? OR l.description LIKE ? OR l.location_name LIKE ?)';
    const term = `%${q.trim()}%`;
    params.push(term, term, term);
  }
  sql += ' ORDER BY l.created_at DESC';

  const rows = db.prepare(sql).all(...params);
  res.json({ items: rows.map((r) => sanitizeItemForViewer(r, req.user, 'lost')) });
});

router.get('/found', optionalAuth, (req, res) => {
  const { mine, category, q } = req.query;
  let sql = `
    SELECT f.*, u.name AS reporter_name
    FROM found_items f
    JOIN users u ON u.id = f.user_id
    WHERE 1=1
  `;
  const params = [];

  if (mine === 'true') {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    sql += ' AND f.user_id = ?';
    params.push(req.user.id);
  }
  if (category && category !== 'All') {
    sql += ' AND f.category = ?';
    params.push(category);
  }
  if (q && q.trim()) {
    sql += ' AND (f.title LIKE ? OR f.description LIKE ? OR f.location_name LIKE ?)';
    const term = `%${q.trim()}%`;
    params.push(term, term, term);
  }
  sql += ' ORDER BY f.created_at DESC';

  const rows = db.prepare(sql).all(...params);
  res.json({ items: rows.map((r) => sanitizeItemForViewer(r, req.user, 'found')) });
});

router.post('/lost', requireAuth, upload.single('photo'), async (req, res) => {
  try {
    const {
      title,
      category,
      description,
      lost_date,
      lost_time = '',
      location_name,
      latitude,
      longitude,
      unique_identifiers = '',
      contact_info = '',
      reward_offered = '',
    } = req.body;

    if (!title?.trim() || !category?.trim() || !description?.trim() || !lost_date || !location_name?.trim()) {
      return res.status(400).json({
        error: 'Item name, category, description, lost date, and lost location are required.',
      });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    const safeLat = Number.isFinite(lat) ? lat : 37.7749;
    const safeLng = Number.isFinite(lng) ? lng : -122.4194;
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : '';

    const info = db
      .prepare(
        `INSERT INTO lost_items (
           user_id, title, category, description, photo_url, lost_date, lost_time,
           location_name, latitude, longitude, unique_identifiers, contact_info, reward_offered
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        title.trim(),
        category.trim(),
        description.trim(),
        photoUrl,
        lost_date,
        lost_time,
        location_name.trim(),
        safeLat,
        safeLng,
        unique_identifiers.trim(),
        contact_info.trim() || req.user.email,
        reward_offered.trim()
      );

    const itemId = Number(info.lastInsertRowid);
    const agentResult = await runAgentForNewReport({ type: 'lost', itemId });
    const created = db
      .prepare('SELECT l.*, u.name AS reporter_name FROM lost_items l JOIN users u ON u.id = l.user_id WHERE l.id = ?')
      .get(itemId);

    return res.status(201).json({
      item: sanitizeItemForViewer(created, req.user, 'lost'),
      matchesFound: agentResult.matches.length,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/found', requireAuth, upload.single('photo'), async (req, res) => {
  try {
    const {
      title,
      category,
      description,
      found_date,
      found_time = '',
      location_name,
      latitude,
      longitude,
      identifying_details = '',
      contact_info = '',
      custody_note = 'With Finder',
    } = req.body;

    if (!title?.trim() || !category?.trim() || !description?.trim() || !found_date || !location_name?.trim()) {
      return res.status(400).json({
        error: 'Item title, category, description, found date, and found location are required.',
      });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    const safeLat = Number.isFinite(lat) ? lat : 37.7749;
    const safeLng = Number.isFinite(lng) ? lng : -122.4194;
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : '';

    const info = db
      .prepare(
        `INSERT INTO found_items (
           user_id, title, category, description, photo_url, found_date, found_time,
           location_name, latitude, longitude, identifying_details, contact_info, custody_note
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        title.trim(),
        category.trim(),
        description.trim(),
        photoUrl,
        found_date,
        found_time,
        location_name.trim(),
        safeLat,
        safeLng,
        identifying_details.trim(),
        contact_info.trim() || req.user.email,
        custody_note.trim() || 'With Finder'
      );

    const itemId = Number(info.lastInsertRowid);
    const agentResult = await runAgentForNewReport({ type: 'found', itemId });
    const created = db
      .prepare('SELECT f.*, u.name AS reporter_name FROM found_items f JOIN users u ON u.id = f.user_id WHERE f.id = ?')
      .get(itemId);

    return res.status(201).json({
      item: sanitizeItemForViewer(created, req.user, 'found'),
      matchesFound: agentResult.matches.length,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/:type/:id', requireAuth, (req, res) => {
  const { type, id } = req.params;
  if (!['lost', 'found'].includes(type)) return res.status(400).json({ error: 'Invalid type' });
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const item = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
  if (!item) return res.status(404).json({ error: 'Report not found' });
  if (item.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Not authorized to remove this report' });
  }
  db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
  return res.json({ deleted: true });
});

export default router;
