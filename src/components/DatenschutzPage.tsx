import { Layout } from './Layout';
import { TopNav } from './TopNav';
import { GlassPanel } from './GlassPanel';
import { SumiEImage } from './SumiEImage';
import { Footer } from './Footer';
import sumiBranch from '../assets/branch-transparent.webp';
import paperTexture from '../assets/b67594e9b3c439245fdadadaacf25076d0420eda Large.jpeg';

export function DatenschutzPage() {
  return (
    <Layout fixedBackground={false} fixedBlossoms={false}>
      <TopNav />
      <div className="landing-page-flow" id="top">
        <section className="intro-shell impressum-shell">
          <div className="intro-sticky-stage" aria-hidden="true">
            <div className="intro-paper-texture" style={{ backgroundImage: `url(${paperTexture})` }} />
            <SumiEImage src={sumiBranch} alt="" className="sumi-e-image--section" />
          </div>
          <main className="content-section intro-content-section impressum-content-section">
            <GlassPanel className="glass-panel-custom impressum-glass-panel privacy-glass-panel">
              <div className="space-y-8"><div><h1 className="heading-lg">Datenschutzerklärung</h1><div className="separator" /></div>
              <div className="text-body impressum-page-body">
<section className="impressum-section"><h3>Verantwortlicher und Kontakt</h3>
<p>Verantwortlich für die Verarbeitung personenbezogener Daten auf dieser Website ist:</p>
<p>Philipp Traubert  <br />Schillerstr. 3  <br />16225 Eberswalde  <br />E-Mail: <a href="mailto:jetzt@loslasszen.de">jetzt@loslasszen.de</a>  <br />Telefon: <a href="tel:+4915256934647">+49 152 56934647</a></p>
</section>
<section className="impressum-section"><h3>Deine Rechte</h3>
<p>Du hast unter den gesetzlichen Voraussetzungen das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit. Beruht die Verarbeitung auf deiner Einwilligung, kannst du diese jederzeit mit Wirkung für die Zukunft widerrufen. Du kannst einer Verarbeitung, die auf berechtigten Interessen beruht, unter den Voraussetzungen von Art. 21 DSGVO widersprechen. Bei Direktwerbung kannst du jederzeit widersprechen.</p>
<p>Außerdem kannst du dich bei einer Datenschutzaufsichtsbehörde beschweren. Für Brandenburg ist dies die <a href="https://www.lda.brandenburg.de/lda/de/service/formulare-und-musterschreiben/beschwerdeformular/">Landesbeauftragte für den Datenschutz und für das Recht auf Akteneinsicht Brandenburg</a>.</p>
</section>
<section className="impressum-section"><h3>Bereitstellung der Website</h3>
<p>Beim Aufruf der Website entstehen technische Anfragen. Dabei werden insbesondere die IP-Adresse, der Zeitpunkt und das Ziel der Anfrage sowie Angaben zu Browser und Betriebssystem verarbeitet. Die Verarbeitung dient der Auslieferung und dem sicheren Betrieb der Website. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO; mein berechtigtes Interesse liegt in der sicheren Bereitstellung der Website. Die Website wird über Vercel bereitgestellt. Weitere Informationen findest du in den <a href="https://vercel.com/legal/privacy-notice">Datenschutzhinweisen von Vercel</a>.</p>
</section>
<section className="impressum-section"><h3>Kontakt</h3>
<p>Wenn du mich per E-Mail oder Telefon kontaktierst, verarbeite ich deine Kontaktdaten und den Inhalt deiner Anfrage, um sie zu beantworten und gegebenenfalls eine Zusammenarbeit vorzubereiten. Bei vorvertraglichen oder vertraglichen Anfragen ist Art. 6 Abs. 1 lit. b DSGVO die Rechtsgrundlage. Bei anderen Anfragen ist es Art. 6 Abs. 1 lit. f DSGVO; mein berechtigtes Interesse ist die Beantwortung deiner Anfrage. Für geschäftliche E-Mails nutze ich Google Workspace. Bitte sende mir über gewöhnliche E-Mail keine besonders vertraulichen Gesundheitsinformationen.</p>
</section>
<section className="impressum-section"><h3>Terminbuchung</h3>
<p>Für die Terminvereinbarung verlinke ich auf Cal.com. Dort werden die zur Terminorganisation benötigten Angaben verarbeitet, etwa Name, E-Mail-Adresse, gewählter Termin und deine Antworten im Buchungsformular. Das Formular fragt auch nach deinen Beschwerden und dem Anlass für den Termin. Deine Antwort kann Gesundheitsdaten enthalten. Ich nutze sie zur Vorbereitung auf unsere Sitzung. Weitere Informationen zum Anbieter findest du in der <a href="https://cal.com/privacy">Datenschutzerklärung von Cal.com</a>.</p>
</section>
<section className="impressum-section"><h3>Gutscheine und Zahlungen</h3>
<p>Wenn du einen Gutschein kaufst, verarbeite ich die Angaben, die für die Bestellung und Zustellung erforderlich sind. Dazu können E-Mail-Adresse, Gutscheinart, Betrag, Zahlungsstatus und Bestellkennung gehören. Für die Zahlungsabwicklung wirst du zu Stripe weitergeleitet. Auf der Bestätigungsseite wird deine Stripe-Sitzungskennung im Sitzungsspeicher deines Browsers gespeichert, damit deine Bestellung bis zu 15 Minuten lang auch nach einem Neuladen angezeigt werden kann. Der Sitzungsspeicher wird beim Schließen des Tabs gelöscht. Informationen zur Verarbeitung durch Stripe findest du im <a href="https://stripe.com/de/legal/privacy-center">Stripe Privacy Center</a>. Für den Versand von Gutschein-E-Mails wird Resend verwendet.</p>
</section>
<section className="impressum-section"><h3>Speicherdauer</h3>
<p>Für gewöhnliche Buchungsdaten und Anfragen ist eine Aufbewahrung von 24 Monaten nach dem Termin beziehungsweise dem letzten Kontakt vorgesehen. Diese Frist ist noch nicht umgesetzt. Buchungsdaten, Gutscheinbestellungen und geschäftliche E-Mails werden derzeit ohne festgelegte Löschfrist aufbewahrt. Gesetzliche Aufbewahrungspflichten für bestimmte Geschäftsunterlagen sind gesondert zu berücksichtigen.</p>
</section>
<section className="impressum-section"><h3>Google Analytics</h3>
<p>Mit deiner Einwilligung nutze ich Google Analytics 4, um Seitenaufrufe auszuwerten. Dabei können Nutzungsdaten, technische Informationen und Kennungen verarbeitet sowie Cookies gesetzt werden. Rechtsgrundlagen sind § 25 Abs. 1 TDDDG für den Zugriff auf dein Endgerät und Art. 6 Abs. 1 lit. a DSGVO für die Verarbeitung personenbezogener Daten. Anbieter für Nutzerinnen und Nutzer im Europäischen Wirtschaftsraum ist Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Weitere Google-Gesellschaften können beteiligt sein und Daten außerhalb des Europäischen Wirtschaftsraums verarbeiten.</p>
<p>Für Nutzer- und Ereignisdaten sind in der Google-Analytics-Property 14 Monate eingestellt. Weitere Informationen findest du in den <a href="https://policies.google.com/privacy?hl=de">Datenschutzhinweisen von Google</a> und bei <a href="https://support.google.com/analytics/answer/7667196?hl=de">Google zur Datenaufbewahrung</a>.</p>
</section>
<section className="impressum-section"><h3>Google Ads</h3>
<p>Mit deiner Einwilligung nutze ich Google Ads, um die Wirkung meiner Anzeigen zu messen. Dabei können Cookies, technische Daten und Werbekennungen verarbeitet werden. Rechtsgrundlagen sind § 25 Abs. 1 TDDDG und Art. 6 Abs. 1 lit. a DSGVO. Anbieter ist Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Google kann Daten außerhalb des Europäischen Wirtschaftsraums verarbeiten. Je nach besuchter Seite kann bereits der Zusammenhang mit einem Angebot für Körperarbeit Rückschlüsse auf Interessen zulassen. Informationen zur Datenverarbeitung findest du bei <a href="https://business.safety.google/privacy/">Google</a>.</p>
<p>Wenn du der Anzeigenmessung zustimmst und Stripe den Gutscheinkauf als bezahlt bestätigt, kann Google ein Kaufereignis mit Betrag, Währung und einer pseudonymen Bestellkennung erhalten. Die Kennung hilft, doppelte Zählungen zu vermeiden. Name, E-Mail-Adresse und Angaben zu Beschwerden werden nicht als Ereignisparameter übermittelt.</p>
</section>
<section className="impressum-section"><h3>Cookies und Einwilligung</h3>
<p>Für Google Analytics und die Messung von Google-Anzeigen kannst du deine Einwilligung getrennt erteilen. Du kannst deine Auswahl jederzeit über „Cookie-Einstellungen“ ändern und eine Einwilligung mit Wirkung für die Zukunft widerrufen. Deine Auswahl wird für bis zu 180 Tage im lokalen Speicher deines Browsers gespeichert.</p>
</section>
<section className="impressum-section"><h3>Schrift und Bewertungen</h3>
<p>Die Schriftart Tenor Sans wird lokal von dieser Website bereitgestellt. Die Website zeigt Google-Bewertungen. Bewertungsdaten werden über eine eigene Serverfunktion von Google-Schnittstellen abgerufen. Links zu Bewertungen führen zu Google.</p>
</section>
              </div></div>
            </GlassPanel>
          </main>
        </section>
      </div>
      <Footer />
    </Layout>
  );
}
