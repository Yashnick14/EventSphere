export function requireValue(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { httpStatus: status });
}

export function checkCapacity(value) {
  requireValue(Number.isSafeInteger(value) && value > 0, "Enter a positive whole capacity.");
  return value;
}

export function checkContent(body) {
  const text = body.description;
  requireValue(typeof text === "string" && text.trim() && text.length <= 3000, "Check the description.");
  const content = { description: text.trim() };
  if (body.bannerUrl !== undefined) {
    requireValue(["", "/cinema/concert.jpg", "/cinema/theatre.jpg", "/cinema/camera.jpg"].includes(body.bannerUrl), "Choose a valid banner.");
    content.bannerUrl = body.bannerUrl;
  }
  return content;
}

export function checkDetails(body) {
  const { category, eventDate, eventTime, ticketPrice } = body;
  const details = { category, eventDate, eventTime, ticketPrice, ...checkContent(body) };
  for (const field of ["title", "venue"]) {
    const value = body[field];
    requireValue(typeof value === "string" && value.trim() &&
      value.length <= 120, "Check the " + field + ".");
    details[field] = value.trim();
  }
  requireValue(["Music","Theatre","Workshops"].includes(category), "Choose a category.");
  requireValue(typeof eventDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(eventDate) &&
    Number.isFinite(Date.parse(eventDate)) && new Date(eventDate).toISOString().startsWith(eventDate) &&
    typeof eventTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime) &&
    Date.parse(eventDate + "T" + eventTime + ":00+05:30") > Date.now(), "Choose a future date and time in Sri Lanka.");
  requireValue(Number.isSafeInteger(ticketPrice) && ticketPrice > 0, "Enter a positive whole LKR price.");
  return details;
}
