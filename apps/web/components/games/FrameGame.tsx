"use client";

import { useFrameLanguage, useTranslation } from "@/components/Language";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { PROTOCOL, type Command, type GameEvent } from "@/bridge/protocol";
import type { ActionExecutionResult, GameEngineHandle, GameTelemetry } from "./types";

interface Props {
  id: string;
  title: string;
  turnBased: boolean;
  frameHeight?: string;
  studio?:boolean;
  vision: boolean;
  onReady(ready: boolean): void;
  onTelemetry(data: GameTelemetry): void;
  onDecision(): void;
  onToggle(): void;
  onError(message: string): void;
}

type Turn = Extract<GameEvent, { type: "decision" }>;
interface Receipt {
  turn: number;
  resolve(result: ActionExecutionResult): void;
  reject(error: Error): void;
}

export const FrameGame = forwardRef<GameEngineHandle, Props>(function FrameGame(props, ref) {
  const t = useTranslation();
  const sendLanguage = useFrameLanguage();
  const [revision, setRevision] = useState(0);
  const startAfterReload = useRef(false);
  const [markup, setMarkup] = useState("");
  const callbacks = useRef(props);
  callbacks.current = props;
  const port = useRef<MessagePort | null>(null);
  const turn = useRef<Turn | null>(null);
  const run = useRef(0);
  const receipt = useRef<Receipt | null>(null);
  const send = (command: Command) => port.current?.postMessage(command);

  function cancelTurn() {
    turn.current = null;
    receipt.current?.reject(new Error("决策已取消"));
    receipt.current = null;
  }

  useImperativeHandle(ref, () => ({
    setRunning(running) {
      cancelTurn();
      run.current++;
      if (!port.current) {
        startAfterReload.current = running;
        return;
      }
      send(running ? { type: "start", run: run.current } : { type: "pause" });
    },
    reset() {
      cancelTurn();
      run.current++;
      if (props.frameHeight) {
        // Replace the entire native document. Never reuse a finished board's
        // listeners or let callbacks from its channel reach a new session.
        port.current?.close();
        port.current = null;
        startAfterReload.current = false;
        callbacks.current.onReady(false);
        clearTimeout(loading.current);
        loading.current = setTimeout(() => callbacks.current.onError("游戏重置超时，请刷新页面。"), 15000);
        setRevision(v => v + 1);
      } else {
        send({ type: "reset" });
      }
    },
    getSystemPrompt: () => turn.current!.prompt.systemPrompt,
    getStatePrompt: () => JSON.stringify(turn.current!.prompt.state),
    captureSnapshot: () => turn.current?.image ?? null,
    executeAIAction(action,continuous) {
      const request = turn.current;
      if (!request || receipt.current) throw new Error("当前没有待执行的决策");
      turn.current = null;
      return new Promise<ActionExecutionResult>((resolve, reject) => {
        const timeout = setTimeout(() => {
          receipt.current = null;
          reject(new Error("游戏未确认操作，请重置对局。"));
        }, 5000);
        receipt.current = {
          turn: request.turn,
          resolve: result => { clearTimeout(timeout); resolve(result); },
          reject: error => { clearTimeout(timeout); reject(error); },
        };
        send({ type: "action", turn: request.turn, action, continuous });
      });
    },
  }), []);

  const loading = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    const controller = new AbortController();
    callbacks.current.onReady(false);
    loading.current = setTimeout(() => {
      controller.abort();
      callbacks.current.onError("游戏加载超时，请刷新页面。");
    }, 15000);
    fetch("/arcade/" + props.id + ".json", { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("HTTP " + response.status);
        const { html } = await response.json();
        if (!controller.signal.aborted) setMarkup(html);
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        clearTimeout(loading.current);
        callbacks.current.onError("游戏加载失败：" + error.message);
      });
    return () => {
      clearTimeout(loading.current);
      controller.abort();
      cancelTurn();
      port.current?.close();
      port.current = null;
    };
  }, [props.id]);

  useEffect(() => { send({ type: "vision", enabled: props.vision }); }, [props.vision]);

  function connect(frame: HTMLIFrameElement) {
    sendLanguage(frame);
    const channel = new MessageChannel();
    port.current?.close();
    port.current = channel.port1;
    channel.port1.onmessage = ({ data }: MessageEvent<GameEvent>) => {
      if (port.current !== channel.port1) return;
      const handlers = callbacks.current;
      switch (data.type) {
        case "ready":
          clearTimeout(loading.current);
          send({ type: "vision", enabled: handlers.vision });
          handlers.onReady(true);
          if (startAfterReload.current) {
            startAfterReload.current = false;
            send({ type: "start", run: run.current });
          }
          break;
        case "toggle":
          handlers.onToggle();
          break;
        case "telemetry":
          handlers.onTelemetry(data.data);
          break;
        case "decision":
          if (run.current !== data.run || turn.current || receipt.current) return;
          turn.current = data;
          handlers.onDecision();
          break;
        case "result":
          if (receipt.current?.turn !== data.turn) return;
          receipt.current.resolve(data.result);
          receipt.current = null;
          break;
        case "error":
          handlers.onError(data.message);
          break;
      }
    };
    // A sandbox without allow-same-origin has an opaque origin. Pass only a port
    // to this exact child window. Never forward config or API credentials.
    frame.contentWindow!.postMessage(PROTOCOL, "*", [channel.port2]);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#101c1c] [container-type:inline-size]">
      {markup ? (
        <iframe key={revision} style={{ height: props.frameHeight }} title={props.title} sandbox="allow-scripts" srcDoc={markup}
          className={`block w-full ${props.studio ? "h-[calc(65cqw+298px)]" : props.turnBased ? "h-[calc(65cqw+188px)]" : "h-[min(966px,calc(150vw+72px))]"}`}
          onLoad={e => connect(e.currentTarget)} />
      ) : <div className="grid h-96 place-items-center text-slate-300">{t("正在载入游戏…")}</div>}
    </div>
  );
});
