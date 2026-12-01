# folio

Astro 7 portfolio for 9p: a timeline of web, game, installation and tool projects, rendered from YAML content collections.

## Commands

| Command                   | Action                                   |
| :------------------------ | :--------------------------------------- |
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

## TODO

- [x] kapout image: added the Behance environment still and three Behance videos.
- [ ] webmail media: the repo has no screenshots and the app needs a live IMAP mailbox to show the inbox. Send a screenshot or a demo account.
- [ ] medusa test project: `medusa-nuxt-docker-template` exists locally, but it is a template. Confirm whether to add it to the portfolio or just run it.
- [ ] flow map media: already present (one image, one demo video).
- [x] everest media order: images first, then videos.
- [x] carbonadi media order: images first, then videos.
- [ ] accent media: already present (one image, one video).
- [ ] cora media: already present (two images).
- [x] juicypulls media order: images first, then videos.
- [ ] crushboom improvement: specify what to improve (copy, layout, media or title).
- [ ] evaneos title and media: title now reads `evaneos - les îles d'hiver`; media already present.
- [ ] cosmo av media: already present (three images, one video).
- [x] stolen smile link: https://stolen-smile.vercel.app
- [x] carbonadi vodka link: https://www.carbonadivodka.com
- [x] cora zone link: https://cora.residenceprincipale.net (the deployed MVP; `corazona.ai` does not resolve yet).
- [x] filmkid link: https://filmkid.com
- [x] période décès link: https://periode-deces.vercel.app
- [x] remove kapout link.
- [ ] flip phone video: recorded a 720x1280 clip with simulated flips and replaced the static `2.mp4`.
- [x] dior video: added a 12s map and carousel capture. The demo deployment shows raw i18n keys, so the capture hides them; replace it when the final copy is live.
- [ ] vcp barometer context: description now names the bar and line charts, the chart wrapper and the barometer container.
- [ ] kurt videos: added the intro sequence and the first museum scene.
