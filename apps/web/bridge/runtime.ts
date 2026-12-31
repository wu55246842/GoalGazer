import { PROTOCOL, type Command, type GameAdapter, type GameEvent } from "./protocol";

// The only window message is the handshake. A private channel carries all subsequent traffic.
export function installGame(adapter: GameAdapter) {
  let port: MessagePort | undefined;
  let running = false;
  let run = 0;
  let vision = false;
  let sequence = 0;
  let pending: number | null = null;
  let fallback: Record<string,unknown> | undefined;
  let nextReport = 0;
  const send = (message: GameEvent) => port?.postMessage(message);

  function report() {
    const data = adapter.telemetry();
    if (data.status === "gameover" || data.status === "victory") {
      running = false;
      pending = null;
    }
    send({ type: "telemetry", data });
    if (!running || pending !== null || document.hidden) return;
    const prompt = adapter.decision();
    if (!prompt) return;
    pending = ++sequence;
    fallback=prompt.fallback;
    send({ type: "decision", run, turn: pending, prompt, image: vision ? adapter.snapshot?.() ?? null : null });
  }

  function receive(command: Command) {
    switch (command.type) {
      case "vision":
        vision = command.enabled;
        return;
      case "start":
        if (running) return;
        run = command.run;
        adapter.start();
        running = true;
        break;
      case "pause":
      case "reset":
        running = false;
        pending = null;
        adapter[command.type]();
        break;
      case "action": {
        if (!running || pending === null || command.turn !== pending) return;
        pending = null;
        // A rejected move leaves the same turn intact. Apply at most one legal action.
        const useLocal=command.continuous && !command.action.action;
        let result=useLocal ? {ok:false,summary:"本局没有可用的本地操作"} : adapter.execute(command.action);
        if(!result.ok && command.continuous && fallback){
          result={...adapter.execute(fallback),localAction:fallback};
        }
        fallback=undefined;
        send({ type: "result", turn: command.turn, result });
        if (!result.ok) {
          running = false;
          adapter.pause();
        }
        break;
      }
    }
    report();
  }

  function guard(work: () => void) {
    try {
      work();
    } catch (error) {
      running = false;
      pending = null;
      send({ type: "error", message: String(error) });
    }
  }

  function tick(now: number) {
    if (running && now >= nextReport) {
      nextReport = now + 200;
      guard(report);
    }
    requestAnimationFrame(tick);
  }

  window.addEventListener("message", event => {
    if (port || event.source !== parent || event.origin !== new URL(document.baseURI).origin ||
        event.data !== PROTOCOL || !event.ports[0]) return;
    port = event.ports[0];
    port.onmessage = event => guard(() => receive(event.data));
    send({ type: "ready" });
    guard(report);
    requestAnimationFrame(tick);
  });
  return { report, toggle: () => send({ type: "toggle" }), isRunning: () => running };
}
