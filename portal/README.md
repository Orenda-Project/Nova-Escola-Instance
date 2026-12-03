# Teacher Portal (Phase 2)

This is the Rumi Teacher Portal — a web application where teachers can view their coaching history, reading assessment results, and manage their classroom data.

**This is a Phase 2 add-on.** The WhatsApp bot works fully without this portal. Deploy the bot first (Phase 1), then add the portal when ready.

## What It Does

- Teachers view their coaching feedback history
- Teachers see reading assessment results and student progress
- Teachers manage classroom settings
- School administrators view aggregate analytics

## Prerequisites

- Phase 1 (bot) fully deployed and running
- Same Supabase database as the bot
- Separate static hosting (Vercel, Netlify, or Railway)

## Setup

```bash
cd portal
npm install
npm run dev    # Development server
npm run build  # Production build
```

Deploy the `dist/` folder to any static hosting service, or copy it to `dashboard/portal-frontend/dist`
so the dashboard serves the portal next to its API. How teachers get a password (on WhatsApp or Rumi
Messenger) and the variables it needs: [docs/features/teacher-portal.md](../docs/features/teacher-portal.md).

### Build-time options

Set these in the environment of `npm run build` (Vite bakes them into the bundle):

| Variable | Effect |
|---|---|
| `VITE_FORCED_LANGUAGE` | Lock the portal to one language: `en`, `es`, `ur`, `ar` or `pt-BR`. No browser detection, a stale saved choice is ignored, the language switcher is hidden, and `index.html` ships with that `lang`, title and description. Unset: follows the browser, English by default. |
| `VITE_PORTAL_ONLY` | `true`: serve only the portal. `/` opens the teacher's login (or dashboard) on any hostname, and the marketing pages redirect to `/portal/login`. Unset: the marketing site is at `/` unless the host is a `portal.` subdomain. |

## Tech Stack

- React + TypeScript
- Vite (build tool)
- Supabase client SDK
- TailwindCSS

## License

Apache License 2.0 — See [LICENSE](../LICENSE).
