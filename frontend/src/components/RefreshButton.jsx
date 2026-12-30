import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

export default function RefreshButton({ onRefresh, refreshing, disabled = false }) {
  const [animating, setAnimating] = useState(false);

  // Give even a fast local response one visible turn.
  useEffect(() => {
    if (!animating) return;
    const timer = setTimeout(() => setAnimating(false), 600);
    return () => clearTimeout(timer);
  }, [animating]);

  const spinning = refreshing || animating;
  return (
    <button
      type="button"
      className="secondary es-refresh"
      onClick={() => { setAnimating(true); onRefresh(); }}
      disabled={spinning || disabled}
      aria-busy={spinning}
    >
      <RefreshCw size={16} aria-hidden="true"
        className={spinning ? "animate-spin [animation-duration:600ms]" : ""} />
      Refresh
    </button>
  );
}
