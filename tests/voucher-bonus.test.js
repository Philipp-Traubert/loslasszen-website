import { afterAll, expect, mock, test } from 'bun:test';
const { PGlite } = await import(process.env.PGLITE_PATH ?? '@electric-sql/pglite');
import Stripe from 'stripe';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const db = new PGlite();
const sql = async (parts, ...params) => {
  const query = parts.reduce((text, part, index) => text + (index ? '$' + index : '') + part, '');
  return (await db.query(query, params)).rows;
};
sql.begin = async callback => {
  await db.exec('BEGIN');
  try {
    const value = await callback(sql);
    await db.exec('COMMIT');
    return value;
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
};
mock.module('postgres', () => ({ default: () => sql }));

const stripe = new Stripe('sk_test_fixture');
stripe.paymentIntents.retrieve = async () => ({ metadata: { loslasszen_voucher: 'true' }, latest_charge: { amount_refunded: 0 } });
mock.module('stripe', () => ({ default: class { constructor() { return stripe; } } }));
const checkout = (await import('../api/voucher-checkout.ts')).default;
const webhook = (await import('../api/voucher-stripe-webhook.ts')).default;
const cal = (await import('../api/voucher-cal-webhook.ts')).default;
const confirmation = (await import('../api/cal-confirmation.ts')).default;
const attendancePage = (await import('../api/voucher-attendance.ts')).default;
const bonus = (await import('../api/voucher-bonus.ts')).default;

const token = 'a'.repeat(48);
process.env.CAL_CONFIRMATION_WEBHOOK_SECRET = token;
Object.assign(process.env, {
  VOUCHER_ADMIN_TOKEN: token, VOUCHER_CAL_WEBHOOK_SECRET: token, VOUCHER_CAL_STANDARD_EVENT_ID: '8297812',
  VOUCHER_HOST_EMAIL: 'operator@example.org', VOUCHER_SITE_ORIGIN: 'https://example.org',
  STRIPE_SECRET_KEY: 'sk_test_fixture', VOUCHER_STRIPE_WEBHOOK_SECRET: 'test-secret',
  VOUCHER_DATABASE_URL: 'mock', RESEND_API_KEY: 'mock',
  VOUCHER_STRIPE_LINK_IDS: JSON.stringify({ kennenlernen: 'plink_normal' }),
  VOUCHER_CHRISTMAS_INTRO_PAYMENT_LINK_ID: 'plink_xmas',
});
const originalFetch = globalThis.fetch;
const messages = [];
const declines = [];
let calFailure = false;
let bookingFixture;
let fail = false;
globalThis.fetch = async (url, opts) => {
  if (url.startsWith('https://api.cal.com/')) {
    if (!opts.method) return bookingFixture ? Response.json({status:'success', data:bookingFixture}) : new Response(null, {status:503});
    expect(opts.method).toBe('POST');
    expect(opts.headers.Authorization).toBe('Bearer cal_fixture');
    expect(opts.headers['cal-api-version']).toBe('2026-02-25');
    expect(JSON.parse(opts.body).reason).toContain('Gutscheincode');
    expect(JSON.parse(opts.body).reason).toContain('jetzt@loslasszen.de');
    declines.push(url);
    return calFailure ? new Response(null, {status: 503}) : Response.json({status: 'success'});
  }
  expect(url).toBe('https://api.resend.com/emails');
  messages.push({ key: opts.headers['Idempotency-Key'], ...JSON.parse(opts.body) });
  return fail ? new Response(null, { status: 500 }) : Response.json({ id: 'mail-' + messages.length });
};
afterAll(async () => {
  globalThis.fetch = originalFetch;
  mock.restore();
  await db.close();
});

const day = 86400000;
const time = daysAgo => new Date(Date.now() - daysAgo * day).toISOString();
async function purchase(id, link, status = 'paid') {
  if (link === 'plink_returning') {
    await sql`INSERT INTO voucher_christmas_checkouts VALUES (${id}, ${id}, 1, now()) ON CONFLICT DO NOTHING`;
  }
  const payload = JSON.stringify({
    type: 'checkout.session.completed', livemode: false, created: Math.floor((Date.now() - day * 45) / 1000),
    data: { object: {
      id, payment_intent: 'pi_' + id, payment_link: link === 'plink_returning' ? null : link,
      metadata: link === 'plink_returning' ? { offer: 'weihnachten-bestand' } : {}, currency: 'eur', amount_total: link === 'plink_returning' ? 10000 : 6000,
      mode: 'payment', payment_status: status, customer_details: { email: 'buyer@example.org' },
    } },
  });
  const signature = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: 'test-secret' });
  const response = await webhook.fetch(new Request('https://example.org', {
    method: 'POST', headers: { 'stripe-signature': signature }, body: payload,
  }));
  expect(response.status).toBe(204);
}
const submit = (body, key = token) => bonus.fetch(new Request('https://example.org', {
  method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: JSON.stringify(body),
}));

