import type { ActionExecutionResult, GameTelemetry } from "../components/games/types";

export const PROTOCOL = "goalgazer/1";

export interface Decision {
  systemPrompt: string;
  state: Record<string, unknown>;
  fallback?: Record<string, unknown>;
}

// An adapter exposes only playable actions and player-visible state.
// Return null during passive play. The bridge allows one outstanding turn.
export interface GameAdapter {
  start(): void;
  pause(): void;
  reset(): void;
  telemetry(): GameTelemetry;
  decision(): Decision | null;
  execute(action: Record<string, unknown>): ActionExecutionResult;
  snapshot?(): string | null;
}

export type Command =
  | { type: "start"; run: number }
  | { type: "pause" | "reset" }
  | { type: "vision"; enabled: boolean }
  | { type: "action"; continuous?: boolean; turn: number; action: Record<string, unknown> };

export type GameEvent =
  | { type: "ready" }
  | { type: "toggle" }
  | { type: "telemetry"; data: GameTelemetry }
  | { type: "decision"; run: number; turn: number; prompt: Decision; image: string | null }
  | { type: "result"; turn: number; result: ActionExecutionResult }
  | { type: "error"; message: string };
