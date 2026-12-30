const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo" });
export function today() {
  return calendar.format(new Date());
}
