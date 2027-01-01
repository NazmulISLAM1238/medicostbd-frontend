# MediCostBD

Healthcare cost planning, doctor appointment booking, hospital price comparison,
and online pharmacy for Bangladesh — React 19 + Vite + Tailwind CSS 4 frontend,
with a standalone Express backend in `../backend`.

## Run locally

Prerequisite: Node.js 20+.

1. Install dependencies:
   `npm install`
2. Start the standalone API from `../backend` on port `8000`.
3. Run the UI server:
   `npm run dev`

The UI forwards `/api` requests to `API_SERVER_URL` (default
`http://127.0.0.1:8000`). Configure database settings in `../backend/.env`
using `../backend/.env.example`.

User login uses a server-managed HttpOnly session cookie. Keep the UI and API
on the same site, and use HTTPS in production. The API currently keeps sessions
in process memory, so production should use a single backend instance until a
shared session store is configured.

For local demonstrations, set `DEMO_CUSTOMER_PHONE` and
`DEMO_CUSTOMER_PASSWORD` in `backend/.env`. Sign in with
`DEMO_CUSTOMER_ID` (defaults to `DEMO-CUSTOMER`) instead of the phone number.
The backend provisions one customer account at startup; leave the phone and
password blank outside local/demo environments.

Online payments are initiated and validated by the backend (SSLCommerz or Sonali Payment Gateway);
configure merchant credentials and public callback origins in `backend/.env`.
Monthly medicine bundles can send SMS reorder reminders on a customer-selected
day when the backend Twilio SMS settings are configured. Rx medicine orders and
password reset remain unavailable pending licensed review.

## Verify and build

- `npm test` runs the existing security and utility tests.
- `npm run lint` type-checks the application and server.
- `npm run build` creates the production frontend in `dist/`.
- `NODE_ENV=production npm start` serves the production build and forwards API
  traffic to the standalone backend. Set `PORT` or `API_SERVER_URL` to override
  the defaults.

## Vercel deployment

`vercel.json` rewrites `/api/*` requests to
`https://medicostbd-backend.vercel.app/api/*`, keeping API requests same-origin
for session cookies. No `VITE_API_BASE_URL` setting is needed. Confirm
`https://medicostbd-backend.vercel.app/api/health` is healthy before testing
frontend API features.

## লাইভে যাওয়ার আগে — যেসব তথ্য/লিংক যোগ করবেন

কোড ইতিমধ্যেই "সম্পূর্ণ", শুধু নিচের TODO(launch) চিহ্নিত জায়গাগুলো
আপনার প্রতিষ্ঠানের আসল তথ্য দিয়ে বদলালেই হবে — খোঁজার উপায়:
`grep -rn "TODO(launch)" .` (node_modules বাদে)।

| জায়গা | কী বসাতে হবে |
|---|---|
| `backend/.env` — SSLCommerz | আপনার live `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` ও `SSLCOMMERZ_SANDBOX=false` (লোকাল .env-এ sandbox test creds আছে) |
| `backend/.env` — Sonali | `SONALI_SIMULATION` লাইন মুছে Sonali Bank IT (`itd@sonalibank.com.bd`) থেকে দেওয়া `SONALI_GATEWAY_BASE_URL` / `SONALI_MERCHANT_ID` / `SONALI_MERCHANT_PASSWORD` (+ ম্যানুয়াল অনুযায়ী `SONALI_INIT_PATH` / `SONALI_VERIFY_PATH`) |
| `backend/.env` — `PUBLIC_API_URL` / `PUBLIC_APP_URL` | আপনার আসল HTTPS ডোমেইন (payment callback-এর জন্য) |
| `backend/.env` — `CORS_ORIGIN` | আপনার আসল origin, যেমন `https://medicostbd.com` |
| `backend/.env` — `ADMIN_PASSWORD_HASH` | `npm run hash:admin -- 'your-strong-password'` |
| `src/components/layout/Footer.tsx` | `SOCIAL_LINKS` (Facebook/YouTube/LinkedIn পেজ), `CONTACT_MAIL`, `OFFICE_ADDRESS` |
| `src/components/layout/Footer.tsx` (নিচে) ও `src/components/receipt/ReceiptDocument.tsx` | RJSC/ট্রেড লাইসেন্স/BIN নম্বর |
| `index.html` | আসল PNG `apple-touch-icon` (180×180), `og:image` PNG, canonical URL |
| `public/robots.txt` / `public/sitemap.xml` | `www.medicostbd.com`-এর জায়গায় আপনার ডোমেইন |
| `public/manifest.webmanifest` | (আইকন/নাম ঠিকই আছে; ডোমেইন এলে বদলাতে চাইলে start_url মিলিয়ে দিন) |
| ব্র্যান্ড লোগো | `public/logo.svg`, `logo-mark.svg`, `logo-footer.svg`, `favicon.svg` — আপনার আসল লোগো হলে এই পাথগুলো রেখেই ফাইল বদলে দিন |
| পেমেন্ট লোগো | `public/brands/*.svg` — বর্তমান ফাইলগুলো নিজে হাতে আঁকা সাদা/সরল লোগো; অফিসিয়াল হাই-রেজ সম্পদ হলে কেবল ফাইল বদলে একই নাম রাখুন |
| `public/logo-footer.svg` / `Footer` | ফুটারের সাদা লোগো |
