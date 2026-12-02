import Link from '@/components/storefront/navigation-link'

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'

const questionGroups = [
  {
    title: 'Our jewellery',
    questions: [
      { question: 'What can I find at 0210 Gold?', answer: 'Explore our gold jewellery collection, including necklaces, earrings, bracelets and rings. Browse the shop for the current selection and check each product for its available options.' },
      { question: 'Where can I find the karat, weight and dimensions?', answer: 'Read the product description and specifications for the listed karat, weight, dimensions and sizing, wherever provided. If a detail is missing or unclear, contact us with the product link before choosing.' },
    ],
  },
  {
    title: 'Choosing your piece',
    questions: [
      { question: 'How do I choose the right size or length?', answer: 'Check the measurements and available options on the product page. Compare these with jewellery you already wear comfortably. If you need more information, ask us about the specific piece rather than relying on the photograph alone.' },
      { question: 'Can you help me choose a gift?', answer: 'Consider the styles the recipient already enjoys and check any sizing information before deciding. You can contact us with a product link and your questions about its listed details.' },
    ],
  },
  {
    title: 'Prices and availability',
    questions: [
      { question: 'Which currency are prices shown in?', answer: 'Prices are displayed in Nigerian naira (NGN). Review the price and selected options for the exact piece you are considering. A starting price may differ from the price of another available variation.' },
      { question: 'Are the pieces in your editorial photographs available to buy?', answer: 'Editorial photographs show jewellery styling and do not establish the availability or specifications of a particular product. Use the shop and individual product pages to explore the current catalog.' },
    ],
  },
  {
    title: 'Orders and support',
    questions: [
      { question: 'How can I get help with an existing order?', answer: 'Use the contact details on our Contact page and include your order reference and a short description of the issue. Never send your password, card PIN or verification codes.' },
      { question: 'Where can I confirm delivery information?', answer: 'Contact us to confirm delivery availability and applicable fees for your destination before ordering. No delivery date or coverage should be assumed from editorial content.' },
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
        <p className='text-base leading-relaxed text-gray-600'>
          A little clarity before you choose. Find answers about our collection,
          the details to look for and getting help when you need it.
        </p>
      </div>

      {questionGroups.map(({ title, questions }, groupIndex) => (
        <section key={title} aria-labelledby={`faq-group-${groupIndex}`} className='flex flex-col gap-4'>
          <h2 id={`faq-group-${groupIndex}`} className='text-xl font-medium'>{title}</h2>
          <Accordion type='single' collapsible className='border-t border-gray-200'>
            {questions.map(({ question, answer }, questionIndex) => (
              <AccordionItem key={question} value={`question-${questionIndex}`} className='border-gray-200'>
                <AccordionTrigger className='py-5 text-base font-medium hover:text-primary'>
                  {question}
                </AccordionTrigger>
                <AccordionContent className='text-sm leading-relaxed text-gray-600'>
                  {answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}

      <div className='flex flex-col items-start gap-5 border-t border-gray-200 py-8'>
        <h2 className='text-2xl font-medium'>Still have a question?</h2>
        <p className='text-sm leading-relaxed text-gray-600'>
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
