import { MarkdownContent } from '@/components/shared/markdown-content'

export function ProductGuidePreview({ markdown }: { markdown: string }) {
  return (
    <div className='min-h-64 rounded-md border border-border bg-gray-50 p-4 text-sm leading-6'>
      {markdown.trim() ? <MarkdownContent content={markdown} /> : <p className='text-gray-500'>Start writing to preview the guide.</p>}
    </div>
  )
}
