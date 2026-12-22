# Syncologic Marketing Site

[Syncologic](https://syncologic.com/) is still in active development, with a focus on open source. There’s no release date yet.

The site currently shows a short project update in [English](https://syncologic.com/) and [Brazilian Portuguese](https://syncologic.com/pt-br/). Former marketing URLs redirect to the update in the visitor’s language. The previous pages are preserved in [`src/previous-pages/`](./src/previous-pages/).

Waitlist signups are paused. The [privacy policy](https://syncologic.com/privacy/) still applies to data already collected. Existing subscribers can [request a personal unsubscribe link](https://syncologic.com/api/waitlist/unsubscribe/?lang=en) and confirm removal.

## Stack

- **[Astro](https://astro.build/)** — static-first site framework with content collections
- **[Tailwind CSS](https://tailwindcss.com/)** — utility-first styling, extended with the design tokens defined in [`DESIGN.md`](./DESIGN.md)
- **MDX** — archived use-case content and guides
- **[Supabase](https://supabase.com/)** — Postgres-backed waitlist storage
- **[Resend](https://resend.com/)** — unsubscribe emails
- **Vercel** — hosting (with `@astrojs/vercel` adapter), Vercel Analytics, and Upstash Redis for rate limiting
- **i18n** — English (default) and Brazilian Portuguese (`/pt-br/`)

## Local development

Use Node.js 22.12+ and npm 9.6.5+ to run the public pages locally.

```bash
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321/) or [localhost:4321/pt-br/](http://localhost:4321/pt-br/). Run `npm test`, `npm run lint` and `npm run build` to check the project.

### Testing unsubscribe locally

Only the database integration requires Docker. Check available disk space before starting the local Supabase stack with `npm run db:start`. If you don’t already have a `.env` file, copy `.env.example` to `.env` before starting the dev server.

Use test data and leave Redis and Resend credentials unset. In development, rate limits then use an in-memory store and emails are saved to `.local/dev-emails/*.html`. Stop Supabase with `npm run db:stop` when finished.

See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the full workflow and per-service commands.

## Project structure

```
src/
├── pages/                  # routes (English at root, Portuguese under /pt-br/)
├── previous-pages/         # former marketing routes, outside Astro’s public routes
├── content/                # MDX content collections for use-case pages and guides
├── components/             # project update, privacy policy, shared UI and archived sections
├── i18n/                   # UI string dictionaries
├── lib/                    # Supabase + Resend + rate-limit clients
└── styles/                 # global CSS and Tailwind entry
```

## Documentation

- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — setup, branch model, PR workflow
- [`DESIGN.md`](./DESIGN.md) — visual design system: colors, typography, components, layout principles
- [`AGENTS.md`](./AGENTS.md) — standing brief for AI agents working on this repo
- [`.agents/rules/`](./.agents/rules/) — architecture + engineering rules

## License

[MIT](./LICENSE) © 2026 Gabriel Café.

This MIT license applies ONLY to the contents of the `syncologic/marketing-site` repository (marketing pages, content, and the waitlist API). Other Syncologic repositories — including `server`, `runners`, and `clients` — are licensed separately under their own terms.

The **Syncologic** name, logo, and brand assets are not covered by this license and remain reserved. They may not be used to identify or promote any product, service, or fork without prior written permission. For brand-use requests, contact [hello@syncologic.com](mailto:hello@syncologic.com).
