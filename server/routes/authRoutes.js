import express from 'express';
import crypto from 'node:crypto';
import { db, hashPassword, verifyPassword } from '../db.js';
import { requireAuth, sanitizeUser, signToken } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', (req, res) => {
  try {
    const { name, email, password, phone = '', user_type = 'both', location_city = '' } = req.body;
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = hashPassword(password);
    const info = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, phone, role, user_type, location_city)
         VALUES (?, ?, ?, ?, 'user', ?, ?)`
      )
      .run(name.trim(), cleanEmail, passwordHash, phone.trim(), user_type, location_city.trim());

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    const token = signToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account has been suspended by an administrator.' });
    }
    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req, res) => {
  try {
    const { name, phone = '', location_city = '', bio = '', user_type = 'both' } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Name is required.' });
    }
    db.prepare(
      `UPDATE users SET name = ?, phone = ?, location_city = ?, bio = ?, user_type = ? WHERE id = ?`
    ).run(name.trim(), phone.trim(), location_city.trim(), bio.trim(), user_type, req.user.id);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/forgot-password', (req, res) => {
  try {
    const { email } = req.body;
    if (!email?.trim()) {
      return res.status(400).json({ error: 'Please provide your registered email.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
    if (!user) {
      // Avoid enumerating users in production while providing clear message
      return res.json({
        message: 'If an account matches that email, a password reset code has been generated.',
      });
    }
    const token = crypto.randomInt(100000, 999999).toString();
    const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare('UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?').run(
      token,
      expires,
      user.id
    );

    return res.json({
      message: 'Password reset code generated (valid for 30 minutes).',
      demoResetCode: process.env.SMTP_HOST ? undefined : token,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/reset-password', (req, res) => {
  try {
    const { email, resetCode, newPassword } = req.body;
    if (!email?.trim() || !resetCode?.trim() || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Email, reset code, and new password (min 6 chars) are required.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
    if (
      !user ||
      user.reset_token !== resetCode.trim() ||
      !user.reset_token_expires ||
      new Date(user.reset_token_expires) < new Date()
    ) {
      return res.status(400).json({ error: 'Invalid or expired password reset code.' });
    }
    const newHash = hashPassword(newPassword);
    db.prepare(
      'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?'
    ).run(newHash, user.id);

    return res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