test('signed payment, attendance, Resend retry, bonus booking and refund', async () => {
  const schema = await readFile(new URL('../vouchers/schema.sql', import.meta.url), 'utf8');
  await db.exec(schema);
  await db.exec(schema);
  await purchase('xmas', 'plink_xmas', 'unpaid');
  expect(messages).toHaveLength(0);
  await purchase('xmas', 'plink_xmas');
  await purchase('xmas', 'plink_xmas');
  expect(messages).toHaveLength(1);
  expect(messages[0].to).toEqual(['buyer@example.org']);
  expect(messages[0].text).toContain('Bonuscode');
  await purchase('normal', 'plink_normal');
  expect(messages[1].text).not.toContain('Bonuscode');
  const attendance = { action: 'attended', bookingId: 'xmas', attendeeEmail: 'guest@example.org', attendedAt: time(1) };
  expect((await submit(attendance, 'wrong')).status).toBe(401);
  expect((await submit(attendance)).status).toBe(409);
  expect((await submit({ ...attendance, attendedAt: time(-1) })).status).toBe(400);
  for (const id of ['normal', 'xmas']) {
    const [row] = await sql`SELECT reserve_voucher_session(code, 'kennenlernen', ${id}) AS accepted FROM vouchers WHERE checkout_id = ${id}`;
    expect(row.accepted).toBe(true);
  }
  expect((await submit({ ...attendance, bookingId: 'normal' })).status).toBe(409);
  fail = true;
  expect((await submit(attendance)).status).toBe(503);
  fail = false;
  expect((await submit(attendance)).status).toBe(204);
  expect((await submit(attendance)).status).toBe(204);
  expect((await submit({ ...attendance, attendeeEmail: 'other@example.org' })).status).toBe(409);
  expect(messages).toHaveLength(4);
  expect(messages[2]).toEqual(messages[3]);
  expect(messages[3].to).toEqual(['guest@example.org']);
  const code = messages[3].text.match(/LLZ20-[A-F0-9]{16}/)[0];
  const booking = { action: 'redeem', bookingId: 'followup', attendeeEmail: attendance.attendeeEmail, bookedAt: time(0), code };
  expect((await submit({ ...booking, attendeeEmail: 'other@example.org' })).status).toBe(409);
  expect((await submit({ ...booking, bookedAt: time(2) })).status).toBe(409);
  // Simulate a delayed review. The date of the actual booking determines eligibility.
  await sql`UPDATE voucher_bonuses SET attended_at = '2025-03-01T22:00:00Z' WHERE code = ${code}`;
  booking.bookedAt = '2025-03-31T22:00:00Z'; // 1 April in Berlin, day 31
  expect((await submit(booking)).status).toBe(409);
  booking.bookedAt = '2025-03-31T21:59:59Z'; // 31 March, day 30
  expect((await (await submit(booking)).json()).totalBeforeDepositCents).toBe(10000);
  expect((await submit(booking)).status).toBe(200);
  expect((await submit({ ...booking, bookingId: 'another' })).status).toBe(409);
  await purchase('extra', 'plink_normal');
  const [row] = await sql`SELECT reserve_voucher_session(code, 'kennenlernen', 'followup') AS accepted FROM vouchers WHERE checkout_id = 'extra'`;
  expect(row.accepted).toBe(false);
  await sql`INSERT INTO voucher_refunds (payment_intent) VALUES ('pi_xmas')`;
  expect((await submit(booking)).status).toBe(409);
});

