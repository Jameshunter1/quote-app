# SiteProof

Offline-first phone app for GTA contractors to write on-site quotes, log mid-job change orders with photo proof, capture a customer signature, and share a PDF record — even with no cell signal.

Wedge: **Quote it on site, sign the change on the spot, and never lose money on an extra you can't prove.**

Currency defaults to Canadian dollars (`C$`) with optional Ontario HST (13%).

## What v1 includes

- Jobs with client name, phone, email, site address, notes, and job-site photos
- Local SQLite persistence and a sync outbox that uploads to Supabase when you are online and signed in
- Reusable price list, seeded with trade starter items
- Quote builder with quantity, unit price, optional HST, and a live running total
- Change orders with photos and a positive or negative price difference
- On-phone signature pad for quotes and change orders; signed records lock and store a content hash
- Save & Export for quotes and change orders: save a PDF, share it, export CSV/JSON, or copy a text summary
- Job timeline with the original quote, every change order, and the live running total
- AI quote draft from a voice note, photos, and notes, with a local fallback when offline or when no AI endpoint is configured

Out of scope for v1: scheduling, invoicing, payments, a desktop portal, Jobber/QuickBooks, and material ordering.

## Local setup

Requirements: Node.js 22.13+ and npm.

```bash
npm install
npx expo start
```

Then open the project in Expo Go, an Android emulator, an iOS simulator, or the web bundler:

```bash
npm run web
```

The app works immediately in **local mode**. You do not need Supabase credentials to create jobs, quotes, change orders, signatures, or PDFs.

On the phone, use the bottom tabs:

- **Jobs** — start a job, search existing jobs, and open the live running total
- **Proof** — signed quotes and change orders locked on this device
- **Prices** — keep reusable trade rates
- **Settings** — company details for PDFs, default HST, and optional cloud sync

Each job hub shows the next action first: build the quote, get a change signed, or save and export the quote. Export works offline and can save a PDF, share it, download CSV or JSON, or copy a text summary.

Useful checks:

```bash
npx tsc --noEmit
npm test
npx expo export --platform web
```

## Supabase configuration

1. Create a Supabase project.
2. In the SQL editor, run [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql), then [`supabase/migrations/002_quote_signatures.sql`](supabase/migrations/002_quote_signatures.sql). Those files create the tables, Row Level Security policies, locked-record triggers, and Storage buckets (`job-photos`, `signatures`, `pdf-records`).
3. Enable Email auth in Supabase Authentication.
4. Copy `.env.example` to `.env` and set:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

5. Restart Expo, open **Settings**, and sign in or create a sync account.
6. Optional AI drafts: deploy `supabase/functions/quote-draft` and set `EXPO_PUBLIC_AI_DRAFT_URL` to the function URL. If the phone is offline or the URL is empty, SiteProof builds an editable local draft instead.

Storage uploads use the signed-in user id as the first folder in the object path, matching the Storage policies in the migration.

## Sync status

The badge on Jobs and job screens shows:

- **Offline** — no usable network
- **Pending Sync** — online, signed in, and the outbox still has work
- **Synced** — online and the outbox is clear, or the app is in local mode after saving on device

Local saves never wait for the network. The outbox keeps mutations until Supabase accepts them.

## Project layout

- `src/app` — Expo Router screens
- `src/domain` — money, quote math, change-order locking, sync queue
- `src/db` — SQLite schema and repositories
- `src/services` — photos, PDF, Supabase sync, AI draft
- `supabase/migrations` — Postgres schema, RLS, Storage
- `tests` — quote math, signed-record immutability, offline queue
