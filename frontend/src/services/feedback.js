import hotToast from "react-hot-toast";

// Reuse the same toast when a request reports the same result twice.
export const toast = {
  success: message => hotToast.success(message, { id: "success-" + message }),
  error: message => hotToast.error(message, { id: "error-" + message }),
  info: message => hotToast(message, { id: "info-" + message }),
};

export function ask(title, message, action, danger = false) {
  return new Promise(resolve => {
    window.dispatchEvent(new CustomEvent("es:confirm", {
      detail: { title, message, action, danger, resolve },
    }));
  });
}
