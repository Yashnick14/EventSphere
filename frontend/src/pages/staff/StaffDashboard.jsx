import RefreshButton from "../../components/RefreshButton";
import usePageData from "../../hooks/usePageData";
import { useState } from "react";
import { Portal } from "../../components/Portal";
import { TicketCheck, CalendarDays } from "lucide-react";
import { getEvents } from "../../services/eventService";
import { getEntryHistory } from "../../services/historyService";
import ValidationHistory from "./ValidationHistory";

const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo" });

async function loadEntries() {
  const [events, entries] = await Promise.all([getEvents(), getEntryHistory()]);
  const names = new Map(events.map(e => [e.eventId,e.title]));
  for (const item of entries) {
    if (!names.has(item.eventId)) names.set(item.eventId, item.eventId);
  }
  return { events, entries, names, updated: new Date() };
}

export default function StaffDashboard({ full = false }) {
  const [eventId, setEventId] = useState("");
  const [date, setDate] = useState("");
  const { data, error, refresh, refreshing } = usePageData(loadEntries, "Could not load entries. Check the event and ticketing services.");
  const rows = data?.entries.filter(row =>
    (!eventId || row.eventId === eventId) &&
    (!date || day.format(new Date(row.validatedAt)) === date)
  ) || [];


  return <Portal staff title={full ? "Entry history" : "Staff dashboard"}>
    <div className="es-head">
      <div>
        <h2>{full ? "Approved check-ins" : "Admission overview"}</h2>
        <p>Successful entries only · Sri Lanka time</p>
      </div>
      {data && <span className="es-muted">Updated {data.updated.toLocaleTimeString("en-GB",{timeZone:"Asia/Colombo"})}</span>}
    </div>
    <div className="es-tools">
      <label className="min-w-0 sm:flex-1">Event
        <select className="field" value={eventId} onChange={e=>setEventId(e.target.value)}>
          <option value="">All events</option>
          {data && Array.from(data.names, ([id,name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label>Entry date<input type="date" className="field" value={date} onChange={e=>setDate(e.target.value)}/></label>
      <RefreshButton onRefresh={refresh} refreshing={refreshing}/>
    </div>
    
    {error ? <p role="alert">Could not load entries. Check the event and ticketing services, then refresh.</p>
      : !data ? <p role="status">Loading entries…</p> : <>
        {!full && <div className="es-stats">
          <article className="es-box"><TicketCheck/><div>People admitted<strong>{rows.reduce((total, row) => total + (row.quantity ?? 1), 0)}</strong></div></article>
          <article className="es-box"><CalendarDays/><div>Events with entries<strong>{new Set(rows.map(r=>r.eventId)).size}</strong></div></article>
        </div>}
        <section className="es-box">
          <h3 className="border-b border-slate-100 px-6 py-4 text-xl font-semibold">{full ? "All matching entries" : "Recent check-ins"}</h3>
          <ValidationHistory entries={full ? rows : rows.slice(0,5)} events={data.events}/>
        </section>
      </>}
  </Portal>;
}
