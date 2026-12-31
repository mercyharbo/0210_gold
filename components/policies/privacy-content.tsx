import { PolicyArticle, type PolicySection } from './policy-article'

const sections: PolicySection[] = [
  {
    title: 'Who handles your information',
    paragraphs: [
      '0210 Gold, based in Osogbo, Osun State, Nigeria, is the data controller for this store. We decide how and why we use your personal information. This notice covers the website, purchases we record from other sales channels and customer support.',
      'For a privacy question or request, call us or use the contact details on our Contact page. Tell us which information you mean and what you would like us to do. Never send a password, card PIN or verification code.',
    ],
    link: { href: 'tel:+2349078472701', label: 'Call 0210 Gold about privacy on 0907 847 2701' },
  },
  {
    title: 'Your account, saved details and reviews',
    paragraphs: [
      'You can browse without an account. When you register, we use your name, email and verification status to set up and protect your account. Neon Auth handles passwords and verification codes. If you choose Google sign-in, Google shares identity details through our sign-in service.',
      'Your account can hold your phone number, preferred categories, wishlist, saved addresses, orders and notifications. You can edit or delete a saved address. Previous orders keep the delivery details you used at checkout.',
      'If you submit a review, we check it before publication. An approved review can show your first name or “Customer”, rating, comment and date on the product page. Keep private details out of your comment. You can manage reviews under My reviews.',
    ],
    link: { href: '/profile', label: 'Manage your account' },
  },
  {
    title: 'Orders and guest checkout',
    paragraphs: [
      'We use your email, selected pieces, quantities, prices and order reference to manage your purchase. We also need the recipient’s name, phone number, delivery address and any instructions you add. If you order for someone else, let them know how we use their details.',
      'Guest checkout uses the email you enter. Account orders use your account email. We need these details to prepare the order, provide updates and help with delivery or refunds. A guest order does not create an account.',
      'For purchases arranged directly or through social media, staff may record your name, phone number or email alongside the items, payments and remaining balance. When you contact us directly, we receive the details and correspondence you send. Opening a draft on our Contact page passes the message to WhatsApp or your email app for you to review and send. The website does not save the draft. The newsletter form is currently disabled.',
    ],
  },
  {
    title: 'Payments and refunds',
    paragraphs: [
      'Website payments are currently in test mode. Test checkout still sends information to our payment provider, Bachs. Use test details only. A test payment does not move real money.',
      'To start payment, we send Bachs the order email, recipient’s name and phone number, amount, currency and transaction references. Enter payment credentials only in the provider’s checkout. Our order records include payment references, amounts, verification results and refund progress so we can check transactions and resolve discrepancies.',
    ],
  },
  {
    title: 'Order emails and notifications',
    paragraphs: [
      'We send account security messages when you request services such as email verification or a password reset. Signed-in customers can also check order and review updates in Notifications.',
      'When order emails are enabled, we use Resend to send service updates to the email on a guest or account order. These can cover verified payment, acceptance or decline, preparation, dispatch, delivery and refund progress.',
      'Order emails contain a short update and your order reference. They leave out your delivery address, tracking number and payment details. The reference alone does not give access to your order. Receiving an order update does not subscribe you to marketing.',
    ],
  },
  {
    title: 'Why we use this information',
    paragraphs: [
      'We use information to take steps you request before a purchase and to fulfil our agreement with you. This includes providing account features, processing orders, helping with delivery and handling returns.',
      'We rely on our legitimate interests in protecting accounts, preventing abuse, resolving disputes and understanding sales, balanced against your rights. We keep records required by law to meet our legal obligations. Optional analytics depends on your consent.',
      'Security checks can temporarily limit repeated requests. Authorised staff can see purchase totals and whether a customer has ordered before. Staff decide whether to accept an order. Contact us to question a result or request a human review.',
    ],
  },
  {
    title: 'Cookies and browser storage',
    paragraphs: [
      'Necessary cookies support sign-in and security checks. Guest checkout uses a cookie for up to 30 days. Use the original browser to access a guest order. Clearing cookies can end that access without deleting the order.',
      'Your browser stores bag contents and recent completed order references to avoid removing purchased items twice. Temporary session storage helps recover interrupted checkouts and remembers whether you’ve seen the newsletter prompt.',
      'Our services process technical details such as network addresses and request times to protect the store. We use coded identifiers to limit repeated sign-in and guest checkout attempts.',
    ],
  },
  {
    title: 'Optional analytics',
    paragraphs: [
      'If enabled, Google Analytics loads only after you accept analytics. You can decline and still shop. We measure page visits, product interactions, checkout type and purchases. Events may include product IDs, quantities, naira values and a transaction ID. Our analytics events exclude contact details, passwords, verification codes and raw search queries.',
      'Your browser remembers your choice for up to 180 days. This period applies to the choice, not to Google’s records. When available, open Analytics preferences in the footer to change your mind. Withdrawing consent stops future measurement, clears accessible analytics cookies and reloads the page. It does not undo earlier processing.',
    ],
  },
  {
    title: 'Who receives your information',
    paragraphs: [
      'Authorised staff and providers supporting hosting, database storage, authentication, payments, email and optional analytics process information needed for their tasks. Neon provides database and authentication services. We may share necessary recipient details with a courier when arranging delivery.',
      'We may disclose information to meet a legal requirement, prevent fraud or handle a legal claim. Providers may process information outside Nigeria. Nigerian data protection requirements apply to these transfers. Contact us for details about the providers and safeguards relevant to your information.',
    ],
  },
  {
    title: 'Security and how long we keep records',
    paragraphs: [
      'We use access controls, server-managed sessions and security checks to protect information. Keep your sign-in details private and tell us if you suspect someone has used your account without permission.',
      'We use your profile, wishlist and preferences while providing your account. If you ask to close it, we review what can be erased and what we still need for transactions, disputes or legal duties. Cookie expiry does not erase an order.',
      'For tax purposes, we must keep required accounting records for at least six years after the relevant year of assessment. This applies to the necessary sales, payment and refund records. It does not mean we need every detail of your profile for that period.',
      'Support messages help us resolve enquiries and follow up on disputes. Security logs help us investigate misuse, and backups help us restore service. Contact us about a specific record. Once information is erased or irreversibly anonymised, we can no longer retrieve it for an access request.',
    ],
  },
  {
    title: 'Your privacy rights',
    paragraphs: [
      'Under Nigerian law, you can ask to access, correct or erase your personal information, restrict or object to its use, or receive a portable copy where applicable. You can object to direct marketing and withdraw consent at any time. You can also challenge a significant decision made solely by automated means and request human intervention.',
      'We may need to verify your identity before acting on a request. If we must keep certain records, we’ll explain why. You can lodge a complaint directly with the Nigeria Data Protection Commission (NDPC) by email or at its offices. Describe the issue and include relevant correspondence if available.',
    ],
    link: {
      href: 'https://ndpc.gov.ng/wp-content/uploads/2024/03/Nigeria_Data_Protection_Act_2023.pdf',
      label: 'Read the Nigeria Data Protection Act (PDF)',
    },
  },
  {
    title: 'Changes to this notice',
    paragraphs: [
      'The date above shows the latest revision. We’ll explain material changes and ask for fresh consent where required before using your information for a new purpose.',
    ],
  },
]

export function PrivacyContent() {
  return (
    <PolicyArticle
      title='Privacy Policy'
      updatedOn='2026-12-31'
      introduction='Here’s how 0210 Gold uses your information when you shop, manage an order or contact us, and how to exercise your privacy rights.'
      sections={sections}
      relatedPolicy={{ href: '/terms-and-conditions', label: 'Read our Terms and Conditions' }}
    />
  )
}
