import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { voucherDb } from '../vouchers/store.js';
import { sendVoucherEmail } from '../vouchers/resend.js';
import { renderEmail } from '../vouchers/email.js';

const reply = (status: number) => new Response(null, { status });
const displayDate = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', dateStyle: 'full', timeStyle: 'short',
});

export default { async fetch(req: Request) {
  if (req.method !== 'POST') return reply(405);
  const secret = process.env.CAL_CONFIRMATION_WEBHOOK_SECRET;
  if (!secret || secret.length < 32) return reply(503);
  const signature = req.headers.get('x-cal-signature-256') || '';
  if (!/^[a-f0-9]{64}$/i.test(signature)) return reply(401);
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > 1024 * 1024) return reply(413);
  if (!timingSafeEqual(createHmac('sha256', secret).update(bytes).digest(), Buffer.from(signature, 'hex'))) return reply(401);
  let event;
  try { event = JSON.parse(bytes.toString('utf8')); } catch { return reply(400); }
  if (event?.triggerEvent !== 'BOOKING_CREATED') return reply(204);
  const p = event.payload;
  if (!p || typeof p.uid !== 'string' || !/^[\w-]{1,128}$/.test(p.uid)
    || !Number.isFinite(Date.parse(p.startTime)) || !Array.isArray(p.attendees)) return reply(400);
  if (!['ACCEPTED', 'accepted'].includes(p.status)) return reply(204);
  const origin = process.env.VOUCHER_SITE_ORIGIN;
  if (!origin) return reply(503);
  const start = displayDate.format(Date.parse(p.startTime));
  const title = typeof p.eventTitle === 'string' ? p.eventTitle.slice(0, 150) : 'Körperarbeit bei Philipp';
  const location = typeof p.location === 'string' && p.location && !p.location.startsWith('integrations:')
    ? p.location.slice(0, 300) : 'Siehe Terminübersicht';
  const bookingUrl = `https://cal.com/booking/${encodeURIComponent(p.uid)}`;
  try {
    const sql = voucherDb();
    for (const attendee of p.attendees) {
      const email = typeof attendee?.email === 'string' ? attendee.email.trim().toLowerCase() : '';
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || email.length > 254) return reply(400);
      const hash = createHash('sha256').update(email).digest('hex');
      await sql.begin(async tx => {
        await tx`SELECT pg_advisory_xact_lock(hashtextextended(${p.uid + hash}, 0))`;
        const [existing] = await tx`SELECT sent FROM cal_confirmation_delivery WHERE uid = ${p.uid} AND recipient_hash = ${hash}`;
        if (existing?.sent) return;
        const name = typeof attendee.name === 'string' ? attendee.name.trim().slice(0, 100) : '';
        const message = renderEmail({
          code: start + ' Uhr (Berlin)', validThrough: location,
          url: bookingUrl, logoUrl: new URL('/email/loslasszen-logo.png', origin).href,
          darkLogoUrl: new URL('/email/loslasszen-logo-white.png', origin).href,
        }, {
          subject: 'Deine Terminbestätigung · loslasszen', heading: 'Dein Termin ist bestätigt',
          intro: `Hallo ${name || 'und herzlich willkommen'}, ich freue mich auf dich.`,
          title, summary: '', label: 'Datum und Uhrzeit', deadline: 'Ort',
          instructions: 'Über den Button kannst du deine Buchung ansehen, umbuchen oder absagen.',
          button: 'Termin ansehen', note: 'Bei Fragen antworte einfach auf diese E-Mail.', extra: '',
        });
        await sendVoucherEmail(email, `cal-confirmation/${p.uid}/${hash.slice(0, 32)}`, message);
        await tx`INSERT INTO cal_confirmation_delivery (uid, recipient_hash, sent) VALUES (${p.uid}, ${hash}, true)
          ON CONFLICT (uid, recipient_hash) DO UPDATE SET sent = true`;
      });
    }
    return reply(204);
  } catch { return reply(503); }
} };
