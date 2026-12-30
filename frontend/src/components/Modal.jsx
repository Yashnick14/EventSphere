import { useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export default function Modal({
  title,
  children,
  onClose,
  busy = false,
  wide = false,
}) {
  const ref = useRef(null);
  const label = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    window.dispatchEvent(new Event("es:layer"));
    return () => {
      dialog.close();
      window.dispatchEvent(new Event("es:layer"));
    };
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={label}
      className={"es-dialog" + (wide ? " es-wide" : "")}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="es-dialog-inner">
        <header className="flex items-center justify-between gap-4 bg-[#06162e] px-6 py-5 text-white">
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.24em] text-sky-300">
              EventSphere
            </p>
            <h2 id={label} className="text-2xl font-semibold">
              {title}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            aria-label="Close dialog"
            onClick={onClose}
            className="rounded-full bg-white/10 p-2 hover:bg-white/25"
          >
            <X size={20} />
          </button>
        </header>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
