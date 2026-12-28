import { describeUpdate } from '@/lib/admin/procurement'
import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { procurementLabels } from '@/lib/commerce/order-workflow'
import type { Procurement } from '@/lib/validations/procurement'

export function ProcurementHistory({ report }: { report: Procurement }) {
  return (
    <section className='flex min-w-0 flex-col gap-4 wrap-anywhere'>
      <h2 className='text-lg font-semibold'>Supplier history</h2>
      {!report.history.length && <p className='text-sm'>No supplier updates yet.</p>}
      <ol className='flex flex-col gap-5'>
        {report.history.map(({ sequence, created_at, actor_id, details, status }) => (
          <li key={sequence} className='flex flex-col gap-2 border-l-2 border-primary/30 pl-4 text-sm'>
            <h3 className='font-medium'>{procurementLabels[status]}</h3>
            <p className='text-xs text-muted-foreground'>
              <time dateTime={created_at}>{adminOrderDate(created_at)}</time> · {actor_id}
            </p>
            <p className='whitespace-pre-wrap'>{describeUpdate(details)}</p>
            {details.action === 'inspect' && (
              <details open={status === 'on_hold' && sequence === report.history.at(-1)?.sequence}>
                <summary className='cursor-pointer font-medium'>Inspection results</summary>
                <ul className='flex flex-col gap-2 pt-2'>
                  {details.lines.map(line => (
                    <li key={line.position} className='flex flex-col gap-1'>
                      <span>Line {line.position + 1} · {line.pieces.length} received</span>
                      {line.pieces.map((piece, index) => (
                        <span key={index} className='text-xs'>
                          {[ `Piece ${index + 1}`, piece.design_matches ? 'Design matched' : 'Design mismatch',
                            piece.karat, piece.weight_grams && `${piece.weight_grams} g` ].filter(Boolean).join(' · ')}
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
