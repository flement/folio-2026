export type SocialCard = {
  name: string
  domain: string
  handle: string
  href: string
  title: string
  details: string
  image?: string
  shot?: string
}

// Previews are fetched at build time and served from /social/: iframes and hover-time screenshots load too slowly to show on hover.
const socials: (SocialCard & { load: () => Promise<Partial<SocialCard>> })[] = [
  {
    name: 'instagram',
    domain: 'instagram.com',
    handle: '@renou.clement',
    href: 'https://www.instagram.com/renou.clement/',
    title: 'Clement Renou',
    details: 'creative developer · paris',
    load: async () => {
      const { title, details, image } = await og('https://www.instagram.com/renou.clement/', 'instagram')
      return {
        image,
        title: title.split(' (@')[0],
        details: details
          .split(' - ')[0]
          .split(', ')
          .filter((part) => !part.startsWith('0 '))
          .join(' · '),
      }
    },
  },
  {
    name: 'behance',
    domain: 'behance.net',
    handle: 'clement-renou',
    href: 'https://www.behance.net/clement-renou',
    title: 'Clément Renou',
    details: 'creative developer · france',
    // Behance answers 403 to server fetches, so capture it through thum.io (free tier, only hit by builds).
    load: async () => ({
      shot: await download(
        'https://image.thum.io/get/noanimate/width/576/crop/700/allowJPG/https://www.behance.net/clement-renou',
        'behance',
      ),
    }),
  },
  {
    name: 'linkedin',
    domain: 'linkedin.com',
    handle: 'in/clement-renou',
    href: 'https://www.linkedin.com/in/clement-renou',
    title: 'Clément Renou',
    details: 'Studio9P · GOBELINS Paris · Paris',
    load: async () => {
      const { title, details, image } = await og('https://www.linkedin.com/in/clement-renou', 'linkedin')
      if (/sign up/i.test(title)) throw new Error('authwall')
      return {
        image,
        title: title.replace(' | LinkedIn', ''),
        details: details
          .split(' · ')
          .slice(0, 3)
          .map((part) => part.replace(/^(Expérience|Formation|Lieu)\s*:\s*/, ''))
          .join(' · '),
      }
    },
  },
]

export const socialLinks = socials.map(({ href }) => href)

const decode = (value = '') =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")

const meta = (html: string, key: string) => {
  const tag = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i'))?.[0]
  return decode(tag?.match(/content=["']([^"']*)["']/i)?.[1])
}

const files = new Map<string, { type: string; bytes: Uint8Array }>()

async function download(url: string, name: string) {
  if (!url) return undefined
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
  const type = response.headers.get('content-type') ?? ''
  // GIF is left out on purpose: thum.io serves an animated GIF placeholder while the capture is still rendering.
  const ext = type.match(/^image\/(jpeg|png|webp|avif)/)?.[1]
  if (!response.ok || !ext) return undefined
  files.set(`${name}.${ext}`, { type, bytes: new Uint8Array(await response.arrayBuffer()) })
  return `/social/${name}.${ext}`
}

async function og(url: string, name: string) {
  const response = await fetch(url, {
    headers: { 'user-agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' },
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok || response.url.includes('authwall')) throw new Error(`HTTP ${response.status}`)
  const html = await response.text()
  const title = meta(html, 'og:title')
  if (!title) throw new Error('no og:title')
  return { title, details: meta(html, 'og:description'), image: await download(meta(html, 'og:image'), name) }
}

let cards: Promise<SocialCard[]> | undefined

export async function getSocials() {
  cards ??= Promise.all(
    socials.map(async ({ load, ...card }) => {
      try {
        return { ...card, ...(await load()) }
      } catch (error) {
        console.warn(`[header] ${card.name} preview fell back to static text: ${error}`)
        return card
      }
    }),
  )
  return { cards: await cards, files }
}
