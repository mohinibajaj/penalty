import { POST } from './app/api/room/route'

export default {
  async fetch(request: Request) {
    if (new URL(request.url).pathname !== '/api/room') {
      return new Response('Not found', { status: 404 })
    }
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } })
    }
    if (!request.headers.get('content-type')?.startsWith('application/json')) {
      return new Response('Expected JSON', { status: 415 })
    }
    return POST(request)
  },
} satisfies ExportedHandler<Cloudflare.Env>
