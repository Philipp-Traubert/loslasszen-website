import { createHmac, timingSafeEqual } from 'node:crypto';
import { voucherDb } from '../vouchers/store.js';
import { sendVoucherEmail } from '../vouchers/resend.js';
import { voucherReplyTo } from '../vouchers/email.js';

const reply = (status: number) => new Response(null, { status });
const dateFormat = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', dateStyle: 'long', timeStyle: 'short',
});

async function handleCal(req: Request) {
  if (req.method !== 'POST') return reply(405);
  const secret = process.env.VOUCHER_CAL_WEBHOOK_SECRET;
  const eventId = process.env.VOUCHER_CAL_STANDARD_EVENT_ID;
  if (!secret || secret.length < 32 || !eventId) return reply(503);
  const signature = req.headers.get('x-cal-signature-256') || '';
  if (!/^[a-f0-9]{64}$/i.test(signature)) return reply(401);
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length > 1024 * 1024) return reply(413);
  const expected = createHmac('sha256', secret).update(body).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return reply(401);

  let event;
  try { event = JSON.parse(body.toString('utf8')); } catch { return reply(400); }
  const { triggerEvent, payload } = event || {};
  if (!['BOOKING_REQUESTED', 'BOOKING_REJECTED'].includes(triggerEvent)) return reply(204);
  if (!payload || String(payload.eventTypeId) !== eventId) return reply(403);
  const uid = payload.uid;
  if (typeof uid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return reply(400);
  const rejected = triggerEvent === 'BOOKING_REJECTED';
  const field = payload.responses?.gutscheincode ?? payload.userFieldsResponses?.gutscheincode;
  const raw = field?.value ?? field;
  const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  const start = Date.parse(payload.startTime);
  if (!rejected && (!Number.isFinite(start) || (payload.length != null && payload.length !== 60))) return reply(400);

  try {
    const sql = voucherDb();
    const result = await sql.begin(async tx => {
      const [request] = await tx`
        INSERT INTO voucher_cal_requests (uid, rejected) VALUES (${uid}, ${rejected})
        ON CONFLICT (uid) DO UPDATE SET rejected = voucher_cal_requests.rejected OR excluded.rejected
        RETURNING rejected, notice_id
      `;
      if (request.rejected) {
        await tx`DELETE FROM voucher_redemptions WHERE booking_id = ${uid} AND session_type = 'sitzung'`;
        return;
      }
      if (request.notice_id) return;
      if (!/^LLZ(?:-[A-F0-9]{5}){4}$/.test(code)) return false;
      const [row] = await tx`SELECT reserve_voucher_session(${code}, 'sitzung', ${uid}) AS accepted`;
      return Boolean(row.accepted);
    });
    if (result === undefined) return reply(204);
    const subject = result ? 'Terminanfrage · Bereits bezahlt' : 'Terminanfrage · Gutschein nicht bestätigt';
    const when = dateFormat.format(start);
    const name = payload.attendees?.[0]?.name;
    const guest = typeof name === 'string' ? name.replace(/[\r\n<>]/g, ' ').trim().slice(0, 100) : '';
    const status = result
      ? 'Gutschein für eine volle Sitzung reserviert. Gutscheinwert 120 €. Offener Betrag 0 €. Prüfe den Termin und bestätige ihn in Cal.com.'
      : 'Bitte nicht bestätigen. Der Code fehlt, ist ungültig, erstattet oder bereits eingelöst. Prüfe die Anfrage in Cal.com.';
    const text = `${subject}\n\n${when} Uhr (Berlin) · 60 Minuten\nName: ${guest}\nBuchung ${uid}\n\n${status}\nhttps://app.cal.com/bookings/upcoming`;
    const id = await sendVoucherEmail(process.env.VOUCHER_HOST_EMAIL || voucherReplyTo, `voucher-request/${uid}`, {
      subject, text,
      html: `<h2>${subject}</h2><p>${when} Uhr (Berlin) · 60 Minuten<br>Name: ${guest.replace(/&/g, '&amp;')}<br>Buchung ${uid}</p><p>${status}</p><a href="https://app.cal.com/bookings/upcoming">Cal.com öffnen</a>`,
    });
    await sql`UPDATE voucher_cal_requests SET notice_id = ${id} WHERE uid = ${uid}`;
    return reply(204);
  } catch {
    return reply(503);
  }
}

export default { fetch: handleCal };
