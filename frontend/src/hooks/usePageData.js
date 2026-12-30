import { useEffect, useState } from "react";
import { toast } from "../services/feedback";

export default function usePageData(load, errorMessage) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [request, setRequest] = useState(0);
  const [finished, setFinished] = useState(-1);

  useEffect(() => {
    let active = true;
    async function fetchData() {
      try {
        const result = await load();
        if (active) {
          setData(result);
          setError(false);
        }
      } catch {
        if (active) {
          setError(true);
          toast.error(errorMessage);
        }
      } finally {
        if (active) setFinished(request);
      }
    }
    fetchData();
    return () => { active = false; };
  }, [load, errorMessage, request]);

  return {
    data,
    error: error && data === null,
    refreshing: finished !== request,
    refresh: () => setRequest(n => n + 1),
  };
}
