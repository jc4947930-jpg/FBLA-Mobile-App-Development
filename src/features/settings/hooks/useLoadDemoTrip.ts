import { useState } from "react";
import { isTauriRuntime, loadDemoTrip } from "../../../services";

export function useLoadDemoTrip() {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function load(): Promise<void> {
    if (!isTauriRuntime()) {
      setStatus("error");
      setMessage("Open Tagalong in the app to load the demo trip.");
      return;
    }
    setStatus("loading");
    setMessage("");
    const result = await loadDemoTrip();
    if (!result.ok) {
      setStatus("error");
      setMessage(result.error);
      return;
    }
    setStatus("done");
    setMessage(
      result.value.created
        ? `Loaded ${result.value.trip.name}.`
        : `${result.value.trip.name} is already on this phone.`,
    );
  }

  return { status, message, load };
}
