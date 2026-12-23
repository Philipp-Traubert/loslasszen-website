import Stripe from 'stripe';
import { voucherDb } from '../vouchers/store.js';
import { confirmedVoucher, pendingVoucher } from '../measurement/voucher-confirmation.js';

const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };

async function voucherConversion(req: Request) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers });
  if (!req.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415, headers });
  if (Number(req.headers.get('content-length') || 0) > 2048) return new Response(null, { status: 413, headers });
  const input = await req.json().catch(() => null);
  const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : '';
  const key = process.env.STRIPE_SECRET_KEY;
  const introLink = process.env.VOUCHER_CHRISTMAS_INTRO_PAYMENT_LINK_ID;
  if (!key || !/^(?:sk|rk)_(?:live|test)_/.test(key) || !introLink) return new Response(null, { status: 503, headers });
  const mode = /^(?:sk|rk)_live_/.test(key) ? 'live' : 'test';
  if (!new RegExp(`^cs_${mode}_[a-zA-Z0-9]{10,200}$`).test(sessionId)) return new Response(null, { status: 400, headers });
  try {
    const stripe = new Stripe(key, { timeout: 8000, maxNetworkRetries: 0 });
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    let knownReturning = false;
    if (!session.payment_link && session.metadata?.offer === 'weihnachten-bestand') {
      const rows = await voucherDb()`SELECT checkout_id FROM voucher_christmas_checkouts WHERE checkout_id = ${sessionId}`;
      knownReturning = rows.length === 1;
    }
    const receipt = confirmedVoucher(session, introLink, knownReturning);
    if (!receipt && pendingVoucher(session, introLink, knownReturning)) {
      return new Response(null, { status: 202, headers: { ...headers, 'Retry-After': '10' } });
    }
    return receipt ? Response.json(receipt, { headers }) : new Response(null, { status: 404, headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

export default { fetch: voucherConversion };