test('paid Christmas voucher, signed Cal.com request, single reservation, rejection and refund', async () => {
  process.env.VOUCHER_CAL_API_KEY = 'cal_fixture';
  await db.exec(await readFile(new URL('../vouchers/schema.sql', import.meta.url), 'utf8'));
  await purchase('returning', 'plink_returning');
  const mail = messages.at(-1);
  expect(mail.text).toContain('/gutschein/weihnachten-bestand#');
  expect(mail.text).toContain('Du musst nichts anzahlen');
  expect(mail.html).not.toContain('branch.png');
  expect(mail.html).not.toContain('paper.jpeg');
  expect(mail.html).toContain('class="email-padding email-card" bgcolor="#ffffff"');
  expect(mail.html).toContain('.email-card { background:#242424 !important;');
  const code = mail.text.match(/LLZ(?:-[A-F0-9]{5}){4}/)[0];
  const request = async (uid, { key = token, eventTypeId = 8297812, value = code, triggerEvent = 'BOOKING_REQUESTED' } = {}) => {
    const body = JSON.stringify({ triggerEvent, createdAt: '2026-12-16T08:13:00Z', payload: {
      uid, eventTypeId, attendees: [{ name: 'Test <iframe>', email: 'gast@example.org' }], length: 60, startTime: '2027-01-05T13:00:00Z',
      responses: { gutscheincode: { value } },
    } });
    const signature = createHmac('sha256', key).update(body).digest('hex');
    const result = await cal.fetch(new Request('https://example.org/api/voucher-cal-webhook', {
      method: 'POST', headers: { 'x-cal-signature-256': signature }, body,
    }));
    return result.status;
  };
  const initial = messages.length;
  expect(await request('a', {key:'wrong'})).toBe(401);
  expect(await request('a', {eventTypeId:123})).toBe(403);
  expect(messages).toHaveLength(initial);
  expect(await request('a', {value:code.toLowerCase()})).toBe(204);
  expect(messages.at(-1).to).toEqual(['operator@example.org']);
  expect(messages.at(-1).text).toContain('Offener Betrag 0 €');
  expect(messages.at(-1).text).not.toContain(code);
  expect(messages.at(-1).html).not.toContain('<iframe>');
  expect(messages.at(-1).text).toContain('Name: Test');
  expect(await request('a')).toBe(204);
  expect(messages).toHaveLength(initial + 1);
  expect(declines).toHaveLength(0);
  expect(await request('b')).toBe(204);
  expect(messages.at(-1).text).toContain('nichts weiter tun');
  expect(messages.at(-1).text).toContain('gast@example.org');
  expect(messages.at(-1).text).toContain('09:13');
  expect(messages.at(-1).text).toContain('14:00');
  expect(messages.at(-1).text).toContain('reserviert oder eingelöst');
  expect(messages.at(-1).text).not.toContain(code);
  expect(await request('b', {triggerEvent:'BOOKING_REJECTED'})).toBe(204);
  expect(await request('b')).toBe(204);
  expect(declines).toEqual(['https://api.cal.com/v2/bookings/b/decline']);
  expect(messages).toHaveLength(initial + 2);
  expect(await request('a', {triggerEvent:'BOOKING_REJECTED'})).toBe(204);
  expect(await request('a')).toBe(204);
  expect(await request('c')).toBe(204);
  expect(messages.at(-1).subject).toContain('Bereits bezahlt');
  await sql`INSERT INTO voucher_refunds (payment_intent) VALUES ('pi_returning')`;
  expect(await request('c', {triggerEvent:'BOOKING_REJECTED'})).toBe(204);
  expect(await request('d')).toBe(204);
  expect(messages.at(-1).text).toContain('Erstattung');
  expect(messages.at(-1).subject).toContain('abgelehnt');
  const before = messages.length;
  calFailure = true;
  expect(await request('outage')).toBe(503);
  expect(messages).toHaveLength(before);
  calFailure = false;
  fail = true;
  expect(await request('outage')).toBe(503);
  fail = false;
  expect(await request('outage', {triggerEvent:'BOOKING_REJECTED'})).toBe(204);
  expect(await request('outage')).toBe(204);
  expect(messages.at(-1)).toEqual(messages.at(-2));
  expect(declines.filter(url => url.includes('/outage/'))).toHaveLength(2);
  const count = declines.length;
  expect(await request('unknown', { value: null })).toBe(204);
  expect(declines).toHaveLength(count);
  expect(messages.at(-1).subject).toContain('nicht bestätigt');
});

