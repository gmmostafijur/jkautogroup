# JK Auto Group LLC Website

Multi-page site (Home, Services, Used Cars, Rentals, Before/After, Reviews,
Book Online, Get a Quote, Contact) with online booking, quote requests and a
password-protected admin panel. No build step, no dependencies: static site in
`public/` + Vercel serverless functions in `api/`.

## Data storage
All content/bookings live in one JSON document.
- **Production:** Supabase table `jk_site_data` (run `supabase-schema.sql` once
  in a **new** Supabase project — do not reuse the MRFolio project).
- **Local dev:** `data.local.json` (gitignored) when Supabase env vars are absent.

## Environment variables (set in Vercel project settings)
- `ADMIN_USERNAME` — admin login username
- `ADMIN_PASSWORD_HASH` — scrypt hash of the initial admin password
  (generate with `node -e "console.log(require('./lib/store').hashPassword('YOUR-PASSWORD'))"`)
- `ADMIN_SESSION_SECRET` — long random string
- `SUPABASE_URL` — new Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — service role key (server only, never public)

After first login the owner can change the password in Admin → Change Password;
the new hash is stored in the database and overrides the env hash.

## Deploy
1. Connect Vercel in Muse (connector) or import this folder at vercel.com/new.
2. Create a new Supabase project, run `supabase-schema.sql`, copy URL + service role key.
3. Add the env vars above in Vercel, then deploy.
4. Admin panel: `<site-url>/#admin` (also linked in the footer).

## Local test
`set -a; . ./.env.local; set +a; node dev-server.js` → http://localhost:4173
