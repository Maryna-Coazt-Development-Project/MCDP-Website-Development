# Maryna Coazt Development Project

Official website source for Maryna Coazt Development Project (MCDP), built with Astro and deployed to GitHub Pages.

## Technology

- Astro static site generation
- TypeScript for interactive modules
- CSS for shared and responsive styling
- GitHub Actions for build and deployment

## Repository structure

```text
.github/
  workflows/
    astro-build.yml
    link-checker.yml
  dependabot.yml
public/
  assets/
    profiles/
  coazt-defenze.html
  coazt-defenze.css
  coazt-defenze.js
  responsive.css
  script.js
  style.css
src/
  layouts/
    SiteLayout.astro
  pages/
    index.astro
    about.html.astro
    discord.html.astro
    github.html.astro
    history.html.astro
    settings.html.astro
  scripts/
    navigation.ts
  env.d.ts
astro.config.mjs
package.json
tsconfig.json
```

## Local development

Install dependencies and start the Astro development server:

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
npm run preview
```

## Deployment

Pushes to `main` trigger the GitHub Actions workflow in `.github/workflows/astro-build.yml`. The workflow builds the site and deploys the generated `dist/` directory to GitHub Pages.

## Static project content

Files in `public/` are copied directly into the generated site. This includes shared styles and scripts, profile images, and the standalone Coazt Defenze game.

## Repository

https://github.com/Maryna-Coazt-Development-Project/Maryna-Coazt-Portfolio

© Maryna Coazt Development Project.