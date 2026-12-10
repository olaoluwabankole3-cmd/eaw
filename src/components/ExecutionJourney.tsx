import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import "./ExecutionJourney.css";

const ExecutionScene = lazy(() => import("./ExecutionScene"));

const chapters = [
  {
    label: "Diagnose",
    title: "Find what is holding the business back.",
    description: "EAW works with leaders and frontline teams to trace problems through sales, operations, and finance.",
    evidence: ["Sales performance", "Operating costs", "Cash and controls"],
    output: "A clear diagnosis of where performance is breaking down.",
  },
  {
    label: "Decide",
    title: "Agree on the changes that matter most.",
    description: "EAW and the leadership team rank opportunities by business impact, then agree on what to tackle first.",
    evidence: ["Expected impact", "Effort to deliver", "Leadership decision"],
    output: "A short list of priorities and an owner for each one.",
  },
  {
    label: "Execute",
    title: "Put the plan to work with your team.",
    description: "EAW advisors work alongside managers to redesign workflows, coach frontline teams, and establish a review rhythm.",
    evidence: ["Process redesign", "Team coaching", "Weekly review"],
    output: "A plan the team can run, with owners and milestones.",
  },
  {
    label: "Measure",
    title: "Show leadership what changed.",
    description: "EAW helps the team compare performance with the baseline and use the evidence to decide what to adjust next.",
    evidence: ["Sales conversion", "Cost to serve", "Cash reconciliation"],
    output: "A scorecard management can use to make its next decision.",
  },
];

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  return reduced;
}

function Evidence({ items }: { items: string[] }) {
  return <ul className="execution-evidence" aria-label="What EAW reviews">
    {items.map((item) => <li key={item}>{item}</li>)}
  </ul>;
}

export default function ExecutionJourney({ children, onExplore }: { children: ReactNode; onExplore: () => void }) {
  const area = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [chapter, setChapter] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [active, setActive] = useState(false);
  const [loadScene, setLoadScene] = useState(false);


  useEffect(() => {
    const region = area.current;
    const pinned = stage.current;
    if (!region || !pinned) return;
    let frame = 0;
    function update() {
      frame = 0;
      if (!region || !pinned) return;
      const top = Number.parseFloat(getComputedStyle(pinned).top) || 0;
      const bounds = region.getBoundingClientRect();
      const distance = Math.max(1, bounds.height - pinned.offsetHeight);
      const progress = Math.min(1, Math.max(0, (top - bounds.top) / distance));
      const clamp = (value: number) => Math.max(0, Math.min(1, value));
      const open = clamp((progress - 0.12) / 0.24);
      const easedOpen = open * open * (3 - 2 * open);
      pinned.style.setProperty("--fabric-opacity", String(clamp(progress / 0.10)));
      pinned.style.setProperty("--fabric-travel", `${easedOpen * 108}%`);
      pinned.style.setProperty("--fabric-gather", String(1 - open * 0.34));
      const nextChapter = progress < 0.48 ? 0 : progress < 0.67 ? 1 : progress < 0.85 ? 2 : 3;
      setChapter(nextChapter);
      setRevealed(progress >= 0.12);
      setActive(reduced || (progress >= 0.12 && bounds.bottom > top && bounds.top < window.innerHeight));
      if (progress > 0.025 || reduced) setLoadScene(true);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [reduced]);

  const currentChapter = chapters[reduced ? 1 : chapter];
  return <div className="execution-journey" ref={area}>
    <div className="execution-stage" ref={stage} data-revealed={revealed}>
      <div className="execution-opening" inert={revealed && !reduced}>
        {children}
      </div>
      <section className="execution-story" aria-label="How EAW brings strategy into execution" inert={!revealed && !reduced}>
        <div className="execution-visual">
          {loadScene && <Suspense fallback={null}>
            <ExecutionScene chapter={reduced ? 1 : chapter} active={active} reduced={reduced} />
          </Suspense>}
        </div>
        <div className="execution-copy" key={currentChapter.label}>
          <p className="execution-eyebrow">How EAW advises · {currentChapter.label}</p>
          <h2>{currentChapter.title}</h2>
          <p>{currentChapter.description}</p>
          <p className="execution-output">{currentChapter.output}</p>
          <button className="execution-link" type="button" onClick={onExplore}>Explore an advisory engagement <ArrowRight size={16} /></button>
        </div>
        <Evidence items={currentChapter.evidence} />
      </section>
      <div aria-hidden="true" className="execution-fabric execution-fabric--left" />
      <div aria-hidden="true" className="execution-fabric execution-fabric--right" />
    </div>
  </div>;
}

export function RouteToMarketPage({ onConsult }: { onConsult: () => void }) {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  return <article className="execution-service">
    <header>
      <p className="execution-eyebrow">Advisory services</p>
      <h1>Route-to-Market &amp; Distribution Optimization</h1>
      <p>See where your distribution network loses time, redesign how it serves each outlet, and give your team a way to track the change.</p>
    </header>
    <div className="execution-service-demo">
      <div className="execution-visual"><Suspense fallback={null}>
        <ExecutionScene chapter={step} active reduced={reduced} />
      </Suspense></div>
      <div className="execution-service-controls">
        <div className="execution-toggle" role="group" aria-label="Advisory engagement stages">
          {chapters.map(({ label }, index) => <button key={label} type="button" aria-pressed={step === index} onClick={() => setStep(index)}>{label}</button>)}
        </div>
        <p>{[
          "EAW reviews sales coverage, delivery costs, and distributor performance with your team.",
          "Leadership agrees which territories, channels, or distributor roles to redesign first.",
          "EAW helps managers pilot the changes and builds a review rhythm with the people doing the work.",
          "Management compares coverage, cost to serve, and service levels with the baseline.",
        ][step]}</p>
      </div>
    </div>
    <div className="execution-service-method">
      <section><h2>Map the current network</h2><p>Review distributor coverage, delivery windows, stock handoffs, and where vehicles double back.</p></section>
      <section><h2>Redesign the delivery routes</h2><p>Group stops, clarify who owns each handoff, and pilot the changes with the team that runs the routes.</p></section>
      <section><h2>Review the results</h2><p>Use delivery, replenishment, and cash reconciliation measures to decide what to adjust before expanding.</p></section>
    </div>
    <button className="execution-link" type="button" onClick={onConsult}>Book an executive consultation <ArrowRight size={16} /></button>
  </article>;
}
