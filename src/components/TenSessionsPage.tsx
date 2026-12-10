import { Footer } from './Footer';
import { ArrowDown, ArrowDownRight, ArrowUp } from 'lucide-react';
import { GlassPanel } from './GlassPanel';
import { Layout } from './Layout';
import { TopNav } from './TopNav';
import branch from '../assets/branch-transparent.webp';
import './ten-sessions.css';

// Die Texte folgen dem bestehenden Kundenüberblick und können hier ersetzt werden.
export const phases = [
  {
    range: 'Sitzungen 1–3', title: 'Äußere Schichten klären',
    description: 'Atmung, Stand und seitliche Linien bekommen mehr Raum. Der Körper findet erste Länge und Orientierung.',
    sessions: [
      { number: 'Sitzung 1', title: 'Atemraum', text: 'Brustkorb, Taille, Schultern und Becken stehen im Mittelpunkt. Die Arbeit lädt dazu ein, der Atmung mehr Raum zu geben.' },
      { number: 'Sitzung 2', title: 'Stand', text: 'Füße, Sprunggelenke und Beine stehen im Mittelpunkt. Es geht darum, den Stand und die Verbindung zum Boden zu erkunden.' },
      { number: 'Sitzung 3', title: 'Seitenlinie', text: 'Die seitlichen Körperlinien, Rippen und Gürtel stehen im Mittelpunkt. Ihre Beziehung zueinander kann mehr Beweglichkeit und Balance ermöglichen.' },
    ],
  },
  {
    range: 'Sitzungen 4–6', title: 'Becken und Kern organisieren',
    description: 'Wir arbeiten an den Verbindungen unterhalb und oberhalb des Beckens sowie an seiner Beweglichkeit. Sitzung 4 und 5 müssen innerhalb einer Woche stattfinden.',
    sessions: [
      { number: 'Sitzung 4', title: 'Unterhalb des Beckens', text: 'Die Verbindungen von Beinen und Rücken zum Becken stehen im Fokus. Das bereitet die Arbeit oberhalb des Beckens vor.' },
      { number: 'Sitzung 5', title: 'Oberhalb des Beckens', text: 'Körpermitte und Lendenbereich folgen auf Sitzung 4. Ziel sind Beweglichkeit im Becken und ein Gefühl von Aufrichtung.' },
      { number: 'Sitzung 6', title: 'Rotatoren', text: 'Die Muskeln für die Drehbewegung der Hüfte sowie Beine, Becken und Kreuzbein werden für ein leichteres Zusammenspiel betrachtet.' },
    ],
  },
  {
    range: 'Sitzung 7', title: 'Kopf und Körper verbinden',
    description: 'Dieser Schritt ist dem Nacken und Kopf gewidmet und „setzt den Kopf wieder richtig auf den Körper“.',
    sessions: [
      { number: 'Sitzung 7', title: 'Kopf und Nacken', text: 'Nacken, Gesicht, Mundraum, Schädel und Schultern stehen im Mittelpunkt. In dieser Sitzung werden Kopf und Körper zueinander ausgerichtet und in Verbindung gebracht.' },
    ],
  },
  {
    range: 'Sitzungen 8–10', title: 'Das Ganze integrieren',
    description: 'Schultergürtel, Beckengürtel sowie innere und äußere Schichten werden in Beziehung gebracht.',
    sessions: [
      { number: 'Sitzungen 8–9', title: 'Schulter und Becken', text: 'Schultergürtel und Beckengürtel werden als Paar betrachtet. Welcher Bereich zuerst im Mittelpunkt steht, richtet sich nach deinem Körper.' },
      { number: 'Sitzung 10', title: 'Abschluss', text: 'Die Arbeit wird als Ganzes zusammengeführt: vom Kopf bis zu den Füßen, mit Blick auf innere und äußere Schichten sowie Haltung und Bewegung.' },
    ],
  },
];

