import { PolicyArticle, type PolicySection } from './policy-article'

const sections: PolicySection[] = [
  {
    title: 'How to reach us',
    paragraphs: [
      'Use the contact details on our Contact page. Include your order reference or other proof of purchase, the piece involved and what you would like us to help with. Never share your password, card PIN or one-time code.',
      'Online checkout is currently in test mode. Test orders do not move real money. For purchases made directly with us, use your receipt or payment reference when you contact us.',
    ],
    link: { href: '/contact', label: 'Find our contact details' },
  },
  {
    title: 'Changing or cancelling an order',
    paragraphs: [
      'You can cancel an advance order. If checkout shows a cancellation option for an unpaid order, use it and check for confirmation. If you’ve paid, the option is missing or you want to change a selection, contact us promptly.',
      'We’ll confirm the outcome and explain any refund or reasonable cancellation charge that applies. We won’t charge a cancellation fee where the law prohibits one, including when death or hospitalisation of the intended recipient prevents the order from going ahead.',
      'If your bank shows a debit but your payment is unconfirmed, contact us with your order reference before paying again.',
    ],
  },
  {
    title: 'If we can’t supply your jewellery',
    paragraphs: [
      '“Pending acceptance” means we’ve confirmed payment and are checking availability. You don’t need to pay again.',
      'If we decline your paid order, we open a refund case for the full amount you paid, including any delivery fee. You don’t have to choose another piece or accept store credit.',
    ],
  },
  {
    title: 'How we handle refunds',
    paragraphs: [
      'We’ll confirm the amount, refund method and expected timing with you. For declined online orders, we process eligible naira card refunds through our payment provider. Naira bank transfers need manual follow-up. We keep the case open until we can independently verify repayment.',
      'Your bank may take additional time to show the credit after the refund is sent.',
    ],
  },
  {
    title: 'Checking a refund for a declined online order',
    paragraphs: [
      'Enter your order reference on the tracking page. Sign in for an account order. For a guest order, use the browser you checked out with while guest access is active.',
      '“Refund in progress” means we’re working on your refund. If you see “Refund pending” or “Refund needs follow-up”, or you can’t access the order, contact us with your reference.',
      '“Refund sent” means we’ve verified that the funds were sent. If the credit is missing after the expected bank processing time, contact us so we can help trace it.',
    ],
    link: { href: '/track-order', label: 'Check your refund status' },
  },
  {
    title: 'Damaged, faulty, missing or incorrect jewellery',
    paragraphs: [
      'Tell us what went wrong as soon as you reasonably can. For example, let us know if the weight or karat differs from your order. Keep the piece available for assessment and avoid further wear, alteration or repair. Photos can help, but you can raise a concern without them.',
      'For goods that fail the quality standards covered by section 132 of Nigeria’s Federal Competition and Consumer Protection Act, you can return them within three months of delivery. We bear the cost and risk of the return and charge no penalty. The remedy may be a repair, replacement or refund.',
      'You may also qualify for a full refund if you had no chance to examine the piece before delivery and reject it within a reasonable time because it differs from the description, sample or agreed type or quality. This can also apply if, within a reasonable time, the piece proves unsuitable for a specific purpose you told us about before purchase.',
    ],
  },
  {
    title: 'Changing your mind or requesting an exchange',
    paragraphs: [
      'For requests beyond your legal rights, we consider voluntary returns and exchanges individually. Keep the jewellery unused and retain the packaging if you can. We’ll confirm eligibility, any return costs and the proposed exchange or refund before you decide.',
    ],
  },
  {
    title: 'Sending jewellery back',
    paragraphs: [
      'Contact us for the correct return address and delivery or collection instructions before sending a piece back. Pack it securely and keep any tracking receipt. Missing original packaging alone does not take away your rights for faulty or misdescribed jewellery.',
      'Your rights under Nigerian law remain protected. If we haven’t resolved your concern, you can also raise a complaint with the Federal Competition and Consumer Protection Commission (FCCPC).',
    ],
    link: { href: 'https://fccpc.gov.ng/consumers/complaint-handling/', label: 'How to contact the FCCPC' },
  },
]

export function ReturnPolicyContent() {
  return (
    <PolicyArticle
      title='Returns and refunds'
      updatedOn='2026-12-31'
      introduction='If you need to cancel an order, return a piece or follow up on a refund, start with your order reference or receipt.'
      sections={sections}
      relatedPolicy={{ href: '/terms-and-conditions', label: 'Read our Terms and Conditions' }}
    />
  )
}
