# Trip Planner (free stack)

React + Vite static app, with free Supabase for login, roles and data. Maps are Leaflet + OpenStreetMap.

## Access model: closed, admin-managed
There is **no public sign-up**. One admin account exists, and the admin adds everyone else in Admin -> Team members -> Add member (name, email, password, role). Share the password with them yourself; they can sign in immediately.

## Quick start (no setup)
`npm install && npm run dev`. With no `.env` the app runs in **local demo mode** (data in this browser only): the first screen asks you to create the administrator account, then sign-ups close.

## Real team setup (Supabase, free)
1. Create a project at https://supabase.com. SQL Editor -> run `supabase/schema.sql`.
2. Authentication -> Providers -> Email: turn **off** "Confirm email".
3. Authentication -> Users -> **Add user** -> create the admin (email + password, tick auto-confirm). The first user becomes the admin; afterwards the database rejects any sign-up that the admin did not pre-register.
4. Project Settings -> API: put the URL and anon key in `.env` (local) or GitHub repo Variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (hosted), then redeploy.
5. Sign in as the admin and add your team.

Limitation: the free, key-less setup cannot reset another user's password; remove and re-add the member instead.

## Roles
- **Admin**: approve/remove users, change roles, create/edit/delete master pages, edit any trip.
- **Team member**: create and edit own trips, view trips others share with the team.
- Enforced by Postgres row-level security in `schema.sql`, not just by the UI.

## Add-ons master
Admin -> Add-ons master: define extras with a fixed rate (Fixed per quantity, or Per person). In an itinerary, pick them on any activity; the activity total = base cost + add-ons, and the Budget page recalculates. Set the number of travelers in the trip header. Rates are saved on the activity when added; use **Refresh add-on rates** to re-price from the master.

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
