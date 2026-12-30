'use client'

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { useApiRequest } from '@/hooks/use-api-request'
import { useToast } from '@/stores/hooks/use-toast'
import { productImageAccept, validateProductImages } from '@/lib/products/media'
import { uploadImage } from '@/lib/products/upload-image'
import type { UploadAuthorization } from '@/types/catalog'
import { ImageDropzone } from '@/components/admin/media/image-dropzone'

type ImageData = { media_id: string; url: string }
type Job = { file: File; target?: string; controller: AbortController }
type Progress = { name: string; stage: string; percent?: number; index: number; total: number }

export type UploadControls = {
  replace: (files: FileList | null, target: string) => void
  cancel: (target?: string) => void
}

type Props = {
  ref?: Ref<UploadControls>
  kind: 'product' | 'category' | 'banner'
  disabled: boolean
  invalid: boolean
  count: number
  onBusy: (busy: boolean) => void
  onUploaded: (image: ImageData, target?: string) => void
}

export function CatalogImageUpload({ ref, kind, disabled, invalid, count, onBusy, onUploaded }: Props) {
  const authorize = useApiRequest<UploadAuthorization>()
  const complete = useApiRequest<ImageData>()
  const discard = useApiRequest()
  const { toast } = useToast()
  const queue = useRef<Job[]>([])
  const [progress, setProgress] = useState<Progress>()
  const multiple = kind === 'product'
  const limit = kind === 'banner' ? 8 : 5

  useEffect(() => {
    const jobs = queue.current
    return () => {
      jobs.forEach(job => job.controller.abort())
      jobs.length = 0
    }
  }, [])

  function cancel(target?: string) {
    queue.current.forEach(job => {
      if (job.target === target) job.controller.abort()
    })
  }

  async function runQueue() {
    const jobs = queue.current
    let index = 0
    onBusy(true)

    while (jobs.length) {
      const { file, controller, target } = jobs[0]
      const { signal } = controller
      let pendingId: string | undefined
      index++

      function show(stage: string, percent?: number) {
        if (!signal.aborted) setProgress({ name: file.name, stage, percent, index, total: index + jobs.length - 1 })
      }

      try {
        signal.throwIfAborted()
        show('Preparing')
        const response = await authorize.execute('post', '/admin/media/uploads', {
          kind, content_type: file.type, size: file.size,
        })
        if (!response.data) throw new Error('Upload authorization was not returned.')
        pendingId = encodeURIComponent(response.data.media_id)
        signal.throwIfAborted()
        show('Uploading')
        await uploadImage(file, response.data, signal, percent => show('Uploading', percent))
        signal.throwIfAborted()
        show('Validating')
        const confirmed = await complete.execute('post', `/admin/media/${pendingId}/complete`)
        signal.throwIfAborted()
        if (!confirmed.data) throw new Error('Image validation could not be confirmed.')
        onUploaded(confirmed.data, target)
        pendingId = undefined
        if (jobs.length === 1) toast(confirmed.message || 'Image uploaded and validated.', 'success')
      } catch (error) {
        if (!signal.aborted) toast(error instanceof Error ? error.message : 'Image upload failed.', 'failure')
        if (pendingId && kind !== 'banner' && jobs.length) {
          try {
            await discard.execute('delete', `/admin/media/${pendingId}`)
          } catch { /* Backend cleanup retries unused uploads. */ }
        }
      }
      if (!jobs.length) return // The editor unmounted.
      jobs.shift()
    }
    setProgress(undefined)
    onBusy(false)
  }

  function select(selected: FileList | null, target?: string) {
    if (!selected?.length || disabled) return
    const jobs = queue.current
    const files = Array.from(selected)
    if (files.length === 1 && jobs.some(job =>
      !job.controller.signal.aborted && job.file === files[0] && job.target === target
    )) return

    try {
      if (multiple) {
        const additions = jobs.filter(job => !job.target).length
        validateProductImages(files, count + additions, !!target)
      } else {
        const [file] = files
        if (files.length !== 1 || !productImageAccept.split(',').includes(file.type)
          || !file.size || file.size > limit * 1024 * 1024) {
          throw new Error(`Choose one JPEG, PNG, WebP or AVIF image up to ${limit} MiB.`)
        }
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Choose valid images.', 'failure')
      return
    }

    const running = jobs.length > 0
    if (!multiple || target) cancel(target)
    for (const file of files) jobs.push({ file, target, controller: new AbortController() })
    if (!running) void runQueue()
  }

  useImperativeHandle(ref, () => ({ replace: select, cancel }))

  return (
    <>
      <ImageDropzone
        inputId={multiple ? 'product-images' : `${kind}-image`}
        maxSizeMiB={limit}
        multiple={multiple}
        disabled={disabled || (multiple && count >= 8)}
        replacing={!multiple && count > 0}
        invalid={invalid}
        onSelect={select}
      />
      {progress && (
        <div className='flex min-w-0 flex-col gap-2 text-sm'>
          <div className='flex items-center justify-between gap-3'>
            <span role='status' className='truncate'>
              {progress.stage} {multiple && progress.total > 1 && `${progress.index} of ${progress.total} · `}
              {progress.name}
            </span>
            {progress.percent !== undefined && <span className='tabular-nums'>{progress.percent}%</span>}
          </div>
          <progress
            aria-label={`${progress.stage} ${progress.name}`}
            className='h-2 w-full accent-primary'
            max={100}
            value={progress.percent}
          />
        </div>
      )}
    </>
  )
}
