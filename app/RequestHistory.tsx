import { Activity } from "lucide-react";
import type { Entry } from "../lib/workflow";
export default function RequestHistory({ events }: { events: Entry[] }) {
  return (
    <div className="trail">
      <strong>
        <Activity /> Request history
      </strong>
      {events.map((event) => (
        <div key={event.status}>
          <strong>{event.status}</strong> ·{" "}
          {event.actor === "leo" ? "Leo Park" : "Maya Chen"}
          <time>
            {new Date(event.at).toLocaleString("en-GB", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </time>
          {event.note && <p>{event.note}</p>}
        </div>
      ))}
    </div>
  );
}
