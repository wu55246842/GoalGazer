import { mount, sky, dot, text, type Brush, type Challenge } from "./rounds";
import { box, path, line, oval, shuffle } from "./paint";

const goods = ["法棍", "甜圈", "草莓卷"];
const price = [3, 4, 5];
function bake(c: Brush, k: number, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  oval(c, 0, 33, 63, 13, "#813b2538");
  if (k === 0) {
    c.rotate(-0.4);
    box(c, -73, -26, 146, 61, 30, "#aa4e23");
    box(c, -73, -32, 146, 57, 30, "#ed9234");
    box(c, -65, -29, 130, 45, 22, "#ffc262");
    for (let i = 0; i < 4; i++) {
      oval(c, -43 + 29 * i, -8, 8, 18, "#b35626");
    }
  } else if (k === 1) {
    oval(c, 0, 4, 59, 43, "#ad562a");
    oval(c, 0, -5, 59, 42, "#f4a24b");
    oval(c, 0, -11, 54, 37, "#f46794");
    oval(c, 0, -10, 18, 13, "#ac432b");
    oval(c, 0, -5, 14, 9, "#ffe3ad");
    for (let i = 0; i < 16; i++) {
      c.save();
      c.translate(39 * Math.cos(i * 0.4), -12 + 24 * Math.sin(i * 0.4));
      c.rotate(i * 5);
      box(c, -6, -2, 12, 4, 2, ["#87e4da", "#fffbd7", "#f7c645"][i % 3]);
      c.restore();
    }
  } else {
    box(c, -54, -18, 110, 56, 15, "#bf5a36");
    box(c, -54, -32, 110, 59, 14, "#ffbf68");
    box(c, -54, -13, 110, 20, 1, "#fff1d5");
    for (let j = 0; j < 6; j++) dot(c, -43 + 17 * j, -27, 14, "#fffae0");
    path(c, "M0 -21Q-40 -55 -6 -58Q36 -61 0 -21Z", "#ed454c");
    path(c, "M-18 -65L0 -60L15 -69L6 -54H-10Z", "#368152");
  }
  c.restore();
}

function shop(): Challenge {
  const sequence = shuffle([0, 1, 2]);
  const orders = Array.from({ length: 6 }, (_, d) =>
    goods.map((_, i) => (sequence[d % 3] === i ? 2 : sequence[(d + 1) % 3] === i ? 1 : 0)),
  );
  const stock = [1, 1, 1];
  let day = 0,
    sold = 0,
    coins = 0,
    last = -1;
  return {
    title: "晨光面包房",
    english: "SUNRISE BAKERY",
    accent: "#ffc67e",
    limit: 6,
    goal: "每日烤一款，出炉 3 件。库存可留到次日，六天内满足至少 16 份订单。",
    rules:
      "经营六天，完成至少16份订单。每天选择一种产品烤3件，随后自动按当日需求出售各产品，缺货丢单，库存可跨日。goods、stock、dailyOrders各行及price按同一顺序排列。dailyOrders从今天开始。尽量增加销售额。",
    stats: () => ["订单", sold, 18, "营业额", coins],
    state: () => ({ goods, stock, price, dailyOrders: orders.slice(day), sold, target: 16 }),
    choices: () => goods.map((product) => ({ action: "BAKE", product })),
    play({ product }) {
      last = goods.indexOf(product);
      stock[last] += 3;
      let count = 0;
      orders[day++].forEach((n, i) => {
        const q = Math.min(stock[i], n);
        stock[i] -= q;
        coins += q * price[i];
        count += q;
      });
      sold += count;
      return product + " 出炉 · 今日完成 " + count + " / 3 份";
    },
    won: () => day === 6 && sold >= 16,
    score: () => coins * 10,
    draw(c, t, p) {
      sky(c, "#ffc987", "#ffddad");
      for (let i = 0; i < 14; i++) {
        const x = i * 60,
          color = i % 2 ? "#fff1c8" : "#be5942";
        box(c, x, 0, 60, 46, 0, color);
        dot(c, x + 30, 45, 30, color);
      }
      box(c, 85, 31, 670, 116, 22, "#a05b38");
      box(c, 92, 38, 656, 102, 17, "#28534a");
      text(c, day === 6 ? "今日打烊" : "第 " + (day + 1) + " 天   ·   今日订单", 420, 72, 29, "#fff1bc");
      const demand = orders[day] ?? [0, 0, 0];
      goods.forEach((name, i) => text(c, name + " × " + demand[i], 210 + 210 * i, 113, 25, "#feffed"));
      for (const x of [40, 800]) {
        line(c, "M" + x + " 0V105", "#544538", 4);
        dot(c, x, 128, 18, "#ffffcd");
        oval(c, x, 110, 32, 15, "#d88740");
      }
      box(c, 0, 345, 840, 201, 0, "#93492b");
      for (let j = 0; j < 12; j++) box(c, j * 70, 361, 67, 185, 0, "#b1633a");
      box(c, 0, 339, 840, 30, 0, "#ffc378");
      goods.forEach((name, i) => {
        const x = 164 + i * 256;
        oval(c, x, 326, 112, 28, "#8f4828");
        oval(c, x, 318, 112, 27, "#fff3d2");
        oval(c, x, 319, 94, 19, "#f3c681");
        bake(c, i, x, 268 + 3 * Math.sin(t * 1.6 + i) - (last === i ? Math.sin(Math.PI * p) * 33 : 0), 1.36);
        box(c, x - 107, 384, 214, 128, 18, "#602f24");
        box(c, x - 101, 390, 202, 116, 15, "#fff0c4");
        text(c, name, x, 422, 29, "#753922");
        text(c, "库存 " + stock[i] + "   ·   " + price[i] + " 币", x, 468, 23, "#994a30");
        if (last === i && p < 1) text(c, "+3", x + 84, 201 - p * 30, 31, "#a74d2d");
      });
    },
  };
}
mount(shop);
