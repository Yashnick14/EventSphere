import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { saveEvent } from "../services/organiserService";
import { ask, toast } from "../services/feedback";
import Modal from "./Modal";

export default function EventForm({ item, onClose, onSaved }) {
  const locked = Boolean(item && item.totalCapacity !== item.remainingCapacity);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const dirty = useRef(false);
  const form = useRef(null);
  const requestId = useRef(null);

  async function close() {
    if (busy) return;
    if (
      dirty.current &&
      !(await ask(
        "Discard changes?",
        "Your unsaved event details will be lost.",
        "Discard",
        true,
      ))
    )
      return;
    if (onClose) onClose();
    else navigate("/organiser/events", { replace: true });
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(form.current));
    if (!locked) values.ticketPrice = Number(values.ticketPrice);
    if (values.bannerUrl === "keep") delete values.bannerUrl;
    // Generate a unique ID for new event creation
    if (!item) {
      values.totalCapacity = Number(values.totalCapacity);

      if (!requestId.current) {
        requestId.current = crypto.randomUUID();
      }

      values.requestId = requestId.current;
    }
    setBusy(true);
    try {
      await saveEvent(item, "edit", values);
      toast.success(
        item
          ? "Event changes saved."
          : "Draft saved. Publish it from Manage events.",
      );
      if (onSaved) onSaved();
      else navigate("/organiser/events", { replace: true });
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          "Save failed. Check your events before retrying.",
      );
      setBusy(false);
    }
  }

  return (
    <Modal
      wide
      title={item ? "Edit event" : "Create event"}
      busy={busy}
      onClose={close}
    >
      <form
        ref={form}
        onSubmit={submit}
        onChange={() => {
          dirty.current = true;
        }}
      >
        <fieldset
          disabled={busy}
          className="grid gap-4 text-sm font-medium sm:grid-cols-2 [&_:disabled]:bg-slate-100 [&_:disabled]:text-slate-500"
        >
          {locked && (
            <p className="sm:col-span-2 rounded-lg bg-slate-100 p-3 text-slate-700">
              Tickets are held or sold. You can change the description and banner here.
              Use Manage capacity to adjust ticket numbers.
            </p>
          )}
          <label>
            Event title
            <input
              required
              maxLength={120}
              className="field"
              disabled={locked} name="title"
              defaultValue={item?.title}
            />
          </label>
          <label>
            Category
            <select
              className="field"
              disabled={locked} name="category"
              defaultValue={item?.category}
            >
              {["Music", "Theatre", "Workshops"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2">
            Venue
            <input
              required
              maxLength={120}
              className="field"
              disabled={locked} name="venue"
              defaultValue={item?.venue}
            />
          </label>
          <label>
            Date
            <input
              required
              type="date"
              disabled={locked} name="eventDate"
              className="field"
              defaultValue={item?.eventDate}
            />
          </label>
          <label>
            Time in Sri Lanka
            <input
              required
              type="time"
              disabled={locked} name="eventTime"
              className="field"
              defaultValue={item?.eventTime}
            />
          </label>
          <label>
            Ticket price (LKR)
            <input
              required
              min="1"
              type="number"
              className="field"
              disabled={locked} name="ticketPrice"
              defaultValue={item?.ticketPrice}
            />
          </label>
          {!item && (
            <label>
              Total capacity
              <input
                required
                min="1"
                type="number"
                name="totalCapacity"
                className="field"
              />
            </label>
          )}
          <label className="sm:col-span-2">
            Event banner
            <select className="field" name="bannerUrl" defaultValue={item?.bannerUrl ? "keep" : ""}>
              {item?.bannerUrl && <option value="keep">Keep current banner</option>}
              <option value="">Use default image</option>
              <option value="/cinema/concert.jpg">Concert</option>
              <option value="/cinema/theatre.jpg">Theatre</option>
              <option value="/cinema/camera.jpg">Camera</option>
            </select>
          </label>
          <label className="sm:col-span-2">
            Description
            <textarea
              required
              rows={3}
              maxLength={3000}
              className="field"
              name="description"
              defaultValue={item?.description}
            />
          </label>
        </fieldset>
        <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4 text-sm">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? "Saving…" : item ? "Save changes" : "Save draft"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
