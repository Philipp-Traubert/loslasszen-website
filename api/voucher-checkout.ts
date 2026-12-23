import { createHash, randomBytes } from 'node:crypto';
import Stripe from 'stripe';
import { voucherDb } from '../vouchers/store.js';

const end = Date.parse('2026-12-23T23:00:00Z');
const reply = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

async function checkout(req: Request) {
  if (req.method !== 'POST') return reply(405);
  const key = process.env.STRIPE_SECRET_KEY;
  const price = process.env.VOUCHER_RETURNING_PRICE;
  const site = process.env.VOUCHER_SITE_ORIGIN;
  const audience = process.env.VOUCHER_RETURNING_AUDIENCE;
  if (!key || !price || !site || !audience || !process.env.RESEND_API_KEY || !process.env.VOUCHER_CAL_WEBHOOK_SECRET) return reply(503);
  if (Date.now() >= end) return reply(410);
  if (!req.headers.get('content-type')?.startsWith('application/json')) return reply(415);
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) return reply(400);
  if (audience !== 'public' && email !== audience) return reply(403);
  const buyer = createHash('sha256').update(email).digest('hex');
  const stripe = new Stripe(key, { timeout: 8000, maxNetworkRetries: 0 });
  try {
    const sql = voucherDb();
    const url = await sql.begin(async tx => {
      await tx`SELECT pg_advisory_xact_lock(hashtextextended(${buyer}, 1))`;
      const rows = await tx`SELECT c.slot, c.checkout_id, c.expires_at <= now() AS stale,
          v.checkout_id IS NOT NULL AS paid
        FROM voucher_christmas_checkouts c LEFT JOIN vouchers v USING (checkout_id)
        WHERE c.buyer_hash = ${buyer} ORDER BY c.slot`;
      const used = new Set<number>();
      for (const row of rows) {
        if (row.stale && !row.paid && (await stripe.checkout.sessions.retrieve(row.checkout_id)).status === 'expired') {
          await tx`DELETE FROM voucher_christmas_checkouts WHERE checkout_id = ${row.checkout_id}`;
        } else used.add(row.slot);
      }
      const slot = [1, 2, 3, 4, 5].find(n => !used.has(n));
      if (!slot) return null;
      const page = new URL('/weihnachtsangebot', site).href;
      const session = await stripe.checkout.sessions.create({
        mode: 'payment', customer_email: email, locale: 'de',
        line_items: [{ price, quantity: 1 }], automatic_tax: { enabled: false },
        allow_promotion_codes: false, expires_at: Math.floor(Date.now() / 1000) + 1860,
        payment_intent_data: { metadata: { loslasszen_voucher: 'true' } },
        metadata: { offer: 'weihnachten-bestand' },
        integration_identifier: 'loslasszen_' + Array.from(randomBytes(8), b => String.fromCharCode(97 + b % 26)).join(''),
        success_url: new URL('/kaufbestaetigung', site).href + '?session_id={CHECKOUT_SESSION_ID}', cancel_url: page,
      });
      if (!session.url || session.amount_total !== 10000 || session.currency !== 'eur') throw new Error('Checkout mismatch');
      await tx`INSERT INTO voucher_christmas_checkouts(checkout_id, buyer_hash, slot, expires_at)
        VALUES (${session.id}, ${buyer}, ${slot}, to_timestamp(${session.expires_at}))`;
      return session.url;
    });
    return url ? Response.json({ url }, { headers: { 'Cache-Control': 'no-store' } }) : reply(409);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError) {
      console.error('Voucher checkout failed', error.type, error.statusCode, error.code, error.param, error.requestId);
    } else {
      console.error('Voucher checkout failed', error instanceof Error && error.message === 'Checkout mismatch' ? 'Checkout mismatch' : 'Internal error');
    }
    return reply(503);
  }
}

export default { fetch: checkout };
