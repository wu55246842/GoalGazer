export interface GameTelemetry {
  status: "idle" | "running" | "gameover" | "victory";
  wave: number;
  maxWaves: number;
  score: number;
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
  summary: string;
}

export interface GameEngineHandle {
  getSystemPrompt: () => string;
  getStatePrompt: () => string;
  executeAIAction: (action: Record<string, unknown>) => ActionExecutionResult;
  captureSnapshot: () => string | null;
  reset: () => void;
}
