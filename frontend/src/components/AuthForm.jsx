import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Ticket, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";

import AuthModal from "./AuthModal";
import useAuth from "../auth/useAuth";

import { registerUser, loginUser } from "../services/authService";

const inputClass =
  "mt-2 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500";

export default function AuthForm({ register = false }) {
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const [email, setEmail] = useState("");

  const { user, loading, error } = useAuth();
  const location = useLocation();

  // Redirect authenticated users
  if (user) {
    let destination = "/";

    if (user.groups.includes("Organiser")) {
      destination = "/organiser";
    } else if (user.groups.includes("Staff")) {
      destination = "/staff";
    } else if (user.groups.includes("Attendee")) {
      destination = "/attendee/tickets";
    }

    const previousPage = location.state?.from;

    return <Navigate to={previousPage || destination} replace />;
  }

  // Handle registration and login
  async function handleSubmit(e) {
    e.preventDefault();

    const data = new FormData(e.currentTarget);

    const name = data.get("name")?.trim();
    const userEmail = data.get("email").trim();
    const password = data.get("password");
    const confirmPassword = data.get("confirmPassword");

    setEmail(userEmail);

    if (register && !name) {
      toast.error("Please enter your name.");
      return;
    }

    if (register && password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    try {
      setBusy(true);

      if (register) {
        const result = await registerUser(name, userEmail, password);

        if (result.nextStep.signUpStep === "CONFIRM_SIGN_UP") {
          setModal("verify");
          toast.success("Verification code sent to your email.");
        } else if (result.isSignUpComplete) {
          toast.success("Account created. You can now log in.");
        }
      } else {
        const result = await loginUser(userEmail, password);

        if (result.isSignedIn) {
          toast.success("Logged in successfully.");
        } else if (result.nextStep.signInStep === "CONFIRM_SIGN_UP") {
          setModal("verify");

          toast.error("Please verify your email first.");
        } else if (result.nextStep.signInStep === "RESET_PASSWORD") {
          setModal("forgot");

          toast.error("Please reset your password.");
        } else {
          toast.error("Additional authentication is required.");
        }
      }
    } catch (error) {
      switch (error.name) {
        case "UsernameExistsException":
          toast.error("An account already exists with this email.");
          break;

        case "NotAuthorizedException":
        case "UserNotFoundException":
          toast.error("Incorrect email or password.");
          break;

        case "UserNotConfirmedException":
          setModal("verify");
          toast.error("Please verify your email first.");
          break;

        case "InvalidPasswordException":
          toast.error(error.message);
          break;

        case "LimitExceededException":
        case "TooManyRequestsException":
          toast.error("Too many attempts. Please try again later.");
          break;

        default:
          toast.error("Unable to complete authentication.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      className="grid min-h-screen place-items-center
      bg-linear-to-br from-ink via-slate-900 to-deep
      px-5 py-10"
    >
      <section
        className="w-full max-w-md rounded-2xl
        bg-white p-8 shadow-xl"
      >
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2
          text-xl font-bold text-blue-700"
        >
          <Ticket aria-hidden="true" />
          EventSphere
        </Link>

        {/* Heading */}
        <h1 className="mt-6 text-3xl font-bold text-slate-900">
          {register ? "Create an account" : "Welcome back"}
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          {register
            ? "Discover events and manage your tickets."
            : "Log in to continue to EventSphere."}
        </p>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}

        {/* Authentication Form */}
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 text-sm
          font-medium text-slate-800"
        >
          {/* Full Name */}
          {register && (
            <label className="block">
              Full name
              <input
                name="name"
                autoComplete="name"
                placeholder="Enter your full name"
                required
                className={inputClass}
              />
            </label>
          )}

          {/* Email */}
          <label className="block">
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputClass}
            />
          </label>

          {/* Password */}
          <label className="block">
            Password
            <input
              type="password"
              name="password"
              placeholder="Enter your password"
              required
              autoComplete={register ? "new-password" : "current-password"}
              className={inputClass}
            />
          </label>

          {/* Confirm Password */}
          {register && (
            <label className="block">
              Confirm password
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm your password"
                autoComplete="new-password"
                required
                className={inputClass}
              />
            </label>
          )}

          {/* Forgot Password */}
          {!register && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setModal("forgot")}
                className="cursor-pointer text-sm
                font-semibold text-blue-700 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={busy || loading}
            className="flex w-full cursor-pointer items-center
            justify-center gap-2 rounded-full bg-brand py-3
            font-semibold text-white transition
            hover:bg-blue-700 disabled:cursor-not-allowed
            disabled:opacity-60"
          >
            {(busy || loading) && (
              <LoaderCircle size={18} className="animate-spin" />
            )}

            {busy
              ? register
                ? "Creating account..."
                : "Logging in..."
              : register
                ? "Create account"
                : "Log in"}
          </button>
        </form>

        {/* Navigation */}
        <p className="mt-5 text-center text-sm text-slate-600">
          {register ? "Already registered? " : "New to EventSphere? "}

          <Link
            to={register ? "/login" : "/register"}
            className="font-semibold text-blue-700 hover:underline"
          >
            {register ? "Log in" : "Sign up"}
          </Link>
        </p>
      </section>

      {/* Authentication Modal */}
      {modal && (
        <AuthModal type={modal} email={email} onClose={() => setModal(null)} />
      )}
    </main>
  );
}
