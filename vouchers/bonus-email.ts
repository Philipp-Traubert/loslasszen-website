import { renderEmail, type EmailDetails } from './email.js';

export function bonusEmail(details: EmailDetails) {
  return renderEmail(details, {
    subject: 'Dein Weihnachtsbonus von 20 € für die nächste Sitzung',
    heading: 'Nach deiner Sitzung',
    intro: 'Danke für dein Vertrauen und unsere gemeinsame Kennenlern-Sitzung.',
    title: '20 € für deine nächste Sitzung',
    summary: 'Die nächste volle Sitzung kostet dich einmalig 100 € statt 120 €.',
    label: 'Dein persönlicher Bonuscode',
    deadline: 'Buche spätestens am',
    instructions: 'Buche innerhalb von 30 Tagen nach deiner Kennenlern-Sitzung. Der Termin selbst darf später stattfinden.',
    button: 'Nächste Sitzung buchen',
    note: 'Nutze für die Buchung dieselbe E-Mail-Adresse. Antworte danach auf diese E-Mail mit deinem Bonuscode und dem gebuchten Termin.',
    extra: 'Die Anzahlung bleibt gleich. Ich ziehe die 20 € vom Restbetrag vor Ort ab.',
  });
}
