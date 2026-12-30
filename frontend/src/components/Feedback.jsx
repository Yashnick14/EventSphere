import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Toaster, ToastBar, toast } from "react-hot-toast";
import { Info, X } from "lucide-react";
import Modal from "./Modal";
import "./feedback.css";

const options = {
  className: "es-toast",
  duration: 4200,
  style: {
    maxWidth: "min(380px, calc(100vw - 32px))",
    padding: "12px 14px",
    color: "#101e33",
    borderRadius: 14,
    fontSize: "0.875rem",
    fontWeight: 500,
    boxShadow: "0 8px 36px #02142e33",
  },
  success: { iconTheme: { primary: "#087c55", secondary: "white" } },
  error: {
    duration: 7000,
    iconTheme: { primary: "#be2036", secondary: "white" },
    ariaProps: { role: "alert", "aria-live": "assertive" },
  },
  blank: { icon: <Info size={20} color="#0054b6" /> },
};

export default function Feedback() {
  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width: 640px)").matches,
  );
  const [layer, setLayer] = useState(null);
  const [prompt, setPrompt] = useState(null);

  useLayoutEffect(() => {
    const media = window.matchMedia("(max-width: 640px)");
    const resize = () => setMobile(media.matches);
    media.addEventListener("change", resize);
    let reporting = false;
    function invalid(e) {
      if (reporting || !e.target.validationMessage) return;
      reporting = true;
      const label = e.target.labels?.[0]?.firstChild?.textContent?.trim();
      toast.error((label ? label + " · " : "") + e.target.validationMessage, {
        id: "invalid-field",
      });
      setTimeout(() => {
        reporting = false;
      }, 0);
    }
    document.addEventListener("invalid", invalid, true);

    // Native dialogs sit above the page, including fixed notifications.
    function updateLayer() {
      setLayer(
        Array.from(document.querySelectorAll("dialog.es-dialog[open]")).at(
          -1,
        ) || null,
      );
    }
    function confirm({ detail }) {
      setPrompt(detail);
    }
    window.addEventListener("es:layer", updateLayer);
    window.addEventListener("es:confirm", confirm);
    updateLayer();
    return () => {
      media.removeEventListener("change", resize);
      document.removeEventListener("invalid", invalid, true);
      window.removeEventListener("es:layer", updateLayer);
      window.removeEventListener("es:confirm", confirm);
    };
  }, []);

  function answer(value) {
    prompt.resolve(value);
    setPrompt(null);
  }

  return (
    <>
      {prompt && (
        <Modal title={prompt.title} onClose={() => answer(false)}>
          <p className="break-words text-sm leading-6 text-slate-600">
            {prompt.message}
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3 text-sm">
            <button className="secondary" onClick={() => answer(false)}>
              Go back
            </button>
            <button
              className={
                prompt.danger
                  ? "rounded-full bg-red-700 px-5 py-3 font-semibold text-white"
                  : "primary"
              }
              onClick={() => answer(true)}
            >
              {prompt.action}
            </button>
          </div>
        </Modal>
      )}
      {createPortal(
        <Toaster
          position={mobile ? "bottom-center" : "top-right"}
          toastOptions={options}
        >
          {(item) => (
            <ToastBar toast={item}>
              {({ icon, message }) => (
                <>
                  {icon}
                  {message}
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => toast.remove(item.id)}
                  >
                    <X size={17} />
                  </button>
                </>
              )}
            </ToastBar>
          )}
        </Toaster>,
        layer || document.body,
      )}
    </>
  );
}
