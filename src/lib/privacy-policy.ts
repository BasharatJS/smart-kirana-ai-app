/**
 * Privacy Policy text (English), written for India's Digital Personal Data Protection Act, 2023.
 * Keep it true to what the code does: update this whenever data starts leaving the phone in a new way
 * (cloud sync and login in M6 will need new sections before they ship).
 */
export const PRIVACY_CONTACT_URL = 'https://www.codewithbasharat.com';

export const PRIVACY_POLICY: { heading: string; body: string[] }[] = [
  {
    heading: 'Who we are',
    body: [
      'DukaanSaathi AI ("the app") is a billing, stock and udhaar khata app for small shops, built by CodeWithBasharat. This policy explains what personal data the app handles, why, and the choices you have.',
      'For the details of your own customers that you enter, you (the shop) decide why and how they are used. For the AI request service described below, CodeWithBasharat processes the data only to return the bill to you.',
    ],
  },
  {
    heading: 'What data the app handles',
    body: [
      'Shop details you enter: shop name, owner name, phone, UPI ID, address and GSTIN (optional).',
      'Your customers: name, nickname, phone number (optional), area, udhaar balance and payment history.',
      'Business records: products, prices, stock, bills and payments.',
      'Only when you use AI billing: the voice recording, parchi photo or typed text you send, together with your product names and customer names so the bill can be matched.',
      'We do not collect location, contacts, advertising IDs or usage analytics, and the app has no ads, cookies or tracking pixels.',
    ],
  },
  {
    heading: 'Where it is stored',
    body: [
      'Everything above is stored only on your device (and in your browser storage on the web demo). It is not uploaded to us.',
      'Cloud backup and login are not active in this version. If they are added, this policy will be updated and you will be asked before any data is uploaded.',
    ],
  },
  {
    heading: 'AI billing (optional)',
    body: [
      'AI billing is off until you allow it, and you can turn it off any time in More → Privacy & data. Typed bills keep working without it, read on your device.',
      'When it is on, the voice note, photo or text — with your product and customer names — is sent over an encrypted connection to our server function on Supabase, which passes it to Google Gemini and returns the bill.',
      'Our server does not save or log the recording, photo or text. It keeps your IP address only in its temporary memory, to stop abuse (rate limiting), and never writes it to a database. Supabase may keep standard request logs (time, size, status) for a short period.',
      'Google processes the request under the Gemini API terms. On the free tier, Google may use the content to improve its services, so do not use AI billing for anything you are not comfortable sharing.',
    ],
  },
  {
    heading: 'Why we use it',
    body: [
      'Only to run the app for you: make bills, keep the khata, track stock, send reminders you choose to send, and (if you allow AI) understand voice notes and parchi photos. We never sell your data or use it for advertising.',
    ],
  },
  {
    heading: 'Who it is shared with',
    body: [
      'Supabase (server function hosting) and Google (Gemini AI) — only for AI billing, only when you use it.',
      'WhatsApp — only the message you choose to send, when you tap a reminder or share button. The app opens WhatsApp; it does not send anything by itself.',
      'Nobody else, unless the law requires it.',
    ],
  },
  {
    heading: 'How long we keep it',
    body: [
      'On your device: until you delete it. You can remove a single customer or product, or use "Delete all my data" in More → Privacy & data to erase everything from the device at once.',
      'AI requests: not stored by us after the bill is returned.',
    ],
  },
  {
    heading: 'Your customers’ data',
    body: [
      'If you save a customer’s phone number, please do so with their permission and use it only for their khata and reminders. If a customer asks, you can correct their details or remove them (after their udhaar is settled) from their profile in the app.',
    ],
  },
  {
    heading: 'Your rights',
    body: [
      'Under the DPDP Act you can ask to access, correct or erase your personal data, withdraw consent (for example, turn AI billing off), and nominate someone to act for you. Most of this you can do directly in the app. For anything else, contact us below.',
    ],
  },
  {
    heading: 'Children',
    body: ['The app is meant for shop owners and staff aged 18 or above.'],
  },
  {
    heading: 'Contact and grievances',
    body: [
      'For questions, requests or complaints, contact CodeWithBasharat through the website below. We aim to respond within 7 days. If you are not satisfied, you may approach the Data Protection Board of India.',
    ],
  },
  {
    heading: 'Changes',
    body: ['If we change how data is handled, we will update this page and the date at the top, and ask again where your consent is needed.'],
  },
];
