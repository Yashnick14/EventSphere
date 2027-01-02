import { ArrowUp } from "lucide-react";
import { Link } from "react-router-dom";
import useAuth from "../auth/useAuth";
import Brand from "./Brand";

function FooterLinks({ title, links }) {
  return (
    <nav aria-label={title} className="flex flex-col items-start gap-3">
      <h2 className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-300">
        {title}
      </h2>
      {links.map(([to, label]) => (
        <Link key={to} to={to} className="text-sm text-slate-300 transition-colors hover:text-white hover:underline underline-offset-4">
          {label}
        </Link>
      ))}
    </nav>
  );
}

export default function Footer() {
  const { user, loading } = useAuth();
  const groups = user?.groups ?? [];
  const links = [];
  if (groups.includes("Attendee")) {
    links.push(["/attendee/tickets", "My tickets"], ["/attendee/reservations", "Reservations"]);
  }
  if (groups.includes("Staff")) links.push(["/staff", "Staff dashboard"]);
  if (groups.includes("Organiser")) links.push(["/organiser", "Organiser dashboard"]);
  if (!loading && !user) links.push(["/login", "Log in"], ["/register", "Create account"]);

  return (
    <footer className="bg-[#070f1e] text-white bg-[radial-gradient(ellipse_at_top_left,#10274a,transparent_65%)]">
      <div className="wrap">
        <div className="grid grid-cols-2 gap-x-5 gap-y-9 py-12 md:grid-cols-[2fr_1fr_1fr] md:py-16">
          <div className="col-span-2 md:col-span-1">
            <Link to="/" className="inline-flex"><Brand /></Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-slate-300">
              Discover live music, theatre and workshops across Sri Lanka.
            </p>
          </div>
          <FooterLinks title="Explore" links={[[ "/", "Home" ], ["/events", "Browse events"]]} />
          {links.length > 0 && <FooterLinks title="Account" links={links} />}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 py-5 text-xs text-slate-400">
          <p>&copy; {new Date().getFullYear()} EventSphere Ticketing Ltd.</p>
          <button type="button" onClick={() => window.scrollTo(0, 0)}
            className="inline-flex cursor-pointer items-center gap-2 py-2 text-slate-300 hover:text-white">
            Back to top <ArrowUp size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
}
