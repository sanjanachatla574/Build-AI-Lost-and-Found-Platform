# FindIt AI – Smart Lost & Found Platform

An intelligent, full-stack Lost & Found platform that connects people who have lost belongings with people who have found them using multimodal AI matching (vision analysis, description similarity, category matching, timestamp proximity, and Haversine GPS distance), private ownership verification, an autonomous 10-step AI Agentic Workflow with human-in-the-loop gates, 7-stage recovery tracking, notifications, and an Administrator governance dashboard.

## Features Implemented

### 1. User Roles & Authentication (`/auth`)
- Registration, Login, JWT session management, and Profile Management.
- Password recovery flow (`/api/auth/forgot-password` & `/api/auth/reset-password`).
- Role-based access control (`user` and `admin`).
- **One-click Demo Accounts** on the Sign-In page:
  - **Lost User:** `maya@findit.ai` / `User@1234`
  - **Found User:** `liam@findit.ai` / `User@1234`
  - **Administrator:** `admin@findit.ai` / `Admin@1234`

### 2. Lost & Found Reporting (`/report-lost`, `/report-found`)
- Image upload (`multer` -> `/uploads`) with instant preview and server-side visual feature extraction.
- Interactive Leaflet/OpenStreetMap `LocationPicker` with draggable GPS pin, landmark presets, and browser geolocation.
- Private identifying details (`unique_identifiers` & `identifying_details`) and contact info are **never exposed publicly** until ownership is verified.

### 3. AI-Powered Matching Engine (`/matches`)
- **Live AI Mode:** When `OPENAI_API_KEY` or `GEMINI_API_KEY` is configured in `.env`, uses Vision-Language models (`gpt-4o-mini` / `gemini-2.0-flash`) and text embeddings (`text-embedding-3-small` / `text-embedding-004`).
- **Demo Heuristic Mode (Default when keys are unset):** Clearly labeled in the UI. Computes real pixel color histograms (`pngjs` / `jpeg-js` / SVG color extraction), aspect ratio, brightness, TF-IDF + bigram description similarity, category alignment, time-decay score, and Haversine GPS distance (`km`) across actual database records.
- Includes explicit disclaimer: *"Similarity scores do not prove ownership."*

### 4. 10-Step AI Agentic Workflow & Ownership Verification (`/verification`)
- Monitors new reports, analyzes photos/text, scans & ranks candidates, alerts missing info, generates private verification questions, notifies users, flags suspicious claims (`answer_match_score` / rapid claim bursts), requires finder/admin human approval, unlocks verified coordination with a 6-digit handover code, and updates recovery stages.

### 5. Notifications (`/notifications`) & 7-Stage Recovery Tracking (`/recovery`)
- In-app notifications with unread badge + optional SMTP email delivery via Nodemailer (or simulated email outbox preview when SMTP is unset).
- 7 Recovery Stages:
  1. `Report Submitted`
  2. `Searching for Match`
  3. `Potential Match Found`
  4. `Verification Pending`
  5. `Ownership Verified`
  6. `Ready for Collection`
  7. `Successfully Recovered`

### 6. Administrator Dashboard (`/admin`)
- Manage registered users (suspend/activate, toggle admin role).
- Review suspicious claims & resolve disputes.
- Moderate and flag lost/found reports.
- View recovery lifecycle records and platform analytics.

## Database Schema (`server/db.js`)
Uses Node.js built-in `node:sqlite` (`data/findit.db`) with tables:
- `users`
- `lost_items`
- `found_items`
- `potential_matches`
- `ownership_claims`
- `notifications`
- `recovery_records`
- `agent_activities`

## Configuration (`.env`)
Copy `.env.example` to `.env` and optionally configure:
- `PORT=5000`
- `JWT_SECRET=...`
- `OPENAI_API_KEY=...` or `GEMINI_API_KEY=...` (optional; enables live VLM + embeddings)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (optional; enables live email alerts)

## Running Locally

```bash
# Install dependencies
npm install

# Run both Express backend (port 5000) and Vite React frontend (port 5173)
npm run dev
```

For production build:
```bash
npm run build
npm start
```
