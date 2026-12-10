import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import "./AdvisoryDesign.css";

type InstrumentKind = "alignment" | "method" | "services" | "people" | "calendar" | "archive" | "bench";
type Reading = readonly [label: string, detail: string];

export const readings = {
  alignment: [
    ["Strategy", "Establish what the business needs to change."],
    ["Systems", "Give the team the tools and processes to make it happen."],
    ["Execution", "Put the change to work and measure the result."],
  ],
  services: [
    ["Commercial growth", "Improve how products reach and serve their markets."],
    ["Operational performance", "Clarify ownership, reporting and controls."],
    ["Finance and systems", "Reduce reconciliation work and get a clearer view of cash."],
  ],
  people: [
    ["Commercial strategy", "Bring practical market and sales experience to the engagement."],
    ["Technology", "Build workflows and systems around the work people actually do."],
    ["Finance", "Connect controls and reporting to everyday decisions."],
  ],
  calendar: [
    ["Business challenge", "Tell us what is getting in the way."],
    ["Your team", "Share who is involved and what you’ve tried."],
    ["Briefing", "Choose a preferred time to talk through the next step."],
  ],
  archive: [
    ["Markets", "Read about routes to market, distribution and growth."],
    ["Operations", "Explore practical ways to improve how teams execute."],
    ["Finance", "Find perspectives on cash flow, controls and capital."],
  ],
} as const satisfies Record<string, readonly Reading[]>;

function Instrument({ kind, index, count }: { kind: InstrumentKind; index: number; count: number }) {
  const style = { "--dial-angle": `${index * 360 / count}deg`, "--position": index } as CSSProperties;
  const dial = kind === "alignment" || kind === "method";
  return (
    <div className={`advisory-instrument advisory-instrument--${kind}`} style={style} aria-hidden="true">
      <div className="advisory-instrument-light" />
      <div className="advisory-instrument-assembly">
        <div className="advisory-instrument-base">
          {[0, 1, 2, 3].map((corner) => <i className="advisory-instrument-bolt" key={corner} />)}
          {dial ? (
            <>
              <div className="advisory-dial-track" />
              <div className="advisory-dial-rotor"><span /></div>
              <div className="advisory-dial-hub" />
            </>
          ) : (
            <div className="advisory-plate-bed">
              {[0, 1, 2].map((plate) => (
                <div className="advisory-plate" key={plate} data-selected={index % 3 === plate}>
                  <i /><i /><i />
                </div>
              ))}
              <div className="advisory-carriage" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdvisoryInstrument({ kind, items, selected, onSelect }: {
  kind: InstrumentKind;
  items: readonly Reading[];
  selected?: number;
  onSelect?: (index: number) => void;
}) {
  const [internalIndex, setInternalIndex] = useState(0);
  const reduced = useReducedMotion();
  const index = selected ?? internalIndex;
  const select = onSelect ?? setInternalIndex;
  const change = (amount: number) => select((index + amount + items.length) % items.length);
  const [label, detail] = items[index];

  return (
    <div className="advisory-scene">
      <Instrument kind={kind} index={index} count={items.length} />
      <div className="advisory-scene-readout">
        <motion.div key={index} initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} aria-live="polite" aria-atomic="true">
          <strong>{label}</strong>
          <p>{detail}</p>
        </motion.div>
        <div className="advisory-scene-controls" role="group" aria-label="Explore the illustration">
          <button type="button" aria-label="Previous view" onClick={() => change(-1)}><ChevronLeft size={19} /></button>
          <button type="button" aria-label="Next view" onClick={() => change(1)}><ChevronRight size={19} /></button>
        </div>
      </div>
    </div>
  );
}

export function AdvisoryMasthead({ eyebrow, title, description, children, heading = "h1" }: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  heading?: "h1" | "h2";
}) {
  const Heading = heading;
  const reduced = useReducedMotion();
  return (
    <header className="advisory-masthead">
      <motion.div className="advisory-masthead-copy" initial={reduced ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.18 }} transition={{ duration: 0.5 }}>
        <p className="advisory-overline">{eyebrow}</p>
        <Heading>{title}</Heading>
        <p>{description}</p>
      </motion.div>
      {children}
    </header>
  );
}

export function AdvisoryReadingProgress() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 34, restDelta: 0.001 });
  return <motion.div className="advisory-reading-progress" style={{ scaleX: reduced ? scrollYProgress : scaleX }} aria-hidden="true" />;
}

const principles = [
  ["Work alongside your team", "EAW’s operational partners work on site with the people responsible for delivery."],
  ["Give the work an owner", "Put clear responsibilities and reliable controls around handoffs, reporting and cash reconciliation."],
  ["Measure the change", "Track the results with your team and use the evidence to decide what to scale."],
];

export function AdvisoryOverview({ onApproach, onServices, onContact }: {
  onApproach: () => void;
  onServices: () => void;
  onContact: () => void;
}) {
  return (
    <div className="advisory-overview">
      <section id="about-section" className="advisory-anchor">
        <AdvisoryMasthead eyebrow="About EAW Advisory" title="Make strategy work in the real world."
          description="EAW works with leadership teams across West Africa to strengthen distribution, financial controls and the operating routines that sustain growth."
          heading="h2">
          <AdvisoryInstrument kind="alignment" items={readings.alignment} />
        </AdvisoryMasthead>
      </section>
      <section id="why-eaw-section" className="advisory-anchor advisory-principles">
        <p className="advisory-overline">How we work with you</p>
        <h2>From a plan to a way of working.</h2>
        <div className="advisory-principle-grid">
          {principles.map(([title, detail], i) => (
            <article key={title}>
              <div className={`advisory-principle-art advisory-principle-art--${i}`} aria-hidden="true"><i /><i /><i /></div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </article>
          ))}
        </div>
        <div className="advisory-overview-links">
          <button type="button" onClick={onApproach}>Explore our approach <ArrowUpRight size={17} /></button>
          <button type="button" onClick={onServices}>See our services <ArrowUpRight size={17} /></button>
          <button type="button" onClick={onContact}>Discuss a project <ArrowUpRight size={17} /></button>
        </div>
      </section>
    </div>
  );
}
