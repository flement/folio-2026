import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { glob } from 'astro/loaders'

const projects = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: 'src/content/projects' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    medias: z.array(z.string()),
    link: z.url().optional(),
    enterprise: z.enum(['AKQA', '9p', 'Freelance', 'Gobelins', 'Résidence Principale', 'MMI']),
    type: z.enum(['Web', 'Installation', 'Game', 'Tool']).default('Web'),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    show: z.boolean().default(true),
  }),
})

const settings = defineCollection({
  loader: glob({ pattern: 'index.yaml', base: 'src/content/settings' }),
  schema: z.object({
    title: z.string(),
    name: z.string(),
    fullName: z.string(),
    description: z.string(),
  }),
})

export const collections = { projects, settings }
