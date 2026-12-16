import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { BillDetail } from '@/db/repos/bills';

import { formatINR } from './money';
import { qrSvg } from './qr';
import { upiLink } from './whatsapp';

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ''));

export function billDue(d: BillDetail) {
  return d.bill.total_paise - d.bill.paid_paise;
}

/** UPI link for whatever the customer still has to pay on this bill (null when nothing / no UPI id). */
export function billUpiLink(d: BillDetail): string | null {
  const upi = d.shop?.upi_id;
  if (!upi) return null;
  const due = billDue(d);
  const amount = due > 0 ? due : d.bill.payment_mode === 'upi' ? d.bill.total_paise : 0;
  if (amount <= 0) return null;
  return upiLink({ upiId: upi, payee: d.shop?.name ?? 'Dukaan', amountPaise: amount, note: `Bill ${d.bill.bill_no}` });
}

/** 80mm thermal-style receipt; prints fine on A4 too (centered). */
export function receiptHtml(d: BillDetail): string {
  const { bill, items, customer, shop } = d;
  const date = new Date(bill.created_at);
  const due = billDue(d);
  const link = billUpiLink(d);
  const rows = items
    .map(
      (i) => `<tr><td>${esc(i.name)}<div class="sub">${qty(i.qty)} ${i.unit} × ${formatINR(i.price_paise)}</div></td><td class="r">${formatINR(i.line_total_paise)}</td></tr>`
    )
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Bill #${bill.bill_no}</title>
<style>
  @page { margin: 8mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, 'Noto Sans Devanagari', sans-serif; color: #1c1917; margin: 0; }
  .paper { width: 300px; margin: 0 auto; padding: 16px 14px; }
  h1 { font-size: 18px; margin: 0; text-align: center; }
  .c { text-align: center; } .r { text-align: right; white-space: nowrap; vertical-align: top; }
  .muted { color: #78716c; font-size: 11px; }
  .sub { color: #78716c; font-size: 11px; }
  hr { border: none; border-top: 1px dashed #a8a29e; margin: 10px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  td { padding: 4px 0; }
  .tot td { font-size: 13px; padding: 2px 0; }
  .grand td { font-size: 17px; font-weight: 800; padding-top: 6px; }
  .due { color: #dc2626; font-weight: 700; }
  .qr { text-align: center; margin-top: 8px; }
  .qr svg { width: 150px; height: 150px; }
  .tag { display: inline-block; border: 1px solid #1c1917; border-radius: 4px; padding: 1px 6px; font-size: 11px; font-weight: 700; }
</style></head><body><div class="paper">
  <h1>${esc(shop?.name ?? 'DukaanSaathi')}</h1>
  <div class="c muted">${esc([shop?.address, shop?.city].filter(Boolean).join(', '))}</div>
  ${shop?.phone ? `<div class="c muted">Ph: ${esc(shop.phone)}</div>` : ''}
  <hr/>
  <table><tr><td>Bill #${bill.bill_no}</td><td class="r">${date.toLocaleDateString('en-IN')} ${date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td></tr>
  ${customer ? `<tr><td colspan="2">Customer: <b>${esc(customer.name)}</b></td></tr>` : ''}</table>
  <hr/>
  <table>${rows}</table>
  <hr/>
  <table class="tot">
    <tr><td>Subtotal</td><td class="r">${formatINR(bill.subtotal_paise)}</td></tr>
    ${bill.discount_paise ? `<tr><td>Discount</td><td class="r">− ${formatINR(bill.discount_paise)}</td></tr>` : ''}
    <tr class="grand"><td>Total</td><td class="r">${formatINR(bill.total_paise)}</td></tr>
    <tr><td>Paid</td><td class="r">${formatINR(bill.paid_paise)} <span class="tag">${bill.payment_mode.toUpperCase()}</span></td></tr>
    ${due > 0 ? `<tr><td class="due">Udhaar (khate mein)</td><td class="r due">${formatINR(due)}</td></tr>` : ''}
    ${customer && customer.balance_paise > 0 ? `<tr><td class="muted">Kul baaki khata</td><td class="r muted">${formatINR(customer.balance_paise)}</td></tr>` : ''}
  </table>
  ${link ? `<div class="qr">${qrSvg(link)}<div class="muted">Scan karke UPI se pay karein · ${esc(shop?.upi_id ?? '')}</div></div>` : ''}
  <hr/>
  <div class="c muted">Dhanyavaad! Phir padhariye 🙏<br/>Made with DukaanSaathi AI</div>
</div></body></html>`;
}

/** Native: render a PDF and open the share sheet (WhatsApp, Drive…). Web: open the print dialog. */
export async function shareReceiptPdf(d: BillDetail) {
  const html = receiptHtml(d);
  if (Platform.OS === 'web') return printReceiptWeb(html);
  const height = 420 + d.items.length * 34 + (billUpiLink(d) ? 190 : 0);
  const { uri } = await Print.printToFileAsync({ html, width: 300, height });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Bill #${d.bill.bill_no}` });
  }
}

export async function printReceipt(d: BillDetail) {
  const html = receiptHtml(d);
  if (Platform.OS === 'web') return printReceiptWeb(html);
  await Print.printAsync({ html });
}

/** Prints through a hidden iframe — no popup, so it works on mobile browsers and with popup blockers. */
function printReceiptWeb(html: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  const doc = frame.contentWindow?.document;
  if (!doc) return frame.remove();
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  }, 250);
}

/** Short plain-text receipt for a WhatsApp message. */
export function receiptText(d: BillDetail): string {
  const { bill, items, shop } = d;
  const due = billDue(d);
  const lines = items.map((i) => `• ${i.name} — ${qty(i.qty)} ${i.unit} = ${formatINR(i.line_total_paise)}`).join('\n');
  const link = billUpiLink(d);
  return [
    `🧾 *${shop?.name ?? 'Bill'}* — Bill #${bill.bill_no}`,
    lines,
    `*Total: ${formatINR(bill.total_paise)}*`,
    due > 0 ? `Udhaar: ${formatINR(due)}` : `Paid (${bill.payment_mode.toUpperCase()})`,
    link ? `UPI: ${link}` : '',
    'Dhanyavaad 🙏',
  ]
    .filter(Boolean)
    .join('\n');
}
