/**
 * Cloudflare Pages Function: GET /api/instagram
 *
 * Proxy do feed do Instagram. O token fica guardado como *secret* no Cloudflare
 * (variável INSTAGRAM_ACCESS_TOKEN) e nunca chega ao navegador. A resposta é
 * guardada em cache na borda por 1 hora, para não estourar o limite da API.
 *
 * Sem o token configurado, responde 204 e o site mostra os cards de fallback.
 */

interface Env {
  INSTAGRAM_ACCESS_TOKEN?: string
}

interface PagesContext {
  request: Request
  env: Env
  waitUntil(promise: Promise<unknown>): void
}

interface GraphMedia {
  id: string
  caption?: string
  media_type?: string
  media_url?: string
  thumbnail_url?: string
  permalink: string
  timestamp: string
}

const GRAPH_API_VERSION = 'v21.0'
const GRAPH_FIELDS = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp'
const LIMIT = 8
const CACHE_SECONDS = 60 * 60

export const onRequestGet = async ({ request, env, waitUntil }: PagesContext): Promise<Response> => {
  const token = env.INSTAGRAM_ACCESS_TOKEN
  if (!token) {
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
  }

  const cache = (caches as unknown as { default: Cache }).default
  const cacheKey = new Request(new URL(request.url).origin + '/api/instagram', { method: 'GET' })

  const cached = await cache.match(cacheKey)
  if (cached) return cached

  const url =
    `https://graph.instagram.com/${GRAPH_API_VERSION}/me/media` +
    `?fields=${GRAPH_FIELDS}&limit=${LIMIT}&access_token=${encodeURIComponent(token)}`

  let upstream: Response
  try {
    upstream = await fetch(url)
  } catch {
    return json({ error: 'Instagram indisponível' }, 502, 'no-store')
  }

  if (!upstream.ok) {
    // Não repassa o corpo do erro (pode conter detalhes do token).
    return json({ error: `Instagram respondeu ${upstream.status}` }, 502, 'no-store')
  }

  const data = (await upstream.json()) as { data?: GraphMedia[] }
  const posts = (data.data ?? []).map((item) => ({
    id: item.id,
    caption: item.caption ?? '',
    // Para vídeos, media_url é o arquivo de vídeo; usamos a miniatura.
    mediaUrl: item.media_type === 'VIDEO' ? item.thumbnail_url : item.media_url,
    permalink: item.permalink,
    timestamp: item.timestamp,
  }))

  const response = json({ posts }, 200, `public, max-age=${CACHE_SECONDS}`)
  waitUntil(cache.put(cacheKey, response.clone()))
  return response
}

function json(body: unknown, status: number, cacheControl: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
    },
  })
}
