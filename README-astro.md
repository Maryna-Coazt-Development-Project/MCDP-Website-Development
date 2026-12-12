# Astro migration

This branch introduces Astro as the build system for the official website.

## Commands

- `npm install` — install dependencies.
- `npm run dev` — start the local development server.
- `npm run check` — validate Astro and TypeScript diagnostics.
- `npm run build` — generate the static website in `dist/`.
- `npm run preview` — preview the production build.

## Migration approach

The homepage is the first Astro-rendered route. Existing secondary pages and the Coazt Defenze game are retained as static files under `public/` while they are migrated in subsequent steps. Shared styles, scripts, and profile assets are copied into `public/` so the existing experience remains available during the transition. The original homepage is retained as `/index-legacy.html` for comparison.

The production build is static and does not require a backend server.
