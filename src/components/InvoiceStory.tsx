import { lazy, Suspense, type ReactNode, type RefObject } from "react";
import "./InvoiceStory.css";

const CashFlowMachine = lazy(() => import("./CashFlowMachine"));

export const invoiceChapters = [
  { label: "Diagnose", title: "Sales rose. Cash got stuck.", description: "EAW traces an overdue invoice to a gap between Sales and Finance. Nobody owns the follow-up." },
  { label: "Decide", title: "Find the missing piece.", description: "EAW and leadership give Finance ownership of follow-up and agree to test the change in one business unit." },
  { label: "Execute", title: "Run the invoice again.", description: "EAW helps the two teams run the pilot. This time Finance sends the reminder and logs the payment." },
  { label: "Measure", title: "See what the change delivered.", description: "Leadership compares the pilot with the baseline before deciding whether to expand it." },
];

export default function InvoiceStory({ step, progress, reduced, active, children }: {
  step: number;
  progress: RefObject<number>;
  reduced: boolean;
  active: boolean;
  children: ReactNode;
}) {
  const captions = [
    "INV-1042 stalled · No follow-up owner",
    "EAW’s intervention · Finance owns follow-up",
    "INV-1042 moving · Finance sends a reminder",
    "INV-1042 paid · Finance records the payment",
  ];
  return <figure className="cash-story" data-phase={invoiceChapters[step].label.toLowerCase()}>
    {active && <Suspense fallback={null}><CashFlowMachine progress={progress} step={step} reduced={reduced} /></Suspense>}
    {children}
    {step === 3 && <dl className="cash-results" aria-label="Illustrative pilot results">
      <div><dt>Average collection time</dt><dd>42 → 31 days</dd></div>
      <div><dt>Share of overdue invoices</dt><dd>24% → 15%</dd></div>
    </dl>}
    <figcaption className="cash-story-caption">
      <span>{captions[step]}</span>
      <small>Illustrative case</small>
    </figcaption>
  </figure>;
}
