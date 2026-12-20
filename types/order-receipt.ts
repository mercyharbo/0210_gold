export type OrderReceiptData = {
  id: string
  order_number: number
  customer_name: string
  customer_email: string
  customer_phone: string
  shipping_address: string
  shipping_city: string
  shipping_state: string
  shipping_country: string
  subtotal_amount: number
  delivery_amount: number
  total_amount: number
  payment_status: string
  status: string
  created_at: string
  order_items: Array<{
    id: string
    product_name: string
    quantity: number
    price: number
    selected_size?: string | null
    selected_color?: string | null
  }>
}
