import { PolicyArticle, type PolicySection } from './policy-article'

const sections: PolicySection[] = [
  {
    title: 'Choosing your jewellery',
    paragraphs: [
      'Check the description and selected options for the piece you want, including its material, karat, weight, size and length where listed. If a detail is unclear, send us the product link before ordering.',
      'Lighting and screen settings can affect how gold looks in a photograph. Our editorial images show styling ideas. Check the product page for availability and specifications. Your right to receive the piece as described still applies.',
    ],
  },
  {
    title: 'Gold prices and workmanship',
    paragraphs: [
      'We display prices in Nigerian naira (NGN). For a fixed-price piece, use the price shown for your selected option. A “From” price is the starting price for a design and may differ from the price of your selection.',
      'For jewellery priced by weight, we multiply the selected weight in grams by our selling rate per gram for that karat. This rate includes workmanship. We don’t add a second workmanship charge at checkout.',
      'Gold rates can change while you shop. Adding a piece to your bag does not lock its price or reserve it. Review any updated price before you continue. If the amount due differs from the total you agreed to, stop and contact us before paying.',
    ],
  },
  {
    title: 'Reviewing your order',
    paragraphs: [
      'You can check out as a guest or sign in. Provide accurate contact and delivery details. Review the pieces, quantities, selected options, delivery charge and total before placing your order.',
      'Your checkout quote expires after 5 minutes and does not reserve stock. We check the price and availability again when you place your order. If the quote expires or changes, review a fresh quote before proceeding.',
      'Once we create your order, the payment window lasts 30 minutes. We reserve in-stock pieces during that window. If the order expires unpaid, the reservation ends. A later change in the gold rate does not change the total on an existing order.',
    ],
  },
  {
    title: 'Payment and verification',
    paragraphs: [
      'Online checkout requires full payment of the displayed total, including any delivery charge. We don’t offer online deposits, instalments or payment on delivery. Use only the payment instructions provided for your order.',
      'An order reference or a return to our website from the payment page does not confirm payment. Check the payment status for verification. If your bank shows a debit but payment is unconfirmed, under review or past the payment window, contact us with your reference before trying again.',
    ],
  },
  {
    title: 'When we accept your order',
    paragraphs: [
      '“Payment confirmed” means we’ve verified the payment. While your order is pending acceptance, we’re checking that we can fulfil it. You don’t need to pay again. “Order accepted” means we can proceed with your order.',
      '“In stock” means we have the piece on hand. For “Available to order” pieces, we aim to confirm availability with our supplier within 24 hours of payment.',
      'If we decline your paid order, we open a refund case for the full amount paid, including any delivery fee. We won’t substitute another piece without your agreement or require you to accept store credit.',
    ],
    link: { href: '/track-order', label: 'Check your order or refund status' },
  },
  {
    title: 'Delivery and tracking',
    paragraphs: [
      'Confirm delivery coverage and charges for your destination before ordering. We aim to deliver both in-stock and supplier orders within 7 calendar days of payment. This estimate includes supplier confirmation, preparation and transit. We’ll let you know about significant delays.',
      'Keep your order reference. For account orders, sign in to the account you used. For guest orders, use the original browser while guest access remains active. Contact us if you need help accessing your order.',
    ],
    link: { href: '/shipping-information', label: 'Read our shipping information' },
  },
  {
    title: 'Changes, cancellations and returns',
    paragraphs: [
      'You can cancel an advance order. Use “Cancel unfinished order” when available at checkout. If you’ve already paid, need a change or can’t see that option, contact us promptly. We’ll confirm the outcome and explain any refund or reasonable cancellation charge permitted by law.',
      'If your jewellery is faulty, damaged, incorrect or different from its description, contact us for help and return instructions. We review voluntary changes of mind separately. Those arrangements do not limit your rights if something is wrong with your purchase.',
    ],
    link: { href: '/return-policy', label: 'Read about returns and refunds' },
  },
  {
    title: 'Accounts and website use',
    paragraphs: [
      'Keep your login details private. Never send us a password, card PIN or one-time code. Contact us if you suspect someone has used your account without permission.',
      'Use the site lawfully. Do not access another customer’s account or interfere with the service. Our branding, photographs and written content belong to 0210 Gold or their respective rights holders. You may share links for personal use. Obtain permission before reproducing protected content commercially.',
    ],
    link: { href: '/privacy-policy', label: 'Read our privacy policy' },
  },
  {
    title: 'Your rights and getting help',
    paragraphs: [
      'Your rights under Nigerian consumer law remain protected. Nothing in these terms excludes our responsibility for fraud, negligence, misrepresentation, defective goods or any liability that cannot lawfully be excluded.',
      'For help with a purchase, contact us with your order reference or proof of purchase. You can also raise a complaint with the Federal Competition and Consumer Protection Commission or pursue other remedies available to you.',
    ],
  },
  {
    title: 'Changes to these terms',
    paragraphs: [
      'The date above shows when we last updated these terms. Updates do not change the terms of an existing purchase without your agreement or a lawful basis.',
    ],
  },
]

export function TermsContent() {
  return (
    <PolicyArticle
      title='Terms and Conditions'
      updatedOn='2026-12-31'
      introduction='These terms explain how to use the 0210 Gold website and how online orders work. Checkout is currently in test mode. Test orders do not take real payments or arrange delivery. Contact us directly for help buying a piece.'
      sections={sections}
      relatedPolicy={{ href: '/faq', label: 'Frequently asked questions' }}
    />
  )
}
