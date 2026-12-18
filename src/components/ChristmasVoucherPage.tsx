import { useState } from 'react';
import { christmasIntroCheckout, christmasReturningCheckout } from '../voucher-checkout';
import { Footer } from './Footer';
import { GlassPanel } from './GlassPanel';
import { GradientButton } from './GradientButton';
import { Layout } from './Layout';
import { TopNav } from './TopNav';
import { SumiEImage } from './SumiEImage';
import { InlineReviewsCarousel } from './reviews/InlineReviewsCarousel';
import winterBranch from '../assets/branch-winter-candles.png';
import './gift-voucher-section.css';
import './christmas-voucher.css';

function ReturningCheckout() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <form className="text-body" onSubmit={async event => {
      event.preventDefault();
      if (busy) return;
      const email = new FormData(event.currentTarget).get('email');
      setBusy(true);
      setError('');
      try {
        const response = await fetch('/api/voucher-checkout', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
        });
        if (response.ok) {
          window.location.assign((await response.json()).url);
          return;
        }
        setError(response.status === 409 ? 'Für diese E-Mail-Adresse gibt es bereits fünf Käufe oder offene Zahlungen. Offene Zahlungen verfallen nach 31 Minuten.'
          : response.status === 403 ? 'Der Verkauf ist aktuell nur für den internen Test freigeschaltet.'
          : 'Der Kauf ist derzeit nicht möglich. Bitte versuche es später erneut.');
      } catch {
        setError('Bitte prüfe deine Verbindung und versuche es erneut.');
      }
      setBusy(false);
    }}>
      <input
        className="christmas-email"
        aria-label="Deine E-Mail-Adresse für den Gutschein"
        placeholder="Deine E-Mail-Adresse für den Gutschein"
        type="email" name="email" autoComplete="email" required maxLength={254}
      />
      <button className="gradient-button" type="submit" disabled={busy}>{busy ? 'Stripe wird geöffnet …' : 'Weihnachtsgutschein jetzt kaufen'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function ChristmasVoucherPage() {
  return (
    <Layout winterBlossoms>
      <TopNav hideBooking />
      <main className="gift-shop christmas-voucher" lang="de">
        <section className="intro-shell">
          <div className="intro-sticky-stage" aria-hidden="true">
            <SumiEImage src={winterBranch} alt="" className="sumi-e-image--section" />
          </div>
          <div className="content-section intro-content-section">
            <GlassPanel className="glass-panel-custom home-intro-panel">
              <div className="space-y-12">
            <section aria-labelledby="christmas-heading" className="christmas-intro">
              <p className="text-body christmas-label">Körperarbeit in Eberswalde</p>
              <h1 id="christmas-heading" className="heading-xl">loslasszen<br />Weihnachts&shy;gutschein</h1>
              <h3 className="heading-md christmas-subheading">Lass endlich los, was dein Körper schon zu lange trägt.</h3>
              <div className="separator" aria-hidden="true" />
              <div className="text-body christmas-copy">
                <h2 className="heading-lg">60 Minuten Körperarbeit-Gutschein für 60 €. Wenn innerhalb von 30 Tagen eine weitere Sitzung gebucht wird, werden 20 € angerechnet.</h2>
                <p>Für dich selbst oder zum Verschenken.</p>
                <p>Für Menschen, die meine Arbeit zum ersten Mal kennenlernen.</p>
                <p>Diese Arbeit ist intensiv und nicht für Menschen gedacht, die nur eine oberflächliche Wellnessmassage suchen. Du solltest bereit sein, dich auf deinen Körper und den Prozess einzulassen.</p>
                {christmasIntroCheckout && <GradientButton href={christmasIntroCheckout}>60€ Weihnachtsgutschein kaufen</GradientButton>}
                <a className="christmas-returning-link" href="#christmas-alternative-heading">Hier zum Angebot für Bestandskunden</a>
              </div>
            </section>

            <section className="space-y-6" aria-labelledby="christmas-overview-heading">
              <h2 id="christmas-overview-heading" className="heading-lg">Auf einen Blick</h2>
              <div className="text-body">
                <ul className="pl-6 list-bullet">
                  <li>Ganzheitliche, nicht-medizinische Körperarbeit in Eberswalde.</li>
                  <li>Für Menschen, die bereit sind, ihre Schmerzen loszulassen.</li>
                  <li>Entspannung und Ausrichtung des Gewebes.</li>
                  <li>Sicherer und unterstützender Raum für alles was da ist.</li>
                  <li>Sitzungen dauern 60 Minuten.</li>
                </ul>
              </div>
            </section>

            <section className="space-y-8" aria-labelledby="christmas-session-heading">
              <h2 id="christmas-session-heading" className="heading-lg">Was dich in einer Sitzung erwartet</h2>
              <div className="space-y-6 text-body">
                <div>
                  <h3 className="heading-sm">Kurzes Ankommen und Einchecken</h3>
                  <p className="leading-relaxed">Was beschäftigt dich heute und wo soll meine Aufmerksamkeit hingehen? Was sind länger anhaltende Themen und Muster deines Körpers?</p>
                </div>
                <div>
                  <h3 className="heading-sm">Nackenarbeit zur Entspannung</h3>
                  <p className="leading-relaxed">Jede Sitzung beginnt und endet mit Nackenarbeit. Ein entspannter Nacken entspannt den ganzen Körper.</p>
                </div>
                <div>
                  <h3 className="heading-sm">Deine individuell angepasste Sitzung</h3>
                  <p className="leading-relaxed">Den Großteil der Sitzung arbeiten wir entsprechend deiner präsenten Beschwerden oder Schmerzen.</p>
                </div>
                <div>
                  <h3 className="heading-sm">Integration in deinen Körper</h3>
                  <p className="leading-relaxed">Zum Abschluss richten wir deinen Körper neu aus, um die Arbeit nachhaltig in dein System zu integrieren.</p>
                </div>
              </div>
            </section>

              </div>
            </GlassPanel>
          </div>
        </section>

        <div className="full-width-section christmas-voucher-content">
        <GlassPanel className="full-width-glass-panel">
          <InlineReviewsCarousel />
        </GlassPanel>

        <GlassPanel className="full-width-glass-panel">
          <div className="space-y-12">
            <section aria-labelledby="christmas-how-heading">
              <h2 id="christmas-how-heading" className="heading-lg">So funktioniert es</h2>
              <ol className="text-body christmas-steps">
                <li>Gutschein kaufen und digital per E-Mail erhalten.</li>
                <li>Selbst nutzen, digital verschenken oder ausdrucken.</li>
                <li>Termin über den Link auf dem Gutschein vereinbaren und den Gutscheincode eingeben.</li>
                <li>Nach meiner Bestätigung zum Termin in Eberswalde ankommen.</li>
              </ol>
              <p className="text-body christmas-followup">Nach der Kennenlern-Sitzung erhältst du den Weiterführungsbonus per E-Mail. Buche deine nächste Sitzung innerhalb von 30 Tagen, um ihn zu nutzen.</p>
            </section>

            <section aria-labelledby="christmas-faq-heading" className="christmas-rule gift-shop-how">
              <h2 id="christmas-faq-heading" className="heading-lg">Häufige Fragen</h2>
              <div className="text-body christmas-faq">
                <details><summary>Wie lange ist der Gutschein gültig?</summary><p>Ein im Jahr 2026 gekaufter Gutschein ist bis zum 31.12.2029 einlösbar. Das genaue Datum steht auf dem Gutschein.</p></details>
                <details><summary>Kann ich den Gutschein selbst nutzen oder verschenken?</summary><p>Ja. Du kannst ihn selbst nutzen oder vor der ersten Einlösung an eine andere Person weitergeben. Der Kennenlern-Gutschein ist für Menschen, die zum ersten Mal zu mir kommen. Den Weihnachtsgutschein für Bestandskund:innen kannst du selbst nutzen oder verschenken.</p></details>
                <details><summary>Wie vereinbare ich einen Termin?</summary><p>Nach dem Kauf erhältst du den Gutschein per E-Mail. Wähle „Termin mit Gutschein buchen“ und gib deinen Code ein. Für eine vollständig bezahlte Sitzung fällt keine Anzahlung an. Der Termin ist verbindlich, sobald ich ihn bestätigt habe.</p></details>
                <details><summary>Wie wird der Gutschein eingelöst?</summary><p>Der Kennenlern-Gutschein gilt für eine Kennenlern-Sitzung. Der Weihnachtsgutschein für Bestandskund:innen gilt für eine volle Sitzung. Die Einlösung erfolgt nach Terminvereinbarung und Verfügbarkeit. Eine Barauszahlung ist nicht möglich. Der Weihnachtsgutschein für Bestandskund:innen ist auf fünf Gutscheine pro Person begrenzt.</p></details>
              </div>
            </section>

            <section aria-labelledby="christmas-alternative-heading" className="christmas-rule">
              <h2 id="christmas-alternative-heading" className="heading-lg">Du kennst meine Arbeit bereits?</h2>
              <p className="text-body christmas-copy">Weihnachtsgutschein im Wert von 120 € für 100 €. Für dich selbst oder zum Verschenken.</p>
              <p className="text-body">Maximal fünf Gutscheine pro Person. Du kaufst jeweils einen Gutschein für 100 €.</p>
              {christmasReturningCheckout ? (
                <>
                  {new URLSearchParams(location.search).has('zahlung') && <p className="text-body" role="status">Sobald Stripe die Zahlung bestätigt, erhältst du deinen Gutschein per E-Mail.</p>}
                  <ReturningCheckout />
                </>
              ) : <p className="text-body">Der Online-Verkauf ist derzeit geschlossen.</p>}
            </section>

            <section className="christmas-rule" aria-labelledby="christmas-close-heading">
              <h2 id="christmas-close-heading" className="heading-lg">Zeit für Körperarbeit verschenken</h2>
              <p className="text-body">Ein Kennenlern-Gutschein für 60 € oder ein Weihnachtsgutschein für Bestandskund:innen für 100 €.</p>
            </section>
          </div>
        </GlassPanel>
        </div>
      </main>
      <Footer />
    </Layout>
  );
}
