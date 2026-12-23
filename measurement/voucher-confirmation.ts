import { createHash } from 'node:crypto';
import type Stripe from 'stripe';

// Return only the minimum fields needed for ad conversion measurement.
function voucherAmount(session: Stripe.Checkout.Session, introLink: string, knownReturning: boolean) {
  if (session.mode !== 'payment' || session.status !== 'complete'
    || session.currency !== 'eur' || !/^cs_(?:live|test)_[a-zA-Z0-9]+$/.test(session.id)) return;
  const link = typeof session.payment_link === 'string' ? session.payment_link : session.payment_link?.id;
  const intro = !!introLink && link === introLink && session.amount_total === 6000;
  const returning = !link && knownReturning && session.metadata?.offer === 'weihnachten-bestand'
    && session.amount_total === 10000;
  if (!intro && !returning) return;
  return session.amount_total! / 100;
}

export function pendingVoucher(session: Stripe.Checkout.Session, introLink: string, knownReturning: boolean) {
  return session.payment_status === 'unpaid' && voucherAmount(session, introLink, knownReturning) !== undefined;
}

export function confirmedVoucher(session: Stripe.Checkout.Session, introLink: string, knownReturning: boolean) {
  const amount = voucherAmount(session, introLink, knownReturning);
  if (session.payment_status !== 'paid' || amount === undefined) return;
  return {
    value: amount,
    currency: 'EUR',
    transactionId: createHash('sha256').update('loslasszen-voucher:' + session.id).digest('hex'),
  };
}
