import { ArrowRight, Check, Clock3, FileText } from "lucide-react";
import "./InvoiceStory.css";

export const invoiceChapters = [
  {
    label: "Diagnose",
    title: "Sales are up. Cash is tight.",
    description: "EAW follows an overdue invoice and finds the gap. Sales issued it. Finance expected Sales to chase it. Neither team owned the follow-up.",
  },
  {
    label: "Decide",
    title: "Give the follow-up an owner.",
    description: "EAW and leadership choose one business unit for the pilot. Finance owns overdue invoices and reviews open balances with Sales each week.",
  },
  {
    label: "Execute",
    title: "Run the same invoice through again.",
    description: "EAW helps the teams test the new workflow. This time Finance receives the invoice, sends the reminder, and logs the payment.",
  },
  {
    label: "Measure",
    title: "Did cash come in sooner?",
    description: "EAW helps leadership compare collection times and overdue balances with the starting point, then decide whether to expand the pilot.",
  },
];

const states = [
  { label: "Before the pilot", status: "OVERDUE", detail: "No follow-up owner", position: "stalled" },
  { label: "EAW’s recommendation", status: "ASSIGNED", detail: "Owner: Finance", position: "assigned" },
  { label: "During the pilot", status: "FOLLOWED UP", detail: "Finance contacts the customer", position: "followed" },
  { label: "Pilot review", status: "PAID", detail: "Finance records the payment", position: "paid" },
];

export default function InvoiceStory({ step }: { step: number }) {
  const state = states[step];
  return <figure className="invoice-story" data-phase={state.position} aria-label="Illustrative invoice handoff">
    <figcaption>
      <span>{state.label}</span>
      <small>Illustrative case</small>
    </figcaption>

    <div className="invoice-scene">
      <div className="invoice-rail" aria-hidden="true" />
      <div className="invoice-stations">
        <div><strong>Sales</strong><span>Issues invoice</span></div>
        <div><strong>{step === 0 ? "Handoff gap" : "Finance"}</strong><span>{step === 0 ? "No owner" : "Owns follow-up"}</span></div>
        <div><strong>Customer</strong><span>{step === 3 ? "Payment recorded" : "Payment due"}</span></div>
      </div>
      <div className="invoice-traveler">
        <div className="invoice-document">
          <span className="invoice-document-type"><FileText size={14} aria-hidden="true" /> Invoice</span>
          <strong>INV-1042</strong>
          <div className="invoice-paper-rule" aria-hidden="true" />
          <span className="invoice-status">
            {step === 0 ? <Clock3 size={13} aria-hidden="true" /> : step === 3 ? <Check size={13} aria-hidden="true" /> : <ArrowRight size={13} aria-hidden="true" />}
            {state.status}
          </span>
          <span className="invoice-detail">{state.detail}</span>
        </div>
      </div>
    </div>

    <div className="invoice-result">
      {step === 3 ? <>
        <div><strong>Average collection time</strong><span>42 → 31 days</span></div>
        <div><strong>Overdue share of invoices</strong><span>24% → 15%</span></div>
      </> : (
        <p>{[
          "Invoice issued. No reminder sent.",
          "One owner, one pilot team, one weekly review.",
          "A named owner follows the invoice through to payment.",
        ][step]}</p>
      )}
    </div>
  </figure>;
}
