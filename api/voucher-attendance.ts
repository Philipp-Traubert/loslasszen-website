import { createHmac, timingSafeEqual } from 'node:crypto';
import { voucherDb } from '../vouchers/store.js';
import bonus from './voucher-bonus.js';

const headers = {
  'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const page = (status: number, title: string, detail: string, form = false) => new Response(
  `<!doctype html><html lang="de"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:Arial,sans-serif;max-width:38rem;margin:4rem auto;padding:0 1.5rem;line-height:1.6;color:#222"><h1>${title}</h1><p>${detail}</p>${form ? '<form method="post"><button style="background:#e75172;color:white;border:0;border-radius:999px;padding:14px 24px;font-size:1rem">Teilnahme bestätigen und Bonus senden</button></form>' : ''}</body></html>`,
  { status, headers },
);
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export default { async fetch(req: Request) {
  if (!['GET', 'POST'].includes(req.method)) return page(405, 'Nicht verfügbar', 'Diese Anfrage ist nicht möglich.');
  const token = process.env.VOUCHER_ADMIN_TOKEN;
  const key = process.env.VOUCHER_CAL_API_KEY;
  if (!token || token.length < 32 || !key) return page(503, 'Vorübergehend nicht verfügbar', 'Bitte versuche es später erneut.');
  const url = new URL(req.url);
  const uid = url.searchParams.get('booking') || '';
  const signature = url.searchParams.get('signature') || '';
  if (!/^[\w-]{1,128}$/.test(uid) || !/^[a-f0-9]{64}$/.test(signature)) return page(401, 'Link ungültig', 'Bitte verwende den Link aus deiner Terminmail.');
  const expected = createHmac('sha256', token).update('attendance/' + uid).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return page(401, 'Link ungültig', 'Bitte verwende den Link aus deiner Terminmail.');
  try {
    const sql = voucherDb();
    const [row] = await sql`SELECT a.attendee_email, a.attendee_name, a.ends_at,
      r.rejected, EXISTS(SELECT 1 FROM voucher_redemptions WHERE booking_id = a.booking_id AND session_type = 'kennenlernen') AS reserved
      FROM voucher_attendance_requests a JOIN voucher_cal_requests r ON r.uid = a.booking_id WHERE a.booking_id = ${uid}`;
    if (!row || row.rejected || !row.reserved) return page(409, 'Termin nicht verfügbar', 'Der Gutschein ist für diesen Termin nicht reserviert.');
    const ends = new Date(row.ends_at);
    if (Date.now() < ends.getTime()) return page(409, 'Sitzung noch nicht beendet', 'Die Teilnahme kann nach dem geplanten Ende bestätigt werden.');
    if (Date.now() > ends.getTime() + 31 * 86400000) return page(410, 'Link abgelaufen', 'Die Frist für den Bonus ist abgelaufen.');
    const cal = await fetch(`https://api.cal.com/v2/bookings/${encodeURIComponent(uid)}`, {
      headers: { Authorization: `Bearer ${key}`, 'cal-api-version': '2026-02-25' }, signal: AbortSignal.timeout(6000),
    });
    if (!cal.ok) return page(503, 'Terminprüfung nicht möglich', 'Bitte versuche es später erneut.');
    const data = await cal.json();
    const booking = data?.data;
    if (data?.status !== 'success' || !['ACCEPTED', 'accepted'].includes(booking?.status)
      || Date.parse(booking?.end) !== ends.getTime()
      || !Array.isArray(booking?.attendees)
      || !booking.attendees.some((a: { email?: string }) => a.email?.toLowerCase() === row.attendee_email)) {
      return page(409, 'Termin bitte prüfen', 'Die Buchung ist nicht bestätigt oder wurde geändert. Bitte prüfe sie in Cal.com.');
    }
    const when = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'long', timeStyle: 'short' }).format(ends);
    if (req.method === 'GET') return page(200, 'Teilnahme bestätigen', `Bitte bestätige die Teilnahme von ${escape(row.attendee_name)}. Die Sitzung endete am ${escape(when)} Uhr. Danach wird der Bonus per E-Mail verschickt.`, true);
    const result = await bonus.fetch(new Request('https://internal.invalid/api/voucher-bonus', {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'attended', bookingId: uid, attendeeEmail: row.attendee_email, attendedAt: ends.toISOString() }),
    }));
    return result.status === 204 ? page(200, 'Bonus verschickt', 'Der Bonus wurde an Resend übergeben. Erneute Bestätigungen erzeugen keinen zweiten Code.')
      : page(result.status, 'Bonus nicht verschickt', 'Bitte prüfe den Termin und versuche es später erneut.');
  } catch { return page(503, 'Vorübergehend nicht verfügbar', 'Bitte versuche es später erneut.'); }
} };
