import useNotice from "./useNotice";
import { toast } from "../services/feedback";
import { useEffect, useState } from "react";
import { Download, CircleCheck } from "lucide-react";
import { getTickets } from "../services/ticketService";
import { dateLabel } from "../utils/format";

export default function TicketCodes({ event, booking, refreshVersion = 0, onBookMore, bookingBusy }) {
  const [tickets, setTickets] = useState([]);
  const [message, setMessage] = useNotice();
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(null);
  const id = booking.reservationId;
  const date = dateLabel(event.eventDate);

  useEffect(() => {
    let active = true;
    let timer;
    async function load(attempt) {
      try {
        const items = await getTickets(id);
        if (!active) return;
        if (items.length) setTickets(items);
        else if (attempt < 22)
          timer = setTimeout(
            () => load(attempt + 1),
            attempt < 3 ? 2000 : 5000,
          );
        else
          setMessage(
            "Your payment is confirmed. Check again shortly for your tickets.",
            "info",
          );
      } catch (error) {
        if (active && error.response?.data?.code === "ISSUANCE_FAILED") {
          setMessage(error.response.data.message);
          return;
        }
        if (active)
          setMessage(
            "Could not load your tickets. Check the ticketing service.",
          );
      }
    }
    load(0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, retry, setMessage, refreshVersion]);

  async function download(ticket) {
    setBusy(ticket.number);
    setMessage("");
    try {
      const { makeTicket } = await import("../utils/ticketPdf.mjs");
      const pdf = makeTicket(event, booking, ticket, date);
      pdf.save(
        "EventSphere-" +
          event.eventId +
          "-" +
          id.slice(0, 8) +
          "-" +
          ticket.number +
          ".pdf",
      );
      toast.success("Ticket PDF prepared for download.");
    } catch {
      setMessage("Could not create your PDF. Please try downloading again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-emerald-700"
      >
        <CircleCheck size={18} /> Payment confirmed
      </p>
      {!tickets.length && !message && (
        <p role="status">Preparing your tickets…</p>
      )}
      {message && !tickets.length && <p role="status">{message}</p>}
      {message && !tickets.length && (
        <button
          type="button"
          className="underline"
          onClick={() => {
            setMessage("");
            setRetry(retry + 1);
          }}
        >
          Check again
        </button>
      )}
      {tickets.map((ticket) => (
        <section
          key={ticket.number}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
        >
          <div className="bg-[#071830] p-4 text-white">
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
              {ticket.quantity > 1
                ? "Group pass · Admits " + ticket.quantity
                : "Ticket " + ticket.number + " of " + booking.quantity}
            </p>
            <h3 className="mt-2 text-lg font-semibold">{event.title}</h3>
            <p className="mt-1 text-sm">
              {date} · {event.eventTime}
            </p>
            <p className="text-sm text-slate-300">{event.venue}</p>
          </div>
          {ticket.qr ? (
            <div className="p-4 text-center">
              <img
                className="mx-auto w-52"
                src={ticket.qr}
                alt={"Entry QR for ticket " + ticket.number}
              />
              <p className="mb-4 text-xs text-slate-600">
                {ticket.quantity > 1
                  ? "One scan admits all " + ticket.quantity + " people."
                  : "Show this code at the entrance"}
              </p>
              <div className="border-t border-dashed border-slate-300 pt-4">
                <button
                  type="button"
                  className="primary flex w-full items-center justify-center gap-2"
                  disabled={busy !== null}
                  onClick={() => download(ticket)}
                >
                  <Download size={16} />{" "}
                  {busy === ticket.number
                    ? "Creating PDF…"
                    : ticket.quantity > 1
                      ? "Download group pass"
                      : "Download ticket"}
                </button>
                {onBookMore && (
                  <button
                    type="button"
                    className="secondary mt-3 w-full disabled:opacity-50"
                    disabled={bookingBusy || busy !== null}
                    onClick={onBookMore}
                  >
                    Book more tickets
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="p-4">Ticket status: {ticket.status}</p>
          )}
        </section>
      ))}
    </div>
  );
}
