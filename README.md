# StudyOS — Evidence-Based Personal Learning Operating System

StudyOS treats knowledge acquisition as verifiable cognitive and behavioral evidence rather than manual checkboxes.

## Core Architecture

- **Backend (`server/`):** Node.js, Express, TypeScript, Mongoose (MongoDB), Argon2id, JWT + HttpOnly Rotating Refresh Cookies, Zod.
- **Frontend (`client/`):** React 19, Vite, TypeScript, Warm Modern Editorial UI, `oxlint`.

## Features Included

- **Mission Control (`/`)**: Daily recommended focus block, Plan-vs-Reality progress, Due Spaced Revisions, and 1-Year Trajectory summary.
- **Concept Lab (`/topics`)**: Subject/Topic CRUD, Core Intuition, editable Time/Space Complexity & Code Snippets, Personal Notes, and linked Mistakes.
- **Spaced Revision Engine (`/revisions`)**: Pluggable **2-4-7 Protocol**, **SM-2**, and **FSRS-v4** algorithms with civil-midnight IANA timezone alignment and 6-type Active Recall Diagnostics.
- **Adaptive Timetable (`/timetable`)**: Dynamic daily block allocator, Weekly Routine Template Editor, Missed Block triage, and 3-day Schedule Burnout Alert.
- **Mistake Vault (`/mistakes`)**: Auto-captured & manual root-cause mistake logs requiring 2 consecutive passed drills to resolve.
- **Backward Exam Planner (`/exams`)**: Feasibility Index ($\Phi$), syllabus weightage burn-down, 4-phase backward timeline, and mock logs.
- **Contest Hub (`/contests`)**: LeetCode/Codeforces/AtCoder ledger, rating delta stats, and Upsolving Queue integrated with Mistake Vault.
- **Applied Projects (`/projects`)**: Milestone/task tracking with automatic Topic `applicationScore` evidence cross-pollination.
- **Analytics & Settings (`/analytics`, `/settings`)**: Subject Health Breakdown, interactive 1-Year Trajectory sensitivity sliders, `Ctrl/Cmd + K` Command Palette, In-App Notification Center, and full JSON archive export.

## Local Setup

1. **Configure Environment:**
   Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` (see `phase_1c_mongodb_replica_set_readiness.md` for local single-node replica set instructions). Add `OPENAI_API_KEY` whenever ready for live LLM quiz generation (works offline with deterministic generator fallback when omitted).

2. **Install & Run Server:**
   ```powershell
   cd server
   npm install
   npm run dev
   ```

3. **Install & Run Client:**
   ```powershell
   cd client
   npm install
   npm run dev
   ```

## Automated Verification Suites

```powershell
cd server
npm run test:security   # Phase 1A P0 security hardening (19 tests)
npm run test:group1     # Phase 1C Group 1 hardening & transactions (104 tests)
npm run test:phase2     # Phase 2 engines, exam planner & schemas (10+ tests)
npm run build           # Server TypeScript compile check

cd ../client
npm run lint            # oxlint check
npm run build           # Client TypeScript + Vite production build
```
