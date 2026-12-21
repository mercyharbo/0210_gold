import { MarkdownContent } from '@/components/shared/markdown-content'
import type { CatalogGuide } from '@/types/catalog'

export function ProductGuideSection({ guide }: { guide: CatalogGuide }) {
  const title = guide.title.trim()

  return (
    <div className='flex min-w-0 flex-col gap-3'>
      {title && <h3 className='break-words text-sm font-medium text-foreground'>{title}</h3>}
      <MarkdownContent content={guide.content_markdown} />
    </div>
  )
}
