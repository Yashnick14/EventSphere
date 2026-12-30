import { useEffect, useState } from "react";

const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo" });
export function today() {
  return calendar.format(new Date());
}

export default function useEventDay() {
  const [day, setDay] = useState(today);
  useEffect(() => {
    function check() { setDay(today()); }
    const timer = setInterval(check, 10000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);
  return day;
}
