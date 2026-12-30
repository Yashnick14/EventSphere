import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Mail, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";

import {
  verifyEmail,
  resendVerificationCode,
  forgotPassword,
  changePassword,
} from "../services/authService";

const inputClass =
  "mt-2 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500";

export default function AuthModal({ type, email, onClose }) {
  const [step, setStep] = useState(type);
  const [userEmail, setUserEmail] = useState(email.trim());
  const [busy, setBusy] = useState(false);

  const dialog = useRef(null);
  const navigate = useNavigate();

  // Open modal
  useEffect(() => {
    const modal = dialog.current;

    modal.showModal();

    return () => modal.close();
  }, []);

  // Submit verification or password reset
  async function handleSubmit(e) {
    e.preventDefault();

    const data = new FormData(e.currentTarget);

    const code = data.get("code")?.trim();
    const password = data.get("password");
    const confirmPassword = data.get("confirmPassword");

    if (step === "reset" && password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    try {
      setBusy(true);

      // Verify email
      if (step === "verify") {
        const result = await verifyEmail(userEmail, code);

        if (result.isSignUpComplete) {
          toast.success("Email verified successfully.");

          onClose();
          navigate("/login", { replace: true });
        } else {
          toast.error("Account verification is incomplete.");
        }
      }

      // Request password reset
      if (step === "forgot") {
        const address = userEmail.trim();

        const result = await forgotPassword(address);

        if (
          result.nextStep.resetPasswordStep ===
          "CONFIRM_RESET_PASSWORD_WITH_CODE"
        ) {
          setUserEmail(address);
          setStep("reset");

          toast.success("Check your email for a reset code.");
        } else {
          toast.success("Password reset completed.");
          onClose();
        }
      }

      // Reset password
      if (step === "reset") {
        await changePassword(userEmail, code, password);

        toast.success("Password reset successfully.");

        onClose();
        navigate("/login", { replace: true });
      }
    } catch (error) {
      switch (error.name) {
        case "CodeMismatchException":
          toast.error("Incorrect verification code.");
          break;

        case "ExpiredCodeException":
          toast.error("Your code has expired. Request a new one.");
          break;

        case "InvalidPasswordException":
          toast.error(error.message);
          break;

        case "LimitExceededException":
        case "TooManyRequestsException":
          toast.error("Too many attempts. Please try again later.");
          break;

        default:
          toast.error("Unable to complete your request.");
      }
    } finally {
      setBusy(false);
    }
  }

  // Resend verification code
  async function handleResend() {
    try {
      setBusy(true);

      if (step === "verify") {
        await resendVerificationCode(userEmail);
      } else {
        await forgotPassword(userEmail);
      }

      toast.success("A new code has been requested.");
    } catch {
      toast.error("Unable to resend the code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="auth-modal-title"
      onCancel={(e) => {
        e.preventDefault();

        if (!busy) onClose();
      }}
      className="m-auto w-[92%] max-w-md rounded-2xl
      bg-white p-7 text-slate-900 shadow-2xl
      backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      {/* Modal Header */}
      <div className="flex items-center justify-between">
        <div
          className="flex size-12 items-center justify-center
          rounded-xl bg-blue-50 text-blue-700"
        >
          <Mail size={24} />
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close modal"
          className="cursor-pointer rounded-full p-2
          text-slate-500 transition hover:bg-slate-100"
        >
          <X size={20} />
        </button>
      </div>

      {/* Heading */}
      <h2 id="auth-modal-title" className="mt-5 text-2xl font-semibold">
        {step === "verify" && "Verify your email"}
        {step === "forgot" && "Forgot password?"}
        {step === "reset" && "Reset your password"}
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-500">
        {step === "forgot"
          ? "Enter your email address to receive a password reset code."
          : `Enter the verification code sent to ${userEmail}.`}
      </p>

      {/* Modal Form */}
      <form
        key={step}
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 text-sm font-medium"
      >
        {/* Email */}
        {step === "forgot" && (
          <label className="block">
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="Enter your email"
              required
              className={inputClass}
            />
          </label>
        )}

        {/* Verification Code */}
        {step !== "forgot" && (
          <label className="block">
            Verification code
            <input
              type="text"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Enter verification code"
              required
              className={inputClass}
            />
          </label>
        )}

        {/* New Password */}
        {step === "reset" && (
          <>
            <label className="block">
              New password
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                placeholder="Enter new password"
                required
                className={inputClass}
              />
            </label>

            <label className="block">
              Confirm password
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Confirm new password"
                required
                className={inputClass}
              />
            </label>
          </>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={busy}
          className="flex w-full cursor-pointer items-center
          justify-center gap-2 rounded-full bg-brand
          py-3 font-semibold text-white transition
          hover:bg-blue-700 disabled:opacity-60"
        >
          {busy && <LoaderCircle size={18} className="animate-spin" />}

          {step === "verify" && "Verify email"}
          {step === "forgot" && "Send reset code"}
          {step === "reset" && "Reset password"}
        </button>

        {/* Resend Code */}
        {step !== "forgot" && (
          <div className="text-center text-sm text-slate-500">
            Didn't receive a code?{" "}
            <button
              type="button"
              disabled={busy}
              onClick={handleResend}
              className="cursor-pointer font-semibold
              text-blue-700 hover:underline"
            >
              Resend code
            </button>
          </div>
        )}
      </form>
    </dialog>
  );
}
