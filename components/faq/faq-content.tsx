import Link from '@/components/storefront/navigation-link'

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'

const questionGroups = [
  {
    title: 'Choosing and pricing your jewellery',
    questions: [
      {
        question: 'How do I choose the right size or length?',
        answer: 'Compare the measurements on the product page with a piece you wear comfortably. For a gift, check the recipient’s size where you can. If a measurement is missing, send us the product link and we’ll help you check.',
      },
      {
        question: 'What’s the difference between karat and weight?',
        answer: 'Karat describes the purity of the gold. Grams tell you how much the piece weighs. Check both on the product page when comparing similar designs.',
      },
      {
        question: 'How is the price calculated? Is workmanship extra?',
        answer: 'Prices are in Nigerian naira (NGN). For pieces priced by weight, we multiply the selected grams by our selling rate per gram for that karat. The rate already includes workmanship, so we don’t add it again at checkout. For fixed-price pieces, use the price shown for your selection.',
      },
      {
        question: 'Why has the price in my bag changed?',
        answer: 'Gold rates can change, and different weights or options can have different prices. Adding a piece to your bag doesn’t lock the price. If a price changes, review the updated amount before continuing to payment.',
      },
    ],
  },
  {
    title: 'Availability and checkout',
    questions: [
      {
        question: 'What do “In stock” and “Available to order” mean?',
        answer: '“In stock” means we have the piece on hand. “Available to order” means we check availability with our supplier after payment. Check the status of your exact selection on the product page. Pieces shown in our editorial photos may differ from the current collection.',
      },
      {
        question: 'How do I place an order? Do I need an account?',
        answer: 'You can check out as a guest or sign in. Choose your piece and options, add it to your bag, then enter your contact and delivery details. Review the items, address and total before continuing. Keep your order reference for updates.',
      },
      {
        question: 'Can I pay a deposit or pay on delivery?',
        answer: 'Online checkout is set up for full payment in naira. Deposits, instalments and payment on delivery aren’t available online. Checkout is currently in test mode and can’t take real payments.',
      },
      {
        question: 'What if I’m unsure whether a payment went through?',
        answer: 'Check the payment status for your order. If you see a debit but the payment is still unconfirmed, contact us with your order reference before trying again. Never share a card PIN, password or one-time code.',
      },
    ],
  },
  {
    title: 'Order updates and delivery',
    questions: [
      {
        question: 'Why does my paid order say “Pending acceptance”?',
        answer: 'We’ve confirmed payment and are checking that we can supply your selection. You don’t need to pay again. Refresh your order page to check for an update.',
      },
      {
        question: 'How long will delivery take and what will it cost?',
        answer: 'Timing depends on the piece, preparation and destination. Contact us with the product link and your delivery area before ordering to confirm coverage, the fee and an estimate. If you need the piece for a particular date, include that date.',
      },
      {
        question: 'How do I track my order?',
        answer: 'Open Track your order and enter your order reference. For an account order, sign in to the account you used. For a guest order, use the original browser while guest access is active. If you’ve lost access, contact us with your reference.',
      },
    ],
  },
  {
    title: 'Cancellations, returns and refunds',
    questions: [
      {
        question: 'Can I change or cancel my order?',
        answer: 'If you see a cancellation option at checkout, you can use it to cancel an unpaid order. Otherwise, contact us as soon as possible with your order reference and the change you need. We’ll check how far the order has progressed and confirm the outcome.',
      },
      {
        question: 'What happens if you can’t supply my order after payment?',
        answer: 'If we decline your paid order because a piece is unavailable, we’ll arrange a full refund. You can check the refund status using your order reference.',
      },
      {
        question: 'How do I know when my refund has been sent?',
        answer: '“Refund in progress” means the refund is still being processed. If you see “Refund pending” or “Refund needs follow-up”, contact us with your order reference. Once you see “Refund sent”, your bank may still need time to show the credit.',
      },
      {
        question: 'What if my jewellery arrives damaged or I receive the wrong piece?',
        answer: 'Contact us promptly with your order reference and a description of the issue. Keep the piece and any packaging you still have. We’ll explain the next steps and where to send the item if a return is needed.',
      },
    ],
  },
]

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: questionGroups.flatMap(({ questions }) => questions.map(({ question, answer }) => ({
    '@type': 'Question',
    name: question,
    acceptedAnswer: { '@type': 'Answer', text: answer },
  }))),
}

export function FaqContent() {
  return (
    <section className='mx-auto flex w-full max-w-4xl flex-col gap-12 px-6 py-12 md:gap-16 md:py-16'>
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replaceAll('<', '\\u003c') }}
      />
      <div className='flex max-w-2xl flex-col gap-5'>
        <h1 className='text-3xl font-semibold leading-tight md:text-4xl'>Frequently asked questions</h1>
        <p className='text-base leading-relaxed'>
          Online checkout is currently in test mode. For help buying a piece,{' '}
          <Link href='/contact' className='underline underline-offset-4 hover:text-primary'>
            contact us
          </Link>
          .
        </p>
      </div>

      {questionGroups.map(({ title, questions }, groupIndex) => (
        <section key={title} aria-labelledby={`faq-group-${groupIndex}`} className='flex flex-col gap-4'>
          <h2 id={`faq-group-${groupIndex}`} className='text-xl font-medium'>{title}</h2>
          <Accordion type='single' collapsible className='border-t border-gray-200'>
            {questions.map(({ question, answer }, questionIndex) => (
              <AccordionItem key={question} value={`question-${questionIndex}`} className='border-gray-200'>
                <AccordionTrigger className='cursor-pointer gap-3 py-5 text-base font-medium hover:text-primary motion-reduce:transition-none'>
                  {question}
                </AccordionTrigger>
                <AccordionContent className='text-sm leading-relaxed motion-reduce:animate-none'>
                  {answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}

      <div className='flex flex-col items-start gap-5 border-t border-gray-200 py-8'>
        <nav aria-label='Order help' className='flex flex-wrap gap-x-6 gap-y-2 text-sm'>
          {[
            ['/track-order', 'Track your order'],
            ['/shipping-information', 'Shipping information'],
            ['/return-policy', 'Return policy'],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className='inline-flex min-h-11 items-center underline underline-offset-4 hover:text-primary'
            >
              {label}
            </Link>
          ))}
        </nav>
        <h2 className='text-2xl font-medium'>Still have a question?</h2>
        <p className='text-sm leading-relaxed'>
          Get in touch with the product link or order reference, and let us know how we can help.
        </p>
        <div className='flex flex-wrap gap-4'>
          <Button asChild className='h-12 rounded-none bg-secondary px-6 text-primary-foreground hover:bg-primary'>
            <Link href='/contact'>Contact us</Link>
          </Button>
          <Button asChild variant='outline' className='h-12 rounded-none px-6'>
            <Link href='/shop'>Explore jewellery</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
