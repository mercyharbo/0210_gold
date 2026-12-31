import { backendCookieHeader } from '@/lib/auth/backend-cookies'
import { retryDelay } from './error'
import { jsonResponse } from './response'
import type { ApiMethod } from './types'

const methodsWithBody = new Set<ApiMethod>(['POST', 'PUT', 'PATCH', 'DELETE'])

// Only these two historical frontend names differ from the FastAPI paths.
const legacyAliases = new Map([
  ['identity/me', 'auth/me'],
  ['identity/bootstrap', 'auth/bootstrap'],
])

export function getBackendPath(endpoint: string) {
  const segments = endpoint.split('/')

  // Validate URL structure, not business IDs or a list of permitted endpoints.
  if (segments.some((segment) => !segment || segment === '.' || segment === '..' ||
    /[\\%?#]/.test(segment) || Array.from(segment).some((character) =>
      character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127))) {
    return null
  }

  if (segments[0] === 'v1') {
    segments.shift()
  }
  if (!segments.length) {
    return null
  }

  const path = segments.join('/')
  const backendPath = legacyAliases.get(path) ?? path

  return `/v1/${backendPath.split('/').map(encodeURIComponent).join('/')}`
}

function unavailable(code: string, message: string) {
  return jsonResponse({ success: false, status: 503, error: { code, message } })
}

function googleFailure(request: Request, error: string) {
  return new Response(null, { status: 303, headers: {
    Location: new URL(`/login?error=${error}`, request.url).toString(),
    'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
  } })
}

export async function proxyBackendRequest(request: Request, method: ApiMethod, backendPath: string) {
  const callback = method === 'GET' && backendPath === '/v1/auth/google/callback'
  let backend: URL
  try {
    backend = new URL(process.env.BACKEND_URL ?? '')
    if (!['http:', 'https:'].includes(backend.protocol)) throw new Error('Invalid protocol')
  } catch {
    return callback ? googleFailure(request, 'service_unavailable') :
      unavailable('BACKEND_NOT_CONFIGURED', 'This service is temporarily unavailable. Please contact support.')
  }
  const incoming = new URL(request.url)
  const writes = methodsWithBody.has(method)
  if (writes && request.headers.get('origin') !== incoming.origin) {
    return jsonResponse({ success: false, status: 403,
      error: { code: 'INVALID_ORIGIN', message: 'Request origin is not allowed.' } })
  }
  // FastAPI decides which endpoints are public and validates every protected request.
  const headers = new Headers()
  for (const name of ['accept', 'content-type', 'origin', 'x-csrf-token', 'sec-fetch-site',
    'idempotency-key', 'x-bachs-signature-v2', 'x-bachs-signature', 'x-bachs-timestamp']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  const cookies = backendCookieHeader(request.headers.get('cookie'))
  if (cookies) headers.set('Cookie', cookies)
  // The browser-facing API uses backend cookies, never a browser or SDK bearer token.
  const target = new URL(backendPath, backend)
  target.search = incoming.search
  const configured = Number(process.env.BACKEND_PROXY_TIMEOUT_MS ?? 30000)
  const timeout = Number.isFinite(configured) ? Math.min(Math.max(configured, 1000), 30000) : 30000
  try {
    const body = writes ? await request.arrayBuffer() : undefined
    const upstream = await fetch(target, {
      method, headers, body: body?.byteLength ? body : undefined,
      cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(timeout),
    })
    if (callback && upstream.status !== 303) {
      await upstream.body?.cancel()
      return googleFailure(request, 'google_sign_in')
    }
    const responseHeaders = new Headers({ 'Cache-Control': 'private, no-store' })
    for (const name of ['content-type', 'location', 'referrer-policy']) {
      const value = upstream.headers.get(name)
      if (value) responseHeaders.set(name, value)
    }
    const retryAfter = retryDelay(upstream.status, upstream.headers.get('retry-after'))
    if (retryAfter) {
      responseHeaders.set('Retry-After', String(retryAfter))
    }
    for (const cookie of upstream.headers.getSetCookie()) responseHeaders.append('Set-Cookie', cookie)
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders })
  } catch {
    return callback ? googleFailure(request, 'service_unavailable') :
      unavailable('BACKEND_UNAVAILABLE', 'This service is temporarily unavailable. Please try again.')
  }
}