export function TenSessionsPage() {
  return (
    <Layout fixedBlossoms={false}>
      <TopNav />
      <main className="ten-sessions" id="top" lang="de">
        <div className="ten-sessions-branch" aria-hidden="true"><img src={branch} alt="" /></div>
        <GlassPanel className="ten-sessions-hero">
          <h1 className="heading-xl">Die zehn Sitzungen im Überblick</h1>
          <div className="separator" aria-hidden="true" />
          <p className="text-body ten-sessions-lead">Ein klarer Prozess, der deinem Körper Schritt für Schritt mehr Raum, Orientierung und Zusammenhang geben kann.</p>
          <a className="ten-sessions-link" href="#phasen">Die vier Phasen entdecken <ArrowDown size={17} aria-hidden="true" /></a>
        </GlassPanel>

        <section className="ten-sessions-overview" id="phasen" aria-labelledby="phases-heading">
          <GlassPanel className="ten-sessions-overview-panel">
            <div className="ten-sessions-section-heading">
              <h2 className="heading-lg" id="phases-heading">Ein Weg, vier Phasen</h2>
              <p className="text-body">Wähle eine Phase und entdecke, welche Sitzungen zu ihr gehören.</p>
            </div>
            <nav className="ten-sessions-phase-grid" aria-label="Die vier Phasen">
              {phases.map((phase, index) => (
                <a className="ten-sessions-phase-card" href={`#phase-${index + 1}`} key={phase.title}>
                  <span className="ten-sessions-card-number" aria-hidden="true">0{index + 1}</span>
                  <span className="ten-sessions-card-body"><span className="ten-sessions-range">{phase.range}</span><strong>{phase.title}</strong></span>
                  <ArrowDownRight className="ten-sessions-card-arrow" size={19} aria-hidden="true" />
                </a>
              ))}
            </nav>
          </GlassPanel>
        </section>

        <div className="ten-sessions-phases">
          {phases.map((phase, index) => (
            <section id={`phase-${index + 1}`} key={phase.title} aria-labelledby={`phase-heading-${index + 1}`}>
              <GlassPanel className="ten-sessions-phase-panel">
                <div className="ten-sessions-phase-header">
                  <span className="ten-sessions-phase-number">0{index + 1}</span>
                  <div><p className="ten-sessions-range">{phase.range}</p><h2 className="heading-lg" id={`phase-heading-${index + 1}`}>{phase.title}</h2><p className="text-body">{phase.description}</p></div>
                </div>
                <div className="ten-sessions-details">
                  {phase.sessions.map(session => (
                    <details key={session.number}>
                      <summary><span className="ten-sessions-detail-number">{session.number}</span><span className="ten-sessions-detail-title">{session.title}</span><span className="ten-sessions-detail-icon" aria-hidden="true" /></summary>
                      <p className="text-body">{session.text}</p>
                    </details>
                  ))}
                </div>
              </GlassPanel>
            </section>
          ))}
        </div>

        <GlassPanel className="ten-sessions-closing">
          <h2 className="heading-lg">Eine Landkarte, kein starres Programm</h2>
          <div className="separator" aria-hidden="true" />
          <div className="text-body ten-sessions-closing-copy">
            <p>Die Sitzungen bauen aufeinander auf: Zuerst schaffen wir Raum, dann widmen wir uns der Basis und führen die Arbeit schließlich zusammen. Darum ist es sinnvoll, den Integrationsbogen zu Ende zu begleiten.</p>
            <p>Die Reihenfolge gibt Orientierung. Gleichzeitig folgt jede Sitzung dem, was dein Körper gerade braucht. Sie bleibt Teil eines größeren Ganzen.</p>
          </div>
          <a className="ten-sessions-link" href="#phasen">Zurück zu den Phasen <ArrowUp size={17} aria-hidden="true" /></a>
        </GlassPanel>
      </main>
      <Footer />
    </Layout>
  );
}
