import { ask, toast } from "../../services/feedback";
import BookingPass from "../../components/BookingPass";
import { Empty } from "../../components/Portal";
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { cancelReservation } from "../../services/reservationService";
import useAuth from "../../auth/useAuth";

function savedReservation(eventId, userId) {
  try {
    const key = `eventsphere:booking:${userId}:${eventId}`;

    return JSON.parse(localStorage.getItem(key))?.reservationId;
  } catch {
    return null;
  }
}

export default function MyReservations() {
  const { user } = useAuth();
  const { bookings, refresh } = useOutletContext();
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function cancel(id) {
    if (
      !(await ask(
        "Cancel reservation?",
        "Your held tickets will be released.",
        "Cancel reservation",
        true,
      ))
    )
      return;
    setBusy(true);
    try {
      await cancelReservation(id);
      toast.success("Reservation cancelled.");
      refresh();
    } catch {
      toast.error("Cancellation could not be confirmed. Refresh to check.");
    } finally {
      setBusy(false);
    }
  }

  const holds = bookings.filter((b) => b.reservationStatus === "PENDING");
  if (!holds.length)
    return (
      <Empty title="No active reservations">
        Expired and cancelled reservations are in History.
      </Empty>
    );
  return (
    <>
      {holds.map((b) => {
        const seconds = Math.max(
          0,
          Math.ceil((Date.parse(b.expiresAt) - now) / 1000),
        );
        const processing = b.paymentStatus === "PROCESSING";
        return (
          <BookingPass key={b.reservationId} booking={b}>
            <strong>
              {b.currency} {b.totalAmount.toLocaleString()}
            </strong>
            <p className="es-tag tabular-nums" data-tone="hold">
              {processing
                ? "Payment being verified"
                : seconds
                  ? "Time left " +
                    Math.floor(seconds / 60) +
                    ":" +
                    String(seconds % 60).padStart(2, "0")
                  : "Hold ended. Refresh to check status."}
            </p>
            {(processing || seconds > 0) && (
              <div className="flex flex-col items-center gap-3">
                {savedReservation(b.eventId, user.userId) ===
                b.reservationId ? (
                  <Link className="primary" to={"/events/" + b.eventId}>
                    {processing ? "Check payment" : "Continue payment"}
                  </Link>
                ) : (
                  <p>Checkout unavailable in this browser.</p>
                )}
                {!processing && (
                  <button
                    disabled={busy}
                    onClick={() => cancel(b.reservationId)}
                    className="text-red-700"
                  >
                    Cancel reservation
                  </button>
                )}
              </div>
            )}
          </BookingPass>
        );
      })}
    </>
  );
}
