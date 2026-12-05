import type { APIRoute } from 'astro'
import { getCollection, getEntry } from 'astro:content'
import { socialLinks } from '../utils/socials.ts'

const month = (date: Date) => date.toISOString().slice(0, 7)

export const GET: APIRoute = async () => {
  const settings = (await getEntry('settings', 'index'))?.data
  const projects = (await getCollection('projects'))
    .filter((project) => project.data.show)
    .sort((a, b) => b.data.endDate.getTime() - a.data.endDate.getTime())

  const lines = [
    `# ${settings?.fullName} (${settings?.name})`,
    '',
    `> ${settings?.description}`,
    '',
    'Creative developer based in Paris, France. Trained at Gobelins, formerly at AKQA, now at Studio 9P. The site is a single page: a timeline of projects grouped by studio.',
    '',
    '## Projects',
    '',
    ...projects.map(({ data }) => {
      const name = data.link ? `[${data.title}](${data.link})` : data.title
      return `- ${name}: ${data.description} (${data.type}, ${data.enterprise}, ${month(data.startDate)} to ${month(data.endDate)})`
    }),
    '',
    '## Contact',
    '',
    ...socialLinks.map((href) => `- ${href}`),
    '',
  ]

  return new Response(lines.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8' } })
}
