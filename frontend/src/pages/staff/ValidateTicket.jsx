import { toast } from "../../services/feedback";
import Modal from "../../components/Modal";
import useNotice from "../../components/useNotice";
import { useEffect, useRef, useState } from "react";
import { Portal } from "../../components/Portal";
import { Camera, Upload } from "lucide-react";

import { getEvents } from "../../services/eventService";
import { checkEntry, previewEntry } from "../../services/validationService";
import { dateLabel } from "../../utils/format";

async function close(reader) {
  if (reader?.isScanning) await reader.stop();
  reader?.clear();
}

export default function ValidateTicket() {
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null);
  const [error, setError] = useNotice();
  const scanner = useRef(null);
  const code = useRef("");
  const lock = useRef(false);
  const event = events.find(item => item.eventId === eventId);

  useEffect(() => {
    let active = true;
    getEvents().then(items => {
      if (!active) return;
      const live = items.filter(item => item.status === "PUBLISHED");
      setEvents(live);
      if (!live.length) setError("No published events available.");
    }).catch(() => { if (active) setError("Cannot load events. Check the event service and reload."); });
    return () => {
      active = false;
      const reader = scanner.current;
      scanner.current = null;
      close(reader).catch(console.error);
    };
  }, [setError]);

  async function stop() {
    const reader = scanner.current;
    scanner.current = null;
    setPhase("closing");
    try { await close(reader); }
    catch { setError("Could not stop the camera. Reload this page."); }
    setPhase("idle");
  }

  async function read(file) {
    setError("");
    setPhase("starting");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const reader = new Html5Qrcode("gate-reader");
      scanner.current = reader;
      async function detected(text) {
        if (scanner.current !== reader || code.current) return;
        code.current = text;
        await stop();
        setPhase("checking");
        try {
          const count = await previewEntry(text, eventId);
          setQuantity(count);
          setPhase("ready");
        } catch (error) {
          code.current = "";
          setError(error.response?.data?.message || "Unable to check this pass. No entry recorded.");
          setPhase("done");
        }
      }
      if (file) {
        await detected(await reader.scanFile(file, false));
      } else {
        await reader.start({ facingMode: "environment" }, { fps: 8 }, detected);
        if (scanner.current === reader) setPhase("camera");
        else if (reader.isScanning) await close(reader);
      }
    } catch {
      await stop();
      setError(file ? "No readable QR code. Try a clear PNG or JPG." : "Camera unavailable. Allow camera access or upload an image.");
    }
  }

  async function confirm() {
    if (lock.current || !code.current) return;
    lock.current = true;
    setPhase("checking");
    try {
      const response = await checkEntry(code.current, eventId);
      setResult(response);
      if (response.approved) toast.success(response.message);
      else toast.error(response.message);
    } catch {
      setError("Entry unconfirmed. Check the ticketing service before admitting anyone.");
    } finally {
      code.current = "";
      setPhase("done");
      lock.current = false;
    }
  }

  function reset() {
    code.current = "";
    setError("");
    setResult(null);
    setPhase("idle");
  }


  return (
    <Portal staff title="Ticket scanner">
      <div className="es-box es-scanner">
        <div className="es-lens">
          <div id="gate-reader" className="w-full"/>
          <div className="es-focus" aria-hidden="true"/>
          {phase !== "camera" && <p className="absolute bottom-4 text-xs uppercase tracking-widest">{phase === "done" ? "Scan complete" : phase === "ready" ? "QR detected" : "Camera off"}</p>}
        </div>
        <section className="space-y-5">
          <h2>Ticket check-in</h2>
          <p className="es-muted">Choose the event before scanning a ticket.</p>
        <label className="block font-semibold">Select event
          <select disabled={phase !== "idle"} value={eventId} onChange={e => { setEventId(e.target.value); setError(""); }}
            className="mt-2 block w-full rounded-xl border border-slate-300 p-3 font-normal">
            <option value="">Choose an event</option>
            {events.map(item => <option key={item.eventId} value={item.eventId}>{item.title} · {dateLabel(item.eventDate)}</option>)}
          </select>
        </label>
        
        {event && <p className="text-sm text-slate-600">{event.venue} · {event.eventTime}</p>}

        {phase === "idle" && event && <>
          <button className="primary flex w-full items-center justify-center gap-2" onClick={() => read()}><Camera size={18}/> Start camera</button>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-blue-600 p-3 text-blue-700 focus-within:ring-2">
            <Upload size={18}/> Upload QR image
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={e => {
              const file = e.target.files[0];
              e.target.value = "";
              if (file) read(file);
            }}/>
          </label>
          <p className="text-sm text-slate-500">For PDF tickets, upload a screenshot of the QR code.</p>
        </>}
        {phase === "camera" && <button className="underline" onClick={stop}>Stop camera</button>}
        {phase === "starting" && <p>Opening scanner…</p>}
        {phase === "ready" && <Modal title="Confirm entry?" onClose={reset}><div className="space-y-5">
          <p className="text-2xl font-semibold text-deep">Admit {quantity} {quantity === 1 ? "person" : "people"}</p>
          <p>{event.title}</p>
          <p>{quantity > 1 ? "Check everyone is present. Confirming uses the entire group pass." : "Confirming will use this ticket."}</p>
          <button className="primary w-full" onClick={confirm}>Confirm entry for {quantity}</button>
          <button className="block underline" onClick={reset}>Cancel scan</button>
        </div></Modal>}
        {phase === "checking" && <p>Checking ticket…</p>}
        {result && <div role="status" className={"rounded-xl p-5 text-xl font-semibold " + (result.approved ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800")}>{result.message}</div>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {phase === "done" && <button className="primary w-full" onClick={reset}>Scan next ticket</button>}
      </section>
    </div>
    </Portal>
  );
}

