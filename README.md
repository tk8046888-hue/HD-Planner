# Bloom 2027 • HD Planner

A budget and life planner with a calendar, journal, savings goals, vision board and habit tracking.

Open `index.html` for the local planner, or build a PWA with Node.js 22.15+ and npm.

```sh
npm ci
npm run build:demo
npm run build:buyer
npm run build:online
```

Each command writes to its own folder in `dist/`. The buyer edition uses browser storage without login. Online requires a Supabase project, the migration in `schema.sql` and public configuration at build time.

Run `npm test` with Chrome installed. The tests use isolated data.

See the [deployment guide](DEPLOYMENT.md) for Vercel setup, authentication, offline use and release checks. See the [planner guide](Guide.txt) for local use and backups.
