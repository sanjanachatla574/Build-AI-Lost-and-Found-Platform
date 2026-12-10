import crypto from 'node:crypto';
import { db, RECOVERY_STATUSES } from '../db.js';
import {
  analyzeItemFeatures,
  evaluateClaimAnswers,
  generateVerificationQuestions,
  getActiveAIMode,
  scoreLostFoundPair,
} from './aiEngine.js';
import { dispatchNotification } from './emailService.js';

function logAgentStep({ entityType, entityId, stepNumber, stepName, actionSummary, requiresHumanApproval = false, status = 'completed' }) {
  const aiStatus = getActiveAIMode();
  db.prepare(
    `INSERT INTO agent_activities (entity_type, entity_id, step_number, step_name, action_summary, ai_mode, requires_human_approval, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entityType,
    entityId,
    stepNumber,
    stepName,
    actionSummary,
    aiStatus.mode,
    requiresHumanApproval ? 1 : 0,
    status
  );
}

export function updateRecoveryStage({ lostItemId, foundItemId = null, matchId = null, claimId = null, newStatus, note = '' }) {
  if (!RECOVERY_STATUSES.includes(newStatus)) {
    throw new Error(`Invalid recovery status: ${newStatus}`);
  }

  db.prepare(`UPDATE lost_items SET status = ? WHERE id = ?`).run(newStatus, lostItemId);
  if (foundItemId) {
    db.prepare(`UPDATE found_items SET status = ? WHERE id = ?`).run(newStatus, foundItemId);
  }

  let record = db.prepare('SELECT * FROM recovery_records WHERE lost_item_id = ?').get(lostItemId);
  const historyEntry = {
    status: newStatus,
    note: note || `Status updated to ${newStatus}`,
    timestamp: new Date().toISOString(),
  };

  if (!record) {
    const handoverCode = crypto.randomInt(100000, 999999).toString();
    const info = db
      .prepare(
        `INSERT INTO recovery_records (lost_item_id, found_item_id, match_id, claim_id, current_status, status_history_json, handover_code, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        lostItemId,
        foundItemId,
        matchId,
        claimId,
        newStatus,
        JSON.stringify([historyEntry]),
        handoverCode,
        note
      );
    record = db.prepare('SELECT * FROM recovery_records WHERE id = ?').get(info.lastInsertRowid);
  } else {
    let history = [];
    try {
      history = JSON.parse(record.status_history_json || '[]');
    } catch {
      history = [];
    }
    history.push(historyEntry);
    db.prepare(
      `UPDATE recovery_records
       SET found_item_id = COALESCE(?, found_item_id),
           match_id = COALESCE(?, match_id),
           claim_id = COALESCE(?, claim_id),
           current_status = ?,
           status_history_json = ?,
           notes = CASE WHEN ? != '' THEN ? ELSE notes END,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(foundItemId, matchId, claimId, newStatus, JSON.stringify(history), note, note, record.id);
    record = db.prepare('SELECT * FROM recovery_records WHERE id = ?').get(record.id);
  }

  return record;
}

export async function runAgentForNewReport({ type, itemId }) {
  const isLost = type === 'lost';
  const table = isLost ? 'lost_items' : 'found_items';
  const item = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(itemId);
  if (!item) return { matches: [] };

  // Step 1: Monitor new report
  logAgentStep({
    entityType: type,
    entityId: itemId,
    stepNumber: 1,
    stepName: 'Monitor New Report',
    actionSummary: `Detected new ${type} report "${item.title}" in ${item.category} near ${item.location_name}.`,
  });

  // Initial status -> Report Submitted -> Searching for Match
  if (isLost) {
    updateRecoveryStage({
      lostItemId: itemId,
      newStatus: 'Report Submitted',
      note: 'Lost item report received by FindIt AI Agent.',
    });
  }

  // Step 2: Analyze item information & photo
  const analysis = await analyzeItemFeatures({
    photoUrl: item.photo_url,
    title: item.title,
    category: item.category,
    description: item.description,
  });

  db.prepare(
    `UPDATE ${table} SET image_features_json = ?, embedding_json = ? WHERE id = ?`
  ).run(JSON.stringify(analysis.features), JSON.stringify(analysis.embedding), itemId);

  const updatedItem = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(itemId);

  logAgentStep({
    entityType: type,
    entityId: itemId,
    stepNumber: 2,
    stepName: 'Analyze Item & Photograph',
    actionSummary: `Extracted visual & semantic features (${analysis.aiMode}): ${analysis.features.visualSummary || 'Text profile generated.'}`,
  });

  // Step 5 check: Request additional information if sparse
  const needsMoreInfo =
    !updatedItem.photo_url ||
    (updatedItem.description || '').trim().length < 25 ||
    (isLost ? !updatedItem.unique_identifiers : !updatedItem.identifying_details);

  if (needsMoreInfo) {
    const missingParts = [];
    if (!updatedItem.photo_url) missingParts.push('a photograph');
    if ((updatedItem.description || '').trim().length < 25) missingParts.push('a more detailed description');
    if (isLost ? !updatedItem.unique_identifiers : !updatedItem.identifying_details) {
      missingParts.push('private identifying characteristics');
    }

    logAgentStep({
      entityType: type,
      entityId: itemId,
      stepNumber: 5,
      stepName: 'Request Additional Information',
      actionSummary: `Prompted reporter to add ${missingParts.join(', ')} to improve match accuracy.`,
    });

    await dispatchNotification({
      userId: updatedItem.user_id,
      type: 'agent_info_request',
      title: `Tip to improve matches for "${updatedItem.title}"`,
      message: `FindIt AI noticed your report is missing ${missingParts.join(' and ')}. Adding these details helps our matching engine and protects ownership verification.`,
      link: '/dashboard',
    });
  }

  // Step 3: Search opposite pool for potential matches
  if (isLost) {
    updateRecoveryStage({
      lostItemId: itemId,
      newStatus: 'Searching for Match',
      note: 'AI Agent scanning found item reports using multimodal similarity.',
    });
  } else {
    db.prepare(`UPDATE found_items SET status = 'Searching for Match' WHERE id = ?`).run(itemId);
  }

  const candidates = isLost
    ? db.prepare(`SELECT * FROM found_items WHERE status != 'Successfully Recovered'`).all()
    : db.prepare(`SELECT * FROM lost_items WHERE status != 'Successfully Recovered'`).all();

  logAgentStep({
    entityType: type,
    entityId: itemId,
    stepNumber: 3,
    stepName: 'Search Candidate Pool',
    actionSummary: `Scanning ${candidates.length} active ${isLost ? 'found' : 'lost'} reports for multimodal matches.`,
  });

  // Step 4: Rank matching candidates
  const scoredMatches = [];
  for (const candidate of candidates) {
    // Avoid matching a user with their own report unless same user testing? Actually warn or still score but don't auto-claim
    const lostObj = isLost ? updatedItem : candidate;
    const foundObj = isLost ? candidate : updatedItem;
    const result = scoreLostFoundPair(lostObj, foundObj);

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
        lostObj.id,
        foundObj.id,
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

      const savedMatch = db
        .prepare('SELECT * FROM potential_matches WHERE lost_item_id = ? AND found_item_id = ?')
        .get(lostObj.id, foundObj.id);
      scoredMatches.push({ match: savedMatch, lostObj, foundObj });
    }
  }

  scoredMatches.sort((a, b) => b.match.overall_confidence - a.match.overall_confidence);

  logAgentStep({
    entityType: type,
    entityId: itemId,
    stepNumber: 4,
    stepName: 'Rank Matching Candidates',
    actionSummary: scoredMatches.length
      ? `Identified ${scoredMatches.length} potential match(es). Top confidence: ${scoredMatches[0].match.overall_confidence}% (requires human verification).`
      : 'No strong matches found yet. Report remains under continuous agent monitoring.',
  });

  // Step 7: Notify relevant users for top matches (>= 52% confidence)
  for (const entry of scoredMatches.slice(0, 3)) {
    const { match, lostObj, foundObj } = entry;
    if (match.overall_confidence >= 50) {
      updateRecoveryStage({
        lostItemId: lostObj.id,
        foundItemId: foundObj.id,
        matchId: match.id,
        newStatus: 'Potential Match Found',
        note: `AI found a ${match.overall_confidence}% similarity candidate.`,
      });

      await dispatchNotification({
        userId: lostObj.user_id,
        type: 'potential_match',
        title: `Potential Match Found (${match.overall_confidence}% confidence)`,
        message: `FindIt AI detected a potential match for your lost "${lostObj.title}" near ${foundObj.location_name}. Review the comparison and start private ownership verification.`,
        link: `/matches?highlight=${match.id}`,
      });

      if (foundObj.user_id !== lostObj.user_id) {
        await dispatchNotification({
          userId: foundObj.user_id,
          type: 'potential_match',
          title: `Possible Owner Match for Found "${foundObj.title}"`,
          message: `A lost item report matches your found report with ${match.overall_confidence}% confidence. Private details remain protected until verification.`,
          link: `/matches?highlight=${match.id}`,
        });
      }

      logAgentStep({
        entityType: 'match',
        entityId: match.id,
        stepNumber: 7,
        stepName: 'Notify Users of Potential Match',
        actionSummary: `Notified lost-item owner and finder of ${match.overall_confidence}% match (#${match.id}).`,
      });
    }
  }

  return { matches: scoredMatches.map((m) => m.match) };
}

