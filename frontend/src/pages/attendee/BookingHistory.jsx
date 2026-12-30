import { useOutletContext } from "react-router-dom";
import { Artwork } from "../../components/BookingPass";
import { Empty } from "../../components/Portal";

export default function BookingHistory() {
  const { bookings } = useOutletContext();
  if (!bookings.length) return <Empty title="No bookings yet">Your reservations and purchases will appear here.</Empty>;
  return <div className="es-box">{bookings.map(b => (
    <article key={b.reservationId} className="es-row">
      <div className="es-line">
        <Artwork event={b.event} small/>
        <div>
          <h3 className="text-lg font-semibold">{b.event?.title || b.eventId}</h3>
          <p className="es-muted">{new Date(b.createdAt).toLocaleDateString("en-GB",{dateStyle:"medium"})} · {b.quantity} {b.quantity === 1 ? "person" : "people"}</p>
          <details className="mt-1 text-xs text-slate-500">
            <summary className="cursor-pointer">Booking reference</summary>
            <span className="break-all">{b.reservationId}</span>
          </details>
        </div>
      </div>
      <span className="es-tag capitalize" data-tone={b.reservationStatus === "CONFIRMED" ? "good" : b.reservationStatus === "PENDING" ? "hold" : ""}>{b.reservationStatus.toLowerCase()}</span>
      <div className="text-right text-sm font-semibold">{b.currency} {b.totalAmount.toLocaleString()}
        <p className="es-muted font-normal capitalize">Payment {b.paymentStatus.toLowerCase()}</p>
      </div>
    </article>
  ))}</div>;
}

