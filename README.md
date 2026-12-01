# Galaxy Point POS — Standalone Mobile Web Demo

Lightweight, mobile-first React + Vite POS demo for scanning Galaxy Point member QR codes, viewing member info, and rewarding or redeeming points using fixed `client_id` and `client_secret`.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` on your machine (or use `--host` URL on your phone).

## Environment Variables

Configured in `.env.local` (for local dev with Vite `/api` proxy) and `.env.production` (for static builds):

- `VITE_API_BASE_URL` — Leave empty in local dev to use Vite's `/api` proxy, or set to `https://galaxy-point.publicvm.com` for static builds.
- `VITE_CLIENT_ID` — Fixed integration client ID.
- `VITE_CLIENT_SECRET` — Fixed integration client secret.
- `VITE_DEFAULT_BRANCH_NAME` — Default branch name shown on receipts.
- `VITE_POINTS_PER_UNIT_AMOUNT` — Auto-calculation ratio (default `100` = 1 pt per 100 amount).

## Mobile Camera Note

Browsers require `https://` (or `http://localhost`) for live camera access (`getUserMedia`). When testing over plain `http://` on local Wi-Fi, use the **From Image** button to scan a QR screenshot, or deploy `dist/` to any HTTPS static host (Vercel / Netlify / Cloudflare Pages).
