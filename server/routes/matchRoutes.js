import express from 'express';
import { db, RECOVERY_STATUSES } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { getActiveAIMode, scoreLostFoundPair } from '../services/aiEngine.js';
import {
  initiateOwnershipVerification,
  processHumanVerificationDecision,
  submitVerificationAnswers,
  updateRecoveryStage,
} from '../services/agentWorkflow.js';
import { dispatchNotification } from '../services/emailService.js';

const router = express.Router();

function safeJson(str, fallback) {
  try {
    return JSON.parse(str || '');
  } catch {
    return fallback;
  }
}

function hydrateMatch(row, viewer) {
  const isOwner = viewer && (viewer.id === row.lost_user_id || viewer.id === row.found_user_id || viewer.role === 'admin');
  return {
    id: row.id,
    lost_item_id: row.lost_item_id,
    found_item_id: row.found_item_id,
    image_score: row.image_score,
    description_score: row.description_score,
    category_score: row.category_score,
    time_score: row.time_score,
    location_score: row.location_score,
    distance_km: row.distance_km,
    overall_confidence: row.overall_confidence,
    ai_mode: row.ai_mode,
    ai_explanation: row.ai_explanation,
    visual_comparison: safeJson(row.visual_comparison_json, {}),
    status: row.status,
    claim_id: row.claim_id || null,
    claim_status: row.claim_status || null,
    created_at: row.created_at,
    is_user_involved: Boolean(isOwner),
    lost_item: {
      id: row.lost_item_id,
      user_id: row.lost_user_id,
      reporter_name: row.lost_reporter_name,
      title: row.lost_title,
      category: row.lost_category,
      description: row.lost_description,
      photo_url: row.lost_photo_url,
      lost_date: row.lost_date,
      lost_time: row.lost_time,
      location_name: row.lost_location_name,
      latitude: row.lost_latitude,
      longitude: row.lost_longitude,
      status: row.lost_status,
    },
    found_item: {
      id: row.found_item_id,
      user_id: row.found_user_id,
      reporter_name: row.found_reporter_name,
      title: row.found_title,
      category: row.found_category,
      description: row.found_description,
      photo_url: row.found_photo_url,
      found_date: row.found_date,
      found_time: row.found_time,
      location_name: row.found_location_name,
      latitude: row.found_latitude,
      longitude: row.found_longitude,
      custody_note: row.found_custody_note,
      status: row.found_status,
    },
  };
}

router.get('/ai-status', (_req, res) => {
  res.json(getActiveAIMode());
});

router.get('/matches', optionalAuth, (req, res) => {
  const { scope = 'mine', minConfidence = 0 } = req.query;

  let sql = `
    SELECT m.*,
      l.user_id AS lost_user_id, l.title AS lost_title, l.category AS lost_category,
      l.description AS lost_description, l.photo_url AS lost_photo_url,
      l.lost_date, l.lost_time, l.location_name AS lost_location_name,
      l.latitude AS lost_latitude, l.longitude AS lost_longitude, l.status AS lost_status,
      ul.name AS lost_reporter_name,
      f.user_id AS found_user_id, f.title AS found_title, f.category AS found_category,
      f.description AS found_description, f.photo_url AS found_photo_url,
      f.found_date, f.found_time, f.location_name AS found_location_name,
      f.latitude AS found_latitude, f.longitude AS found_longitude,
      f.custody_note AS found_custody_note, f.status AS found_status,
      uf.name AS found_reporter_name,
      (SELECT id FROM ownership_claims c WHERE c.match_id = m.id ORDER BY c.id DESC LIMIT 1) AS claim_id,
      (SELECT status FROM ownership_claims c WHERE c.match_id = m.id ORDER BY c.id DESC LIMIT 1) AS claim_status
    FROM potential_matches m
    JOIN lost_items l ON l.id = m.lost_item_id
    JOIN users ul ON ul.id = l.user_id
    JOIN found_items f ON f.id = m.found_item_id
    JOIN users uf ON uf.id = f.user_id
    WHERE m.overall_confidence >= ?
  `;
  const params = [Number(minConfidence) || 0];

  if (scope === 'mine' && req.user && req.user.role !== 'admin') {
    sql += ' AND (l.user_id = ? OR f.user_id = ?)';
    params.push(req.user.id, req.user.id);
  }

  sql += ' ORDER BY m.overall_confidence DESC, m.created_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({
    aiStatus: getActiveAIMode(),
    matches: rows.map((r) => hydrateMatch(r, req.user)),
  });
});

