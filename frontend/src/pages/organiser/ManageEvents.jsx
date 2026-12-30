import ManageCapacity from "./ManageCapacity";
import useEventDay from "../../hooks/useEventDay";
import RefreshButton from "../../components/RefreshButton";
import { ask, toast } from "../../services/feedback";
import { Link, useOutletContext } from "react-router-dom";
import { useState } from "react";
import { Artwork } from "../../components/BookingPass";
import { Empty } from "../../components/Portal";
import { Trash2 } from "lucide-react";
import { deleteEvent, saveEvent } from "../../services/organiserService";
import { dateLabel } from "../../utils/format";

export default function ManageEvents({ preview }) {
  const [capacityItem, setCapacityItem] = useState(null);
  const day = useEventDay();
  const context = useOutletContext();
  const events = preview || context.events;
  const [busy, setBusy] = useState(false);

  async function change(item, action) {
    const cancel = action === "cancel";
    const confirmed = cancel
      ? await ask("Cancel event?", item.title + " will be cancelled permanently.", "Cancel event", true)
      : await ask("Publish event?", item.title + " will appear publicly and accept reservations.", "Publish event");
    if (!confirmed) return;
    setBusy(true);
    try {
      await saveEvent(item, action);
      toast.success(cancel ? "Event cancelled." : "Event published.");
      context.refresh();
      setBusy(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update event.");
      setBusy(false);
    }
  }

  async function remove(item) {
    const confirmed = await ask(
      "Delete event?",
      item.title + " will disappear from your event list. Booking history will be kept.",
      "Delete event",
      true,
    );
    if (!confirmed) return;
    setBusy(true);
    try {
      await deleteEvent(item);
      toast.success("Event deleted.");
      context.refresh();
      setBusy(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete event. Refresh and try again.");
      setBusy(false);
    }
  }

  const toolbar = !preview && <div className="es-head"><h2>Your events</h2><RefreshButton onRefresh={context.refresh} refreshing={context.refreshing} disabled={context?.refreshing || busy}/></div>;
  if (!events.length) return <>{toolbar}<Empty title="No events yet">Create your first event to get started.</Empty></>;
  return (
    <>
      {toolbar}
      {capacityItem && (
        <ManageCapacity
          item={capacityItem}
          onClose={() => setCapacityItem(null)}
          refresh={context.refresh}
        />
      )}
      <div className="es-box">
        {events.map((item) => {
          const expired = item.status !== "CANCELLED" && item.eventDate < day;
          const locked = item.totalCapacity !== item.remainingCapacity;
          return (
            <article className="es-row" key={item.eventId}>
              <div className="es-line">
                <Artwork small event={item} />
                <div>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="es-muted">
                    {dateLabel(item.eventDate)} · {item.eventTime} ·{" "}
                    {item.venue}
                  </p>
                  <p className="es-muted">
                    {item.currency} {item.ticketPrice.toLocaleString()} ·{" "}
                    {item.remainingCapacity} of {item.totalCapacity} available
                  </p>
                </div>
              </div>
              <span
                className="es-tag capitalize"
                data-tone={!expired && item.status === "PUBLISHED" ? "good" : ""}
              >
                {expired ? "Expired" : item.status.toLowerCase()}
              </span>
              <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-deep">
                {!preview && (expired || item.status === "CANCELLED") && (
                  <button type="button" disabled={context?.refreshing || busy || (!expired && locked)}
                    className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-red-700 hover:bg-red-50 disabled:opacity-50"
                    onClick={() => remove(item)}>
                    <Trash2 size={16} aria-hidden="true" /> Delete
                  </button>
                )}
                {!preview && !expired && item.status !== "CANCELLED" && (
                  <>
                    <button disabled={context?.refreshing || busy} onClick={() => context.edit(item)}>Edit</button>
                    {!locked && item.status === "DRAFT" && (
                      <button
                        disabled={context?.refreshing || busy}
                        onClick={() => change(item, "publish")}
                      >
                        Publish
                      </button>
                    )}
                    {!locked && <button
                      disabled={context?.refreshing || busy}
                      className="text-red-700"
                      onClick={() => change(item, "cancel")}
                    >
                      Cancel
                    </button>}
                  </>
                )}
                {!preview && !expired && item.status !== "CANCELLED" && (
                  <button type="button" disabled={busy || context.refreshing}
                    onClick={() => setCapacityItem(item)}>
                    Manage capacity
                  </button>
                )}
                {preview && !expired && item.status === "PUBLISHED" && (
                  <Link to={"/events/" + item.eventId}>View event</Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {!preview && (
        <p className="es-muted">
          Once tickets are held or sold, you can still update the description, banner and capacity.
        </p>
      )}
    </>
  );
}
