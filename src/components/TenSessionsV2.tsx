import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { phases } from './TenSessionsPage';
import { Footer } from './Footer';
import { GlassPanel } from './GlassPanel';
import { Layout } from './Layout';
import { TopNav } from './TopNav';
import branch from '../assets/branch-transparent.webp';
import './ten-sessions-v2.css';

const phaseNames = ['Raum schaffen', 'Die Mitte finden', 'Kopf und Körper', 'Integration'];

export function TenSessionsV2() {
  const [selected, setSelected] = useState(0);
  const phase = phases[selected];
  const reduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const branchY = useTransform(scrollY, [0, 900], [0, 120]);
  const introY = useTransform(scrollY, [0, 700], [0, -16]);
  const mapY = useTransform(scrollY, [0, 900], [0, -24]);

  return (
    <Layout fixedBlossoms={false}>
      <TopNav />
      <main className="sessions-v2" id="top" lang="de">
        <motion.div className="sessions-v2-branch" aria-hidden="true" style={{ y: reduceMotion ? 0 : branchY }}><img src={branch} alt="" /></motion.div>
        <div className="sessions-v2-content">
          <motion.div style={{ y: reduceMotion ? 0 : introY }}>
          <GlassPanel className="sessions-v2-intro">
            <h1 className="heading-xl">Die zehn Sitzungen im Überblick</h1>
            <div className="separator" aria-hidden="true" />
            <div className="text-body sessions-v2-lead">
              <p>Die Sitzungen bauen aufeinander auf: Zuerst schaffen wir Raum, dann widmen wir uns der Basis und führen die Arbeit schließlich zusammen. Darum ist es sinnvoll, den Integrationsbogen zu Ende zu begleiten.</p>
              <p>Die Reihenfolge gibt Orientierung. Gleichzeitig folgt jede Sitzung dem, was dein Körper gerade braucht. Sie bleibt Teil eines größeren Ganzen.</p>
            </div>
            <a className="sessions-v2-text-link" href="#entdecken">Den Weg entdecken <ArrowDown size={17} aria-hidden="true" /></a>
          </GlassPanel>
          </motion.div>

          <section className="sessions-v2-explore" id="entdecken" aria-label="Die vier Phasen der Sitzungen">
            <motion.div style={{ y: reduceMotion ? 0 : mapY }}>
            <GlassPanel className="sessions-v2-map">
              <nav className="sessions-v2-nav" aria-label="Phasen auswählen">
                {phases.map((item, index) => (
                  <button type="button" className={`sessions-v2-phase-choice${selected === index ? ' is-selected' : ''}`} aria-pressed={selected === index} onClick={() => setSelected(index)} key={item.title}>
                    <span className="sessions-v2-phase-index">0{index + 1}</span>
                    <span className="sessions-v2-choice-text"><span>{phaseNames[index]}</span><small>{item.range}</small></span>
                  </button>
                ))}
              </nav>
              <div className="sessions-v2-phase" aria-live="polite" aria-atomic="true">
                <div className="sessions-v2-phase-intro">
                  <span className="sessions-v2-phase-count">{phase.range}</span>
                  <h3 className="heading-lg">{phase.title}</h3>
                  <p className="text-body">{phase.description}</p>
                </div>
                <div className="sessions-v2-session-list">
                  {phase.sessions.map(session => (
                    <article className="sessions-v2-session" key={session.number}>
                      <p className="sessions-v2-session-number">{session.number}</p>
                      <div><h4>{session.title}</h4><p className="text-body">{session.text}</p></div>
                    </article>
                  ))}
                </div>
              </div>
              <div className="sessions-v2-controls">
                <button type="button" onClick={() => setSelected(selected - 1)} disabled={selected === 0}><ArrowLeft size={17} aria-hidden="true" /> Vorherige Phase</button>
                <span>Phase {selected + 1} von {phases.length}</span>
                <button type="button" onClick={() => setSelected(selected + 1)} disabled={selected === phases.length - 1}>Nächste Phase <ArrowRight size={17} aria-hidden="true" /></button>
              </div>
              <div className="sessions-v2-cta">
                <button className="gradient-button" type="button" disabled><span className="gradient-button-content">Wähle dein 10-Schritte-Paket</span></button>
              </div>
            </GlassPanel>
            </motion.div>
          </section>
        </div>
      </main>
      <Footer />
    </Layout>
  );
}
