import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="bg-ink text-white">
      <div className="wrap flex flex-wrap items-center gap-6 py-9">
        <Link to="/" className="mr-auto text-xl font-black tracking-tight">
          EventSphere
        </Link>
        <Link to="/events">Events</Link>
        <Link to="/login">Log in</Link>
        <p className="text-sm text-slate-400">
          © {new Date().getFullYear()} EventSphere Ticketing Ltd.
        </p>
      </div>
    </footer>
  );
}
