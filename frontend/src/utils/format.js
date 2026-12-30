export function dateLabel(date) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric"
  });
}

export function priceLabel(event) {
  return event.currency + " " + event.ticketPrice.toLocaleString("en-US");
}