export async function initiateOwnershipVerification({ matchId, claimantId }) {
  const match = db.prepare('SELECT * FROM potential_matches WHERE id = ?').get(matchId);
  if (!match) throw new Error('Match not found');

  const lostItem = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(match.lost_item_id);
  const foundItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(match.found_item_id);
  if (!lostItem || !foundItem) throw new Error('Associated items not found');

  // Check if claim already exists for this match & claimant
  let existing = db
    .prepare('SELECT * FROM ownership_claims WHERE match_id = ? AND claimant_id = ?')
    .get(matchId, claimantId);
  if (existing) return existing;

  // Detect suspicious rapid claiming behavior (more than 3 active claims in 24h)
  const recentClaimsCount = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM ownership_claims
       WHERE claimant_id = ? AND created_at >= datetime('now', '-1 day')`
    )
    .get(claimantId).cnt;

  const isSuspiciousBurst = recentClaimsCount >= 4;
  const questions = generateVerificationQuestions(lostItem, foundItem);

  const info = db
    .prepare(
      `INSERT INTO ownership_claims (
         match_id, lost_item_id, found_item_id, claimant_id, finder_id,
         verification_questions_json, is_suspicious, suspicious_reason,
         admin_approval, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_answers')`
    )
    .run(
      matchId,
      lostItem.id,
      foundItem.id,
      claimantId,
      foundItem.user_id,
      JSON.stringify(questions),
      isSuspiciousBurst ? 1 : 0,
      isSuspiciousBurst ? 'High volume of claims submitted within 24 hours.' : '',
      isSuspiciousBurst ? 'pending' : 'not_required'
    );

  const claim = db.prepare('SELECT * FROM ownership_claims WHERE id = ?').get(info.lastInsertRowid);

  db.prepare(`UPDATE potential_matches SET status = 'verification_started', updated_at = datetime('now') WHERE id = ?`).run(matchId);

  updateRecoveryStage({
    lostItemId: lostItem.id,
    foundItemId: foundItem.id,
    matchId,
    claimId: claim.id,
    newStatus: 'Verification Pending',
    note: 'Private ownership verification initiated; awaiting claimant answers.',
  });

  // Step 6: Start ownership verification
  logAgentStep({
    entityType: 'claim',
    entityId: claim.id,
    stepNumber: 6,
    stepName: 'Start Ownership Verification',
    actionSummary: `Generated ${questions.length} private verification questions without exposing hidden item details.`,
    requiresHumanApproval: true,
    status: 'awaiting_human',
  });

  await dispatchNotification({
    userId: claimantId,
    type: 'verification_started',
    title: `Ownership Verification Started for "${foundItem.title}"`,
    message: 'Please answer the private verification questions to prove ownership. Sensitive details remain hidden.',
    link: `/verification?claimId=${claim.id}`,
  });

  return claim;
}