test('intro booking reserves the right voucher and rejects duplicate use', async () => {
  process.env.VOUCHER_CAL_INTRO_EVENT_ID = '12345';
  const introSecret = 'b'.repeat(48);
  process.env.VOUCHER_CAL_INTRO_WEBHOOK_SECRET = introSecret;
  process.env.VOUCHER_CAL_API_KEY = 'cal_fixture';
  await purchase('intro-cal', 'plink_xmas');
  const [voucher] = await sql`SELECT code FROM vouchers WHERE checkout_id = 'intro-cal'`;
  const request = async (uid, value, key = introSecret, triggerEvent = 'BOOKING_REQUESTED') => {
    const body = JSON.stringify({ triggerEvent, payload: {
      uid, eventTypeId: 12345, startTime: '2027-01-05T13:00:00Z',
      responses: { gutscheincode: { value } },
    } });
    const signature = createHmac('sha256', key).update(body).digest('hex');
    return (await cal.fetch(new Request('https://example.org/api/voucher-cal-webhook', {
      method: 'POST', headers: { 'x-cal-signature-256': signature }, body,
    }))).status;
  };
  expect(await request('intro-cal-one', voucher.code, token)).toBe(401);
  expect(await request('intro-cal-one', voucher.code)).toBe(204);
  expect(messages.at(-1).text).toContain('Kennenlern-Sitzung');
  expect(await request('intro-cal-two', voucher.code)).toBe(204);
  expect(declines.at(-1)).toContain('/intro-cal-two/decline');
  const [reserved] = await sql`SELECT session_type FROM voucher_redemptions WHERE booking_id = 'intro-cal-one'`;
  expect(reserved.session_type).toBe('kennenlernen');
  expect(await request('intro-cal-one', voucher.code, introSecret, 'BOOKING_CANCELLED')).toBe(204);
  expect(await request('intro-cal-three', voucher.code)).toBe(204);
  expect(messages.at(-1).subject).toContain('Bereits bezahlt');
});

test('confirmed booking sends one styled email and rejects unsigned events', async () => {
  const body = JSON.stringify({ triggerEvent: 'BOOKING_CREATED', payload: {
    uid: 'booking-test', status: 'ACCEPTED', eventTitle: 'Körperarbeit',
    startTime: '2027-01-05T13:00:00Z', attendees: [{ name: 'Test <Gast>', email: 'guest@example.org' }],
  } });
  const call = key => confirmation.fetch(new Request('https://example.org/api/cal-confirmation', {
    method: 'POST', headers: { 'x-cal-signature-256': createHmac('sha256', key).update(body).digest('hex') }, body,
  }));
  const count = messages.length;
  expect((await call('wrong')).status).toBe(401);
  expect((await call(token)).status).toBe(204);
  expect((await call(token)).status).toBe(204);
  expect(messages).toHaveLength(count + 1);
  expect(messages.at(-1).to).toEqual(['guest@example.org']);
  expect(messages.at(-1).html).not.toContain('<Gast>');
  expect(messages.at(-1).text).toContain('cal.com/booking/booking-test');
});

test('attendance link requires a completed confirmed booking and sends once', async () => {
  process.env.VOUCHER_CAL_INTRO_EVENT_ID = '12345';
  process.env.VOUCHER_CAL_INTRO_WEBHOOK_SECRET = 'b'.repeat(48);
  process.env.VOUCHER_CAL_API_KEY = 'cal_fixture';
  await purchase('attend-check', 'plink_xmas');
  const [v] = await sql`SELECT code FROM vouchers WHERE checkout_id = 'attend-check'`;
  const start = new Date(Date.now() - 2 * 3600000).toISOString();
  const end = new Date(Date.parse(start) + 3600000).toISOString();
  const body = JSON.stringify({triggerEvent:'BOOKING_REQUESTED', payload:{
    uid:'attend-check',eventTypeId:12345,startTime:start,attendees:[{name:'Test Gast',email:'guest@example.org'}],
    responses:{gutscheincode:{value:v.code}},
  }});
  const sig = createHmac('sha256', 'b'.repeat(48)).update(body).digest('hex');
  expect((await cal.fetch(new Request('https://example.org/api/voucher-cal-webhook', {
    method:'POST',headers:{'x-cal-signature-256':sig},body,
  }))).status).toBe(204);
  const link = messages.at(-1).text.match(/https:\/\/example\.org\/api\/voucher-attendance\?[^\s]+/)[0];
  bookingFixture = {status:'pending',end,attendees:[{email:'guest@example.org'}]};
  expect((await attendancePage.fetch(new Request(link))).status).toBe(409);
  bookingFixture.status = 'accepted';
  const before = messages.length;
  expect((await attendancePage.fetch(new Request(link))).status).toBe(200);
  expect(messages).toHaveLength(before);
  expect((await attendancePage.fetch(new Request(link,{method:'POST'}))).status).toBe(200);
  expect((await attendancePage.fetch(new Request(link,{method:'POST'}))).status).toBe(200);
  expect(messages).toHaveLength(before + 1);
  expect(messages.at(-1).subject).toContain('Weihnachtsbonus');
  expect((await attendancePage.fetch(new Request(link.replace(/signature=./,'signature=0'),{method:'POST'}))).status).toBe(401);
  bookingFixture = undefined;
});

