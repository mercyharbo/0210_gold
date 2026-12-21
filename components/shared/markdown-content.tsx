import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:'])

const DISALLOWED_ELEMENTS = [
  'img',
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'textarea',
  'select',
]

export function sanitizeMarkdownUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()

  if (!trimmed) return ''
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return ''

  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  ) {
    return trimmed
  }

  try {
    const parsed = new URL(trimmed)
    return ALLOWED_PROTOCOLS.has(parsed.protocol) ? trimmed : ''
  } catch {
    return ''
  }
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h3 className='break-words text-base font-medium text-foreground'>{children}</h3>
  ),
  h2: ({ children }) => (
    <h3 className='break-words text-base font-medium text-foreground'>{children}</h3>
  ),
  h3: ({ children }) => (
    <h4 className='break-words text-sm font-medium text-foreground'>{children}</h4>
  ),
  h4: ({ children }) => (
    <h4 className='break-words text-sm font-medium text-foreground'>{children}</h4>
  ),
  h5: ({ children }) => (
    <h5 className='break-words text-sm font-medium text-foreground'>{children}</h5>
  ),
  h6: ({ children }) => (
    <h6 className='break-words text-xs font-medium text-foreground'>{children}</h6>
  ),
  p: ({ children }) => (
    <p className='break-words text-sm leading-7 text-gray-700'>{children}</p>
  ),
  ul: ({ children }) => (
    <ul className='flex list-disc flex-col gap-1.5 pl-5 text-sm leading-7 text-gray-700'>
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className='flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-7 text-gray-700'>
      {children}
    </ol>
  ),
  li: ({ children }) => <li className='break-words'>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className='break-words border-l-2 border-gray-300 pl-4 text-sm italic leading-7 text-gray-700'>
      {children}
    </blockquote>
  ),
  strong: ({ children }) => <strong className='font-semibold text-foreground'>{children}</strong>,
  em: ({ children }) => <em className='italic'>{children}</em>,
  hr: () => <hr className='border-gray-200' />,
  code: ({ children }) => (
    <code className='break-words rounded bg-gray-100 px-1 py-0.5 font-mono text-xs text-foreground'>
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className='w-full overflow-x-auto rounded bg-gray-100 p-3 font-mono text-xs text-foreground'>
      {children}
    </pre>
  ),
  a: ({ href, children }) => {
    const safeHref = typeof href === 'string' ? sanitizeMarkdownUrl(href) : ''

    if (!safeHref) {
      return <span className='break-words text-gray-700'>{children}</span>
    }

    const external = isExternalUrl(safeHref)

    return (
      <a
        href={safeHref}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer nofollow' : undefined}
        className='break-words text-foreground underline underline-offset-4 transition-colors hover:text-primary'
      >
        {children}
      </a>
    )
  },
  table: ({ children }) => (
    <div className='w-full overflow-x-auto'>
      <table className='w-full border-collapse text-left text-sm'>{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className='border-b border-gray-200'>{children}</thead>,
  tbody: ({ children }) => <tbody className='divide-y divide-gray-200'>{children}</tbody>,
  tr: ({ children }) => <tr>{children}</tr>,
  th: ({ children }) => (
    <th className='whitespace-nowrap px-3 py-2 text-xs font-medium text-foreground'>
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className='break-words px-3 py-2 text-sm text-gray-700'>{children}</td>
  ),
}

export function MarkdownContent({ content }: { content: string }) {
  const trimmed = content.trim()

  if (!trimmed) return null

  return (
    <div className='flex min-w-0 flex-col gap-3 break-words'>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        disallowedElements={DISALLOWED_ELEMENTS}
        urlTransform={sanitizeMarkdownUrl}
        components={markdownComponents}
      >
        {trimmed}
      </ReactMarkdown>
    </div>
  )
}
