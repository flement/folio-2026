import type { APIRoute, GetStaticPaths } from 'astro'
import { getSocials } from '../../utils/socials.ts'

export const getStaticPaths: GetStaticPaths = async () => {
  const { files } = await getSocials()
  return [...files].map(([file, { type, bytes }]) => ({ params: { file }, props: { type, bytes } }))
}

export const GET: APIRoute = ({ props }) => new Response(props.bytes, { headers: { 'content-type': props.type } })
