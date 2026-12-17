import { voucherSessionSummary, type VoucherOffer } from '../src/voucher-offers.js';

export const voucherEmailFrom = 'Philipp · loslasszen <jetzt@loslasszen.de>';
export const voucherReplyTo = 'jetzt@loslasszen.de';

function escapeHtml(value: string) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return value.replace(/[&<>"']/g, char => entities[char]);
}

export interface EmailDetails {
  code: string;
  validThrough: string;
  url: string;
  logoUrl: string;
  darkLogoUrl: string;
}

export function voucherEmail({ offer, christmasBonus, ...details }: EmailDetails & {
  offer: VoucherOffer;
  christmasBonus?: boolean;
}) {
  return renderEmail(details, {
    subject: 'Dein loslasszen Geschenkgutschein',
    heading: 'Dein loslasszen Gutschein',
    intro: 'Danke für deinen Kauf. Dein Gutschein ist bereit.',
    title: offer.name,
    summary: voucherSessionSummary(offer),
    label: 'Gutscheincode',
    deadline: 'Gültig bis',
    instructions: 'Du kannst den Gutschein ausdrucken oder den Link an die beschenkte Person weitergeben.',
    button: 'Gutschein öffnen',
    note: offer.id === 'weihnachten-bestand'
      ? 'Wähle auf der Gutscheinseite „Termin mit Gutschein buchen“ und gib den Code ein. Die Sitzung ist vollständig bezahlt. Du musst nichts anzahlen. Ich bestätige dir den Termin nach der Prüfung per E-Mail.'
      : 'Auf der Gutscheinseite findest du den Link zur Terminbuchung. Gib bei der Buchung den Gutscheincode an.',
    extra: christmasBonus ? 'Nach der Kennenlern-Sitzung erhält die Person, die teilgenommen hat, ihren Bonuscode per E-Mail. Wenn sie innerhalb von 30 Tagen bucht, kostet die nächste Sitzung einmalig 100 € statt 120 €.' : '',
  });
}

export function renderEmail({ code, validThrough, url, logoUrl, darkLogoUrl }: EmailDetails, {
  subject, heading, intro, title, summary, label, deadline, instructions, button, note, extra,
}: {
  subject: string; heading: string; intro: string; title: string; summary: string; label: string;
  deadline: string; instructions: string; button: string; note: string; extra: string;
}) {
  const branch = escapeHtml(new URL('branch.png', logoUrl).href);
  const paper = escapeHtml(new URL('paper.jpeg', logoUrl).href);
  const text = [
    heading, intro, `${title}\n${summary}\n${label}: ${code}\n${deadline} ${validThrough}`,
    instructions, `${button}\n${url}`, note, extra, 'Du hast eine Frage? Antworte einfach auf diese E-Mail.',
    `Herzliche Grüße\nPhilipp · loslasszen\n${voucherReplyTo}\nhttps://loslasszen.de/impressum`,
  ].filter(Boolean).join('\n\n');
  const html = `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${subject}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Tenor+Sans&display=swap');
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    /* A webmail wrapper can inherit a dark OS even when the inbox is light.
       Only switch automatically when the message owns the document body. */
    @media (prefers-color-scheme: dark) {
      :root > body.email-background,
      :root > body.email-background .email-background { background:#191919 !important; color:#f3efe9 !important; }
      :root > body.email-background .email-card { background:#242424 !important; color:#f3efe9 !important; border-color:#45413b !important; }
      :root > body.email-background .email-divider { border-color:#45413b !important; }
      :root > body.email-background .email-link { color:#f3efe9 !important; }
      :root > body.email-background .email-logo-light { display:none !important; }
      :root > body.email-background .email-logo-dark { display:block !important; max-height:none !important; overflow:visible !important; }
    }
    /* Outlook apps that expose their message theme through data-ogsc. */
    [data-ogsc] .email-background { background:#191919 !important; color:#f3efe9 !important; }
    [data-ogsc] .email-card { background:#242424 !important; color:#f3efe9 !important; border-color:#45413b !important; }
    [data-ogsc] .email-divider { border-color:#45413b !important; }
    [data-ogsc] .email-link { color:#f3efe9 !important; }
    [data-ogsc] .email-logo-light { display:none !important; }
    [data-ogsc] .email-logo-dark { display:block !important; max-height:none !important; overflow:visible !important; }
    @media only screen and (max-width: 600px) { .email-padding { padding: 24px !important; } }
  </style>
</head>
<body class="email-background" style="margin:0;padding:0;background:#ffffff;color:#222222;font-family:'Tenor Sans',Arial,sans-serif;line-height:1.65;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(subject)}</div>
  <table class="email-background" role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="color:#222222;background-color:#ffffff;background-image:linear-gradient(to right,#fff 0%,rgba(255,255,255,0) 25%,rgba(255,255,255,0) 75%,#fff 100%),linear-gradient(to bottom,#fff 0%,rgba(255,255,255,0) 18%,rgba(255,255,255,0) 75%,#fff 100%),linear-gradient(rgba(255,255,255,.8),rgba(255,255,255,.8)),url('${branch}'),linear-gradient(rgba(255,255,255,.92),rgba(255,255,255,.92)),url('${paper}');background-position:center,center,center,left 145px,center,center;background-size:100% 100%,100% 100%,auto,620px auto,auto,cover;background-repeat:no-repeat;">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="560" cellspacing="0" cellpadding="0" style="width:100%;max-width:560px;">
        <tr><td align="center" style="padding:0 0 20px;">
          <img class="email-logo-light" src="${escapeHtml(logoUrl)}" alt="loslasszen" width="220" height="120" style="display:block;width:220px;max-width:100%;height:auto;border:0;">
          <!--[if !mso]><!--><div class="email-logo-dark" style="display:none;max-height:0;overflow:hidden;mso-hide:all;"><img src="${escapeHtml(darkLogoUrl)}" alt="loslasszen" width="220" height="120" style="display:block;width:220px;max-width:100%;height:auto;border:0;"></div><!--<![endif]-->
        </td></tr>
        <tr><td class="email-padding email-card" bgcolor="#faf9f6" style="padding:40px;color:#222222;background-color:#faf9f6;background-color:rgba(250,249,246,.62);border:1px solid rgba(255,255,255,.3);border-radius:24px;box-shadow:0 8px 32px rgba(0,0,0,.1),0 2px 8px rgba(0,0,0,.05),inset 0 1px 0 rgba(255,255,255,.4);backdrop-filter:blur(3px) saturate(160%);">
          <h1 style="margin:0;font-size:30px;font-weight:400;line-height:1.25;">${escapeHtml(heading)}</h1>
          <div aria-hidden="true" style="width:96px;height:1px;margin:24px 0 32px;background:#c91445;opacity:0.6;font-size:0;line-height:1px;">&nbsp;</div>
          <p style="margin:0 0 24px;font-size:16px;">${escapeHtml(intro)}</p>
          <table class="email-divider" role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #ebebeb;border-bottom:1px solid #ebebeb;">
            <tr><td style="padding:20px 0;">
              <h2 style="margin:0 0 4px;font-size:21px;font-weight:400;">${escapeHtml(title)}</h2>
              <p style="margin:0;font-size:15px;">${escapeHtml(summary)}</p>
              <p style="margin:12px 0 0;font-size:13px;">${escapeHtml(label)}</p>
              <p style="margin:2px 0 0;font-size:15px;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(code)}</p>
              <p style="margin:8px 0 0;font-size:13px;">${escapeHtml(deadline)} ${escapeHtml(validThrough)}</p>
            </td></tr>
          </table>
          <p style="margin:24px 0;font-size:16px;">${escapeHtml(instructions)}</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" bgcolor="#e75172" style="background-color:#e75172;background-image:radial-gradient(circle 283px at 0 50%,#ed6a75 0%,transparent 40%);border-radius:9999px;box-shadow:0 2px 6px rgba(0,0,0,0.04),0 4px 8px rgba(0,0,0,0.10);mso-padding-alt:12px 0;">
            <a href="${escapeHtml(url)}" style="display:block;padding:12px 0;border-radius:9999px;color:#ffffff;text-align:center;text-decoration:none;font-size:15px;font-weight:500;line-height:20px;">${escapeHtml(button)}</a>
          </td></tr></table>
          <p style="margin:24px 0;font-size:14px;">${escapeHtml(note)}</p>
          ${extra ? `<p style="margin:0 0 24px;font-size:14px;">${escapeHtml(extra)}</p>` : ''}
          <p style="margin:0 0 24px;font-size:14px;">Du hast eine Frage? Antworte einfach auf diese E-Mail.</p>
          <p style="margin:0;font-size:16px;">Herzliche Grüße<br>Philipp</p>
        </td></tr>
        <tr><td style="padding:24px 12px;font-size:12px;">
          <p style="margin:0 0 8px;">Falls der Button nicht funktioniert, öffne diesen Link:</p>
          <a class="email-link" href="${escapeHtml(url)}" style="color:#222222;overflow-wrap:anywhere;word-break:break-all;">${escapeHtml(url)}</a>
          <div align="center" style="margin:24px 0 12px;"><img class="email-logo-light" src="${escapeHtml(logoUrl)}" alt="loslasszen" width="130"><img class="email-logo-dark" src="${escapeHtml(darkLogoUrl)}" alt="loslasszen" width="130" style="display:none;mso-hide:all;"></div>
          <p>Medizinischer Hinweis: Die angebotenen Leistungen ersetzen keine ärztliche Behandlung oder Therapie. Bei gesundheitlichen Beschwerden konsultiere bitte einen Arzt.</p>
          <p style="margin:20px 0 0;">loslasszen · Körperarbeit mit Philipp<br><a class="email-link" href="mailto:${voucherReplyTo}" style="color:#222222;">${voucherReplyTo}</a> · <a class="email-link" href="https://loslasszen.de/impressum" style="color:#222222;">Impressum</a></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, html, text };
}
