import express from 'express';
import { db } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { getActiveAIMode } from '../services/aiEngine.js';

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/overview', (_req, res) => {
  const users = db
    .prepare(
      `SELECT id, name, email, phone, role, user_type, location_city, is_active, created_at
       FROM users ORDER BY created_at DESC`
    )
    .all();

  const lostItems = db
    .prepare(
      `SELECT l.*, u.name AS reporter_name, u.email AS reporter_email
       FROM lost_items l JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC`
    )
    .all();

  const foundItems = db
    .prepare(
      `SELECT f.*, u.name AS reporter_name, u.email AS reporter_email
       FROM found_items f JOIN users u ON u.id = f.user_id ORDER BY f.created_at DESC`
    )
    .all();

  const claims = db
    .prepare(
      `SELECT c.*, l.title AS lost_title, f.title AS found_title,
              uc.name AS claimant_name, uc.email AS claimant_email,
              uf.name AS finder_name, uf.email AS finder_email,
              m.overall_confidence
       FROM ownership_claims c
       JOIN lost_items l ON l.id = c.lost_item_id
       JOIN found_items f ON f.id = c.found_item_id
       JOIN potential_matches m ON m.id = c.match_id
       JOIN users uc ON uc.id = c.claimant_id
       JOIN users uf ON uf.id = c.finder_id
       ORDER BY c.updated_at DESC`
    )
    .all();

  const recoveries = db
    .prepare(
      `SELECT r.*, l.title AS lost_title, f.title AS found_title
       FROM recovery_records r
       JOIN lost_items l ON l.id = r.lost_item_id
       LEFT JOIN found_items f ON f.id = r.found_item_id
       ORDER BY r.updated_at DESC`
    )
    .all();

  const stats = {
    totalUsers: users.length,
    activeUsers: users.filter((u) => u.is_active).length,
    totalLost: lostItems.length,
    totalFound: foundItems.length,
    totalMatches: db.prepare('SELECT COUNT(*) AS cnt FROM potential_matches').get().cnt,
    pendingClaims: claims.filter((c) => ['awaiting_answers', 'awaiting_finder', 'awaiting_admin'].includes(c.status)).length,
    suspiciousOrDisputed: claims.filter((c) => c.is_suspicious || c.dispute_status === 'disputed').length,
    flaggedReports:
      lostItems.filter((i) => i.is_flagged).length + foundItems.filter((i) => i.is_flagged).length,
    recoveredCount: recoveries.filter((r) => r.current_status === 'Successfully Recovered').length,
    aiStatus: getActiveAIMode(),
  };

  res.json({ stats, users, lostItems, foundItems, claims, recoveries });
});

router.patch('/users/:id', (req, res) => {
  const { is_active, role } = req.body;
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });

  db.prepare(
    `UPDATE users
     SET is_active = COALESCE(?, is_active),
         role = COALESCE(?, role)
     WHERE id = ?`
  ).run(
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    role && ['user', 'admin'].includes(role) ? role : null,
    req.params.id
  );
  const updated = db
    .prepare('SELECT id, name, email, role, user_type, is_active FROM users WHERE id = ?')
    .get(req.params.id);
  res.json({ user: updated });
});

router.patch('/reports/:type/:id/flag', (req, res) => {
  const { type, id } = req.params;
  if (!['lost', 'found'].includes(type)) return res.status(400).json({ error: 'Invalid report type' });
  const { is_flagged, flag_reason = '' } = req.body;
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  db.prepare(`UPDATE ${table} SET is_flagged = ?, flag_reason = ? WHERE id = ?`).run(
    is_flagged ? 1 : 0,
    flag_reason,
    id
  );
  res.json({ ok: true });
});

export default router;
