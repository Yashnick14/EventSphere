import QRCode from "qrcode";

export function createTicketQR(ticketId) {
  return QRCode.toDataURL("eventsphere:v1:" + ticketId, {
    width: 320,
    margin: 4,
    errorCorrectionLevel: "M",
  });
}
