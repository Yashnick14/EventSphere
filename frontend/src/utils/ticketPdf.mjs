import { jsPDF } from "jspdf";

export function makeTicket(event, booking, ticket, date) {
  const pdf = new jsPDF({ unit: "pt", format: [360, 620] });
  const navy = "#071830", blue = "#0062ce", muted = "#526782", white = "#ffffff";
  const reference = booking.reservationId.slice(0, 8).toUpperCase();
  const count = ticket.quantity ?? 1;
  const group = count > 1;
  const money = value => booking.currency + " " + value.toLocaleString("en-US");
  const price = money(group ? booking.totalAmount ?? booking.ticketPrice * count : booking.ticketPrice);

  function text(value, x, y, size, color, align = "left", weight = "bold") {
    pdf.setFont("helvetica", weight).setFontSize(size).setTextColor(color);
    pdf.text(String(value), x, y, { align });
  }

  function fit(value, y, size, color, width, rows) {
    pdf.setFont("helvetica", "bold");
    let lines;
    do {
      pdf.setFontSize(size);
      lines = pdf.splitTextToSize(value, width);
      if (lines.length <= rows) break;
      size--;
    } while (size >= 8);
    if (lines.length > rows) throw new Error("Ticket text too long");
    lines.forEach((line, i) => text(line, 24, y + i * size * 1.1, size, color));
  }

  pdf.setFillColor(navy).rect(0, 0, 360, 158, "F");
  for (let r = 25; r <= 145; r += 10) {
    pdf.setDrawColor("#103666").circle(339, 15, r);
  }
  text("EventSphere", 24, 34, 17, white);
  text(group ? "GROUP PASS" : "E-TICKET", 336, 33, 10, white, "right");
  text(event.category.toUpperCase(), 24, 72, 10, "#75c6ff");
  fit(event.title, 106, 26, white, 312, 2);
  pdf.setFillColor(blue).rect(0, 158, 360, 4, "F");

  text("DATE", 24, 190, 9, muted);
  text("LOCAL TIME", 224, 190, 9, muted);
  text(date, 24, 210, 15, navy);
  text(event.eventTime, 224, 210, 15, navy);
  text("VENUE", 24, 238, 9, muted);
  fit(event.venue, 258, 15, navy, 312, 2);
  text(group ? "ADMITS " + count + " PEOPLE" : "ADMIT ONE", 24, 301, 13, blue);
  text(group ? "Total " + price : price, 336, 301, 12, navy, "right");
  pdf.setDrawColor("#a8bdd6").setLineDashPattern([4, 4], 0).line(0, 322, 360, 322);
  pdf.setFillColor(blue).circle(0, 322, 7, "F").circle(360, 322, 7, "F");
  text(group ? count + " x " + money(booking.ticketPrice) + " per person" : "Ticket " + ticket.number + " of " + booking.quantity, 180, 350, 13, navy, "center");
  pdf.addImage(ticket.qr, "PNG", 90, 355, 180, 180);
  text(group ? "Everyone must enter together" : "Show this code at the entrance", 180, 550, 12, navy, "center");
  text(group ? "One scan uses this entire pass." : "Keep your ticket private.", 180, 568, 10, muted, "center", "normal");
  pdf.setFillColor(navy).rect(0, 584, 360, 36, "F");
  text("REF  " + reference, 24, 606, 10, white);
  text("SANDBOX TICKET", 336, 606, 9, "#a5d7ff", "right");
  return pdf;
}