export async function submitVerificationAnswers({ claimId, claimantId, answers, extraDetails = '' }) {
  const claim = db.prepare('SELECT * FROM ownership_claims WHERE id = ?').get(claimId);
  if (!claim) throw new Error('Claim not found');
  if (claim.claimant_id !== claimantId) throw new Error('Unauthorized');

  const lostItem = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(claim.lost_item_id);
  const foundItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(claim.found_item_id);

  const evaluation = evaluateClaimAnswers(answers, foundItem, lostItem);
  const flaggedSuspicious = claim.is_suspicious || evaluation.suspicious;
  const suspiciousReason = [claim.suspicious_reason, evaluation.reason].filter(Boolean).join(' ');

  const nextStatus = flaggedSuspicious ? 'awaiting_admin' : 'awaiting_finder';
  const adminApproval = flaggedSuspicious ? 'pending' : claim.admin_approval;

  db.prepare(
    `UPDATE ownership_claims
     SET claimant_answers_json = ?,
         claimant_extra_details = ?,
         answer_match_score = ?,
         is_suspicious = ?,
         suspicious_reason = ?,
         admin_approval = ?,
         status = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    JSON.stringify(answers),
    extraDetails,
    evaluation.score,
    flaggedSuspicious ? 1 : 0,
    suspiciousReason,
    adminApproval,
    nextStatus,
    claimId
  );

  if (flaggedSuspicious) {
    logAgentStep({
      entityType: 'claim',
      entityId: claimId,
      stepNumber: 6,
      stepName: 'Flag Suspicious Claim for Admin Review',
      actionSummary: `Flagged claim #${claimId} (answer overlap ${evaluation.score}%): ${suspiciousReason} Requires admin approval.`,
      requiresHumanApproval: true,
      status: 'awaiting_human',
    });

    const admins = db.prepare(`SELECT id FROM users WHERE role = 'admin'`).all();
    for (const adm of admins) {
      await dispatchNotification({
        userId: adm.id,
        type: 'admin_alert',
        title: `Suspicious Ownership Claim Flagged (#${claimId})`,
        message: `AI flagged claim #${claimId} for "${foundItem.title}": ${suspiciousReason}`,
        link: '/admin',
      });
    }
  } else {
    logAgentStep({
      entityType: 'claim',
      entityId: claimId,
      stepNumber: 6,
      stepName: 'Forward Answers for Finder Approval',
      actionSummary: `Claimant answered verification questions (score ${evaluation.score}%). Awaiting original finder confirmation.`,
      requiresHumanApproval: true,
      status: 'awaiting_human',
    });

    await dispatchNotification({
      userId: claim.finder_id,
      type: 'verification_review',
      title: `Review Ownership Claim for "${foundItem.title}"`,
      message: 'A claimant submitted answers to your private verification questions. Please confirm or dispute their claim.',
      link: `/verification?claimId=${claimId}`,
    });
  }

  return db.prepare('SELECT * FROM ownership_claims WHERE id = ?').get(claimId);
}

