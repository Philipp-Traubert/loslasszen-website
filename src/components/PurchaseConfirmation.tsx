import { useEffect, useState } from 'react';
import { Layout } from './Layout';
import { TopNav } from './TopNav';
import { GlassPanel } from './GlassPanel';
import { SumiEImage } from './SumiEImage';
import { Footer } from './Footer';
import sumiBranch from '../assets/branch-transparent.webp';
import paperTexture from '../assets/b67594e9b3c439245fdadadaacf25076d0420eda Large.jpeg';

declare global { interface Window { __voucherCheckout?: string } }
type Status = { state: 'loading' | 'pending' | 'unavailable' } | { state: 'paid'; value: 60 | 100 };

export function PurchaseConfirmation() {
  const [status, setStatus] = useState<Status>({ state: 'loading' });
  useEffect(() => {
    const checkout = window.__voucherCheckout;
    if (!checkout) { setStatus({ state: 'unavailable' }); return; }
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check(attempt: number) {
      try {
        const response = await fetch('/api/voucher-conversion', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: checkout }), cache: 'no-store',
          credentials: 'same-origin', referrerPolicy: 'no-referrer',
        });
        if (!active) return;
        if (response.status === 202) {
          setStatus({ state: 'pending' });
          if (attempt < 6) timer = setTimeout(() => void check(attempt + 1), 10000);
          return;
        }
        if (!response.ok) throw new Error('Zahlung nicht verfügbar');
        const receipt = await response.json();
        if (!active) return;
        if (receipt.currency !== 'EUR' || ![60, 100].includes(receipt.value)) throw new Error('Unbekannte Bestellung');
        setStatus({ state: 'paid', value: receipt.value });
      } catch { if (active) setStatus({ state: 'unavailable' }); }
    }
    void check(0);
    return () => { active = false; clearTimeout(timer); };
  }, []);

  return (
    <Layout fixedBackground={false} fixedBlossoms={false}>
      <TopNav />
      <div className="landing-page-flow" id="top"><section className="intro-shell impressum-shell">
        <div className="intro-sticky-stage" aria-hidden="true">
          <div className="intro-paper-texture" style={{ backgroundImage: `url(${paperTexture})` }} />
          <SumiEImage src={sumiBranch} alt="" className="sumi-e-image--section" />
        </div>
        <main className="content-section intro-content-section impressum-content-section">
          <GlassPanel className="glass-panel-custom impressum-glass-panel privacy-glass-panel">
            <div className="space-y-8">
              <div><h1 className="heading-lg">Vielen Dank für dein Vertrauen</h1><div className="separator" /></div>
              <div className="text-body space-y-4">
                <p>Ich freue mich auf unsere gemeinsame Arbeit und darauf, dich dabei zu begleiten, loszulassen.</p>
                <section className="impressum-section" aria-live="polite">
                  <h3>Deine Bestellung</h3>
                  {status.state === 'paid' ? <p>Weihnachtsgutschein · {status.value === 60 ? 'Kennenlern-Sitzung' : 'Sitzung für Bestandskunden'}<br />
                    Betrag: {status.value} €<br />Zahlung bestätigt</p> : status.state === 'loading' ? <p>Deine Bestellung wird geprüft …</p>
                    : status.state === 'pending' ? <p>Stripe verarbeitet deine Zahlung noch. Du erhältst deinen Gutschein nach der Zahlungsbestätigung per E-Mail.</p>
                    : <p>Deine Bestelldetails konnten hier nicht angezeigt werden. Sobald die Zahlung bestätigt ist, erhältst du deinen Gutschein per E-Mail.</p>}
                </section>
                {status.state === 'paid' && <p>Deinen Gutschein erhältst du per E-Mail. Falls er nicht ankommt, melde dich gerne bei mir.</p>}
                <p>Wenn du vor unserer gemeinsamen Arbeit Fragen hast, bin ich gerne für dich da: <a href="mailto:jetzt@loslasszen.de">jetzt@loslasszen.de</a>.</p>
                <p>Herzlich<br />Philipp</p>
              </div>
              <a href="/" className="gradient-button">Zur Startseite</a>
            </div>
          </GlassPanel>
        </main>
      </section></div>
      <Footer />
    </Layout>
  );
}
