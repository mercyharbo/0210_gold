import { Star } from 'lucide-react'

export function ReviewRating({ rating }: { rating: number }) {
  return (
    <span className='inline-flex items-center gap-1' aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => <Star key={star} aria-hidden='true' className={star <= rating ? 'size-4 fill-warning text-warning' : 'size-4 text-gray-300'} />)}
    </span>
  )
}
