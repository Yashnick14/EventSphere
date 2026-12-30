import { useState } from "react";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { Menu, X, Search, LogOut } from "lucide-react";
import toast from "react-hot-toast";
import useAuth from "../auth/useAuth";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const { user, logout, loading } = useAuth();

  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const overlay =
    pathname === "/" ||
    pathname.startsWith("/organiser") ||
    pathname.startsWith("/staff") ||
    pathname.startsWith("/attendee") ||
    pathname.startsWith("/events/");

  // Check user roles
  const isAttendee = user?.groups.includes("Attendee");
  const isOrganiser = user?.groups.includes("Organiser");
  const isStaff = user?.groups.includes("Staff");

  // Search events
  function handleSearch(e) {
    e.preventDefault();

    const search = e.target.elements.search.value.trim();

    if (search) {
      navigate(`/events?search=${encodeURIComponent(search)}`);
    } else {
      navigate("/events");
    }

    setOpen(false);
  }

  // Logout user
  async function handleLogout() {
    try {
      setLoggingOut(true);

      await logout();

      setOpen(false);
      navigate("/", { replace: true });

      toast.success("Logged out successfully");
    } catch (error) {
      console.error(error);
      toast.error("Unable to log out");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header
      className={`w-full z-20 ${
        overlay
          ? open
            ? "absolute top-0 left-0 bg-ink"
            : "absolute top-0 left-0 bg-black/25"
          : "relative bg-ink"
      } border-b border-white/10 backdrop-blur-md`}
    >
      <nav
        className="flex w-full flex-wrap items-center
        justify-between gap-5 px-6 py-4 text-white
        md:px-10 lg:px-16"
      >
        {/* Logo */}
        <Link
          to="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-3"
        >
          <svg
            width="42"
            height="34"
            viewBox="0 0 48 36"
            fill="none"
            stroke="#148BFF"
            aria-hidden="true"
          >
            <circle cx="24" cy="18" r="14" strokeWidth="5" />

            <ellipse
              cx="24"
              cy="18"
              rx="24"
              ry="7"
              strokeWidth="3"
              transform="rotate(-29 24 18)"
            />
          </svg>

          <span className="logo text-xl md:text-2xl">EventSphere</span>
        </Link>

        {/* Search Bar */}
        <form
          onSubmit={handleSearch}
          role="search"
          className="order-3 flex w-full items-center gap-3
          rounded-full border border-white/20 bg-white/10
          px-5 py-2.5 transition duration-300
          focus-within:border-blue-400
          lg:order-2 lg:max-w-md lg:flex-1"
        >
          <Search size={17} className="text-slate-300" />

          <input
            key={`${pathname}-${searchParams.get("search")}`}
            type="search"
            name="search"
            aria-label="Search events"
            placeholder="Search events, venues or cities"
            defaultValue={searchParams.get("search") || ""}
            className="w-full bg-transparent text-sm
            text-white placeholder:text-slate-400
            outline-none focus-visible:outline-none"
          />
        </form>

        {/* Mobile Menu */}
        <button
          className="order-2 md:hidden"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={25} /> : <Menu size={25} />}
        </button>

        {/* Navigation Links */}
        <div
          className={`${
            open ? "flex" : "hidden"
          } order-4 w-full flex-col gap-5 text-sm font-medium
          md:order-2 md:flex md:w-auto md:flex-row
          md:items-center md:gap-7 lg:order-3 lg:gap-8`}
        >
          <NavLink
            to="/"
            onClick={() => setOpen(false)}
            className="transition duration-300 hover:text-blue-400"
          >
            Home
          </NavLink>

          <NavLink
            to="/events"
            onClick={() => setOpen(false)}
            className="transition duration-300 hover:text-blue-400"
          >
            Events
          </NavLink>

          {/* Attendee Navigation */}
          {isAttendee && (
            <NavLink
              to="/attendee/tickets"
              onClick={() => setOpen(false)}
              className="transition duration-300 hover:text-blue-400"
            >
              My bookings
            </NavLink>
          )}

          {/* Organiser Navigation */}
          {isOrganiser && (
            <NavLink
              to="/organiser"
              onClick={() => setOpen(false)}
              className="transition duration-300 hover:text-blue-400"
            >
              Organiser dashboard
            </NavLink>
          )}

          {/* Staff Navigation */}
          {isStaff && (
            <NavLink
              to="/staff"
              onClick={() => setOpen(false)}
              className="transition duration-300 hover:text-blue-400"
            >
              Staff dashboard
            </NavLink>
          )}

          {/* Authentication */}
          {!loading &&
            (user ? (
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="primary flex items-center justify-center
                gap-2 px-6 py-2 text-sm font-medium
                disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut size={16} />

                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="transition duration-300 hover:text-blue-400"
                >
                  Log in
                </Link>

                <Link
                  to="/register"
                  onClick={() => setOpen(false)}
                  className="primary px-6 py-2 text-sm font-medium"
                >
                  Sign up
                </Link>
              </>
            ))}
        </div>
      </nav>
    </header>
  );
}
