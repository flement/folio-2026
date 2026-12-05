// @ts-check
import fs from 'node:fs/promises'

import { defineConfig, fontProviders } from 'astro/config'

import tailwindcss from '@tailwindcss/vite'

const PROJECTS_DIR = new URL('./src/content/projects/', import.meta.url)
const ENTERPRISES = ['AKQA', '9p', 'Freelance', 'Gobelins', 'Résidence Principale', 'MMI']
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

// Dev-only endpoint used by the timeline drag/resize editor. It rewrites the
// matching fields in the project YAML so edits are real content changes.
function timelineEditor() {
  return {
    name: 'timeline-editor',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__timeline-edit', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end()
          return
        }
        try {
          let body = ''
          for await (const chunk of req) body += chunk
          const { slug, startDate, endDate, enterprise } = JSON.parse(body)
          if (!/^[a-z0-9-]+$/.test(slug ?? '')) throw new Error('invalid slug')
          if (!MONTH.test(startDate ?? '') || !MONTH.test(endDate ?? '') || startDate > endDate)
            throw new Error('invalid dates')
          if (enterprise !== undefined && !ENTERPRISES.includes(enterprise)) throw new Error('invalid enterprise')
          const file = new URL(`${slug}.yaml`, PROJECTS_DIR)
          let yaml = await fs.readFile(file, 'utf8')
          yaml = yaml
            .replace(/^startDate:.*$/m, `startDate: ${startDate}`)
            .replace(/^endDate:.*$/m, `endDate: ${endDate}`)
          if (enterprise) yaml = yaml.replace(/^enterprise:.*$/m, `enterprise: ${enterprise}`)
          await fs.writeFile(file, yaml)
          res.statusCode = 204
          res.end()
        } catch (error) {
          res.statusCode = 400
          res.end(error instanceof Error ? error.message : String(error))
        }
      })
    },
  }
}

// https://astro.build/config
export default defineConfig({
  site: 'https://flement.residenceprincipale.net',
  vite: {
    plugins: [tailwindcss(), timelineEditor()],
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Space Grotesk',
      cssVariable: '--font-space-grotesk',
    },
  ],
})
