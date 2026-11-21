# CycleWise

Menstrual-health platform: landing page, cycle dashboard, calendar, daily check-in, insights,
self-care, education, partner guide, AI guide, settings, daily check-in reminders, and an
interactive 3D Cycle Journey (Three.js, educational model).

## Build
`node build.mjs` concatenates `src/` into a single `index.html` (no dependencies to install).

## Backend (Supabase)
- Project: `mhpzqgqruntfpoclriox`. Schema + Row Level Security: `supabase/schema.sql` (already applied).
- The anon key in `src/data.js` is public by design; RLS restricts each user to their own rows.
- If the backend can't be reached, the site falls back to a local (browser-only) mode.
- Optional: Supabase dashboard → Authentication → turn email confirmation on/off as you prefer.

## Notes
- Reminders fire while the site is open (in-app banner + optional browser notification).
- The 3D model is a schematic teaching illustration; the 28-day timeline is an example, not a prediction.
