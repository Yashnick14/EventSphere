import { useState } from "react";
import Modal from "../../components/Modal";
import { toast } from "../../services/feedback";
import { saveEvent } from "../../services/organiserService";

export default function ManageCapacity({ item, onClose, refresh }) {
  const [value, setValue] = useState(String(item.totalCapacity));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const occupied = item.totalCapacity - item.remainingCapacity;
  const minimum = Math.max(1, occupied);
  const totalCapacity = Number(value);
  const valid = Number.isSafeInteger(totalCapacity) && totalCapacity >= minimum;

  async function submit(e) {
    e.preventDefault();
    if (busy || !valid || totalCapacity === item.totalCapacity) return;
    if (totalCapacity < item.totalCapacity && !confirm) {
      setConfirm(true);
      return;
    }
    setBusy(true);
    try {
      await saveEvent(item, "capacity", { totalCapacity });
      onClose();
      refresh();
      toast.success("Capacity updated to " + totalCapacity.toLocaleString() + " places.");
    } catch (error) {
      setBusy(false);
      setConfirm(false);
      if (!error.response || [404, 409, 502, 503, 504].includes(error.response.status)) {
        onClose();
        refresh();
      }
      toast.error(error.response?.data?.message || "Check the latest capacity before retrying.");
    }
  }

  return (
    <Modal title="Manage capacity" onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="space-y-5 text-sm">
        <div>
          <h3 className="text-lg font-semibold">{item.title}</h3>
          <p className="mt-1 text-slate-600">{occupied} sold or held · {item.remainingCapacity} available</p>
          <progress className="mt-3 w-full accent-blue-600" aria-label="Sold or held"
            value={occupied} max={item.totalCapacity} />
        </div>
        <label className="block font-medium">Total capacity
          <input className="field mt-2" type="number" required min={minimum}
            value={value} disabled={busy} onChange={e => {
              setValue(e.target.value);
              setConfirm(false);
            }} />
        </label>
        <p role="status" className={valid ? "text-slate-600" : "text-red-700"}>
          {valid ? (totalCapacity - occupied).toLocaleString() + " available after saving"
            : "Enter a whole number of at least " + minimum + "."}
        </p>
        {confirm && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">
          Reduce capacity from {item.totalCapacity} to {totalCapacity} places?
        </p>}
        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="submit" className="primary disabled:opacity-50"
            disabled={busy || !valid || totalCapacity === item.totalCapacity}>
            {busy ? "Saving…" : confirm ? "Confirm reduction" : "Save capacity"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
