import RefreshButton from "./RefreshButton";
import { getEvent } from "../services/eventService";
import useNotice from "./useNotice";
import { ask, toast } from "../services/feedback";
import TicketCodes from "./TicketCodes";
import PayPalCheckout from "./PayPalCheckout";
import { useEffect, useState } from "react";
import { Minus, Plus, Ticket } from "lucide-react";
import {
  getReservation,
  getCapacity,
  createReservation,
  cancelReservation,
} from "../services/reservationService";
import { priceLabel } from "../utils/format";

const MAX_TICKETS = 20;

export default function BookingCard({ event, onEvent, userId }) {
  const [now, setNow] = useState(Date.now);
  const id = event.eventId;
  const key = `eventsphere:booking:${userId}:${id}`;
  const [quantity, setQuantity] = useState(1);
  const [remaining, setRemaining] = useState(null);
  const [booking, setBooking] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useNotice();
  const [refreshing, setRefreshing] = useState(false);
  const [retry, setRetry] = useState(0);

  // Keep the receipt on this visit only. Never clear another tab's newer hold.
  useEffect(() => {
    if (booking?.paymentStatus !== "PAID") return;
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.reservationId === booking.reservationId)
      localStorage.removeItem(key);
  }, [booking, key]);

  // Restore unfinished checkouts, including payments under verification.
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved) {
          try {
            const data = await getReservation(saved.reservationId);
            if (!active) return;
            if (data.eventId !== id || data.attendeeId !== userId) {
              throw new Error("Reservation mismatch");
            }
            if (data.paymentStatus === "PAID") {
              const current = JSON.parse(localStorage.getItem(key));
              if (current?.reservationId === saved.reservationId)
                localStorage.removeItem(key);
              // Show a receipt if verification completed during this visit.
              setBooking((previous) =>
                previous?.reservationId === data.reservationId ? data : null,
              );
            } else {
              setBooking(data);
            }
            setMessage("");
            setDraft(null);
          } catch (error) {
            if (!active) return;
            if (error.response?.status !== 404) throw error;
            if (
              Number.isInteger(saved.quantity) &&
              saved.quantity >= 1 &&
              saved.quantity <= MAX_TICKETS
            ) {
              setDraft(saved);
              setQuantity(saved.quantity);
            } else {
              localStorage.removeItem(key);
              setMessage("Please choose up to 20 tickets.");
            }
          }
        }
        const data = await getCapacity(id);
        if (active) setRemaining(data.remainingCapacity);
      } catch {
        if (active)
          setMessage("Could not refresh booking details. Please try again.");
      } finally {
        if (active) {
          setBusy(false);
          setRefreshing(false);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, key, userId, retry, setMessage]);

  async function refreshPage() {
    if (busy || refreshing) return;
    setRefreshing(true);
    try {
      const details = await getEvent(id);
      if (details.status === "PUBLISHED") onEvent(details);
    } catch {
      toast.error("Unable to refresh event details.");
    } finally {
      setRetry((value) => value + 1);
    }
  }

  function refresh() {
    setBusy(true);
    setMessage("");
    setRemaining(null);
    setRetry((value) => value + 1);
  }

  async function reserve() {
    if (busy) return;
    if (quantity > MAX_TICKETS)
      return setMessage("Maximum 20 tickets per reservation.");
    setBusy(true);
    setMessage("");
    try {
      // Keep the same ID if a response times out.
      const request = draft || {
        eventId: id,
        quantity,
        reservationId: crypto.randomUUID(),
      };
      localStorage.setItem(key, JSON.stringify(request));
      setDraft(request);
      const data = await createReservation(request);
      if (data.reservationStatus === "PENDING")
        toast.success(
          "Tickets reserved. Complete payment before the hold expires.",
        );
      setNow(Date.now());
      setBooking(data);
      setDraft(null);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Reservation unconfirmed. Check status before retrying.",
      );
      setRemaining(null);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (
      busy ||
      !(await ask(
        "Cancel reservation?",
        "Your held tickets will be released.",
        "Cancel reservation",
        true,
      ))
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const data = await cancelReservation(booking.reservationId);
      setBooking({ ...booking, ...data });
      toast.success("Reservation cancelled.");
    } catch {
      setMessage("Cancellation unconfirmed. Refresh to check the reservation.");
    } finally {
      setBusy(false);
    }
  }

  function startAgain() {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.reservationId === (booking || draft)?.reservationId)
      localStorage.removeItem(key);
    setBooking(null);
    setDraft(null);
    setQuantity(1);
    refresh();
  }

  const deadline = Date.parse(booking?.expiresAt);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const timer =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  const soldOut = remaining === 0;
  const processing = booking?.paymentStatus === "PROCESSING";
  const pending = booking?.reservationStatus === "PENDING" && !processing;
  const expired = booking?.reservationStatus === "EXPIRED";
  const waiting = pending && seconds === 0;

  useEffect(() => {
    if (!pending || !Number.isFinite(deadline)) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [pending, deadline]);

  // The server decides when tickets have actually been released.
  useEffect(() => {
    if (!waiting || busy) return;
    const check = setTimeout(() => setRetry((value) => value + 1), 5000);
    return () => clearTimeout(check);
  }, [waiting, busy, retry]);

  const cancelled = booking?.reservationStatus === "CANCELLED";

  return (
    <aside className="panel shadow-lg" aria-busy={busy}>
      {booking ? (
        <>
          <p className="text-xs font-semibold uppercase tracking-widest text-deep">
            {processing
              ? "Verifying payment"
              : pending
                ? "Payment pending"
                : booking.reservationStatus}
          </p>
          <h2 className="mt-2 font-poppins text-xl font-semibold">
            {expired
              ? "Reservation expired"
              : cancelled
                ? "Reservation cancelled"
                : booking.paymentStatus === "PAID"
                  ? "Purchase successful"
                  : "Reservation summary"}
          </h2>
          <p className="mt-4 break-all text-xs text-slate-500">
            Reference {booking.reservationId}
          </p>
          <div className="my-5 flex justify-between border-y border-slate-200 py-4">
            <span>Admissions x {booking.quantity}</span>
            <strong className="text-deep">
              {booking.currency} {booking.totalAmount.toLocaleString()}
            </strong>
          </div>
          
          {booking.paymentStatus === "PAID" && (
            <TicketCodes
              onBookMore={startAgain}
              bookingBusy={busy || refreshing}
              refreshVersion={retry}
              key={booking.reservationId}
              event={event}
              booking={booking}
            />
          )}
          {pending && (
            <>
              <p className="text-sm text-slate-600">
                {waiting
                  ? "Time is up. Checking reservation status."
                  : "Your tickets are on hold. Payment has not been taken."}
              </p>
              <p className="mt-3 text-lg font-semibold text-deep tabular-nums">
                {seconds > 0 && "Time left " + timer}
              </p>
            </>
          )}
          {pending && booking.quantity > MAX_TICKETS && (
            <p>Cancel this hold and choose up to 20 tickets.</p>
          )}
          {((pending && !waiting && booking.quantity <= MAX_TICKETS) ||
            processing) && (
            <PayPalCheckout
              booking={booking}
              onPaid={setBooking}
              refresh={refresh}
            />
          )}
          {pending && (
            <>
              <button
                disabled={busy || refreshing || waiting}
                onClick={cancel}
                className="mt-5 w-full rounded-full border border-red-200 py-3 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                Cancel reservation
              </button>
            </>
          )}
          {(cancelled || expired) && (
            <button
              className="primary w-full"
              onClick={startAgain}
              disabled={busy}
            >
              Book again
            </button>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-slate-500">Price per ticket</p>
          <p className="mt-2 text-3xl font-semibold text-deep">
            {priceLabel(event)}
          </p>
          {remaining !== null && (
            <p
              className={
                soldOut ? "mt-3 text-red-700" : "mt-3 text-sm text-green-700"
              }
            >
              {soldOut
                ? "Sold out · 0 available"
                : remaining.toLocaleString() + " tickets available"}
            </p>
          )}
          <div className="my-5 flex items-center justify-between border-y border-slate-200 py-5">
            <span>
              Quantity{" "}
              <small className="text-slate-500">(max {MAX_TICKETS})</small>
            </span>
            <div className="flex items-center gap-4">
              <button
                aria-label="Remove ticket"
                className="rounded-full border p-2 disabled:opacity-30"
                disabled={busy || !!draft || quantity <= 1}
                onClick={() => setQuantity(quantity - 1)}
              >
                <Minus size={16} />
              </button>
              <span>{quantity}</span>
              <button
                aria-label="Add ticket"
                className="rounded-full border p-2 disabled:opacity-30"
                disabled={
                  busy ||
                  !!draft ||
                  remaining === null ||
                  quantity >= Math.min(remaining, MAX_TICKETS)
                }
                onClick={() =>
                  setQuantity(Math.min(quantity + 1, MAX_TICKETS, remaining))
                }
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span>
              {event.currency} {(event.ticketPrice * quantity).toLocaleString()}
            </span>
          </div>
          {quantity > 1 && (
            <p className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-deep">
              One QR code admits all {quantity} people.
            </p>
          )}
          <button
            onClick={reserve}
            disabled={
              busy ||
              refreshing ||
              remaining === null ||
              quantity > Math.min(remaining, MAX_TICKETS)
            }
            className="primary mt-6 w-full text-sm disabled:opacity-50"
          >
            <Ticket size={18} />
            {busy
              ? "Please wait."
              : soldOut
                ? "Sold out"
                : draft
                  ? "Retry reservation"
                  : quantity > 1
                    ? "Reserve group pass"
                    : "Reserve ticket"}
          </button>
          {draft && !busy && !message && (
            <button
              className="mt-3 w-full text-sm text-deep underline"
              onClick={startAgain}
            >
              Choose a different quantity
            </button>
          )}
        </>
      )}

      {!cancelled && !expired && (
        <div className="mt-4 flex justify-center">
          <RefreshButton
            onRefresh={refreshPage}
            refreshing={refreshing}
            disabled={busy}
          />
        </div>
      )}
    </aside>
  );
}
