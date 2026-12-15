import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { bonusEmail } from '../vouchers/bonus-email.js';
import { sendVoucherEmail } from '../vouchers/resend.js';
import { voucherDb } from '../vouchers/store.js';

const headers = { 'Cache-Control': 'no-store' };
const empty = (status: number) => new Response(null, { status, headers });

function utcTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/.test(value)) return false;
  const date = new Date(value);
  const canonical = value.includes('.') ? value : value.slice(0, -1) + '.000Z';
  return date.getTime() <= Date.now() && date.toISOString() === canonical;
}

// Only the operator can attest attendance or verify a Cal.com booking record.
async function handleBonus(req: Request) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } });
  const token = process.env.VOUCHER_ADMIN_TOKEN;
  if (!token || token.length < 32) return empty(503);
  const authorization = Buffer.from(req.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${token}`);
  if (authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) return empty(401);

  const body = await req.json().catch(() => null);
  const { action, bookingId, attendeeEmail, attendedAt, bookedAt, code } = body || {};
  if (typeof bookingId !== 'string' || !/^[\w-]{1,128}$/.test(bookingId)
    || typeof attendeeEmail !== 'string' || attendeeEmail.length > 254
    || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(attendeeEmail)) return empty(400);
  const email = attendeeEmail.toLowerCase();
  const hash = createHash('sha256').update(email).digest('hex');

  try {
    if (action === 'attended' && utcTimestamp(attendedAt)) return await issueBonus(bookingId, email, hash, attendedAt);
    if (action === 'redeem' && utcTimestamp(bookedAt) && typeof code === 'string' && /^LLZ20-[A-F0-9]{16}$/.test(code)) {
      return await redeemBonus(bookingId, hash, bookedAt, code);
    }
    return empty(400);
  } catch (error) {
    // A follow-up booking can only receive one discount.
    if (error instanceof Error && 'code' in error && error.code === '23505') return empty(409);
    return empty(503);
  }
}

async function issueBonus(bookingId: string, email: string, hash: string, attendedAt: string) {
  const origin = process.env.VOUCHER_SITE_ORIGIN;
  if (!origin || !process.env.RESEND_API_KEY) return empty(503);
  const sql = voucherDb();
  const code = 'LLZ20-' + randomBytes(8).toString('hex').toUpperCase();
  await sql`
    INSERT INTO voucher_bonuses (intro_booking_id, code, attendee_hash, attended_at)
    SELECT r.booking_id, ${code}, ${hash}, ${attendedAt}::timestamptz
    FROM voucher_redemptions r JOIN vouchers v ON v.code = r.code
    WHERE r.booking_id = ${bookingId} AND r.session_type = 'kennenlernen'
      AND v.christmas_bonus_eligible AND v.issued_at <= ${attendedAt}::timestamptz
      AND NOT EXISTS (SELECT 1 FROM voucher_refunds WHERE payment_intent = v.payment_intent)
      AND (now() AT TIME ZONE 'Europe/Berlin')::date <= (${attendedAt}::timestamptz AT TIME ZONE 'Europe/Berlin')::date + 30
    ON CONFLICT (intro_booking_id) DO NOTHING
  `;
  // Repeat submissions must use the original recipient, timestamp, code and Resend key.
  const [bonus] = await sql`
    SELECT b.code, b.delivery_id, b.delivery_started_at < now() - interval '23 hours' AS stale,
      (now() AT TIME ZONE 'Europe/Berlin')::date > (b.attended_at AT TIME ZONE 'Europe/Berlin')::date + 30 AS expired,
      to_char((b.attended_at AT TIME ZONE 'Europe/Berlin')::date + 30, 'DD.MM.YYYY') AS valid_through
    FROM voucher_bonuses b JOIN voucher_redemptions r ON r.booking_id = b.intro_booking_id
    JOIN vouchers v ON v.code = r.code
    WHERE b.intro_booking_id = ${bookingId} AND b.attendee_hash = ${hash} AND b.attended_at = ${attendedAt}::timestamptz
      AND NOT EXISTS (SELECT 1 FROM voucher_refunds WHERE payment_intent = v.payment_intent)
  `;
  if (!bonus) return empty(409);
  if (bonus.delivery_id) return empty(204);
  if (bonus.stale || bonus.expired) return empty(409);
  const deliveryId = await sendVoucherEmail(email, `loslasszen-bonus/${bookingId}`, bonusEmail({
    code: bonus.code, validThrough: bonus.valid_through,
    url: 'https://cal.com/loslasszen/loslasszen-60-minuten-bei-mir',
    logoUrl: new URL('/email/loslasszen-logo.png', origin).href,
    darkLogoUrl: new URL('/email/loslasszen-logo-white.png', origin).href,
  }));
  await sql`UPDATE voucher_bonuses SET delivery_id = ${deliveryId} WHERE intro_booking_id = ${bookingId}`;
  return empty(204);
}

async function redeemBonus(bookingId: string, hash: string, bookedAt: string, code: string) {
  const [result] = await voucherDb()`
    SELECT reserve_voucher_bonus(${code}, ${hash}, ${bookingId}, ${bookedAt}::timestamptz) AS accepted
  `;
  if (!result.accepted) return empty(409);
  return Response.json({ bookingId, totalBeforeDepositCents: 10000, currency: 'eur' }, { headers });
}

export default { fetch: handleBonus };
