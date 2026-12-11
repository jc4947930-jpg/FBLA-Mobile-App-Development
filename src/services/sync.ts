import { openDatabase } from "../data/db";
import { countPending, createSupabaseRemote, runCycle } from "../data/sync";
import { isTauriRuntime } from "./runtime";
import { setSyncPhase } from "./syncStatus";

const wakeups = new Set<() => void>();

/** Ask the open sync loop to push and pull now. Safe when the loop is not running. */
export function requestSync(): void {
  for (const wake of wakeups) wake();
}

export function startSync(): () => void {
  if (!isTauriRuntime()) {
    setSyncPhase("offline", 0, false);
    return () => {};
  }
  const remote = createSupabaseRemote();
  let stopped = false;
  let running = false;
  let unsubscribe = () => {};
  let listening = false;

  const tick = (): void => {
    void run();
  };

  async function run(): Promise<void> {
    if (stopped || running) return;
    running = true;
    try {
      const online = typeof navigator === "undefined" || navigator.onLine;
      const opened = await openDatabase();
      if (!opened.ok || !online || !remote) {
        const pending = opened.ok ? await countPending(opened.value).catch(() => 0) : 0;
        setSyncPhase("offline", pending, false);
        return;
      }
      const pending = await countPending(opened.value);
      if (pending > 0) setSyncPhase("syncing", pending, false);
      if (!listening) {
        listening = true;
        unsubscribe = remote.subscribe(tick);
      }
      const result = await runCycle(opened.value, remote);
      setSyncPhase(result.phase, result.pending, result.wrote);
    } catch {
      setSyncPhase("offline", 0, false);
    } finally {
      running = false;
    }
  }

  const timer = window.setInterval(tick, 2000);
  window.addEventListener("online", tick);
  window.addEventListener("offline", tick);
  wakeups.add(tick);
  void run();
  return () => {
    stopped = true;
    window.clearInterval(timer);
    window.removeEventListener("online", tick);
    window.removeEventListener("offline", tick);
    wakeups.delete(tick);
    unsubscribe();
  };
}
