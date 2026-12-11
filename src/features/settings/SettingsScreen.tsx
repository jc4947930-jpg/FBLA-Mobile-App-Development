import { Link } from "react-router-dom";
import { useLoadDemoTrip } from "./hooks";

export function SettingsScreen() {
  const demo = useLoadDemoTrip();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="text-base">Load the sample trip stored on this phone.</p>
      <button
        type="button"
        className="inline-flex min-h-12 items-center justify-center rounded-md bg-slate-900 px-4 text-base text-white disabled:opacity-60"
        onClick={() => void demo.load()}
        disabled={demo.status === "loading"}
      >
        {demo.status === "loading" ? "Loading demo trip…" : "Load demo trip"}
      </button>
      <p className="text-base" role="status" aria-live="polite">
        {demo.message}
      </p>
      <Link className="inline-flex min-h-12 items-center text-base underline" to="/">
        Back to trips
      </Link>
    </main>
  );
}
