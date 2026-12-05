# folio

Astro 7 portfolio : a timeline of web, game, installation and tool projects, rendered from YAML content collections.

## Commands


| Command                   | Action                                   |
| :------------------------- | :---------------------------------------- |
| `bun install`             | Install dependencies                     |
| `bun run dev`             | Start the dev server at `localhost:4321` |
| `bun run build`           | Build the production site to `./dist/`   |
| `bun run preview`         | Preview the production build             |
| `bunx prettier --write .` | Format the repo                          |


Node `>=22.12.0` is required. Fonts are fetched from Fontsource at build time, so the build needs network access.

## Content

- Projects: `src/content/projects/*.yaml`, validated by `src/content.config.ts`.
- Project media: `src/assets/<project-slug>/medias/`, referenced as `medias/<file>`.
- Site settings: `src/content/settings/index.yaml`.
- Timeline: `src/pages/index.astro`; cards: `src/components/ProjectCard.astro`.
- Mini games: one file per game in `src/games/`, see [`src/games/README.md`](src/games/README.md).

## TODO

- [ ] medusa test project: `medusa-nuxt-docker-template` exists locally, but it is a template. Confirm whether to add it to the portfolio or just run it.