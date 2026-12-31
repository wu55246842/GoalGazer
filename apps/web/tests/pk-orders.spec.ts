import { test, expect } from "@playwright/test";
import { orderCode } from "../lib/arena-orders";
import { parseCommands } from "../lib/duel";
import { games } from "../lib/duel-catalog";

for (const id of ["orbit", "hockey", "frontline", "strike", "apex", "corsair"] as const) {
  test(id + " · 十二种组合完整解析且不误读模糊指令", () => {
    expect(new Set(games[id].tactics).size).toBe(12);
    for (let i = 0; i < 12; i++) {
      const code = orderCode(i);
      for (const text of [
        code,
        code.toLowerCase(),
        JSON.stringify({ plan: code }),
        JSON.stringify([code[0], code[1]]),
      ]) {
        expect(parseCommands(text, id)).toEqual([i]);
      }
    }
    for (const text of ["1A or 0B", "3D", "4C", "10", "[2,3]", '{"plan":"2B","move":"0C"}', "try 2A", "1AB"])
      expect(parseCommands(text, id)).toBeNull();
    expect(parseCommands("3", id)).toEqual([3]);
    expect(parseCommands("2C", id, true)).toBeNull();
    expect(parseCommands("2C", "trails")).toBeNull();
  });

  test(id + " · 两边分别变阵，根据上次比分和对方动作重新选招", async ({ page }, info) => {
    const calls = [0, 0];
    const orders = [
      ["2C", "1B"],
      ["3B", "0C"],
    ];
    const input: string[][] = [[], []];
    await page.route("https://openrouter.ai/api/v1/chat/completions", async (r) => {
      const req = r.request().postDataJSON();
      const i = req.model === "test/blue" ? 0 : 1;
      const index = calls[i]++;
      const [system, situation] = req.messages;
      expect(system.content).toContain(
        { orbit: "狙击", hockey: "折射", frontline: "扩建", strike: "聚气", apex: "氮", corsair: "断帆" }[id],
      );
      input[i].push(situation.content);
      expect((system.content + situation.content).length).toBeLessThan(180);
      return r.fulfill({
        json: {
          model: req.model,
          choices: [{ finish_reason: "stop", message: { content: orders[i][index % 2] } }],
          usage: { prompt_tokens: 52, completion_tokens: 2, total_tokens: 54 },
        },
      });
    });
    await page.goto("/battle/" + id);
    await expect(page.getByRole("status")).toHaveText("等待开局");
    for (const [i, model] of ["test/blue", "test/pink"].entries()) {
      const seat = page.locator("fieldset").nth(i);
      await seat.locator('input[id$="-model"]').fill(model);
      await seat.locator("input[type=password]").fill("mock-order-" + i);
    }
    await page.getByText("开始对战").click();
    const pilots = ["蓝方", "粉方"].map((side) => page.getByLabel(side + "指挥台"));
    await expect(pilots[0]).toContainText(games[id].tactics[10]);
    await expect(pilots[1]).toContainText(games[id].tactics[7]);
    await expect(pilots[0]).toContainText(games[id].tactics[5], { timeout: 12000 });
    await expect(pilots[1]).toContainText(games[id].tactics[8]);
    for (const i of [0, 1]) {
      expect(input[i][1]).toContain(
        "上次" + (id === "orbit" ? "200:200" : id === "frontline" ? "1000:1000" : "0:0"),
      );
      expect(input[i][1]).toContain(i ? "我3B 敌2C" : "我2C 敌3B");
      await expect(pilots[i]).toContainText(
        { orbit: "命中", hockey: "击球", frontline: "在战", strike: "连击", apex: "时速", corsair: "船体" }[
          id
        ],
      );
      await expect(pilots[i]).toContainText("有效 2 · 108 tokens");
    }
    await page.screenshot({ path: info.outputPath(id + "-orders.png") });
    await page.getByText("结束对局").click();
    expect(calls).toEqual([2, 2]);
  });
}

// Exercise the production iframe, not a second implementation of the physics.
// Fast-forward skips redundant paints but advances every simulation frame.
for (const id of ["orbit", "hockey", "frontline", "strike", "apex", "corsair"] as const) {
  test(id + " · 交替组合指令能打到决胜，重复回放比分一致", async ({ page, request }) => {
    await page.goto("/battle/" + id);
    const file = await request.get("/arcade/duel-" + id + ".json");
    expect(file.ok()).toBeTruthy();
    const { html } = await file.json();
    const replays = await page.evaluate(
      async ({ id, html }) => {
        async function play() {
          const frame = document.createElement("iframe");
          frame.sandbox.add("allow-scripts");
          const ready = new Promise<void>((resolve) => (frame.onload = () => resolve()));
          frame.srcdoc = html;
          document.body.append(frame);
          await ready;
          const { port1, port2 } = new MessageChannel();
          try {
            return await new Promise<{ winner: number; turn: number; scores: number[]; changes: string[] }>(
              (resolve, reject) => {
                const changes: string[] = [];
                let n = 0;
                port1.onmessage = ({ data }) => {
                  if (data.error || data.turn !== n++ || data.turn > 800) {
                    reject(Error("对局未正常结束"));
                    return;
                  }
                  if (changes.at(-1) !== String(data.scores)) changes.push(String(data.scores));
                  if (data.finished) {
                    const { turn, scores, winner } = data;
                    resolve({ turn, scores, winner, changes });
                    return;
                  }
                  const index = Math.floor(data.turn / (id === "orbit" ? 24 : 30));
                  port1.postMessage({
                    turn: data.turn,
                    opener: 1,
                    plans: [(5 * index + 2) % 12, (7 * index + 1) % 12],
                    catchUp: true,
                  });
                };
                frame.contentWindow!.postMessage("duel:init", "*", [port2]);
              },
            );
          } finally {
            port1.close();
            frame.remove();
          }
        }
        return [await play(), await play()];
      },
      { id, html },
    );
    const [a, b] = replays;
    expect(a).toEqual(b);
    expect(a.turn).toBeGreaterThan(id === "orbit" ? 48 : 60);
    expect(a.scores[a.winner]).toBeGreaterThan(a.scores[1 - a.winner]);
    if (id === "apex") {
      expect(a.scores[a.winner]).toBe(3);
      expect(a.scores[1 - a.winner]).toBeLessThan(3);
    } else if (id === "hockey" || id === "strike" || id === "corsair") {
      expect(a.scores[a.winner]).toBe(id === "strike" ? 2 : id === "corsair" ? 3 : 5);
      expect(a.changes).toHaveLength(1 + a.scores[0] + a.scores[1]);
    } else {
      expect(a.scores[1 - a.winner]).toBe(0);
    }
  });
}
