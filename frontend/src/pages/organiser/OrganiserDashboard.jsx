import RefreshButton from "../../components/RefreshButton";
import usePageData from "../../hooks/usePageData";
import EventForm from "../../components/EventForm";
import { lazy, Suspense, useState } from "react";
import { Outlet, useLocation, Link } from "react-router-dom";
import { Portal } from "../../components/Portal";
import { listEvents, loadOverview } from "../../services/organiserService";
import ManageEvents from "./ManageEvents";

const OrganiserAnalytics = lazy(() => import("../../components/OrganiserAnalytics"));

async function loadDashboard() {
  const { events, rows } = await loadOverview();
  events.sort((a,b) => a.eventDate.localeCompare(b.eventDate));
  return { events, rows };
}

async function loadEvents() {
  const items = await listEvents();
  return { events: items.sort((a, b) => a.eventDate.localeCompare(b.eventDate)) };
}

export default function OrganiserDashboard() {
  const path = useLocation().pathname.replace(/\/$/, "");
  const [editor, setEditor] = useState(null);
  const home = path === "/organiser";
  const { data, error, refresh, refreshing } = usePageData(home ? loadDashboard : loadEvents, "Unable to load your events.");

  const events = data?.events;
  const title = home
    ? "Organiser dashboard"
    : path.endsWith("/events")
      ? "Manage events"
      : path.endsWith("/create")
          ? "Create event"
          : "Edit event";
  return (
    <Portal organiser title={title} onCreate={() => setEditor({})}>
      {editor && <EventForm item={editor.item} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); refresh(); }}/>}
      {error ? (
        <RefreshButton onRefresh={refresh} refreshing={refreshing}/>
      ) : !events ? (
        <p role="status">Loading events…</p>
      ) : home ? (
        <>
          <div className="es-head">
            <h2>Event overview</h2>
            <RefreshButton onRefresh={refresh} refreshing={refreshing}/>
          </div>
          <Suspense fallback={<p>Loading analytics…</p>}>
            <OrganiserAnalytics rows={data.rows}/>
          </Suspense>
          <div className="es-head">
            <h2>Your events</h2>
            <Link className="text-deep" to="/organiser/events">
              Manage all
            </Link>
          </div>
          <ManageEvents preview={events.slice(0, 5)} />
        </>
      ) : (
        <Outlet context={{ events, refresh, refreshing, edit: item => setEditor({item}) }} />
      )}
    </Portal>
  );
}
