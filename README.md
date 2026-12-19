# Blackraven Web

React (Vite) + Supabase.

- Customer storefront: `/#/` (shop, product pages, cart, checkout, orders, accounts)
- Store owner admin: `/#/admin` (products, orders, delivery fees), sign in at `/#/login`

## Setup
1. `cp .env.example .env` and fill in the values.
2. `npm install`
3. `npm run dev`

## Backend
- `supabase/migrations/0001...` and `0002...`: run in order in the Supabase SQL editor (0001 is in the earlier file).
- `supabase/functions/paystack-webhook/index.ts`: the Paystack payment confirmation function.

## Notes
- Never put the Supabase `service_role` key or the Paystack SECRET key in this project's front end.
- If esbuild fails on Termux, set `ESBUILD_BINARY_PATH` to the Termux esbuild (`pkg install esbuild`) or build with GitHub Actions.
- `.github/workflows/deploy.yml` publishes the site to GitHub Pages. Add the VITE_* values as repository secrets.
