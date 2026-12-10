import nodemailer from 'nodemailer';
import { db } from '../db.js';

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    return cachedTransporter;
  }
  return null;
}

export async function dispatchNotification({ userId, type, title, message, link = '/notifications', sendEmail = true }) {
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(userId);
  if (!user) return null;

  let emailSent = 0;
  let emailPreview = '';

  if (sendEmail && user.email) {
    const transporter = getTransporter();
    const subject = `[FindIt AI] ${title}`;
    const bodyText = `Hello ${user.name},\n\n${message}\n\nOpen FindIt AI to review: ${process.env.CLIENT_URL || 'http://localhost:5173'}${link}\n\n— FindIt AI Smart Recovery Agent`;

    if (transporter) {
      try {
        await transporter.sendMail({
          from: process.env.SMTP_FROM || 'FindIt AI <noreply@findit.ai>',
          to: user.email,
          subject,
          text: bodyText,
        });
        emailSent = 1;
        emailPreview = `Sent via SMTP to ${user.email}`;
      } catch (err) {
        emailPreview = `SMTP delivery failed (${err.message}); stored in-app.`;
      }
    } else {
      emailPreview = `Simulated Email Outbox -> To: ${user.email} | Subject: ${subject}`;
    }
  }

  const info = db
    .prepare(
      `INSERT INTO notifications (user_id, type, title, message, link, email_sent, email_preview)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, type, title, message, link, emailSent, emailPreview);

  return db.prepare('SELECT * FROM notifications WHERE id = ?').get(info.lastInsertRowid);
}