export async function processHumanVerificationDecision({ claimId, actorUser, decision, notes = '' }) {
  const claim = db.prepare('SELECT * FROM ownership_claims WHERE id = ?').get(claimId);
  if (!claim) throw new Error('Claim not found');

  const isAdmin = actorUser.role === 'admin';
  const isFinder = claim.finder_id === actorUser.id;
  if (!isAdmin && !isFinder) {
    throw new Error('Only the original finder or an administrator can decide this claim.');
  }

  const lostItem = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(claim.lost_item_id);
  const foundItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(claim.found_item_id);

  if (decision === 'dispute') {
    db.prepare(
      `UPDATE ownership_claims
       SET dispute_status = 'disputed',
           admin_approval = 'pending',
           status = 'disputed',
           finder_notes = CASE WHEN ? != '' THEN ? ELSE finder_notes END,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(notes, notes, claimId);

    logAgentStep({
      entityType: 'claim',
      entityId: claimId,
      stepNumber: 6,
      stepName: 'Escalate Disputed Claim',
      actionSummary: `Claim #${claimId} disputed by ${isAdmin ? 'Admin' : 'Finder'}. Escalated for administrator resolution.`,
      requiresHumanApproval: true,
      status: 'awaiting_human',
    });

    const admins = db.prepare(`SELECT id FROM users WHERE role = 'admin'`).all();
    for (const adm of admins) {
      await dispatchNotification({
        userId: adm.id,
        type: 'dispute_alert',
        title: `Disputed Claim Escalated (#${claimId})`,
        message: `A dispute was raised on claim #${claimId} for "${foundItem.title}". Notes: ${notes || 'None provided.'}`,
        link: '/admin',
      });
    }
    return db.prepare('SELECT * FROM ownership_claims WHERE id = ?').get(claimId);
  }

  if (decision === 'reject') {
    db.prepare(
      `UPDATE ownership_claims
       SET finder_confirmation = CASE WHEN ? THEN 'rejected' ELSE finder_confirmation END,
           admin_approval = CASE WHEN ? THEN 'rejected' ELSE admin_approval END,
           finder_notes = CASE WHEN ? AND ? != '' THEN ? ELSE finder_notes END,
           admin_notes = CASE WHEN ? AND ? != '' THEN ? ELSE admin_notes END,
           dispute_status = CASE WHEN ? THEN 'resolved' ELSE dispute_status END,
           status = 'rejected',
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      isFinder ? 1 : 0,
      isAdmin ? 1 : 0,
      isFinder ? 1 : 0, notes, notes,
      isAdmin ? 1 : 0, notes, notes,
      isAdmin ? 1 : 0,
      claimId
    );

    await dispatchNotification({
      userId: claim.claimant_id,
      type: 'verification_rejected',
      title: `Ownership Claim Declined for "${foundItem.title}"`,
      message: `Your claim was not approved. ${notes ? `Reason: ${notes}` : 'You may contact support or submit a dispute if you believe this is an error.'}`,
      link: `/verification?claimId=${claimId}`,
    });

    return db.prepare('SELECT * FROM ownership_claims WHERE id = ?').get(claimId);
  }

  if (decision === 'confirm') {
    // If claim is suspicious or disputed and actor is NOT admin, require admin approval first
    if ((claim.is_suspicious || claim.dispute_status === 'disputed') && !isAdmin) {
      db.prepare(
        `UPDATE ownership_claims
         SET finder_confirmation = 'confirmed',
             finder_notes = ?,
             admin_approval = 'pending',
             status = 'awaiting_admin',
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(notes, claimId);

      await dispatchNotification({
        userId: claim.claimant_id,
        type: 'verification_update',
        title: `Finder Confirmed — Awaiting Admin Approval (#${claimId})`,
        message: 'The finder confirmed your details, and an administrator is completing final safety approval.',
        link: `/verification?claimId=${claimId}`,
      });

      return db.prepare('SELECT * FROM ownership_claims WHERE id = ?').get(claimId);
    }

    db.prepare(
      `UPDATE ownership_claims
       SET finder_confirmation = CASE WHEN ? OR finder_confirmation = 'pending' THEN 'confirmed' ELSE finder_confirmation END,
           admin_approval = CASE WHEN ? THEN 'approved' ELSE admin_approval END,
           finder_notes = CASE WHEN ? AND ? != '' THEN ? ELSE finder_notes END,
           admin_notes = CASE WHEN ? AND ? != '' THEN ? ELSE admin_notes END,
           dispute_status = CASE WHEN dispute_status = 'disputed' AND ? THEN 'resolved' ELSE dispute_status END,
           status = 'verified',
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      isFinder ? 1 : 0,
      isAdmin ? 1 : 0,
      isFinder ? 1 : 0, notes, notes,
      isAdmin ? 1 : 0, notes, notes,
      isAdmin ? 1 : 0,
      claimId
    );

    db.prepare(`UPDATE potential_matches SET status = 'verified', updated_at = datetime('now') WHERE id = ?`).run(
      claim.match_id
    );

    updateRecoveryStage({
      lostItemId: lostItem.id,
      foundItemId: foundItem.id,
      matchId: claim.match_id,
      claimId,
      newStatus: 'Ownership Verified',
      note: 'Human verification approved. Safe coordination unlocked.',
    });

    // Step 8 & 9: Coordinate communication & guide safe collection
    logAgentStep({
      entityType: 'claim',
      entityId: claimId,
      stepNumber: 8,
      stepName: 'Coordinate Verified Communication',
      actionSummary: `Unlocked verified contact coordination and generated 6-digit handover code for claim #${claimId}.`,
      approvedBy: actorUser.id,
    });

    logAgentStep({
      entityType: 'recovery',
      entityId: lostItem.id,
      stepNumber: 9,
      stepName: 'Guide Safe Item Collection',
      actionSummary: `Provided public safe-meetup checklist and verification code for "${lostItem.title}".`,
    });

    await dispatchNotification({
      userId: claim.claimant_id,
      type: 'ownership_verified',
      title: `Ownership Verified! Ready to Coordinate Pickup`,
      message: `Your ownership of "${foundItem.title}" is verified. Visit Recovery Tracking to schedule a safe public collection using your handover code.`,
      link: '/recovery',
    });

    await dispatchNotification({
      userId: claim.finder_id,
      type: 'ownership_verified',
      title: `Claimant Verified for "${foundItem.title}"`,
      message: 'Ownership has been verified. Coordinate a safe public meetup or campus/police lost & found drop-off in Recovery Tracking.',
      link: '/recovery',
    });

    return db.prepare('SELECT * FROM ownership_claims WHERE id = ?').get(claimId);
  }

  throw new Error('Invalid decision');
}