router.post('/matches/recompute', requireAuth, (req, res) => {
  const lostItems = db.prepare(`SELECT * FROM lost_items WHERE status != 'Successfully Recovered'`).all();
  const foundItems = db.prepare(`SELECT * FROM found_items WHERE status != 'Successfully Recovered'`).all();
  let updated = 0;

  for (const l of lostItems) {
    for (const f of foundItems) {
      const result = scoreLostFoundPair(l, f);
      if (result.overall_confidence >= 38) {
        db.prepare(
          `INSERT INTO potential_matches (
             lost_item_id, found_item_id, image_score, description_score, category_score,
             time_score, location_score, distance_km, overall_confidence, ai_mode,
             ai_explanation, visual_comparison_json, status
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review')
           ON CONFLICT(lost_item_id, found_item_id) DO UPDATE SET
             image_score = excluded.image_score,
             description_score = excluded.description_score,
             category_score = excluded.category_score,
             time_score = excluded.time_score,
             location_score = excluded.location_score,
             distance_km = excluded.distance_km,
             overall_confidence = excluded.overall_confidence,
             ai_mode = excluded.ai_mode,
             ai_explanation = excluded.ai_explanation,
             visual_comparison_json = excluded.visual_comparison_json,
             updated_at = datetime('now')`
        ).run(
          l.id,
          f.id,
          result.image_score,
          result.description_score,
          result.category_score,
          result.time_score,
          result.location_score,
          result.distance_km,
          result.overall_confidence,
          result.ai_mode,
          result.ai_explanation,
          result.visual_comparison_json
        );
        updated += 1;
      }
    }
  }
  res.json({ message: 'AI Matching Engine re-scan completed.', matchesEvaluated: updated });
});

router.patch('/matches/:id/dismiss', requireAuth, (req, res) => {
  const match = db
    .prepare(
      `SELECT m.*, l.user_id AS lost_user_id, f.user_id AS found_user_id
       FROM potential_matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE m.id = ?`
    )
    .get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });
  if (
    req.user.role !== 'admin' &&
    req.user.id !== match.lost_user_id &&
    req.user.id !== match.found_user_id
  ) {
    return res.status(403).json({ error: 'Not authorized' });
  }
  db.prepare(`UPDATE potential_matches SET status = 'dismissed', updated_at = datetime('now') WHERE id = ?`).run(match.id);
  res.json({ status: 'dismissed' });
});

