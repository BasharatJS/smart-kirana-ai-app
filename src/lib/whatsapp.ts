import type { Lang } from '@/db/types';

/** UPI deep link — opens GPay / PhonePe / Paytm with amount pre-filled. */
export function upiLink(opts: { upiId: string; payee: string; amountPaise: number; note: string }) {
  const params = new URLSearchParams({
    pa: opts.upiId,
    pn: opts.payee,
    am: (opts.amountPaise / 100).toFixed(2),
    cu: 'INR',
    tn: opts.note,
  });
  return `upi://pay?${params.toString()}`;
}

/** Polite udhaar reminder in the customer's language. */
export function reminderText(opts: {
  lang: Lang;
  customer: string;
  amountPaise: number;
  shop: string;
  upi?: string | null;
}) {
  const amt = `₹${(opts.amountPaise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const pay = opts.upi ? `\n\nUPI: ${opts.upi}` : '';
  switch (opts.lang) {
    case 'mr':
      return `नमस्कार ${opts.customer},\n${opts.shop} मध्ये तुमची ${amt} उधारी बाकी आहे. सवडीने भरावी ही विनंती. 🙏${pay}`;
    case 'hi':
      return `नमस्ते ${opts.customer} जी,\n${opts.shop} में आपका ${amt} उधार बाकी है। सुविधा अनुसार भुगतान कर दें। 🙏${pay}`;
    case 'en':
      return `Hello ${opts.customer},\nA gentle reminder: ${amt} is pending at ${opts.shop}. Please pay at your convenience. 🙏${pay}`;
    default:
      return `Namaste ${opts.customer} ji,\n${opts.shop} mein aapka ${amt} udhaar baaki hai. Suvidha anusaar payment kar dijiye. 🙏${pay}`;
  }
}

/** wa.me link with a pre-filled message (India country code). */
export function whatsappLink(phone: string, text: string) {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  const intl = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}
