import useNotice from "./useNotice";
import { toast } from "../services/feedback";
import { useEffect, useState } from "react";
import {
  PayPalProvider,
  PayPalOneTimePaymentButton,
} from "@paypal/react-paypal-js";
import {
  getPaymentQuote,
  createPaymentOrder,
  capturePayment,
} from "../services/paymentService";

const components = ["paypal-payments"];

export default function PayPalCheckout({ booking, onPaid, refresh }) {
  const id = booking.reservationId;
  const processing = booking.paymentStatus === "PROCESSING";
  const [quote, setQuote] = useState(booking.paypalQuote);
  const [message, setMessage] = useNotice();
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (quote || processing) return;
    let active = true;
    getPaymentQuote(id)
      .then((data) => {
        if (active) setQuote(data);
      })
      .catch(() => {
        if (active) setMessage("Unable to load USD quote.");
      });
    return () => {
      active = false;
    };
  }, [id, quote, processing, attempt, setMessage]);

  async function createOrder() {
    setMessage("");
    const data = await createPaymentOrder(id);
    return { orderId: data.orderId };
  }

  async function verify({ orderId }) {
    setBusy(true);
    setMessage("");
    try {
      const data = await capturePayment(id, orderId);
      if (data.paymentStatus === "PAID") {
        toast.success("Purchase successful.");
        onPaid(data);
      } else {
        setMessage(
          "Payment is being checked. Please verify again shortly.",
          "info",
        );
        refresh();
      }
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Unable to verify. Check your reservation before retrying.",
      );
      refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-3 text-sm">
      {quote && (
        <div className="rounded-xl bg-blue-50 p-4">
          <p className="font-semibold text-deep">
            PayPal Sandbox · USD {quote.amountUSD}
          </p>
          <p className="mt-1 text-xs">1 USD = {quote.exchangeRate} LKR</p>
          <a
            href={import.meta.env.VITE_RATE_CREDIT_URL}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-deep underline"
          >
            Rates by ExchangeRate-API
          </a>
        </div>
      )}
      {processing ? (
        <button
          className="primary w-full"
          disabled={busy}
          onClick={() => verify({ orderId: booking.paypalOrderId })}
        >
          Check PayPal payment
        </button>
      ) : quote ? (
        <PayPalProvider
          clientId={import.meta.env.VITE_PAYPAL_CLIENT_ID}
          environment="sandbox"
          components={components}
          pageType="checkout"
        >
          <PayPalOneTimePaymentButton
            createOrder={createOrder}
            onApprove={verify}
            onCancel={() =>
              setMessage(
                "Checkout closed. Your hold still has its original deadline.",
                "info",
              )
            }
            onError={() =>
              setMessage(
                "Unable to complete sandbox checkout. Check your reservation.",
              )
            }
          />
        </PayPalProvider>
      ) : message ? (
        <button
          className="underline"
          onClick={() => {
            setMessage("");
            setAttempt(attempt + 1);
          }}
        >
          Retry quote
        </button>
      ) : (
        <p>Getting your USD quote…</p>
      )}
      <p role="status">{busy ? "Verifying payment…" : null}</p>
    </div>
  );
}
