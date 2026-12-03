import { PolicyArticle, type PolicySection } from './policy-article'

const sections: PolicySection[] = [
  {
    title: 'About this notice',
    paragraphs: [
      'This notice explains how 0210 Gold handles personal information through this website and related customer support. Use our Contact page to ask a privacy question or make a request about your information.',
      'Some ordering, delivery and account features are still being connected. A form or screen being visible does not mean it currently submits information. This notice distinguishes those features from services that already operate.',
    ],
  },
  {
    title: 'Information you provide',
    paragraphs: [
      'When you register or use your account, we process information such as your name, email address, verification status and any profile details you save, including your phone number. Authentication services handle credentials and verification messages. If you choose Google sign-in, information needed to identify and sign you in is exchanged with Google and our authentication service.',
      'Saved wishlist items are associated with your account. Address records, where provided through an available account service, can include a recipient, phone number, Nigerian state and local government area, street address and delivery notes. Address management in the website is not fully connected yet.',
      'If you contact us directly, we receive the information you choose to send, such as an email address, product link, order reference and correspondence. The website contact and newsletter forms are currently disabled and do not submit messages or subscriptions.',
    ],
  },
  {
    title: 'Why we use information',
    paragraphs: [
      'We use account information to identify you, provide the account features you request and respond to support enquiries. Where necessary, this processing supports a requested service or steps towards a purchase. Security and service administration may rely on legitimate interests, subject to your rights and interests, while records required by law rely on the applicable legal obligation.',
      'Optional analytics relies on your consent. We do not treat acceptance of these policies or use of an account as consent to analytics. Checkout can submit order, contact and delivery details to our backend and payment provider for the requested service. Payments currently use a sandbox testing environment; live payment acceptance has not been activated.',
    ],
  },
  {
    title: 'Cookies and information on your device',
    paragraphs: [
      'Necessary cookies support sign-in sessions and security checks. Guest checkout uses a 30-day HttpOnly cookie for order access in the same browser. The shopping bag stores selected product information and quantities locally. Session storage retains opaque checkout identifiers and retry keys, without your address or contact details. A local record helps avoid processing the same confirmed purchase twice. A session preference remembers whether the newsletter prompt has been seen.',
      'If analytics is configured and you accept it, Google Analytics can receive limited information about visits and product interactions. The site blocks its analytics scripts and events before acceptance. The website does not deliberately include account details, contact information, passwords, verification codes or raw search queries in analytics events.',
      'The analytics consent choice, version and expiry are stored locally for 180 days. This is the preference-storage lifetime, not a promise about Google’s analytics-data retention. You can accept or reject analytics in the banner and revisit Analytics preferences in the footer when analytics is available. Withdrawal clears accessible analytics cookies and reloads the page to stop the loaded tag.',
    ],
  },
  {
    title: 'Service providers and sharing',
    paragraphs: [
      'Services supporting hosting, the application database, authentication and optional analytics process information needed for their functions. These include our hosting infrastructure, Neon authentication/database services, Google for chosen sign-in and Google Analytics where consented and enabled. Their involvement depends on the feature you use and the current configuration.',
      'Relevant order, payment-reference and contact information is shared with the payment provider when sandbox checkout is used. Delivery booking is not activated. Where delivery services become available, relevant delivery information may be shared to perform that service. Information may be disclosed when required by law or necessary to address fraud, security incidents or legal claims.',
      'Providers may process information outside Nigeria. We do not promise that all information stays within Nigeria; applicable transfer and safeguarding requirements must be considered for the services used.',
    ],
  },
  {
    title: 'Security and retention',
    paragraphs: [
      'The application uses measures such as server-managed sessions, access controls and security checks to protect account functions. No internet service can promise absolute security. Keep your sign-in details private and do not send passwords, card PINs or verification codes to support.',
      'Retention depends on the information and the purpose for which it is held, including account operation, resolving support issues and applicable legal or record-keeping obligations. We do not publish an unconfirmed retention deadline for account records, correspondence, provider logs or backups. Contact us for information about the records relevant to your request.',
    ],
  },
  {
    title: 'Your choices and rights',
    paragraphs: [
      'Subject to applicable conditions, Nigerian data protection law gives you rights concerning access, correction, erasure, restriction, objection and portability of personal information. You can withdraw consent where it is the basis for processing; withdrawal does not make earlier lawful processing unlawful.',
      'Use Contact to make a privacy request. We may reasonably verify your identity to protect your information. A request does not automatically delete every record: legal obligations and other applicable grounds may affect what can be erased or retained. No automatic account-deletion tool is currently provided.',
      'You may raise a concern with the Nigeria Data Protection Commission. Contacting us does not prevent you from using applicable complaint or legal channels.',
    ],
  },
  {
    title: 'Updates',
    paragraphs: [
      'We may update this notice as services and processing change. The date above identifies the current revision. Material new uses of information will need appropriate information and, where required, a new choice before they begin.',
    ],
  },
]

export function PrivacyContent() {
  return (
    <PolicyArticle
      title='Privacy Policy'
      introduction='How we handle information when you browse, use your account or contact 0210 Gold, and the choices available to you.'
      sections={sections}
      relatedPolicy={{ href: '/terms-and-conditions', label: 'Read our Terms and Conditions' }}
    />
  )
}
