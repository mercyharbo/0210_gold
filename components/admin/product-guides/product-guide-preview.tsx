function inlineText(value: string) {
  return value.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1')
}

export function ProductGuidePreview({ markdown }: { markdown: string }) {
  const lines = markdown.split('\n')
  return (
    <div className='min-h-64 rounded-md border border-border bg-gray-50 p-4 text-sm leading-6'>
      {!markdown.trim() ? (
        <p className='text-gray-500'>Start writing to preview the guide.</p>
      ) : (
        <div className='flex flex-col gap-2'>
          {lines.map((line, index) => {
            if (!line.trim()) return <span key={index} className='h-2' />
            if (line.startsWith('### ')) return <h4 key={index} className='font-semibold'>{inlineText(line.slice(4))}</h4>
            if (line.startsWith('## ')) return <h3 key={index} className='font-semibold'>{inlineText(line.slice(3))}</h3>
            if (line.startsWith('# ')) return <h2 key={index} className='font-semibold'>{inlineText(line.slice(2))}</h2>
            if (/^[-*]\s/.test(line)) return <span key={index} className='pl-4'>• {inlineText(line.replace(/^[-*]\s/, ''))}</span>
            if (/^\d+\.\s/.test(line)) return <span key={index} className='pl-4'>{line}</span>
            return <p key={index}>{inlineText(line)}</p>
          })}
        </div>
      )}
    </div>
  )
}
