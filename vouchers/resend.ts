import { voucherEmailFrom, voucherReplyTo } from './email.js';

export async function sendVoucherEmail(recipient: string, key: string, message: {
  subject: string;
  html: string;
  text: string;
}) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) throw new Error('Missing Resend configuration');
  const email = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({
      from: process.env.VOUCHER_EMAIL_FROM || voucherEmailFrom,
      reply_to: voucherReplyTo,
      to: [recipient],
      ...message,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!email.ok) throw new Error('Voucher delivery failed');
  const delivery = await email.json() as { id?: string };
  if (!delivery.id) throw new Error('Missing email delivery id');
  return delivery.id;
}
