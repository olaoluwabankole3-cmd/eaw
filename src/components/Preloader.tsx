import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import brandArtwork from "../assets/images/brand_logo_1779485806217.png";
import "./Preloader.css";

const words = ["Strategy.", "Systems.", "Execution."];

export default function Preloader({ onComplete }: { onComplete: () => void }) {
  const complete = useRef(onComplete);
  complete.current = onComplete;

  useEffect(() => {
    // Release the page if a background tab suspends the CSS animation.
    const fallback = window.setTimeout(() => complete.current(), 3200);
    return () => window.clearTimeout(fallback);
  }, []);

  return (
    <div className="brand-intro" id="luxury-preloader-splash"
      onAnimationEnd={(event) => { if (event.target === event.currentTarget) onComplete(); }}
      onKeyDown={(event) => { if (event.key === "Escape") onComplete(); }}>
      <div className="brand-intro-content">
        <div className="brand-intro-lettering">
          <p>Ed Alfie &amp; Winmax Advisory</p>
          <p className="sr-only">{words.join(" ")}</p>
          <div aria-hidden="true" className="brand-intro-words">
            {words.map((word) => <div key={word}><span>{word}</span></div>)}
          </div>
        </div>
        <div className="brand-intro-mark" aria-hidden="true">
          <div className="brand-intro-crest">
            <img src={brandArtwork} alt="" fetchPriority="high" />
          </div>
        </div>
        <div className="brand-intro-rule" aria-hidden="true" />
      </div>
      <button type="button" className="brand-intro-skip" onClick={onComplete}>
        Skip intro <ArrowUpRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
