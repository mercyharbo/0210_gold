import { z } from 'zod'

// Friendly form validation; FastAPI validates locations, pricing and authoritative totals.
export const checkoutDetailsSchema = z.object({
  recipient_name: z.string().trim().min(2, 'Enter the recipient’s full name.').max(200),
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,30}$/, 'Enter a valid phone number.'),
  address_line_1: z.string().trim().min(5, 'Enter your delivery address.')
    .max(1000, 'Keep the delivery address to 1,000 characters or fewer. Shorten the text before continuing.'),
  state: z.string().min(1, 'Choose your state or FCT.'),
  local_area: z.string().min(1, 'Choose your local government area.'),
  locality: z.string().trim().max(200),
})

export type CheckoutDetails = z.infer<typeof checkoutDetailsSchema>
