import { randomBytes } from 'node:crypto';
import Stripe from 'stripe';
import { christmasReturningOffer, christmasVoucherOffer, voucherOffers } from '../src/voucher-offers.js';
import { voucherDb } from '../vouchers/store.js';
import { voucherEmail } from '../vouchers/email.js';
import { sendVoucherEmail } from '../vouchers/resend.js';

function id(value: string | { id: string } | null) {
  return typeof value === 'string' ? value : value?.id;
}

async function handleWebhook(req: Request) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.VOUCHER_STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get('stripe-signature');
  if (!stripeKey || !webhookSecret) return new Response(null, { status: 503 });
  if (!signature) return new Response(null, { status: 400 });

  const stripe = new Stripe(stripeKey);
  let event: Stripe.Event;
  try {
    const body = Buffer.from(await req.arrayBuffer());
    if (body.length > 1024 * 1024) return new Response(null, { status: 413 });
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.livemode !== /^(sk|rk)_live_/.test(stripeKey)) return new Response(null, { status: 400 });

  try {
    if (event.type === 'charge.refunded') {
      const intent = id(event.data.object.payment_intent);
      if (intent) {
        const stripeIntent = await stripe.paymentIntents.retrieve(intent);
        if (stripeIntent.metadata.loslasszen_voucher === 'true') {
          await voucherDb()`INSERT INTO voucher_refunds (payment_intent) VALUES (${intent}) ON CONFLICT DO NOTHING`;
        }
      }
    } else if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object;
      if (session.mode === 'payment' && session.payment_status === 'paid') {
        await issueVoucher(stripe, session, new Date(event.created * 1000));
      }
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    const knownErrors = ['Ambiguous voucher payment link', 'Unexpected voucher payment', 'Missing voucher payment marker', 'Missing charge', 'Missing voucher delivery configuration', 'Delivery requires manual review', 'Voucher delivery failed', 'Missing email delivery id'];
    const reason = error instanceof Error && knownErrors.includes(error.message) ? error.message : error instanceof Error ? error.name : 'UnknownError';
    console.error('Voucher webhook failed', event.id, reason);
    return new Response(null, { status: 500 });
  }
}

export default { fetch: handleWebhook };

async function issueVoucher(stripe: Stripe, session: Stripe.Checkout.Session, issuedAt: Date) {
  const link = id(session.payment_link);
  const returning = !link && session.metadata?.offer === 'weihnachten-bestand';
  if (!link && !returning) return;
  if (returning) {
    const [order] = await voucherDb()`SELECT checkout_id FROM voucher_christmas_checkouts WHERE checkout_id = ${session.id}`;
    if (!order) throw new Error('Unknown voucher checkout');
  }
  const paymentLinks = JSON.parse(process.env.VOUCHER_STRIPE_LINK_IDS || '{}') as Record<string, string>;
  if (process.env.VOUCHER_INTRO_PAYMENT_LINK_ID) paymentLinks.kennenlernen = process.env.VOUCHER_INTRO_PAYMENT_LINK_ID;
  if (process.env.VOUCHER_CHRISTMAS_INTRO_PAYMENT_LINK_ID) paymentLinks['weihnachten-kennenlernen'] = process.env.VOUCHER_CHRISTMAS_INTRO_PAYMENT_LINK_ID;
  if (Object.values(paymentLinks).filter(value => value === link).length > 1) throw new Error('Ambiguous voucher payment link');
  const testOffer = !!link && paymentLinks.weihnachten_test === link;
  const christmasOffer = paymentLinks.weihnachten === link || testOffer;
  const christmasBonus = !!link && paymentLinks['weihnachten-kennenlernen'] === link;
  const offer = returning ? christmasReturningOffer
    : christmasBonus ? voucherOffers.find(item => item.id === 'kennenlernen')
    : christmasOffer ? christmasVoucherOffer
    : voucherOffers.find(item => paymentLinks[item.id] === link);
  if (!offer) return;
  const intent = id(session.payment_intent);
  const buyer = session.customer_details?.email;
  const amount = testOffer ? 100 : offer.price * 100;
  if (!intent || !buyer || session.currency !== 'eur' || session.amount_total !== amount) {
    throw new Error('Unexpected voucher payment');
  }

  const payment = await stripe.paymentIntents.retrieve(intent, { expand: ['latest_charge'] });
  if (payment.metadata.loslasszen_voucher !== 'true') throw new Error('Missing voucher payment marker');
  if (typeof payment.latest_charge !== 'object' || !payment.latest_charge) throw new Error('Missing charge');
  if (payment.latest_charge.amount_refunded > 0) return;

  const resendKey = process.env.RESEND_API_KEY;
  const origin = process.env.VOUCHER_SITE_ORIGIN;
  if (!resendKey || !origin) throw new Error('Missing voucher delivery configuration');

  const sql = voucherDb();
  const code = 'LLZ-' + randomBytes(10).toString('hex').toUpperCase().replace(/(.{5})(?=.)/g, '$1-');
  const year = Number(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', year: 'numeric' }).format(issuedAt));
  const validThrough = `${year + 3}-12-31`;
  await sql`
    INSERT INTO vouchers (checkout_id, payment_intent, code, offer_id, intro_count, standard_count, issued_at, valid_through, christmas_bonus_eligible)
    VALUES (${session.id}, ${intent}, ${code}, ${offer.id}, ${offer.intro}, ${offer.standard}, ${issuedAt}, ${validThrough}, ${christmasBonus})
    ON CONFLICT (checkout_id) DO NOTHING
  `;
  const [voucher] = await sql<{ code: string; valid_through: string; christmas_bonus_eligible: boolean; delivery_expired: boolean }[]>`
    SELECT code, christmas_bonus_eligible, to_char(valid_through, 'DD.MM.YYYY') AS valid_through,
      delivery_started_at < now() - interval '23 hours' AS delivery_expired
    FROM vouchers WHERE checkout_id = ${session.id} AND delivery_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM voucher_refunds WHERE payment_intent = ${intent})
  `;
  if (!voucher) return;
  if (voucher.delivery_expired) throw new Error('Delivery requires manual review');

  const url = new URL(`/gutschein/${offer.id}`, origin);
  url.hash = voucher.code;
  const deliveryId = await sendVoucherEmail(buyer, `loslasszen-voucher/${session.id}`, voucherEmail({
    offer, christmasBonus: voucher.christmas_bonus_eligible, code: voucher.code,
    validThrough: voucher.valid_through, url: url.href,
    logoUrl: new URL('/email/loslasszen-logo.png', origin).href,
    darkLogoUrl: new URL('/email/loslasszen-logo-white.png', origin).href,
  }));
  await sql`UPDATE vouchers SET delivery_id = ${deliveryId} WHERE checkout_id = ${session.id}`;
}
