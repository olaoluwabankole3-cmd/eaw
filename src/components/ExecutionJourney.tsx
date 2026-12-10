import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import "./ExecutionJourney.css";

const ExecutionScene = lazy(() => import("./ExecutionScene"));

const chapters = [
  { title: "From the warehouse floor.", description: "Follow a delivery through a model Lagos distribution network." },
  { title: "See where delivery slows.", description: "The same truck crosses the network twice while a retailer waits for stock." },
  { title: "Give every stop a better route.", description: "Group nearby stops into one delivery loop and compare the two runs." },
  { title: "Bring the results into view.", description: "Connect what happened on the road to the measures your team reviews." },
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

function RouteToggle({ optimized, onSelect }: { optimized: boolean; onSelect: (optimized: boolean) => void }) {
  return <div className="execution-toggle" role="group" aria-label="Compare delivery routes">
    <button type="button" aria-pressed={!optimized} onClick={() => onSelect(false)}>Before</button>
    <button type="button" aria-pressed={optimized} onClick={() => onSelect(true)}>After</button>
  </div>;
}

function Indicators() {
  return <dl className="execution-indicators" aria-label="Illustrative reporting measures">
    <div><dt>On-time delivery</dt><dd>Delivery windows met</dd></div>
    <div><dt>Stock availability</dt><dd>Stores replenished</dd></div>
    <div><dt>Cash reconciliation</dt><dd>Receipts matched</dd></div>
  </dl>;
}

export default function ExecutionJourney({ children, onExplore }: { children: ReactNode; onExplore: () => void }) {
  const area = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [chapter, setChapter] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [active, setActive] = useState(false);
  const [loadScene, setLoadScene] = useState(false);
  const [comparison, setComparison] = useState<boolean | null>(null);
  const optimized = comparison ?? chapter >= 2;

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

  useEffect(() => { setComparison(null); }, [chapter]);

  const currentChapter = chapters[chapter];
  return <div className="execution-journey" ref={area}>
    <div className="execution-stage" ref={stage} data-revealed={revealed}>
      <div className="execution-opening" inert={revealed && !reduced}>
        {children}
      </div>
      <section className="execution-story" aria-label="How EAW brings strategy into execution" inert={!revealed && !reduced}>
        <div className="execution-visual">
          {loadScene && <Suspense fallback={null}>
            <ExecutionScene chapter={reduced ? 2 : chapter} optimized={optimized} active={active} reduced={reduced} />
          </Suspense>}
        </div>
        <div className="execution-copy">
          <p className="execution-eyebrow">Route-to-market advisory</p>
          <h2>{reduced ? "From the warehouse floor to the boardroom." : currentChapter.title}</h2>
          <p>{reduced ? "Explore how grouping deliveries can simplify a route, then see what the team can track." : currentChapter.description}</p>
          {(chapter >= 2 || reduced) && <RouteToggle optimized={optimized} onSelect={setComparison} />}
          <button className="execution-link" type="button" onClick={onExplore}>Explore route-to-market advisory <ArrowRight size={16} /></button>
        </div>
        {(chapter === 3 || reduced) && <Indicators />}
      </section>
      <div aria-hidden="true" className="execution-fabric execution-fabric--left" />
      <div aria-hidden="true" className="execution-fabric execution-fabric--right" />
    </div>
  </div>;
}

export function RouteToMarketPage({ onConsult }: { onConsult: () => void }) {
  const reduced = useReducedMotion();
  const [optimized, setOptimized] = useState(false);
  return <article className="execution-service">
    <header>
      <p className="execution-eyebrow">Advisory services</p>
      <h1>Route-to-Market &amp; Distribution Optimization</h1>
      <p>See where your distribution network loses time, redesign how it serves each outlet, and give your team a way to track the change.</p>
    </header>
    <div className="execution-service-demo">
      <div className="execution-visual"><Suspense fallback={null}>
        <ExecutionScene chapter={2} optimized={optimized} active reduced={reduced} />
      </Suspense></div>
      <div className="execution-service-controls">
        <RouteToggle optimized={optimized} onSelect={setOptimized} />
        <p>{optimized ? "Nearby deliveries share one loop through the network." : "Separate runs send the same truck back through streets it already covered."}</p>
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
