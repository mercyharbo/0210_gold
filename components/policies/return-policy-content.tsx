import { PolicyArticle, type PolicySection } from './policy-article'

const sections: PolicySection[] = [
  {
    title: 'Start by contacting us',
    paragraphs: [
      'If you have a concern about your jewellery or wish to discuss a return, contact us promptly using the details on our Contact page. Include your order reference or other proof of purchase, the item concerned and a short explanation of the issue.',
      'Please obtain return instructions before sending an item so we can confirm the appropriate address and handling arrangements. This helps us identify and protect your jewellery during the process; it does not remove any legal right to return goods or obtain a remedy.',
    ],
  },
  {
    title: 'Faulty, damaged, incorrect or misdescribed items',
    paragraphs: [
      'If your item arrives damaged, is faulty, is not the item you ordered or materially differs from its description, let us know as soon as reasonably possible. Describe the problem and keep the item available for assessment. Photographs can help explain an issue where practical, but they are not a blanket condition for exercising your rights.',
      'We will discuss the appropriate assessment, return arrangements and remedy in accordance with applicable consumer law. Depending on the circumstances and your legal rights, remedies may include repair, replacement or refund. We will not require you to accept store credit instead of a refund where a refund is due.',
      'Return costs for an item that fails to meet applicable legal requirements will be handled in accordance with those requirements. We will explain the arrangements rather than automatically treating every return as the customer’s expense.',
    ],
  },
  {
    title: 'If you change your mind',
    paragraphs: [
      'For a change-of-mind request that goes beyond your statutory rights, contact us before returning the item. We will discuss the item, its condition and the circumstances, and confirm whether a voluntary return or exchange can be agreed.',
      'Keep the jewellery unused and retain its original packaging and accompanying materials where possible. Any agreed eligibility conditions, return costs, exchange arrangements or deductions will be explained before you decide how to proceed. We do not publish a fixed voluntary return window at this stage; this does not shorten a period or remove a remedy provided by law.',
    ],
  },
  {
    title: 'Looking after an item while a return is discussed',
    paragraphs: [
      'Avoid further wear, alteration or repair that could affect the item or make an issue harder to assess. Keep available receipts, packaging and relevant correspondence. Missing packaging alone does not cancel rights concerning faulty, damaged, incorrect or misdescribed goods.',
      'Use the agreed return instructions and suitable protective packaging. We will discuss the delivery method and any tracking or collection arrangements with you before the return is sent.',
    ],
  },
  {
    title: 'Assessment, refunds and exchanges',
    paragraphs: [
      'We will explain what information or assessment is reasonably needed and communicate the outcome and next steps. An assessment must not be used to avoid a remedy required by law.',
      'Where a refund or exchange is due or agreed, we will confirm the amount or replacement, the method and the expected next steps directly with you. Payment-provider processing can vary, so we do not publish an unconfirmed processing deadline.',
    ],
  },
  {
    title: 'Order changes and cancellations',
    paragraphs: [
      'For a change or cancellation before delivery, contact us promptly with your order reference. We will explain the options based on the order’s progress and applicable consumer rights. Do not assume a request has been completed until its outcome has been confirmed.',
    ],
  },
  {
    title: 'Your consumer rights remain protected',
    paragraphs: [
      'This policy operates alongside applicable Nigerian consumer protection law. It does not impose a blanket no-refund rule, exclude statutory remedies or make voluntary change-of-mind conditions apply to every type of return.',
      'If an issue remains unresolved, you may use the applicable consumer complaint or legal channels, including the Federal Competition and Consumer Protection Commission. Please contact us if you need clarification about any part of this policy.',
    ],
  },
]

export function ReturnPolicyContent() {
  return (
    <PolicyArticle
      title='Return Policy'
      introduction='If something is not right with your jewellery, start a conversation with us. Here is how to raise a concern, discuss a return and understand the next steps.'
      sections={sections}
      relatedPolicy={{ href: '/terms-and-conditions', label: 'Read our Terms and Conditions' }}
    />
  )
}
