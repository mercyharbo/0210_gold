import type { UploadAuthorization } from '@/types/catalog'

// Only the signed storage headers belong on this request. API credentials stay same-origin.
export function uploadImage(
  file: File,
  authorization: UploadAuthorization,
  signal: AbortSignal,
  report: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const request = new XMLHttpRequest()
    const abort = () => request.abort()
    const fail = () => reject(new Error('Image upload failed. Please try again.'))

    request.upload.onprogress = ({ lengthComputable, loaded, total }) => {
      if (lengthComputable && total > 0) report(Math.min(100, Math.floor(100 * loaded / total)))
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve()
      else fail()
    }
    request.onerror = request.ontimeout = request.onabort = fail
    request.onloadend = () => signal.removeEventListener('abort', abort)
    request.open('PUT', authorization.upload_url)
    request.timeout = 180_000
    for (const [name, value] of Object.entries(authorization.headers)) {
      request.setRequestHeader(name, value)
    }
    signal.addEventListener('abort', abort, { once: true })
    request.send(file)
  })
}