// Ownership Claims & Verification
router.post('/claims', requireAuth, async (req, res) => {
  try {
    const { match_id } = req.body;
    if (!match_id) return res.status(400).json({ error: 'match_id is required' });

    const match = db
      .prepare(
        `SELECT m.*, l.user_id AS lost_user_id, f.user_id AS found_user_id
         FROM potential_matches m
         JOIN lost_items l ON l.id = m.lost_item_id
         JOIN found_items f ON f.id = m.found_item_id
         WHERE m.id = ?`
      )
      .get(match_id);

    if (!match) return res.status(404).json({ error: 'Match not found' });
    // Claimant is typically the lost item owner (or another logged-in user claiming found item)
    const claim = await initiateOwnershipVerification({
      matchId: Number(match_id),
      claimantId: req.user.id,
    });
    res.status(201).json({ claim });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/claims', requireAuth, (req, res) => {
  let sql = `
    SELECT c.*,
      l.title AS lost_title, l.photo_url AS lost_photo_url, l.unique_identifiers, l.contact_info AS lost_contact,
      l.location_name AS lost_location, l.lost_date,
      f.title AS found_title, f.photo_url AS found_photo_url, f.identifying_details, f.contact_info AS found_contact,
      f.location_name AS found_location, f.found_date, f.custody_note,
      uc.name AS claimant_name, uc.email AS claimant_email,
      uf.name AS finder_name, uf.email AS finder_email,
      m.overall_confidence
    FROM ownership_claims c
    JOIN lost_items l ON l.id = c.lost_item_id
    JOIN found_items f ON f.id = c.found_item_id
    JOIN potential_matches m ON m.id = c.match_id
    JOIN users uc ON uc.id = c.claimant_id
    JOIN users uf ON uf.id = c.finder_id
    WHERE 1=1
  `;
  const params = [];
  if (req.user.role !== 'admin') {
    sql += ' AND (c.claimant_id = ? OR c.finder_id = ?)';
    params.push(req.user.id, req.user.id);
  }
  sql += ' ORDER BY c.updated_at DESC';

  const rows = db.prepare(sql).all(...params);
  const claims = rows.map((r) => {
    const isAdmin = req.user.role === 'admin';
    const isFinder = req.user.id === r.finder_id;
    const isClaimant = req.user.id === r.claimant_id;
    const isVerified = r.status === 'verified';

    return {
      id: r.id,
      match_id: r.match_id,
      lost_item_id: r.lost_item_id,
      found_item_id: r.found_item_id,
      claimant_id: r.claimant_id,
      finder_id: r.finder_id,
      claimant_name: r.claimant_name,
      finder_name: r.finder_name,
      overall_confidence: r.overall_confidence,
      verification_questions: safeJson(r.verification_questions_json, []),
      claimant_answers: safeJson(r.claimant_answers_json, []),
      claimant_extra_details: r.claimant_extra_details,
      answer_match_score: r.answer_match_score,
      finder_confirmation: r.finder_confirmation,
      finder_notes: r.finder_notes,
      admin_approval: r.admin_approval,
      admin_notes: r.admin_notes,
      is_suspicious: Boolean(r.is_suspicious),
      suspicious_reason: r.suspicious_reason,
      dispute_status: r.dispute_status,
      status: r.status,
      created_at: r.created_at,
      updated_at: r.updated_at,
      viewer_role_in_claim: isAdmin ? 'admin' : isFinder ? 'finder' : 'claimant',
      lost_item: {
        id: r.lost_item_id,
        title: r.lost_title,
        photo_url: r.lost_photo_url,
        location_name: r.lost_location,
        lost_date: r.lost_date,
        // Never leak claimant's private unique_identifiers to finder before verified
        unique_identifiers: isClaimant || isAdmin || isVerified ? r.unique_identifiers : undefined,
        contact_info: isVerified || isClaimant || isAdmin ? r.lost_contact : undefined,
      },
      found_item: {
        id: r.found_item_id,
        title: r.found_title,
        photo_url: r.found_photo_url,
        location_name: r.found_location,
        found_date: r.found_date,
        custody_note: r.custody_note,
        // NEVER expose finder's private identifying_details to claimant before verification!
        identifying_details: isFinder || isAdmin || isVerified ? r.identifying_details : undefined,
        contact_info: isVerified || isFinder || isAdmin ? r.found_contact : undefined,
      },
    };
  });

  res.json({ claims });
});

router.post('/claims/:id/answers', requireAuth, async (req, res) => {
  try {
    const { answers, extraDetails = '' } = req.body;
    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ error: 'Please answer all verification questions.' });
    }
    const claim = await submitVerificationAnswers({
      claimId: Number(req.params.id),
      claimantId: req.user.id,
      answers,
      extraDetails,
    });
    res.json({ claim });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/claims/:id/decision', requireAuth, async (req, res) => {
  try {
    const { decision, notes = '' } = req.body;
    if (!['confirm', 'reject', 'dispute'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be confirm, reject, or dispute.' });
    }
    const claim = await processHumanVerificationDecision({
      claimId: Number(req.params.id),
      actorUser: req.user,
      decision,
      notes,
    });
    res.json({ claim });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Notifications
router.get('/notifications', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 80')
    .all(req.user.id);
  const unreadCount = rows.filter((r) => !r.is_read).length;
  res.json({ notifications: rows, unreadCount });
});

router.patch('/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    req.params.id,
    req.user.id
  );
  res.json({ ok: true });
});

