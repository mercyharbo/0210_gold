// Retired URLs must never reach the generic API proxy or confirm payment.
export function GET() {
  return Response.json({
    success: false,
    error: {
      code: 'PAYMENT_ROUTE_RETIRED',
      message: 'This payment link is no longer supported. Check your order status or contact us.',
    },
  }, { status: 410, headers: { 'Cache-Control': 'no-store' } })
}
