import fs from 'node:fs';
import path from 'node:path';
import { db, hashPassword } from './db.js';
import { runAgentForNewReport, updateRecoveryStage } from './services/agentWorkflow.js';

function ensureSeedSvg(filename, svgContent) {
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const filePath = path.join(uploadsDir, filename);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, svgContent, 'utf8');
  }
  return `/uploads/${filename}`;
}

export async function seedDatabaseIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount > 0) return;

  console.log('Seeding FindIt AI database with realistic initial reports...');

  const adminId = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, phone, role, user_type, location_city, bio)
       VALUES (?, ?, ?, ?, 'admin', 'admin', ?, ?)`
    )
    .run(
      'Elena Vance',
      'admin@findit.ai',
      hashPassword('Admin@1234'),
      '+1 (555) 010-9900',
      'San Francisco, CA',
      'Platform Safety & Verification Lead'
    ).lastInsertRowid;

  const mayaId = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, phone, role, user_type, location_city, bio)
       VALUES (?, ?, ?, ?, 'user', 'lost', ?, ?)`
    )
    .run(
      'Maya Patel',
      'maya@findit.ai',
      hashPassword('User@1234'),
      '+1 (555) 234-8812',
      'San Francisco, CA',
      'Graduate student commuting via BART & Central Library'
    ).lastInsertRowid;

  const liamId = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, phone, role, user_type, location_city, bio)
       VALUES (?, ?, ?, ?, 'user', 'found', ?, ?)`
    )
    .run(
      'Liam Carter',
      'liam@findit.ai',
      hashPassword('User@1234'),
      '+1 (555) 398-4421',
      'San Francisco, CA',
      'Community volunteer and cafe barista downtown'
    ).lastInsertRowid;

  const alexId = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, phone, role, user_type, location_city, bio)
       VALUES (?, ?, ?, ?, 'user', 'both', ?, ?)`
    )
    .run(
      'Alex Rivera',
      'alex@findit.ai',
      hashPassword('User@1234'),
      '+1 (555) 774-1903',
      'San Francisco, CA',
      'Cyclist and software designer'
    ).lastInsertRowid;

  // Create realistic SVG thumbnails on disk in /uploads
  const walletLostImg = ensureSeedSvg(
    'seed-wallet-lost.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#eef2f6"/>
      <rect x="75" y="70" width="250" height="160" rx="18" fill="#142d5a" stroke="#0f172a" stroke-width="4"/>
      <rect x="92" y="88" width="216" height="124" rx="10" fill="none" stroke="#3b82f6" stroke-dasharray="6 5" stroke-width="2"/>
      <rect x="240" y="132" width="85" height="38" rx="8" fill="#1e3a8a" stroke="#93c5fd" stroke-width="2"/>
      <circle cx="262" cy="151" r="7" fill="#d4af37"/>
      <text x="112" y="156" font-family="sans-serif" font-size="14" fill="#cbd5e1">NAVY LEATHER BIFOLD</text>
    </svg>`
  );

  const walletFoundImg = ensureSeedSvg(
    'seed-wallet-found.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#f1f5f9"/>
      <rect x="80" y="75" width="242" height="154" rx="16" fill="#163264" stroke="#0f2942" stroke-width="4"/>
      <rect x="96" y="92" width="210" height="120" rx="10" fill="none" stroke="#60a5fa" stroke-dasharray="5 5" stroke-width="2"/>
      <rect x="236" y="132" width="86" height="36" rx="8" fill="#1d4ed8" stroke="#bfdbfe" stroke-width="2"/>
      <circle cx="258" cy="150" r="6" fill="#e5b842"/>
      <text x="108" y="156" font-family="sans-serif" font-size="13" fill="#e2e8f0">DARK BLUE LEATHER</text>
    </svg>`
  );

  const earbudsLostImg = ensureSeedSvg(
    'seed-earbuds-lost.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#e2e8f0"/>
      <rect x="135" y="68" width="130" height="164" rx="34" fill="#ffffff" stroke="#94a3b8" stroke-width="4"/>
      <line x1="135" y1="128" x2="265" y2="128" stroke="#cbd5e1" stroke-width="3"/>
      <circle cx="200" cy="148" r="5" fill="#16a34a"/>
      <rect x="155" y="175" width="90" height="28" rx="6" fill="#f97316"/>
      <text x="165" y="194" font-family="sans-serif" font-size="12" fill="#ffffff" font-weight="bold">STICKER</text>
    </svg>`
  );

  const earbudsFoundImg = ensureSeedSvg(
    'seed-earbuds-found.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#eef2f6"/>
      <rect x="138" y="72" width="124" height="158" rx="32" fill="#f8fafc" stroke="#64748b" stroke-width="4"/>
      <line x1="138" y1="130" x2="262" y2="130" stroke="#94a3b8" stroke-width="3"/>
      <circle cx="200" cy="149" r="5" fill="#22c55e"/>
      <rect x="160" y="176" width="80" height="24" rx="6" fill="#fb923c"/>
    </svg>`
  );

  const keysLostImg = ensureSeedSvg(
    'seed-keys-lost.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#f8fafc"/>
      <circle cx="160" cy="120" r="36" fill="none" stroke="#64748b" stroke-width="8"/>
      <rect x="188" y="114" width="115" height="14" rx="4" fill="#94a3b8"/>
      <rect x="255" y="128" width="12" height="22" fill="#94a3b8"/>
      <rect x="278" y="128" width="12" height="16" fill="#94a3b8"/>
      <rect x="105" y="158" width="66" height="90" rx="12" fill="#0d9488"/>
      <text x="116" y="208" font-family="sans-serif" font-size="13" fill="#ffffff">TAG</text>
    </svg>`
  );

  const glassesFoundImg = ensureSeedSvg(
    'seed-glasses-found.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#f1f5f9"/>
      <circle cx="135" cy="150" r="46" fill="#1e293b" fill-opacity="0.15" stroke="#1e293b" stroke-width="8"/>
      <circle cx="265" cy="150" r="46" fill="#1e293b" fill-opacity="0.15" stroke="#1e293b" stroke-width="8"/>
      <path d="M181 145 Q200 132 219 145" fill="none" stroke="#1e293b" stroke-width="7"/>
    </svg>`
  );

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

  // Lost Item 1 (Maya): Navy Leather Wallet
  const lostWalletId = db
    .prepare(
      `INSERT INTO lost_items (
         user_id, title, category, description, photo_url, lost_date, lost_time,
         location_name, latitude, longitude, unique_identifiers, contact_info, reward_offered
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      mayaId,
      'Navy Blue Leather Bifold Wallet',
      'Wallets & Bags',
      'Slim navy blue leather bifold wallet with gold snap clasp and contrast stitching. Lost near the Civic Center BART entrance.',
      walletLostImg,
      yesterday,
      '17:45',
      'Civic Center Plaza & BART Station, San Francisco',
      37.7793,
      -122.4193,
      'Monogrammed initials M.P. embossed inside left flap; contains BayPass transit card and a folded coffee punch card.',
      'maya@findit.ai | +1 (555) 234-8812',
      '$25 appreciation'
    ).lastInsertRowid;

  // Lost Item 2 (Maya): Apple AirPods Pro Case with Orange Sticker
  const lostEarbudsId = db
    .prepare(
      `INSERT INTO lost_items (
         user_id, title, category, description, photo_url, lost_date, lost_time,
         location_name, latitude, longitude, unique_identifiers, contact_info
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      mayaId,
      'White Apple AirPods Pro Charging Case',
      'Electronics',
      'White wireless earbuds charging case with a small bright orange mountain sticker on the lower front.',
      earbudsLostImg,
      today,
      '09:20',
      'San Francisco Main Public Library - 3rd Floor Study Area',
      37.7791,
      -122.4158,
      'Serial ends in 7K9Q; right earbud has a tiny nick near the stem; Bluetooth name is "Maya Pods".',
      'maya@findit.ai'
    ).lastInsertRowid;

  // Lost Item 3 (Alex): Keys with Teal Tag
  const lostKeysId = db
    .prepare(
      `INSERT INTO lost_items (
         user_id, title, category, description, photo_url, lost_date, lost_time,
         location_name, latitude, longitude, unique_identifiers, contact_info
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      alexId,
      'Silver House Keys with Teal Silicone Tag',
      'Keys & Access Cards',
      'Set of 3 silver keys on a steel ring with a teal silicone AirTag holder and brass mailbox key.',
      keysLostImg,
      twoDaysAgo,
      '14:15',
      'Ferry Building Embarcadero Promenade, San Francisco',
      37.7955,
      -122.3937,
      'Small engraved tag reading "UNIT 4B" on brass key; teal holder has an orange dot painted on back.',
      'alex@findit.ai | +1 (555) 774-1903'
    ).lastInsertRowid;

  // Found Item 1 (Liam): Navy Leather Wallet
  const foundWalletId = db
    .prepare(
      `INSERT INTO found_items (
         user_id, title, category, description, photo_url, found_date, found_time,
         location_name, latitude, longitude, identifying_details, contact_info, custody_note
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      liamId,
      'Dark Navy Leather Wallet with Gold Button',
      'Wallets & Bags',
      'Found a navy blue leather bifold wallet on the bench outside Civic Center Plaza cafe with gold clasp.',
      walletFoundImg,
      yesterday,
      '18:30',
      'Civic Center Plaza Cafe Bench, San Francisco',
      37.7798,
      -122.4188,
      'Embossed initials M.P. inside flap; green BayPass transit card and local cafe stamp card inside.',
      'liam@findit.ai | +1 (555) 398-4421',
      'Held safely at Bluebird Cafe counter'
    ).lastInsertRowid;

  // Found Item 2 (Liam): White Earbuds Case
  const foundEarbudsId = db
    .prepare(
      `INSERT INTO found_items (
         user_id, title, category, description, photo_url, found_date, found_time,
         location_name, latitude, longitude, identifying_details, contact_info, custody_note
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      liamId,
      'White Wireless Earbuds Case with Orange Decal',
      'Electronics',
      'White Apple wireless charging case picked up near the Main Library study tables. Has an orange sticker.',
      earbudsFoundImg,
      today,
      '10:05',
      'Main Public Library Reading Room, San Francisco',
      37.7792,
      -122.4156,
      'Sticker shows mountain ridge; pairs as "Maya Pods"; serial ends with 7K9Q.',
      'liam@findit.ai',
      'Turned in to Library Security Desk #1'
    ).lastInsertRowid;

  // Found Item 3 (Alex): Matte Black Eyeglasses (unmatched sample)
  const foundGlassesId = db
    .prepare(
      `INSERT INTO found_items (
         user_id, title, category, description, photo_url, found_date, found_time,
         location_name, latitude, longitude, identifying_details, contact_info, custody_note
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      alexId,
      'Matte Black Round Prescription Glasses',
      'Eyewear & Accessories',
      'Round matte black frame eyeglasses left on a table outside Dolores Park.',
      glassesFoundImg,
      yesterday,
      '16:00',
      'Dolores Park Tennis Courts, San Francisco',
      37.7596,
      -122.4269,
      'Ray-Ban engraving on inner temple; slight scratch on left nose pad.',
      'alex@findit.ai',
      'With Finder'
    ).lastInsertRowid;

  // Run the AI Agent workflow across the seeded reports
  await runAgentForNewReport({ type: 'lost', itemId: lostWalletId });
  await runAgentForNewReport({ type: 'lost', itemId: lostEarbudsId });
  await runAgentForNewReport({ type: 'lost', itemId: lostKeysId });
  await runAgentForNewReport({ type: 'found', itemId: foundWalletId });
  await runAgentForNewReport({ type: 'found', itemId: foundEarbudsId });
  await runAgentForNewReport({ type: 'found', itemId: foundGlassesId });

  // Also seed one verified & recovered showcase record for Keys? Wait: let's keep Lost Keys as Searching for Match,
  // and create a completed historical recovery so Admin Dashboard & Recovery stats show 1 Successfully Recovered item!
  const recoveredLostId = db
    .prepare(
      `INSERT INTO lost_items (
         user_id, title, category, description, photo_url, lost_date, lost_time,
         location_name, latitude, longitude, unique_identifiers, contact_info, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Successfully Recovered')`
    )
    .run(
      alexId,
      'Silver Polarized Cycling Sunglasses',
      'Eyewear & Accessories',
      'Lightweight cycling sunglasses in charcoal hard case.',
      glassesFoundImg,
      twoDaysAgo,
      '08:00',
      'Golden Gate Park Panhandle Path',
      37.7726,
      -122.4425,
      'Blue polarized lens tint with "RIVERA" label inside case.',
      'alex@findit.ai'
    ).lastInsertRowid;

  const recoveredFoundId = db
    .prepare(
      `INSERT INTO found_items (
         user_id, title, category, description, photo_url, found_date, found_time,
         location_name, latitude, longitude, identifying_details, contact_info, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Successfully Recovered')`
    )
    .run(
      liamId,
      'Cycling Sunglasses in Charcoal Case',
      'Eyewear & Accessories',
      'Found cycling glasses inside hard case near Panhandle bike trail.',
      glassesFoundImg,
      twoDaysAgo,
      '09:10',
      'Panhandle Bike Path Bench',
      37.7725,
      -122.4419,
      'Blue tint lenses, name label RIVERA inside lid.',
      'liam@findit.ai'
    ).lastInsertRowid;

  updateRecoveryStage({
    lostItemId: recoveredLostId,
    foundItemId: recoveredFoundId,
    newStatus: 'Report Submitted',
    note: 'Report submitted by Alex Rivera.',
  });
  updateRecoveryStage({
    lostItemId: recoveredLostId,
    foundItemId: recoveredFoundId,
    newStatus: 'Potential Match Found',
    note: 'AI Match confidence 91.4%.',
  });
  updateRecoveryStage({
    lostItemId: recoveredLostId,
    foundItemId: recoveredFoundId,
    newStatus: 'Ownership Verified',
    note: 'Finder confirmed RIVERA label inside lid.',
  });
  updateRecoveryStage({
    lostItemId: recoveredLostId,
    foundItemId: recoveredFoundId,
    newStatus: 'Ready for Collection',
    note: 'Scheduled meetup at Panhandle Police Kiosk.',
  });
  updateRecoveryStage({
    lostItemId: recoveredLostId,
    foundItemId: recoveredFoundId,
    newStatus: 'Successfully Recovered',
    note: 'Handover code verified; item returned safely.',
  });

  console.log(`Seeded database successfully (Admin ID: ${adminId}).`);
}
