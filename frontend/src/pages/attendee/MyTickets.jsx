import Modal from "../../components/Modal";
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { CheckCircle2, QrCode } from "lucide-react";
import TicketCodes from "../../components/TicketCodes";
import BookingPass from "../../components/BookingPass";
import { Empty } from "../../components/Portal";

export default function MyTickets() {
  const { bookings } = useOutletContext();
  const [open,setOpen] = useState(null);
  const paid = bookings.filter(b => b.paymentStatus === "PAID");
  if (!paid.length) return <Empty title="No tickets yet">Your tickets will appear here after checkout.</Empty>;
  return paid.map(b => {
    const available = b.tickets.filter(t => t.ticketStatus === "VALID").length;
    const used = b.tickets.filter(t => t.ticketStatus === "USED");
    const admitted = used.reduce((sum, t) => sum + (t.quantity ?? 1), 0);
    return <div key={b.reservationId} className="mb-6">
      <BookingPass booking={b}>
        {used.length > 0 && <>
          <span className="es-tag"><CheckCircle2 size={15}/> {admitted === b.quantity ? "Used" : admitted + " admitted"}</span>
          {used.map(t => <small key={t.ticketNumber} className="text-slate-600">
            {t.quantity > 1 ? "Group of " + t.quantity : "Ticket " + t.ticketNumber} · Checked in
            {t.usedAt && <span className="block">{new Date(t.usedAt).toLocaleString("en-GB",{timeZone:"Asia/Colombo", dateStyle:"medium", timeStyle:"short"})}</span>}
          </small>)}
        </>}
        {b.tickets.filter(t => !["USED","VALID"].includes(t.ticketStatus)).map(t =>
          <span className="es-tag" key={t.ticketNumber}>Ticket {t.ticketNumber} · {t.ticketStatus}</span>)}
        {!b.event ? <p>Event details unavailable</p> : (available || !b.tickets.length) ?
          <button className="primary text-sm" aria-expanded={open === b.reservationId} onClick={() => setOpen(open === b.reservationId ? null : b.reservationId)}>
            <QrCode size={17}/> {open === b.reservationId ? "Hide" : "View"} {b.tickets.length > 1 ? "tickets" : b.quantity > 1 ? "group pass" : "ticket"}
          </button> : null}
      </BookingPass>
      {open === b.reservationId && <Modal title={b.tickets.length > 1 ? "Your tickets" : b.quantity > 1 ? "Your group pass" : "Your ticket"} onClose={() => setOpen(null)}><TicketCodes booking={b} event={b.event}/></Modal>}
    </div>;
  });
}
