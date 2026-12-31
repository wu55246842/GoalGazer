const dirs = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const knight = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];
const plus = [[0, 0], ...dirs];
const modulo = (v, m) => ((v % m) + m) % m;

export function puzzle(s) {
  const { i, rng } = s;
  const n = (s.n = [6, 6, 6, 6, 3, 5, 5, 4, 6, 3][i]);
  let board = (s.board = Array(n * n).fill(0));
  const slots = board.map((_, i) => i);
  const shift = (j, [x, y]) => {
    const X = (j % n) + x,
      Y = Math.floor(j / n) + y;
    return X >= 0 && X < n && Y >= 0 && Y < n ? X + n * Y : -1;
  };
  const neighbors = (j, moves = dirs) => moves.map((d) => shift(j, d)).filter((x) => x >= 0);
  const swap = (a, b) => {
    [board[a], board[b]] = [board[b], board[a]];
  };
  const fold = (j) => {
    for (const a of neighbors(j, plus)) board[a] = modulo(board[a] + (a === j ? 1 : -1), 4);
  };
  function trace() {
    let j = 12,
      d = 1,
      seen = new Set();
    s.beam = [];
    while (j >= 0 && !seen.has(j * 4 + d)) {
      seen.add(j * 4 + d);
      s.beam.push(j);
      if (j === 5) return true;
      if (board[j]) d = (board[j] === 1 ? [3, 2, 1, 0] : [2, 3, 0, 1])[d];
      j = shift(j, dirs[d]);
    }
    return false;
  }
  function cluster(j) {
    let group = new Set([j]);
    for (const a of group) for (const b of neighbors(a)) if (board[b] === board[j]) group.add(b);
    return [...group];
  }
  function collapse(d) {
    const rows = [];
    for (let j = 0; j < n; j++) {
      const row = Array.from({ length: n }, (_, k) => (d < 2 ? j * n + k : k * n + j));
      if (d % 2) row.reverse();
      const a = row.map((k) => board[k]).filter(Boolean);
      let b = [];
      for (let t = 0; t < a.length; t++)
        if (a[t] === a[t + 1]) {
          b.push(a[t] + 1);
          t++;
        } else b.push(a[t]);
      row.forEach((k, t) => rows.push([k, b[t] || 0]));
    }
    return rows;
  }
  function glide(d) {
    let j = s.pos,
      steps = [];
    for (;;) {
      const a = shift(j, dirs[d]);
      if (a < 0 || board[a] === 1) return steps;
      steps.push(a);
      j = a;
    }
  }
  function jumplist(j) {
    return dirs
      .map((d) => [
        shift(j, d),
        shift(
          j,
          d.map((x) => 2 * x),
        ),
      ])
      .filter(([a, b]) => a >= 0 && b >= 0 && board[a] === 1 && !board[b]);
  }
  const put = (v, ...a) => a.forEach((x) => (board[x] = v));
  const goal = [4, 2, 1, 100, 9, 1, 25, 7, 36, 9][i];
  s.limit = [17, 22, 9, 10, 12, 10, 24, 26, 11, 15][i];
  let value = 0;
  switch (i) {
    case 0:
      s.pos = 0;
      put(1, 3, 7, 10, 14, 20, 24, 28, 31);
      put(2, 2, 18, 11);
      put(3, 35);
      break;
    case 1:
      s.pos = 26;
      put(1, 4, 7, 13, 16, 28, 30);
      put(2, 14, 21);
      s.docks = [2, 3];
      break;
    case 2:
      put(1, 12, 24, 27, 29);
      put(2, 26, 14, 15, 3, 9);
      trace();
      break;
    case 3:
    case 8:
      slots.forEach((j) => (board[j] = 1 + Math.floor(rng() * (i === 8 ? 4 : 3))));
      break;
    case 4:
      for (const a of [0, 1, 1, 3, 4, 5, 7, 8, 8, 8, 7, 7, 5, 5, 4, 4, 3, 3, 0, 0]) fold(a);
      break;
    case 5: {
      board[12] = 1;
      // Build a solvable position backwards, undoing one jump at a time.
      for (let j = 0; j < 9; j++) {
        let variants = [];
        for (const k of slots.filter((k) => board[k]))
          for (const d of dirs) {
            let a = shift(k, d),
              b = shift(
                k,
                d.map((x) => 2 * x),
              );
            if (a >= 0 && b >= 0 && !board[a] && !board[b]) variants.push([k, a, b]);
          }
        if (!variants.length) break;
        let [k, a, b] = variants[Math.floor(rng() * variants.length)];
        board[k] = 0;
        board[a] = board[b] = 1;
      }
      break;
    }
    case 6:
      s.pos = 0;
      board[0] = 1;
      break;
    case 7:
      put(3, 1, 10, 11);
      put(4, 3, 6, 8);
      put(5, 0, 5);
      put(2, 14);
      break;
    case 9:
      board.splice(0, 9, 1, 2, 3, 4, 5, 6, 7, 8, 0);
      for (const j of [7, 4, 3, 0, 1, 2, 5, 4, 7, 6]) swap(board.indexOf(0), j);
      break;
  }
  function actions() {
    switch (i) {
      case 0:
        return dirs.map((_, d) => [d, ...glide(d)]).filter((a) => a.length > 1);
      case 1:
        return dirs
          .map((dir, d) => {
            const a = shift(s.pos, dir),
              b = shift(a, dir);
            if (a < 0 || board[a] === 1) return [];
            if (board[a] === 2) return b >= 0 && !board[b] ? [d, a, b] : [];
            return [d, a];
          })
          .filter((a) => a.length);
      case 2:
        return slots.filter((j) => board[j]).map((j) => [j]);
      case 3:
        return slots
          .filter((j) => board[j])
          .map(cluster)
          .filter((a) => a.length > 1 && a[0] === Math.min(...a));
      case 4:
        return slots.map((j) => [j]);
      case 5:
        return slots.filter((j) => board[j]).flatMap((j) => jumplist(j).map(([a, b]) => [j, a, b]));
      case 6:
        return neighbors(s.pos, knight)
          .filter((j) => !board[j])
          .map((j) => [j]);
      case 7:
        return dirs.map((_, d) => [d]).filter(([d]) => collapse(d).some(([k, v]) => board[k] !== v));
      case 8:
        return [1, 2, 3, 4].filter((v) => v !== board[0]).map((v) => [v]);
      case 9:
        return neighbors(board.indexOf(0)).map((v) => [v]);
    }
  }
  function evaluate() {
    value = [
      () => 3 - board.filter((x) => x === 2).length + (s.pos === 35 && !board.includes(2) ? 1 : 0),
      () => s.docks.filter((x) => board[x] === 2).length,
      () => Number(trace()),
      () => value,
      () => board.filter((x) => !x).length,
      () => board.reduce((a, b) => a + b, 0),
      () => Math.max(...board),
      () => Math.max(...board),
      () => cluster(0).length,
      () => board.filter((v, j) => v === (j + 1) % 9).length,
    ][i]();
    s.value = value;
    s.target = goal;
    s.won = i === 5 ? value === goal : value >= goal;
  }
  evaluate();
  s.rules =
    [
      "0左1右2上3下，滑至墙1才停。路过收2，集齐后停在3。",
      "0左1右2上3下，墙1箱2。推到docks，不可拉。",
      "从12往右入射，1是/，2是反斜杠。选镜子编号切换，光到5。",
      "点同色连块消除，下落，计分为数量平方。",
      "选格顺转90度，邻格逆转90度，模4全归0。",
      "选起点和终点，越过相邻一子移除它。",
      "日字跳到未访问格，选后续出口最少的，覆盖全盘。",
      "0左1右2上3下，全体滑动，同级合成更高一级。",
      "选颜色让左上连通区域变色扩大。",
      "把相邻数字移到空位0。目标123456780。",
    ][i] + "格子编号从左上0横向逐行排列。";
  return {
    pick(j) {
      if (i === 3) return Math.min(...cluster(j));
      if (i === 8) return board[j];
      return j;
    },
    choices: () =>
      actions().map((a) =>
        i === 5
          ? { action: "JUMP", from: String(a[0]), to: String(a[2]) }
          : { action: s.action, id: String(a[0]) },
      ),
    state: () => ({ n, board: board.join(","), at: s.pos, docks: s.docks, beam: s.beam }),
    play(choice) {
      const a = actions().find((a) =>
          i === 5 ? a[0] === +choice.from && a[2] === +choice.to : a[0] === +choice.id,
        ),
        j = a[0];
      s.trail = a.slice();
      s.before = board.slice();
      s.old = s.pos;
      switch (i) {
        case 0:
          for (const k of a.slice(1)) if (board[k] === 2) board[k] = 0;
          s.pos = a.at(-1);
          break;
        case 1:
          if (a.length === 3) swap(a[1], a[2]);
          s.pos = a[1];
          break;
        case 2:
          board[j] = 3 - board[j];
          break;
        case 3:
          for (const x of a) board[x] = 0;
          for (let col = 0; col < n; col++) {
            const stack = slots.filter((k) => k % n === col && board[k]).map((k) => board[k]);
            for (let k = 5; k >= 0; k--) board[k * n + col] = stack.pop() ?? 1 + Math.floor(rng() * 3);
          }
          value += a.length ** 2;
          break;
        case 4:
          fold(j);
          break;
        case 5:
          board[a[0]] = board[a[1]] = 0;
          board[a[2]] = 1;
          break;
        case 6:
          board[j] = s.turn + 1;
          s.pos = j;
          break;
        case 7: {
          for (const [x, v] of collapse(j)) board[x] = v;
          let empty = slots.filter((k) => !board[k]);
          if (empty.length) board[empty[Math.floor(rng() * empty.length)]] = s.turn % 3 === 0 ? 3 : 2;
          break;
        }
        case 8:
          for (const k of cluster(0)) board[k] = j;
          break;
        case 9:
          swap(j, board.indexOf(0));
          break;
      }
      evaluate();
    },
  };
}
