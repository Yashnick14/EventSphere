import { Link, useLocation } from "react-router-dom";
import {
  Plus,
  CalendarClock,
  History,
  LayoutDashboard,
  ScanLine,
  Ticket,
} from "lucide-react";
import EventPhoto from "./EventPhoto";
import staffHero from "../assets/images/staff2.jpg";
import attendeeHero from "../assets/images/attendee.jpg";
import "./portal.css";

const guestTabs = [
  ["/attendee/tickets", "Tickets", Ticket],
  ["/attendee/reservations", "Reservations", CalendarClock],
  ["/attendee/history", "History", History],
];
const staffTabs = [
  ["/staff", "Overview", LayoutDashboard],
  ["/staff/validate", "Scanner", ScanLine],
  ["/staff/history", "History", History],
];

export function Portal({
  onCreate,
  organiser = false,
  staff = false,
  title,
  children,
}) {
  const path = useLocation().pathname.replace(/\/$/, "");
  const active = path === "/attendee" ? "/attendee/tickets" : path;
  const organiserTabs = [
    ["/organiser", "Overview", LayoutDashboard],
    ["/organiser/events", "Events", CalendarClock],
  ];
  const scanner = active === "/staff/validate";
  return (
    <div className="es-portal">
      <header className="relative isolate overflow-hidden bg-ink text-white">
        <div className={staff ? "staff-hero" : ""}>
          <EventPhoto
            event={{
              bannerUrl: organiser
                ? "/cinema/camera.jpg"
                : staff
                  ? staffHero
                  : attendeeHero,
            }}
            banner
          />
        </div>
        <div className="cinema absolute inset-0" />
        <div className="wrap relative">
          <div className="es-mast">
            <div>
              <p className="es-eyebrow">
                {organiser
                  ? "Organiser · Local preview"
                  : staff
                    ? "EventSphere staff"
                    : "Attendee · Guest access"}
              </p>
              <h1 className="hero-title">{title}</h1>
            </div>
            {organiser && path !== "/organiser/create" && (
              <button type="button" className="primary" onClick={onCreate}>
                <Plus size={18} />
                Create event
              </button>
            )}
            {staff && !scanner && (
              <Link className="primary" to="/staff/validate">
                <ScanLine size={18} />
                Scan ticket
              </Link>
            )}
          </div>
          <nav
            aria-label={organiser ? "Organiser" : staff ? "Staff" : "Attendee"}
            className="es-tabs"
          >
            {(organiser ? organiserTabs : staff ? staffTabs : guestTabs).map(
              ([to, label, Icon]) => (
                <Link
                  key={to}
                  to={to}
                  aria-current={active === to ? "page" : undefined}
                >
                  <Icon size={17} />
                  {label}
                </Link>
              ),
            )}
          </nav>
        </div>
      </header>
      <div className="wrap es-content">{children}</div>
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="es-empty">
      <Ticket size={30} className="text-brand" />
      <h3 className="text-xl font-semibold">{title}</h3>
      <p>{children}</p>
    </div>
  );
}
