import { useCallback, useState } from "react";
import { toast } from "../services/feedback";

// Preserve state for retry controls while reporting each failed attempt.
export default function useNotice() {
  const [message, setMessage] = useState("");
  const report = useCallback((text, type = "error") => {
    setMessage(text);
    if (text) toast[type](text);
  }, []);
  return [message, report];
}
