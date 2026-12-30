export function eventStats(events, bookings, admissions) {
  return events.filter(e => e.status === "PUBLISHED").map(e => ({
    eventId: e.eventId,
    title: e.title,
    eventDate: e.eventDate,
    capacity: e.totalCapacity,
    available: e.remainingCapacity,
    ...bookings.get(e.eventId),
    ...admissions.get(e.eventId),
  }));
}
