import type { NextRequest } from 'next/server'

import { getBackendPath, proxyBackendRequest } from '@/lib/api/backend-proxy'
import { jsonResponse } from '@/lib/api/response'
import type { ApiMethod } from '@/lib/api/types'

type ApiRouteContext = {
  params: Promise<{
    path?: string[]
  }>
}

async function handleApiRequest(
  request: NextRequest,
  method: ApiMethod,
  context: ApiRouteContext,
) {
  const { path = [] } = await context.params
  const backendPath = getBackendPath(path.join('/'))

  if (backendPath) {
    return proxyBackendRequest(request, method, backendPath)
  }

  return jsonResponse({ success: false, status: 400,
    error: { code: 'INVALID_API_PATH', message: 'The API path is invalid.' } })
}

export function GET(request: NextRequest, context: ApiRouteContext) {
  return handleApiRequest(request, 'GET', context)
}

export function POST(request: NextRequest, context: ApiRouteContext) {
  return handleApiRequest(request, 'POST', context)
}

export function PUT(request: NextRequest, context: ApiRouteContext) {
  return handleApiRequest(request, 'PUT', context)
}

export function PATCH(request: NextRequest, context: ApiRouteContext) {
  return handleApiRequest(request, 'PATCH', context)
}

export function DELETE(request: NextRequest, context: ApiRouteContext) {
  return handleApiRequest(request, 'DELETE', context)
}

export function HEAD(request: NextRequest, context: ApiRouteContext) {
  return handleApiRequest(request, 'HEAD', context)
}

export function OPTIONS(request: NextRequest, context: ApiRouteContext) {
  return handleApiRequest(request, 'OPTIONS', context)
}