test('reject expired, invalid and intro-only codes and retry failed operator delivery', async () => {
  process.env.VOUCHER_CAL_API_KEY = 'cal_fixture';
  await db.exec(await readFile(new URL('../vouchers/schema.sql', import.meta.url), 'utf8'));
  await purchase('stale', 'plink_returning');
  await purchase('introOnly', 'plink_normal');
  await purchase('retry', 'plink_returning');
  await sql`UPDATE vouchers SET valid_through = '2020-01-01' WHERE checkout_id = 'stale'`;
  const send = async uid => {
    const [voucher] = await sql`SELECT code FROM vouchers WHERE checkout_id = ${uid}`;
    const body = JSON.stringify({ triggerEvent: 'BOOKING_REQUESTED', payload: {
      uid, eventTypeId: 8297812, startTime: '2027-01-05T13:00:00Z',
      userFieldsResponses: { gutscheincode: { value: voucher?.code ?? 'invalid' } },
    } });
    const signature = createHmac('sha256', token).update(body).digest('hex');
    return (await cal.fetch(new Request('https://example.org/api/voucher-cal-webhook', {
      method: 'POST', headers: { 'x-cal-signature-256': signature }, body,
    }))).status;
  };
  for (const id of ['stale','introOnly','missing']) {
    expect(await send(id)).toBe(204);
    expect(messages.at(-1).text).toContain({stale:'abgelaufen', introOnly:'andere Sitzungsart', missing:'nicht finden'}[id]);
    expect(messages.at(-1).subject).toContain('abgelehnt');
    expect(declines.at(-1)).toBe(`https://api.cal.com/v2/bookings/${id}/decline`);
  }
  delete process.env.VOUCHER_CAL_API_KEY;
  expect(await send('no-key')).toBe(204);
  expect(messages.at(-1).subject).toContain('nicht bestätigt');
  fail = true;
  expect(await send('retry')).toBe(503);
  fail = false;
  expect(await send('retry')).toBe(204);
  expect(messages.at(-1)).toEqual(messages.at(-2));
  expect(messages.at(-1).subject).toContain('Bereits bezahlt');
});

test('five slots per purchaser, no tax, expires only after Stripe confirms expiry', async () => {
  await db.exec(await readFile(new URL('../vouchers/schema.sql', import.meta.url), 'utf8'));
  const now = Date.now;
  Date.now = () => Date.parse('2026-12-15T12:00:00Z');
  process.env.VOUCHER_RETURNING_AUDIENCE = 'buyer@example.org';
  process.env.VOUCHER_RETURNING_PRICE = 'price_live_fixture';
  let count = 0;
  stripe.checkout.sessions.create = async options => {
    expect(options.automatic_tax.enabled).toBe(false);
    expect(options.line_items).toEqual([{price: 'price_live_fixture', quantity: 1}]);
    return { id: 'cs_' + ++count, amount_total: 10000, currency: 'eur', url: 'https://checkout.stripe.com/example', expires_at: 1893456000 };
  };
  const submitEmail = async email => (await checkout.fetch(new Request('https://example.org/api/voucher-checkout', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
  }))).status;
  try {
    expect(await submitEmail('other@example.org')).toBe(403);
    for(let i=0;i<5;i++) expect(await submitEmail(' BUYER@example.org ')).toBe(200);
    expect(await submitEmail('buyer@example.org')).toBe(409);
    expect(count).toBe(5);
    await sql`UPDATE voucher_christmas_checkouts SET expires_at = now() WHERE checkout_id = 'cs_1'`;
    stripe.checkout.sessions.retrieve = async () => ({ status: 'complete' });
    expect(await submitEmail('buyer@example.org')).toBe(409);
    stripe.checkout.sessions.retrieve = async () => ({ status: 'expired' });
    expect(await submitEmail('buyer@example.org')).toBe(200);
    Date.now = () => Date.parse('2026-12-23T23:00:00Z');
    expect(await submitEmail('buyer@example.org')).toBe(410);
  } finally { Date.now = now; }
});
