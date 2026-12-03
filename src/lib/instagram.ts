export interface InstagramPost {
  id: string
  caption: string
  mediaUrl?: string
  permalink: string
  timestamp: string
}

/**
 * Busca os posts mais recentes do Instagram do projeto.
 *
 * A chamada à API do Instagram é feita pela Cloudflare Pages Function em
 * `functions/api/instagram.ts`, que guarda o token como *secret* no servidor.
 * Assim, o token nunca aparece no JavaScript público.
 *
 * Retorna `null` quando o feed não está disponível (token não configurado ou
 * `npm run dev`, que não executa as Functions). Nesse caso, o site mostra os
 * cards de fallback.
 */
export async function fetchInstagramPosts(): Promise<InstagramPost[] | null> {
  const response = await fetch('/api/instagram', { headers: { Accept: 'application/json' } })
  if (response.status === 204) return null
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(`Feed do Instagram indisponível (status ${response.status})`)
  }
  const data = (await response.json()) as { posts?: InstagramPost[] }
  return data.posts && data.posts.length > 0 ? data.posts : null
}
