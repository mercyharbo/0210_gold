import { PolicyArticle, type PolicySection } from './policy-article'

const sections: PolicySection[] = [
  {
    title: 'Using our website',
    paragraphs: [
      'These terms explain the use of the 0210 Gold website and purchases made from our jewellery collection where ordering is available. Please read them alongside our Return Policy and any specific information provided for your purchase.',
      'Use the website lawfully and provide accurate information when contacting us or placing an order. Do not attempt to access another customer’s account, disrupt the service or misuse its content. Keep your account credentials private and contact us if you believe your account has been used without permission.',
    ],
  },
  {
    title: 'Product information',
    paragraphs: [
      'Review the description, listed material, karat, weight, dimensions, sizing and available options for the exact piece you are considering. Details may differ between products and variations. If information is unclear or missing, ask us before ordering.',
      'Photographs help illustrate the jewellery, but lighting and screen settings can affect its appearance. Editorial images show styling and do not establish the availability or specifications of a stocked item. These explanations do not excuse a product that is faulty or materially different from its description.',
    ],
  },
  {
    title: 'Prices and availability',
    paragraphs: [
      'Prices are displayed in Nigerian naira (NGN). The selected product options may affect the price; a starting price is not necessarily the price of every variation. Review the applicable product price, delivery charges and total before agreeing to a purchase.',
      'Catalog prices and availability may change before a purchase is agreed. If an error or stock issue affects your order, we will explain the issue and the available options. We will not substitute a different item or ask you to accept a different price without your agreement.',
    ],
  },
  {
    title: 'Orders and payment',
    paragraphs: [
      'Where ordering is available, review your items, selected options and contact details before submitting. A shopping bag, payment reference or return from a payment page is not, by itself, confirmation that an order has been accepted or a payment has succeeded. Rely on the order and payment confirmation provided for your purchase.',
      'Use only the payment instructions provided for your order. If a payment appears to have left your account but its outcome is unclear, contact us with the reference before attempting another payment. Never send us your password, card PIN or verification codes.',
    ],
  },
  {
    title: 'Delivery information',
    paragraphs: [
      'Confirm delivery availability, applicable charges and the delivery information for your destination before ordering. Provide a complete, accurate address and a contact number that can be used for delivery arrangements.',
      'Any delivery estimate communicated for an order is an estimate unless expressly agreed otherwise. We will communicate material delays when known. Nothing in these terms removes our responsibility to supply the agreed goods or your remedies where delivery obligations are not met.',
    ],
  },
  {
    title: 'Changes, cancellations and returns',
    paragraphs: [
      'Contact us promptly if you need to change or cancel an order. The options depend on the order’s progress and your applicable rights. Any proposed charge or arrangement will be explained before you agree to it.',
      'Our Return Policy explains how to raise a concern about an item and request return instructions. It distinguishes change-of-mind requests from faulty, damaged, incorrect or misdescribed goods. No wording on this website removes a remedy available under applicable consumer law.',
    ],
  },
  {
    title: 'Website content',
    paragraphs: [
      'Website content, including branding, photographs and written material, belongs to 0210 Gold or its respective rights holders. You may browse and share links for personal use. Do not reproduce content for commercial use without the appropriate permission. Nothing here claims ownership of third-party material.',
    ],
  },
  {
    title: 'Your rights and getting help',
    paragraphs: [
      'Applicable Nigerian consumer law continues to apply. These terms do not exclude responsibility for fraud, negligence, misrepresentation, defective goods or any other liability that cannot lawfully be excluded. You retain access to applicable complaint and legal remedies.',
      'If you have a concern, use our Contact page and include the product link or order reference where available. We will discuss the issue and the next steps with you. Contacting us does not prevent you from approaching the relevant consumer protection authority.',
    ],
  },
  {
    title: 'Changes to these terms',
    paragraphs: [
      'We may update these terms as our services develop. The date at the top shows the latest revision. Updates do not retrospectively remove rights or change agreed terms for an existing purchase without a lawful basis or your agreement where required.',
    ],
  },
]

export function TermsContent() {
  return (
    <PolicyArticle
      title='Terms and Conditions'
      introduction='Clear information for using our website, choosing your jewellery and understanding the terms of your purchase.'
      sections={sections}
      relatedPolicy={{ href: '/return-policy', label: 'Read our Return Policy' }}
    />
  )
}
