import type { AdminCustomer, CustomerOrderRow } from '@/types/admin-customers'
import type { AdminReview } from '@/types/admin-reviews'

// Synthetic preview fixtures only. Never combine these with live SWR records.
const names = ['Ada Example', 'Tomi Example', 'Chidi Example', 'Bisi Example', 'Zara Example',
  'Emeka Example', 'Amina Example', 'Tunde Example', 'Ife Example', 'Nneka Example', 'Seyi Example', 'Kemi Example', 'Dayo Example']
const timestamp = '2026-12-04T12:00:00Z'
const uuid = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`

export const demoCustomers: AdminCustomer[] = names.map((name, index) => ({
  profile: {
    id: `demo-customer-${index + 1}`, name, first_name: name.split(' ')[0], last_name: 'Example',
    email: `customer${index + 1}@example.com`, phone: null, role: 'customer',
    created_at: timestamp, updated_at: timestamp,
  },
  order_count: index === 1 ? 0 : 7,
  paid_order_count: index === 1 ? 0 : 4,
  paid_total: index === 1 ? '0.00' : '480000.00',
}))

export const demoCustomerOrders: CustomerOrderRow[] = [
  { id: uuid(101), created_at: timestamp, status: 'paid', fulfilment_status: 'delivered', total: '120000.00' },
  { id: uuid(102), created_at: timestamp, status: 'paid', fulfilment_status: 'shipped', total: '120000.00' },
  { id: uuid(103), created_at: timestamp, status: 'paid', fulfilment_status: 'processing', total: '120000.00' },
  { id: uuid(104), created_at: timestamp, status: 'paid', fulfilment_status: 'unfulfilled', total: '120000.00' },
  { id: uuid(105), created_at: timestamp, status: 'awaiting_payment', fulfilment_status: 'unfulfilled', total: '95000.00' },
  { id: uuid(106), created_at: timestamp, status: 'cancelled', fulfilment_status: 'unfulfilled', total: '95000.00' },
  { id: uuid(107), created_at: timestamp, status: 'payment_review', fulfilment_status: 'unfulfilled', total: '95000.00' },
]

const comments = [
  'The piece matches the description. This is a synthetic review for the admin preview.',
  'The size was easy to understand from the product details. Preview content only.',
  'I would have liked more detail about the clasp. This is not a real customer review.',
]

export const demoReviews: AdminReview[] = Array.from({ length: 15 }, (_, index) => ({
  id: uuid(index + 201), product_id: uuid(301), customer_id: demoCustomers[index % names.length].profile.id,
  rating: index % 5 + 1, comment: comments[index % comments.length],
  status: index < 7 ? 'pending' : index < 11 ? 'approved' : 'rejected', verified_purchase: true,
  created_at: timestamp, updated_at: timestamp,
  moderation_note: index < 7 ? null : 'Synthetic private moderation note.',
  moderated_by: index < 7 ? null : 'demo-moderator',
  customer: index === 14 ? null : {
    id: demoCustomers[index % names.length].profile.id,
    name: demoCustomers[index % names.length].profile.name,
    email: demoCustomers[index % names.length].profile.email,
  },
  product: index === 14 ? null : {
    id: uuid(301), name: 'Example gold pendant — demo product', slug: 'demo-pendant',
    image_url: null, image_alt: null,
  },
}))
