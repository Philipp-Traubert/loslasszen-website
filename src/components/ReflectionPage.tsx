import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Download, Mail, Printer } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { GradientButton } from './GradientButton';
import { GlassPanel } from './GlassPanel';
import { Footer } from './Footer';
import { Layout } from './Layout';
import { TopNav } from './TopNav';
import branch from '../assets/branch-transparent.webp';
import paper from '../assets/b67594e9b3c439245fdadadaacf25076d0420eda Large.jpeg';
import './reflection.css';

const questions = [
  'Woran haben wir in der Sitzung gearbeitet?',
  'Wenn ich meinen Körper mit meiner Aufmerksamkeit scanne, was nehme ich dann wahr?',
  'Was fühlt sich nach der Sitzung anders an? Was ist gleich geblieben?',
  'Gibt es Veränderungen in Teilen des Körpers, an denen nicht gearbeitet wurde?',
  'Was möchte ich mir sonst noch notieren?',
  'Welche Fragen möchte ich zur nächsten Sitzung mitbringen?',
];

export function ReflectionPage() {
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ''));
  const [date, setDate] = useState('');
  const [direction, setDirection] = useState(1);
  const [questionHeight, setQuestionHeight] = useState<number>();
  const [summaryVisible, setSummaryVisible] = useState(false);
  const summaryRef = useRef<HTMLDivElement | null>(null);
  const questionObserver = useRef<ResizeObserver | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const reducedMotion = useReducedMotion();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const finished = step === questions.length;

  useEffect(() => () => questionObserver.current?.disconnect(), []);

  const measureQuestion = (element: HTMLDivElement | null) => {
    questionObserver.current?.disconnect();
    if (!element) return;
    questionObserver.current = new ResizeObserver(() => setQuestionHeight(element.offsetHeight));
    questionObserver.current.observe(element);
    setQuestionHeight(element.offsetHeight);
  };

  const sizeAnswer = (element: HTMLTextAreaElement | null) => {
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  };

  useEffect(() => {
    if (finished && summaryVisible) headingRef.current?.focus({ preventScroll: true });
  }, [finished, summaryVisible]);

  const move = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setSummaryVisible(false);
    setStep(next);
  };

  const notes = `Zeit zum Nachspüren\n${date ? `Datum der Sitzung: ${date}\n` : ''}\n${questions.map((question, index) => `${question}\n${answers[index].trim() || '–'}`).join('\n\n')}`;
  const exportPdf = async (print: boolean) => {
    setExporting(true);
    setExportError('');
    try {
      const { makeReflectionPdf } = await import('./reflection-pdf');
      const url = URL.createObjectURL(await makeReflectionPdf(questions, answers, date));
      if (print) {
        const frame = document.createElement('iframe');
        frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
        frame.onload = () => {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
        };
        frame.src = url;
        document.body.appendChild(frame);
        window.setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 120000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'zeit-zum-nachspueren.pdf';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setExportError('Die PDF konnte nicht erstellt werden. Bitte versuche es erneut.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout fixedBlossoms={false}>
      <TopNav hideBooking />
      <main className="reflection" lang="de">
        <img className="reflection-paper" src={paper} alt="" aria-hidden="true" />
        <img className="reflection-branch" src={branch} alt="" aria-hidden="true" />
        <GlassPanel className="reflection-panel">
          {step === -1 ? (
            <div className="reflection-intro reflection-enter">
              <h1 className="heading-xl">Zeit zum Nachspüren</h1>
              <div className="separator" />
              <p className="text-body">Nimm dir zu Hause noch einen Moment, um nachzuspüren und wahrzunehmen, wie es dir geht. Vielleicht fällt dir etwas auf, vielleicht auch nicht. Beides ist willkommen.</p>
              <p className="text-body">Die Fragen sind eine Einladung. Du kannst sie beantworten oder überspringen. Deine Notizen sind für dich bestimmt.</p>
              <p className="reflection-time">Etwa 3–5 Minuten · 6 Fragen</p>
              <GradientButton onClick={() => move(0)}>Beginnen</GradientButton>
              <p className="reflection-privacy">Deine Antworten bleiben während der Eingabe in diesem Browserfenster. Sie werden nicht an die Website gesendet und gehen beim Schließen verloren.</p>
            </div>
          ) : (
            <>
            {!finished && <div className="reflection-progress-track" role="progressbar" aria-label="Fortschritt" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={step + 1}><span style={{ height: `${((step + 1) / questions.length) * 100}%` }} /></div>}
            <motion.div className="reflection-question-stage" initial={false} animate={{ height: questionHeight ?? 'auto' }}
              transition={{ duration: reducedMotion ? 0 : (finished ? .85 : .45), ease: finished ? [0.45, 0, 0.2, 1] : [0.22, 1, 0.36, 1] }}
              onAnimationComplete={() => { if (finished && summaryRef.current) setSummaryVisible(true); }}>
            <AnimatePresence mode="wait" initial={false} custom={direction}>
            {finished ? (
            <motion.div key="summary" className="reflection-finish"
              ref={(element) => { summaryRef.current = element; measureQuestion(element); }}
              initial={{ opacity: 0, y: reducedMotion ? 0 : 24 }}
              animate={{ opacity: summaryVisible ? 1 : 0, y: summaryVisible ? 0 : (reducedMotion ? 0 : 24) }}
              exit={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
              transition={{ duration: reducedMotion ? 0 : .3, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden={!summaryVisible}>
              <h1 ref={headingRef} tabIndex={-1} className="heading-xl">Deine Notizen</h1>
              <p className="text-body">Du entscheidest, ob du etwas davon in der nächsten Sitzung teilen möchtest.</p>
              <label className="reflection-date">Datum der Sitzung <span>(freiwillig)</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
              <div className="reflection-summary">{questions.map((question, index) => <div key={question}><h2>{question}</h2><p>{answers[index].trim() || '–'}</p></div>)}</div>
              <div className="reflection-export">
                <GradientButton disabled={exporting} onClick={() => void exportPdf(false)}><Download size={18} aria-hidden="true" /> {exporting ? 'PDF wird erstellt …' : 'Notizen als PDF herunterladen'}</GradientButton>
                <a className="reflection-action" href={`mailto:?subject=${encodeURIComponent('Meine Notizen – Zeit zum Nachspüren')}&body=${encodeURIComponent(notes)}`}><Mail size={18} aria-hidden="true" /> E-Mail-Entwurf öffnen</a>
                <button className="reflection-action" type="button" disabled={exporting} onClick={() => void exportPdf(true)}><Printer size={18} aria-hidden="true" /> Drucken</button>
              </div>
              {exportError && <p role="alert" className="reflection-error">{exportError}</p>}
              <p className="reflection-privacy">Für die E-Mail öffnet sich dein E-Mail-Programm. Dort kannst du deine Adresse eintragen und den Versand selbst bestätigen. Die Website speichert deine Antworten nicht. Dein E-Mail-Anbieter verarbeitet die Nachricht beim Versand.</p>
              <button className="reflection-back" type="button" onClick={() => move(questions.length - 1)}><ArrowLeft size={17} aria-hidden="true" /> Antworten bearbeiten</button>
            </motion.div>
            ) : (
            <motion.div className="reflection-question" key={`question-${step}`} ref={measureQuestion}
              custom={direction}
              variants={{
                enter: (way: number) => ({ opacity: 0, y: reducedMotion ? 0 : way * 24 }),
                visible: { opacity: 1, y: 0 },
                leave: (way: number) => ({ opacity: 0, y: reducedMotion ? 0 : way * -24 }),
              }}
              initial="enter" animate="visible" exit="leave"
              transition={{ duration: reducedMotion ? 0 : .3, ease: [0.22, 1, 0.36, 1] }}>
              <div>
                <label htmlFor="reflection-answer" className="reflection-label">{questions[step]}</label>
                <div className={`reflection-input-row${answers[step] ? '' : ' is-empty'}`}>
                  <textarea ref={sizeAnswer} autoFocus id="reflection-answer" rows={3} value={answers[step]} onChange={(event) => { sizeAnswer(event.currentTarget); setAnswers((current) => current.map((answer, index) => index === step ? event.target.value : answer)); }} />
                </div>
                <div className="reflection-controls">
                  <GradientButton className="reflection-round" onClick={() => move(step + 1)}><span className="reflection-sr-only">{answers[step].trim() ? (step === questions.length - 1 ? 'Notizen ansehen' : 'Weiter') : 'Frage überspringen'}</span><ArrowDown size={20} aria-hidden="true" /></GradientButton>
                  <GradientButton className="reflection-round" onClick={() => move(step - 1)}><span className="reflection-sr-only">Zurück</span><ArrowUp size={20} aria-hidden="true" /></GradientButton>
                </div>
              </div>
            </motion.div>
            )}
            </AnimatePresence>
            </motion.div>
            </>
          )}
        </GlassPanel>
      </main>
      <Footer />
    </Layout>
  );
}