router.patch('/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

// Recovery Tracking
router.get('/recovery', requireAuth, (req, res) => {
  let sql = `
    SELECT r.*,
      l.user_id AS lost_user_id, l.title AS lost_title, l.photo_url AS lost_photo_url,
      l.category AS lost_category, l.location_name AS lost_location, l.contact_info AS lost_contact,
      ul.name AS owner_name,
      f.user_id AS found_user_id, f.title AS found_title, f.photo_url AS found_photo_url,
      f.location_name AS found_location, f.custody_note, f.contact_info AS found_contact,
      uf.name AS finder_name
    FROM recovery_records r
    JOIN lost_items l ON l.id = r.lost_item_id
    JOIN users ul ON ul.id = l.user_id
    LEFT JOIN found_items f ON f.id = r.found_item_id
    LEFT JOIN users uf ON uf.id = f.user_id
    WHERE 1=1
  `;
  const params = [];
  if (req.user.role !== 'admin') {
    sql += ' AND (l.user_id = ? OR f.user_id = ?)';
    params.push(req.user.id, req.user.id);
  }
  sql += ' ORDER BY r.updated_at DESC';

  const rows = db.prepare(sql).all(...params);
  const records = rows.map((r) => {
    const canRevealContacts = ['Ownership Verified', 'Ready for Collection', 'Successfully Recovered'].includes(
      r.current_status
    );
    return {
      ...r,
      status_history: safeJson(r.status_history_json, []),
      lost_contact: canRevealContacts ? r.lost_contact : undefined,
      found_contact: canRevealContacts ? r.found_contact : undefined,
      handover_code: canRevealContacts ? r.handover_code : undefined,
    };
  });

  res.json({ statuses: RECOVERY_STATUSES, records });
});

router.patch('/recovery/:id', requireAuth, async (req, res) => {
  try {
    const record = db
      .prepare(
        `SELECT r.*, l.user_id AS lost_user_id, l.title AS lost_title, f.user_id AS found_user_id
         FROM recovery_records r
         JOIN lost_items l ON l.id = r.lost_item_id
         LEFT JOIN found_items f ON f.id = r.found_item_id
         WHERE r.id = ?`
      )
      .get(req.params.id);

    if (!record) return res.status(404).json({ error: 'Recovery record not found' });
    const isAuthorized =
      req.user.role === 'admin' ||
      req.user.id === record.lost_user_id ||
      req.user.id === record.found_user_id;
    if (!isAuthorized) return res.status(403).json({ error: 'Not authorized' });

    const {
      collection_method,
      collection_location,
      collection_time,
      new_status,
      handover_code_input,
      notes = '',
    } = req.body;

    if (collection_method || collection_location || collection_time) {
      db.prepare(
        `UPDATE recovery_records
         SET collection_method = COALESCE(?, collection_method),
             collection_location = COALESCE(?, collection_location),
             collection_time = COALESCE(?, collection_time),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(collection_method || null, collection_location || null, collection_time || null, record.id);
    }

    let updatedRecord = db.prepare('SELECT * FROM recovery_records WHERE id = ?').get(record.id);

    if (new_status && RECOVERY_STATUSES.includes(new_status)) {
      if (new_status === 'Successfully Recovered' && req.user.role !== 'admin') {
        if (handover_code_input && handover_code_input.trim() !== record.handover_code) {
          return res.status(400).json({ error: 'Handover verification code does not match.' });
        }
      }

      updatedRecord = updateRecoveryStage({
        lostItemId: record.lost_item_id,
        foundItemId: record.found_item_id,
        matchId: record.match_id,
        claimId: record.claim_id,
        newStatus: new_status,
        note: notes || `Updated by ${req.user.name}`,
      });

      const targetUsers = [record.lost_user_id, record.found_user_id].filter(Boolean);
      for (const uid of [...new Set(targetUsers)]) {
        await dispatchNotification({
          userId: uid,
          type: 'recovery_update',
          title: `Recovery Status: ${new_status}`,
          message: `"${record.lost_title}" moved to stage "${new_status}". ${collection_location ? `Meetup spot: ${collection_location}.` : ''}`,
          link: '/recovery',
        });
      }
    }

    res.json({ record: updatedRecord });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Agent Workflow Activity Feed
router.get('/agent-activities', optionalAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM agent_activities ORDER BY id DESC LIMIT 40')
    .all();
  res.json({ activities: rows });
});

// Public platform summary stats for Landing Page
router.get('/stats/public', (_req, res) => {
  const lostCount = db.prepare('SELECT COUNT(*) AS cnt FROM lost_items').get().cnt;
  const foundCount = db.prepare('SELECT COUNT(*) AS cnt FROM found_items').get().cnt;
  const matchesCount = db.prepare('SELECT COUNT(*) AS cnt FROM potential_matches').get().cnt;
  const recoveredCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM recovery_records WHERE current_status = 'Successfully Recovered'`)
    .get().cnt;

  res.json({
    lostCount,
    foundCount,
    matchesCount,
    recoveredCount,
    aiStatus: getActiveAIMode(),
  });
});

export default router;
