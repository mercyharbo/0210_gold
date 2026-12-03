import { PolicyArticle, type PolicySection } from './policy-article'

const sections: PolicySection[] = [
  {
    title: 'Confirm your delivery details first',
    paragraphs: [
      'Contact us before ordering to confirm whether delivery is available to your destination, the applicable charge and the information needed to arrange it. Our address format supports Nigerian addresses, but this is not a promise of delivery to every location.',
      'Checkout currently supports sandbox orders and test payments. Live payment acceptance and courier booking are not activated. An order or a recorded tracking update does not confirm a delivery date.',
    ],
  },
  {
    title: 'Delivery charges and estimates',
    paragraphs: [
      'We will confirm the delivery charge and any delivery estimate applicable to your purchase before you agree to it. We do not publish an unconfirmed fixed fee, free-delivery threshold, courier or nationwide delivery timetable.',
      'An estimate is not a guaranteed arrival date unless expressly agreed otherwise. Preparation, destination and the arrangements for the particular order can affect the time needed. Ask us if timing is important before placing your order.',
    ],
  },
  {
    title: 'Recipient and address information',
    paragraphs: [
      'Provide the recipient’s name, a working contact number and a complete delivery address, including the state and local government area. Add a locality, landmark or delivery note where it helps identify the location. Check the details before confirming them.',
      'Let us know promptly if the address or recipient details need to change. We will discuss what is possible based on the order’s progress; a change is not complete until its outcome has been confirmed.',
    ],
  },
  {
    title: 'Dispatch and updates',
    paragraphs: [
      'For an agreed order, we will communicate relevant dispatch information when it is available. Any courier reference or tracking link depends on the arrangements actually used for that delivery.',
      'Order tracking shows the updates recorded for your order, not a live courier location. Account purchases require sign-in, and guest purchases require access in the original browser. Contact support with your order reference if access is unavailable or you need help with an update.',
    ],
  },
  {
    title: 'Delays or unsuccessful delivery',
    paragraphs: [
      'If a delivery is delayed or cannot be completed, contact us so the circumstances and next steps can be checked. We will communicate material delays when known and discuss any available redelivery, collection or other resolution.',
      'We do not automatically impose an unconfirmed redelivery fee. Any proposed additional cost will be explained before an arrangement is agreed, subject to applicable consumer rights. A failed delivery does not by itself remove remedies you may have under law.',
    ],
  },
  {
    title: 'Damaged, incorrect or missing items',
    paragraphs: [
      'Check your delivery when reasonably possible and contact us promptly if an item is damaged, incorrect or missing. Provide your order reference and explain the concern. Keep available packaging and information that can help us investigate; photographs can help where practical but are not a blanket condition for exercising your rights.',
      'Our Return Policy explains how to discuss a return and any applicable remedy. Do not send jewellery to an assumed return address; obtain the appropriate instructions first. Nothing in this information excludes your statutory rights.',
    ],
  },
]

export function ShippingContent() {
  return (
    <PolicyArticle
      title='Shipping information'
      introduction='What to confirm before ordering, how to provide delivery details and where to get help with an agreed delivery.'
      sections={sections}
      relatedPolicy={{ href: '/return-policy', label: 'Read our Return Policy' }}
    />
  )
}
