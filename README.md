# PropLink — one shareable link for every property

A SaaS web app (installable on phones as an app) for real estate agents, brokers and developers.
Instead of sending 40 photos, 3 videos and 6 PDFs one by one on WhatsApp, the user chats with an
assistant on the home page, uploads everything once, and gets one professional listing page to share.

## What's inside

| Area | Details |
|---|---|
| **Chat agent (home page)** | ChatGPT-style assistant. Understands free text like *"Selling a 3 BHK in Whitefield, Bengaluru for 1.2 cr"* and only asks what's missing. Runs fully in the browser with its own parser (prices in lakh/crore/k, areas in sqft/sq yd/acre/guntha/cent, floors, dates, phones) — **no paid AI API keys**. Supports *back*, *skip*, *start over*, editing any answer from the summary, and keeps the draft if the page is closed. |
| **9 listing types** | Flat sale, flat rent, villa/house sale, house rent, plot/land, commercial sale, commercial lease, PG/co-living, new project launch — each with its own questions (`src/lib/listing/schema.ts`). |
| **Media** | Photos (auto-compressed, cover photo, room labels), walkthrough videos (streamed with range requests), floor plans, documents (PDF/Word/Excel, typed as brochure, sale deed, OC/CC…). |
| **Listing page `/p/<slug>`** | Photo mosaic + zoomable lightbox, price with ₹/sqft, key facts, full details, description, "things to know", amenities, videos, floor plans, documents (view/download), Google map, EMI calculator, call / WhatsApp / enquiry form, sticky contact bar on mobile, WhatsApp link preview (Open Graph). Private notes are never sent to the public page. |
| **Dashboard** | All listings with views and leads, share to WhatsApp, copy link, pause (sold/rented), delete; full editor for every field and file; leads table with call/WhatsApp buttons; profile. |
| **Subscription** | 3-day free trial on signup, then **₹349 / 30 days** via [upipay](https://github.com/robinsaharaya/upipay). When the trial ends, links pause and publishing/uploads are blocked until payment. |
| **App** | PWA: manifest, icons, offline page, install button. Works on Android and iPhone ("Add to Home Screen"). |

Built with Next.js 16, React 19, the Astryx design system (custom teal theme), Tailwind, Hairline (animated figure in the hero), SQLite (better-sqlite3).

## Payments (upipay)

`src/lib/billing.ts` picks the mode from env vars:

1. **UPI QR (zero setup, default)** — set `UPI_VPA`. The user scans a fixed-amount ₹349 QR (or taps GPay/PhonePe/Paytm on mobile), then enters the 12-digit UTR. An admin (emails in `ADMIN_EMAILS`) checks it against the bank statement at **/admin** and approves → 30 days added. upipay's own docs warn that raw QR payments can't be confirmed automatically, which is why this step exists.
2. **PhonePe Business** — set `PHONEPE_MERCHANT_ID` + `PHONEPE_SALT_KEY`. Checkout redirects to PhonePe; the signed webhook (`/api/billing/webhook`) and status API (`/api/billing/return`) activate the plan automatically.
3. **Paytm Business** — set `PAYTM_MERCHANT_ID` + `PAYTM_MERCHANT_KEY`.

Paying during the trial adds 30 days after the trial ends; renewing adds on top of the current period.

## Run it

```bash
npm install
cp .env.example .env.local   # fill in AUTH_SECRET, ADMIN_EMAILS, UPI_VPA
npm run dev                  # http://localhost:3000
```

Production:

```bash
npm run build && npm start
```

## Deploying

The database and uploaded files live in `DATA_DIR` (default `./data`), so host it on a server **with a persistent disk**:
a VPS (DigitalOcean, Hetzner, AWS Lightsail) with `npm start` behind nginx, or Railway/Render/Fly.io with a mounted volume.
Serverless hosts like Vercel would lose uploads between requests unless you move files to object storage (S3/R2) and the DB to Postgres.

Set `APP_BASE_URL` to your real domain so WhatsApp previews, QR codes and payment callbacks use it. Use HTTPS (required for the installable app).

## Project map

```
src/lib/listing/schema.ts   listing types and every question
src/lib/listing/parse.ts    offline language understanding
src/lib/listing/agent.ts    the conversation engine
src/lib/listing/format.ts   prices, titles, auto-description
src/lib/billing.ts          upipay integration
src/components/agent/       chat UI, review card, publish card
src/app/p/[slug]/           public listing page
src/app/dashboard/          dashboard + editor
src/app/billing, /admin     subscription + payment approval
public/sw.js                service worker (offline + caching)
```
