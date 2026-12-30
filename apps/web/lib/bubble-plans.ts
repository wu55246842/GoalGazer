// The wire protocol still carries numeric indices. Only model replies are decoded here.
const alphabet = "BLHDTC";
export const bubblePrompt =
  "Survive. Reply only 3 different letters (6s each). B bomb boxes L loot H hunt D dodge T trap C center";

// Enable only after a format error, so normal turns keep the compact prompt.
export const bubbleFormat = {
  type: "json_schema",
  json_schema: {
    name: "tactics",
    strict: true,
    schema: {
      type: "object",
      properties: { plan: { type: "string", pattern: "^[BLHDTC]{3}$" } },
      required: ["plan"],
      additionalProperties: false,
    },
  },
};

export function bubbleSequence(clean: string) {
  if (/^[\[{" ]/.test(clean)) {
    try {
      const data = JSON.parse(clean);
      const value =
        data && typeof data === "object" && !Array.isArray(data) && Object.keys(data).length === 1
          ? data.plan
          : data;
      if (typeof value === "string") clean = value.trim();
      else if (
        Array.isArray(value) &&
        value.length === 3 &&
        value.every((c) => typeof c === "string" && /^[BLHDTC]$/i.test(c))
      )
        clean = value.join("");
    } catch {
      return null;
    }
  }
  // A complete three-letter code may hit the output cap on the final letter.
  // No prefix matching or scavenging individual letters from prose.
  if (/^[BLHDTC]{3}$/i.test(clean)) return [...clean.toUpperCase()].map((c) => alphabet.indexOf(c));
  // Accept explicit lists from models that prefer separators and older numeric clients.
  const list = /^\[\s*([0-5])\s*,\s*([0-5])(?:\s*,\s*([0-5]))?\s*\]$/.exec(clean);
  if (list)
    return list
      .slice(1)
      .filter((v) => v !== undefined)
      .map(Number);
  const letters = clean.toUpperCase().split(/\s*(?:,|->|→|\s)\s*/);
  if (letters.length === 3 && letters.every((c) => /^[BLHDTC]$/.test(c)))
    return letters.map((c) => alphabet.indexOf(c));
  return null;
}

// Keep the model's order. A repeated slot never becomes an invented move.
// If there is no eligible continuation the seat asks its own model again.
export function continuation(plans: number[], current: number | null, loot: boolean) {
  const i = plans.findIndex((p) => p !== current && (p !== 1 || loot));
  return i < 0 ? [] : plans.slice(i);
}

export function bubbleSituation(hint: string, recent: number[], stalled: boolean) {
  if (!recent.length) return hint;
  const codes = recent.map((p) => alphabet[p]).join("");
  // Only describe actual orders. Never replace an order with a locally chosen alternative.
  const repeated = [...new Set(codes)].filter((c) => codes.indexOf(c) !== codes.lastIndexOf(c));
  if (stalled && !repeated.includes(codes.slice(-1))) repeated.push(codes.slice(-1));
  return hint + " last " + codes + (repeated.length ? " avoid " + repeated.join("") : " prefer unused");
}

// OpenRouter counts hidden reasoning and visible output against the same limit.
// Use the last three observations per seat, retaining headroom after a clipped turn
// but letting a single spike expire. A limit is not a request to spend that amount.
export class GeminiBudget {
  private samples: number[] = [];
  limit(effort: string) {
    const low = effort === "low";
    return Math.max(low ? 192 : 96, ...(this.samples.length ? this.samples : [low ? 256 : 160]));
  }
  observe(limit: number, completion: number, reasoning: number | undefined, clipped: boolean) {
    const used = Math.max(completion, reasoning ?? 0);
    if (!clipped && !(used > 0)) return;
    const wanted = clipped ? Math.max(limit + 64, used + 96) : used + 64;
    this.samples = [...this.samples.slice(-2), Math.min(384, Math.ceil(wanted / 32) * 32)];
  }
}
