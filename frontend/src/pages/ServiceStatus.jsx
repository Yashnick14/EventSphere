import { toast } from "../services/feedback";
import { useEffect, useState } from "react";
import { eventAPI, reservationAPI, ticketingAPI } from "../services/api";

function ServiceStatus() {
  const [eventStatus, setEventStatus] = useState("Checking...");
  const [reservationStatus, setReservationStatus] = useState("Checking...");
  const [ticketingStatus, setTicketingStatus] = useState("Checking...");

  useEffect(() => {
    eventAPI
      .get("/health")
      .then((res) => setEventStatus(res.data.status))
      .catch(() => { setEventStatus("Disconnected"); toast.error("Event service disconnected."); });

    reservationAPI
      .get("/health")
      .then((res) => setReservationStatus(res.data.status))
      .catch(() => { setReservationStatus("Disconnected"); toast.error("Reservation service disconnected."); });

    ticketingAPI
      .get("/health")
      .then((res) => setTicketingStatus(res.data.status))
      .catch(() => { setTicketingStatus("Disconnected"); toast.error("Ticketing service disconnected."); });
  }, []);

  return (
    <div>
      <h1 className="text-4xl font-bold text-red-600 text-center">
        EventSphere
      </h1>
      <h2>Microservice Connection Status</h2>

      <p>Event Service: {eventStatus}</p>
      <p>Reservation Service: {reservationStatus}</p>
      <p>Ticketing Service: {ticketingStatus}</p>
    </div>
  );
}

export default ServiceStatus;
