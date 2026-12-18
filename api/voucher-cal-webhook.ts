import { createHmac, timingSafeEqual } from 'node:crypto';
import { voucherDb } from '../vouchers/store.js';
import { sendVoucherEmail } from '../vouchers/resend.js';
import { voucherReplyTo } from '../vouchers/email.js';

const reply = (status: number) => new Response(null, { status });
const dateFormat = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', dateStyle: 'long', timeStyle: 'short',
});

async function declineBooking(uid: string, key: string, reason: string) {
  const response = await fetch(`https://api.cal.com/v2/bookings/${uid}/decline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'cal-api-version': '2026-02-25',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reason: `Danke für deine Anfrage. ${reason} Bitte prüfe deinen Gutscheincode. Wenn du meinst, dass dein Gutschein funktionieren müsste, schreib mir bitte an ${voucherReplyTo}. Herzliche Grüße, Philipp · loslasszen`,
    }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok || (await response.json()).status !== 'success') throw new Error('Cal.com decline failed');
}

async function handleCal(req: Request) {
  if (req.method !== 'POST') return reply(405);
  const secret = process.env.VOUCHER_CAL_WEBHOOK_SECRET;
  const eventId = process.env.VOUCHER_CAL_STANDARD_EVENT_ID;
  const introEventId = process.env.VOUCHER_CAL_INTRO_EVENT_ID;
  if (!secret || secret.length < 32 || !eventId) return reply(503);
  const signature = req.headers.get('x-cal-signature-256') || '';
  if (!/^[a-f0-9]{64}$/i.test(signature)) return reply(401);
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length > 1024 * 1024) return reply(413);
  let event;
  try { event = JSON.parse(body.toString('utf8')); } catch { return reply(400); }
  const { triggerEvent, payload } = event || {};
  if (!['BOOKING_REQUESTED', 'BOOKING_REJECTED', 'BOOKING_CANCELLED'].includes(triggerEvent)) return reply(204);
  const eventType = String(payload?.eventTypeId);
  const sessionType = introEventId && eventType === introEventId ? 'kennenlernen' : eventType === eventId ? 'sitzung' : null;
  if (!sessionType) return reply(403);
  const eventSecret = sessionType === 'kennenlernen' ? process.env.VOUCHER_CAL_INTRO_WEBHOOK_SECRET : secret;
  if (!eventSecret || eventSecret.length < 32) return reply(503);
  const expected = createHmac('sha256', eventSecret).update(body).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return reply(401);
  const uid = payload.uid;
  if (typeof uid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return reply(400);
  const rejected = triggerEvent === 'BOOKING_REJECTED' || triggerEvent === 'BOOKING_CANCELLED';
  const field = payload.responses?.gutscheincode ?? payload.userFieldsResponses?.gutscheincode;
  const raw = field?.value ?? field;
  const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  const start = Date.parse(payload.startTime);
  if (!rejected && (!Number.isFinite(start) || (payload.length != null && payload.length !== 60))) return reply(400);

  try {
    const sql = voucherDb();
    const key = process.env.VOUCHER_CAL_API_KEY;
    const decision = await sql.begin(async tx => {
      const [request] = await tx`
        INSERT INTO voucher_cal_requests (uid, rejected) VALUES (${uid}, ${rejected})
        ON CONFLICT (uid) DO UPDATE SET rejected = voucher_cal_requests.rejected OR excluded.rejected
        RETURNING rejected, notice_id, auto_decline, decline_reason, received_at
      `;
      if (rejected) {
        await tx`DELETE FROM voucher_redemptions WHERE booking_id = ${uid} AND session_type = ${sessionType}
          AND NOT EXISTS (SELECT 1 FROM voucher_bonuses WHERE intro_booking_id = ${uid})`;
        return;
      }
      if (request.notice_id) return;
      if (request.auto_decline) return { result: 'decline', reason: request.decline_reason, received: request.received_at };
      if (request.rejected) return;
      // An unexpected webhook format is not evidence of an invalid voucher.
      if (typeof raw !== 'string') return { result: 'manual' };
      let reason = 'Ich konnte den eingegebenen Gutscheincode nicht finden.';
      if (/^LLZ(?:-[A-F0-9]{5}){4}$/.test(code)) {
        const [row] = await tx`SELECT reserve_voucher_session(${code}, ${sessionType}, ${uid}) AS accepted`;
        if (row.accepted) return { result: 'paid' };
        const [voucher] = await tx`
          SELECT valid_through < (now() AT TIME ZONE 'Europe/Berlin')::date AS expired,
            standard_count, intro_count, EXISTS (SELECT 1 FROM voucher_refunds r WHERE r.payment_intent = v.payment_intent) AS refunded
          FROM vouchers v WHERE code = ${code}
        `;
        if (voucher) {
          if (voucher.refunded) reason = 'Für diesen Gutschein wurde eine Erstattung erfasst.';
          else if (voucher.expired) reason = 'Dieser Gutschein ist abgelaufen.';
          else if (!(sessionType === 'sitzung' ? voucher.standard_count : voucher.intro_count)) reason = 'Dieser Gutschein gilt für eine andere Sitzungsart.';
          else reason = 'Alle Sitzungen dieser Art sind bereits reserviert oder eingelöst.';
        }
      }
      if (!key) return { result: 'manual' };
      // Keep the decision across retries, even if another booking releases the code.
      await tx`UPDATE voucher_cal_requests SET auto_decline = true, decline_reason = ${reason} WHERE uid = ${uid}`;
      return { result: 'decline', reason, received: request.received_at };
    });
    if (!decision) return reply(204);
    const { result, reason, received } = decision;
    if (result === 'decline') {
      // Serialize duplicates by booking. A failed Resend retry only needs the email.
      const notify = await sql.begin(async tx => {
        const [row] = await tx`SELECT rejected, notice_id FROM voucher_cal_requests WHERE uid = ${uid} FOR UPDATE`;
        if (row.notice_id) return false;
        if (!row.rejected) {
          if (!key) throw new Error('Cal.com key missing');
          await declineBooking(uid, key, reason);
          await tx`UPDATE voucher_cal_requests SET rejected = true WHERE uid = ${uid}`;
        }
        return true;
      });
      if (!notify) return reply(204);
    }
    const subject = result === 'paid' ? 'Terminanfrage · Bereits bezahlt'
      : result === 'decline' ? 'Terminanfrage abgelehnt · Gutschein nicht einlösbar'
      : 'Terminanfrage · Gutschein nicht bestätigt';
    const requested = Date.parse(event.createdAt);
    const when = result === 'decline'
      ? `Einlöseversuch am ${dateFormat.format(Number.isFinite(requested) ? requested : new Date(received))} Uhr (Berlin) · Gewünschter Termin am ${dateFormat.format(start)}`
      : dateFormat.format(start);
    const name = payload.attendees?.[0]?.name;
    const attendeeEmail = payload.attendees?.[0]?.email;
    const email = result === 'decline' ? payload.attendees?.[0]?.email : undefined;
    const guest = [name, email].filter(value => typeof value === 'string')
      .map(value => value.replace(/[\r\n<>]/g, ' ').trim().slice(0, 254)).join(' · ') || 'Unbekannt';
    const status = result === 'paid'
      ? `Gutschein für eine ${sessionType === 'kennenlernen' ? 'Kennenlern-Sitzung' : 'volle Sitzung'} reserviert. Offener Betrag 0 €. Prüfe den Termin und bestätige ihn in Cal.com.`
      : result === 'decline'
      ? `Cal.com hat die Anfrage abgelehnt. ${reason} Du musst nichts weiter tun.`
      : 'Bitte nicht bestätigen. Der Code fehlt, ist ungültig, erstattet oder bereits eingelöst. Prüfe die Anfrage in Cal.com.';
    let attendanceLink = '';
    const adminToken = process.env.VOUCHER_ADMIN_TOKEN;
    if (result === 'paid' && sessionType === 'kennenlernen' && adminToken && adminToken.length >= 32
      && typeof attendeeEmail === 'string' && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(attendeeEmail)
      && attendeeEmail.length <= 254) {
      const [eligible] = await sql`SELECT v.christmas_bonus_eligible FROM vouchers v
        JOIN voucher_redemptions r ON r.code = v.code WHERE r.booking_id = ${uid}`;
      if (eligible?.christmas_bonus_eligible) {
        const endsAt = new Date(start + 60 * 60 * 1000).toISOString();
        await sql`INSERT INTO voucher_attendance_requests (booking_id, attendee_email, attendee_name, ends_at)
          VALUES (${uid}, ${attendeeEmail.trim().toLowerCase()}, ${guest}, ${endsAt})
          ON CONFLICT (booking_id) DO NOTHING`;
        const signature = createHmac('sha256', adminToken).update('attendance/' + uid).digest('hex');
        attendanceLink = new URL('/api/voucher-attendance?booking=' + encodeURIComponent(uid) + '&signature=' + signature, process.env.VOUCHER_SITE_ORIGIN).href;
      }
    }
    const text = `${subject}\n\n${when} Uhr (Berlin) · 60 Minuten\nName: ${guest}\nBuchung ${uid}\n\n${status}\nhttps://app.cal.com/bookings/upcoming${attendanceLink ? '\n\nNach der Sitzung: Teilnahme bestätigen und Bonus senden\n' + attendanceLink : ''}`;
    const id = await sendVoucherEmail(process.env.VOUCHER_HOST_EMAIL || voucherReplyTo, `voucher-request/${uid}`, {
      subject, text,
      html: `<h2>${subject}</h2><p>${when} Uhr (Berlin) · 60 Minuten<br>Name: ${guest.replace(/&/g, '&amp;')}<br>Buchung ${uid}</p><p>${status}</p><a href="https://app.cal.com/bookings/upcoming">Cal.com öffnen</a>${attendanceLink ? `<p>Nach der Sitzung: <a href="${attendanceLink.replace(/&/g, '&amp;')}">Teilnahme bestätigen und Bonus senden</a></p>` : ''}`,
    });
    await sql`UPDATE voucher_cal_requests SET notice_id = ${id} WHERE uid = ${uid}`;
    return reply(204);
  } catch {
    return reply(503);
  }
}

export default { fetch: handleCal };
