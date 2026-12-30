export interface GameTelemetry {
  status: "idle" | "running" | "gameover" | "victory";
  wave: number;
  maxWaves: number | null;
  score: number | null;
  hp: number;
  maxHp: number;
  resourceLabel: string;
  resourceValue: number;
  kills: number;
  secondaryLabel?: string;
  secondaryValue?: string;
  activeDirective?: string;
  urgentPrompt?: boolean;
}

export interface ActionExecutionResult {
  ok: boolean;
  localAction?: Record<string,unknown>;
  summary: string;
}

export interface GameEngineHandle {
  /** Native Canvas engines use the isRunning prop. Remote games accept lifecycle commands. */
  setRunning?: (running: boolean) => void;
  getSystemPrompt: () => string;
  getStatePrompt: () => string;
  localAction?: () => Record<string,unknown>;
  executeAIAction: (action: Record<string, unknown>, continuous?: boolean) => ActionExecutionResult | Promise<ActionExecutionResult>;
  captureSnapshot: () => string | null;
  reset: () => void;
}
