import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { glob } from 'astro/loaders'

const projects = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: 'src/content/projects' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    medias: z.array(z.string()),
    enterprise: z.enum(['AKQA', '9p', 'Freelance', 'Gobelins']),
    type: z.enum(['Web', 'Installation', 'Game', 'Tool']).default('Web'),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
  }),
})

export const collections = { projects }
