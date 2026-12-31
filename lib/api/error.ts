import type { ApiErrorDetail } from './types'

type ErrorPayload = {
  error?: string | ApiErrorDetail
  message?: string
}

export function retryDelay(status: number, header?: string | null) {
  if (status === 429 && header && /^[1-9]\d{0,8}$/.test(header)) {
    return Number(header)
  }
}

export class ApiError extends Error {
  readonly retryAt?: number
  readonly retryAfterSeconds?: number
  readonly status: number
  readonly code: string
  readonly fieldErrors?: Record<string, string[]>
  readonly payload?: unknown

  constructor(options: {
    message: string
    status: number
    retryAfter?: string | null
    code: string
    fieldErrors?: Record<string, string[]>
    payload?: unknown
  }) {
    super(options.message)
    this.name = 'ApiError'
    this.status = options.status
    this.retryAfterSeconds = retryDelay(options.status, options.retryAfter)
    if (this.retryAfterSeconds) {
      this.retryAt = Date.now() + this.retryAfterSeconds * 1000
    }
    this.code = options.code
    this.fieldErrors = options.fieldErrors
    this.payload = options.payload
  }
}

function isErrorPayload(payload: unknown): payload is ErrorPayload {
  if (typeof payload !== 'object' || payload === null) return false
  if (!('error' in payload)) return 'message' in payload && typeof payload.message === 'string'
  const { error } = payload
  if (typeof error === 'string') return Boolean(error.trim())
  if (!error || typeof error !== 'object') return false
  if (!('code' in error) || typeof error.code !== 'string') return false
  if (!('message' in error) || typeof error.message !== 'string' || !error.message.trim()) return false
  if (!('fieldErrors' in error)) return true

  const fields = error.fieldErrors
  return Boolean(fields && typeof fields === 'object' && !Array.isArray(fields) &&
    Object.values(fields).every(messages =>
      Array.isArray(messages) && messages.every(message => typeof message === 'string'),
    ))
}

export function getErrorDetails(response: Response, payload: unknown) {
  if (!isErrorPayload(payload)) {
    return {
      code: response.status === 0 ? 'NETWORK_ERROR' : 'REQUEST_FAILED',
      message: 'We couldn’t complete this request. Please try again.',
    }
  }

  if (typeof payload.error === 'object' && payload.error !== null) {
    return {
      code: payload.error.code,
      message: payload.error.message,
      fieldErrors: payload.error.fieldErrors,
    }
  }

  return {
    code: 'REQUEST_FAILED',
    message:
      typeof payload.error === 'string'
        ? payload.error
        : (payload.message ?? 'We couldn’t complete this request. Please try again.'),
  }
}

