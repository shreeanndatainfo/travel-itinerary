# Trip Planner (free stack)

React + Vite static app, with free Supabase for login, roles and data. Maps are Leaflet + OpenStreetMap.

## Quick start (no setup)
`npm install && npm run dev`, open the URL, and sign up. With no `.env`, the app runs in **local demo mode**: logins, roles and trips are stored in this browser only (same rules as the real backend). The first account is the Admin. Not suitable for a real team, since nothing is shared between devices.

## Real team setup (Supabase) (all free, no card)
1. Create a project at https://supabase.com (free plan).
2. SQL Editor -> paste and run `supabase/schema.sql`.
3. Authentication -> Providers -> Email. For quick testing, turn off "Confirm email".
4. Project Settings -> API: copy the Project URL and the `anon public` key into `.env` (see `.env.example`).
5. `npm install` then `npm run dev`.
6. **Sign up first: the first account becomes the Admin.** Later sign-ups are Team Members and stay
   inactive until an Admin approves them in Admin -> Team members.

## Roles
- **Admin**: approve/remove users, change roles, create/edit/delete master pages, edit any trip.
- **Team member**: create and edit own trips, view trips others share with the team.
- Enforced by Postgres row-level security in `schema.sql`, not just by the UI.

## Master pages
Layouts: cover, day planner, map, budget. Admins define masters (layout, accent, font, header/footer).
Each trip page picks a master and can override accent/header/footer; "Reset to master" clears overrides.

## Deploy free
Push to GitHub, then Cloudflare Pages (build `npm run build`, output `dist`) or GitHub Pages.
Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build environment variables.
The anon key is meant to be public; security comes from the RLS policies.

## Notes
- Supabase free projects pause after about a week of inactivity; restore from the dashboard.
- Nominatim (the 📍 button) is for light use, one lookup per click.
