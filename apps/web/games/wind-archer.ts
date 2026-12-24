import { mount, sky, dot, text, glow, type Challenge } from "./rounds";
import { box, path, line, oval, shuffle } from "./paint";

function archery(): Challenge {
  const winds = shuffle([-2, -1, 0, 1, 2]);
  const distances = shuffle([20, 30, 40, 30, 20]);
  const marks = shuffle([2, -1, 0, -2, 1]);
  const shots: { x: number; y: number; points: number }[] = [];
  const total = () => shots.reduce((n, s) => n + s.points, 0);
  const offset = (i: number) => winds[i] * (distances[i] / 10) + marks[i];
  const signed = (n: number) => (n > 0 ? "+" + n : String(n));
  return {
    title: "岚谷箭场",
    english: "WIND VALLEY",
    accent: "#ffcf76",
    limit: 5,
    goal: "五箭至少 42 环。瞄准修正 + 风力 × 距离 ÷ 10 + 靶偏 = 落点偏差。",
    rules:
      "五箭至少42环。水平偏差=瞄准修正aim + 风力wind × 距离meters ÷ 10 + 靶偏drift。右正左负。aim 是整数字符串。每箭得分=max(0,10-2×偏差绝对值)，尽量命中靶心。",
    stats: () => ["总环数", total(), 50, "余箭", 5 - shots.length],
    state: () => ({
      wind: winds[shots.length],
      meters: distances[shots.length],
      drift: marks[shots.length],
      points: shots.map((s) => s.points),
      target: 42,
    }),
    choices: () => Array.from({ length: 21 }, (_, n) => ({ action: "SHOOT", aim: String(n - 10) })),
    play({ aim }) {
      const error = Number(aim) + offset(shots.length);
      const points = Math.max(0, 10 - 2 * Math.abs(error));
      shots.push({
        x: Math.max(48, Math.min(792, 420 + error * 32)),
        y: 271 + [0, -12, 11, 6, -6][shots.length],
        points,
      });
      return (
        "修正 " +
        signed(+aim) +
        " · " +
        (error ? "偏差 " + signed(error) : "正中靶心") +
        " · " +
        points +
        " 环"
      );
    },
    won: () => shots.length === 5 && total() >= 42,
    score: () => total() * 10,
    draw(c, t, p) {
      const i = Math.min(4, shots.length - (p < 1 ? 1 : 0));
      sky(c, "#609ec9", "#fce1b0");
      glow(c, 667, 134, 153, "#ffdb96");
      dot(c, 667, 134, 54, "#fff0bb");
      for (let j = 0; j < 6; j++) {
        const x = ((j * 173 + 10 * t) % 1030) - 84;
        oval(c, x, 86 + (j % 3) * 35, 88, 7, "#fff9df6b");
      }
      path(c, "M0 250L156 105L283 220L418 102L552 210L642 162L840 287V436H0Z", "#7493a1");
      path(
        c,
        "M106 152L156 105L215 159L160 139L144 152L141 138Z M347 166L418 102L488 158L424 139L408 161L390 147Z",
        "#e4ebdc",
      );
      path(c, "M0 166Q110 205 259 308L550 334Q750 230 840 209V448H0Z", "#36656c");
      for (let j = 0; j < 40; j++) {
        c.save();
        c.translate(j * 22, 354 + 40 * Math.sin(j * 0.19));
        c.scale(1, 0.7 + 0.38 * Math.sin(j * 5));
        path(
          c,
          "M0 -120L-19 -65H-10L-32 -24H-19L-40 12H40L19 -24H32L10 -65H19Z",
          j % 2 ? "#164e51" : "#265d59",
        );
        c.restore();
      }
      path(c, "M0 355Q300 398 840 333V546H0Z", "#6b914f");
      path(c, "M0 409Q472 366 840 424V546H0Z", "#91aa56");
      oval(c, 420, 448, 205, 21, "#39573890");
      line(c, "M304 455L420 137L536 455 M420 302V448", "#603721", 21);
      line(c, "M300 455L417 137L532 455", "#a76433", 8);
      for (const [j, color] of ["#593a26", "#ffecc8", "#252633", "#2991cc", "#dc4437", "#ffd052"].entries()) {
        dot(c, 420, 271, [165, 156, 131, 100, 68, 32][j], color);
      }
      dot(c, 420, 271, 6, "#a33920");
      c.lineCap = "round";
      const wind = winds[i];
      line(c, "M117 394V181", "#efe2bd", 6);
      c.save();
      c.translate(117, 184);
      c.scale(wind < 0 ? -1 : 1, 1);
      const flap = Math.sin(7 * t) * 5;
      path(c, "M0 0 Q42 " + flap + " 88 " + (wind ? 8 + flap : 51) + " L0 41Z", "#ff7042");
      c.restore();
      shots.forEach(({ x, y }, j) => {
        const a = j === shots.length - 1 ? p : 1;
        const s = 1 - a;
        c.save();
        c.translate(x + (420 - x) * s, y + s * 288 - 290 * a * s);
        c.rotate(-0.52 + j * 0.32);
        c.scale(1 + s, 1 + s);
        line(c, "M0 0L-34 53", "#301c16", 7);
        line(c, "M0 0L-34 53", "#ffe0a0", 3);
        path(c, "M-19 29L-36 38L-42 64L-20 48Z", "#f66735");
        dot(c, 0, 0, 5, "#372525");
        c.restore();
      });
      box(c, 26, 18, 788, 59, 17, "#0f263bdc");
      ["风力 " + signed(wind), "距离 " + distances[i] + " m", "靶偏 " + signed(marks[i])].forEach((v, j) =>
        text(c, v, 153 + 268 * j, 49, 28, "#fff4d6"),
      );
      for (let k = 0; k < 5; k++) {
        box(c, 123 + k * 121, 472, 110, 53, 16, "#1b322bde");
        text(
          c,
          shots[k] ? shots[k].points + " 环" : "·",
          178 + k * 121,
          500,
          27,
          shots[k] ? "#ffe691" : "#eeead3",
        );
      }
    },
  };
}
mount(archery);
