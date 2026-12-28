// Drawings of famous landmarks. Each one stands on the ground at (x, y) and is
// sized from H, the height of a tall tower. `tone(day, night)` picks the colour:
// the daytime one dims as the sky darkens, then the floodlit one takes over.
const landmarks = (() => {
  const TAU = Math.PI * 2;

  // Small drawing helpers. Shapes are drawn clockwise, so overlapping ones merge.
  function shape(path, ...points) {
    points.forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"](x, y));
    path.closePath();
  }

  function fill(g, color, ...points) {
    const path = new Path2D();
    shape(path, ...points);
    g.fillStyle = color;
    g.fill(path);
  }

  function glow(g, x, y, radius, color, alpha) {
    if (alpha < 0.02) return;
    const gradient = g.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(${color},${alpha})`);
    gradient.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gradient;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // A block centred on x whose bottom edge is at y.
  function box(g, color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(x - w / 2, y - h, w, h);
  }

  function disc(g, color, x, y, radius) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, radius, 0, TAU);
    g.fill();
  }

  // The top half of an oval, sitting on y.
  function dome(g, color, x, y, rx, ry) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, Math.PI, TAU);
    g.fill();
  }

  function onion(g, color, x, y, r, stripe) {
    const path = new Path2D();
    path.moveTo(x - r * 0.75, y);
    path.bezierCurveTo(x - r * 1.6, y - r * 0.8, x - r * 0.2, y - r * 1.4, x, y - r * 2.3);
    path.bezierCurveTo(x + r * 0.2, y - r * 1.4, x + r * 1.6, y - r * 0.8, x + r * 0.75, y);
    path.closePath();
    g.fillStyle = color;
    g.fill(path);
    if (!stripe) return;
    g.save();
    g.clip(path);
    g.strokeStyle = stripe;
    g.lineWidth = r * 0.24;
    g.beginPath();
    for (let at = -3; at <= 3; at++) {
      g.moveTo(x + at * r * 0.6 - r, y);
      g.lineTo(x + at * r * 0.6 + r, y - r * 2.4);
    }
    g.stroke();
    g.restore();
  }

  function line(g, color, width, ...points) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y));
    g.stroke();
  }

  // Window or arch openings: shaded by day, lit after dark.
  const opening = (lamps, shadow = "rgba(45,35,45,0.42)") => (lamps > 0.5 ? "#ffe39b" : shadow);

  function empireState(g, x, y, H, { lamps, shade }) {
    const stone = shade("#d2bd98");
    for (const [w, h] of [[0.22, 0.24], [0.15, 0.66], [0.11, 0.76], [0.065, 0.83], [0.035, 0.88]]) {
      box(g, stone, x, y, w * H, h * H);
    }
    g.fillRect(x - 1.25, y - H, 2.5, H * 0.13);
    g.fillStyle = "rgba(30,45,75,0.28)";
    for (const at of [-0.045, -0.015, 0.015, 0.045]) g.fillRect(x + at * H - 1.5, y - H * 0.63, 3, H * 0.58);
    if (lamps < 0.02) return;
    g.globalAlpha = lamps;
    g.fillStyle = "#ffd57a";
    for (const at of [-0.045, -0.015, 0.015, 0.045]) {
      for (let up = 0.08; up < 0.62; up += 0.055) g.fillRect(x + at * H - 1.5, y - up * H, 3, 4);
    }
    box(g, "#ffd57a", x, y - H * 0.735, H * 0.11, H * 0.025);
    box(g, "#ffd57a", x, y - H * 0.805, H * 0.065, H * 0.025);
    g.globalAlpha = 1;
    glow(g, x, y - H * 0.8, H * 0.2, "255,213,122", lamps * 0.45);
  }

  function liberty(g, x, y, H, { lamps, tone }) {
    const s = H * 0.62;
    const copper = tone("#79b8a2", "#78c9a9");
    fill(g, tone("#b9ae9c", "#c9ab7c"), [x - s * 0.13, y - s * 0.34], [x + s * 0.13, y - s * 0.34], [x + s * 0.19, y], [x - s * 0.19, y]);
    fill(g, copper, [x - s * 0.055, y - s * 0.72], [x + s * 0.055, y - s * 0.72], [x + s * 0.11, y - s * 0.33], [x - s * 0.11, y - s * 0.33]);
    disc(g, copper, x, y - s * 0.77, s * 0.048);
    for (const lean of [-0.075, -0.038, 0, 0.038, 0.075]) {
      fill(g, copper, [x + lean * s, y - s * (0.87 - Math.abs(lean) * 0.5)], [x + lean * s * 0.35 + 3, y - s * 0.79], [x + lean * s * 0.35 - 3, y - s * 0.79]);
    }
    // The raised arm and its torch.
    fill(g, copper, [x + s * 0.11, y - s * 0.97], [x + s * 0.15, y - s * 0.96], [x + s * 0.07, y - s * 0.67], [x + s * 0.025, y - s * 0.7]);
    g.fillRect(x + s * 0.1, y - s * 0.99, s * 0.065, s * 0.025);
    glow(g, x + s * 0.132, y - s * 1.02, s * 0.14, "255,200,90", lamps * 0.8);
    fill(g, "#ffc94d", [x + s * 0.132, y - s * 1.07], [x + s * 0.158, y - s * 0.99], [x + s * 0.106, y - s * 0.99]);
  }

  // Two curved legs that meet high up: the Tokyo and Eiffel towers.
  function lattice(g, x, y, H, color, spread) {
    const half = (up) => H * (spread * (1 - up) ** 2.3 + 0.012);
    g.lineCap = "round";
    for (const side of [-1, 1]) {
      const leg = [];
      for (let up = 0; up <= 0.9; up += 0.05) leg.push([x + side * half(up), y - up * H]);
      line(g, color, Math.max(2.5, H * 0.016), ...leg);
    }
    g.lineWidth = 1.2;
    g.beginPath();
    for (let up = 0; up < 0.84; up += 0.07) {
      g.moveTo(x - half(up), y - up * H);
      g.lineTo(x + half(up + 0.07), y - (up + 0.07) * H);
      g.moveTo(x + half(up), y - up * H);
      g.lineTo(x - half(up + 0.07), y - (up + 0.07) * H);
    }
    g.stroke();
    g.fillStyle = color;
    g.fillRect(x - 1.25, y - H, 2.5, H * 0.12);
    return half;
  }

  function deck(g, x, y, H, up, half, color) {
    box(g, color, x, y - up * H + H * 0.014, (half(up) + H * 0.022) * 2, H * 0.028);
  }

  function tokyoTower(g, x, y, H, { lamps, tone }) {
    const red = tone("#e4573a", "#ff8a3d");
    glow(g, x, y - H * 0.4, H * 0.42, "255,128,60", lamps * 0.35);
    const half = lattice(g, x, y, H, red, 0.19);
    deck(g, x, y, H, 0.42, half, tone("#f2f4f8", "#ffe3a8"));
    deck(g, x, y, H, 0.68, half, tone("#f2f4f8", "#ffe3a8"));
  }

  function eiffel(g, x, y, H, { lamps, tone }) {
    const iron = tone("#8c6a55", "#ffc65c");
    glow(g, x, y - H * 0.4, H * 0.42, "255,196,90", lamps * 0.38);
    const half = lattice(g, x, y, H, iron, 0.24);
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(x, y, H * 0.13, H * 0.14, 0, Math.PI, TAU);
    g.stroke();
    for (const up of [0.19, 0.42, 0.82]) deck(g, x, y, H, up, half, iron);
  }

  function bigBen(g, x, y, H, { lamps, shade, tone }) {
    const stone = tone("#c3a26a", "#a9854c");
    const w = H * 0.12;
    box(g, stone, x, y, w, H * 0.72);
    box(g, stone, x, y - H * 0.715, w * 1.24, H * 0.035);
    fill(g, shade("#5d6f7d"), [x, y - H * 0.92], [x + w * 0.56, y - H * 0.75], [x - w * 0.56, y - H * 0.75]);
    box(g, stone, x, y - H * 0.9, 2, H * 0.1);
    // Parliament, beside the tower.
    g.fillRect(x + w / 2, y - H * 0.19, H * 0.42, H * 0.19);
    for (let i = 0; i <= 6; i++) {
      const at = x + w / 2 + (i * H * 0.42) / 6;
      fill(g, stone, [at, y - H * 0.27], [at + 3, y - H * 0.19], [at - 3, y - H * 0.19]);
    }
    g.fillStyle = "rgba(60,40,20,0.3)";
    for (const at of [-0.25, 0, 0.25]) g.fillRect(x + at * w - 1.5, y - H * 0.57, 3, H * 0.52);

    const face = y - H * 0.655;
    glow(g, x, face, w * 1.5, "255,226,150", lamps * 0.55);
    disc(g, lamps > 0.5 ? "#fff0bd" : "#f7f1e2", x, face, w * 0.4);
    line(g, "#3b3226", 1.5, [x, face - w * 0.3], [x, face], [x + w * 0.2, face + w * 0.1]);
  }

  function londonEye(g, x, y, H, { tone, time }) {
    const radius = H * 0.27;
    const hub = y - H * 0.33;
    const rim = tone("#eef3fa", "#a9d4ff");
    const pod = tone("#4f6b8f", "#ffd57a");
    line(g, rim, 3, [x - radius * 0.55, y], [x, hub], [x + radius * 0.55, y]);
    g.beginPath();
    g.arc(x, hub, radius, 0, TAU);
    g.stroke();
    for (let i = 0; i < 18; i++) {
      const angle = time * 0.08 + (i * TAU) / 18;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      line(g, rim, 0.8, [x, hub], [x + cos * radius, hub + sin * radius]);
      disc(g, pod, x + cos * (radius + 4), hub + sin * (radius + 4), 3.2);
    }
  }

  function burjKhalifa(g, x, y, H, { lamps, tone }) {
    glow(g, x, y - H * 0.5, H * 0.42, "150,200,255", lamps * 0.35);
    g.fillStyle = tone("#b9cbe0", "#8fb6e6");
    for (const [from, to, h] of [[-0.085, 0.085, 0.24], [-0.065, 0.055, 0.44], [-0.04, 0.045, 0.62], [-0.03, 0.022, 0.76], [-0.012, 0.014, 0.88]]) {
      g.fillRect(x + from * H, y - h * H, (to - from) * H, h * H);
    }
    g.fillRect(x - 1, y - H * 1.08, 2, H * 0.22);
    if (lamps < 0.02) return;
    g.globalAlpha = lamps;
    g.fillStyle = "#dff0ff";
    for (let up = 0.05; up < 0.86; up += 0.04) g.fillRect(x - 1, y - up * H, 2, 3);
    g.globalAlpha = 1;
    glow(g, x, y - H * 0.9, H * 0.18, "190,225,255", lamps * 0.5);
  }

  function colosseum(g, x, y, H, { lamps, tone }) {
    const w = H * 0.86;
    const left = x - w / 2;
    // The outer wall still stands to full height on one side only.
    const wall = (across) => (across < 0.2 ? 0.23 : across < 0.43 ? 0.32 : 0.43);
    fill(g, tone("#d9ad7c", "#c98f52"), [left, y], [left, y - H * 0.23], [left + w * 0.2, y - H * 0.23], [left + w * 0.2, y - H * 0.32],
      [left + w * 0.43, y - H * 0.32], [left + w * 0.47, y - H * 0.43], [left + w, y - H * 0.43], [left + w, y]);
    g.fillStyle = opening(lamps);
    const step = w / 13;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 13; i++) {
        const foot = 0.015 + row * 0.108;
        if (foot + 0.08 > wall((i + 0.5) / 13)) continue;
        g.beginPath();
        g.roundRect(left + (i + 0.22) * step, y - (foot + 0.078) * H, step * 0.56, H * 0.078, [step * 0.28, step * 0.28, 0, 0]);
        g.fill();
      }
    }
    for (let i = 6; i < 13; i++) g.fillRect(left + (i + 0.4) * step, y - H * 0.39, step * 0.2, H * 0.028);
  }

  function parthenon(g, x, y, H, { lamps, shade, tone }) {
    // The rock of the Acropolis.
    fill(g, shade("#a98d6d"), [x - H * 0.47, y], [x - H * 0.37, y - H * 0.13], [x - H * 0.3, y - H * 0.17],
      [x + H * 0.31, y - H * 0.18], [x + H * 0.4, y - H * 0.1], [x + H * 0.47, y]);
    const base = y - H * 0.165;
    const marble = tone("#efe6d0", "#ffdc96");
    glow(g, x, base - H * 0.14, H * 0.4, "255,210,130", lamps * 0.35);
    box(g, marble, x, base, H * 0.58, H * 0.028);
    box(g, "rgba(70,50,40,0.38)", x, base - H * 0.028, H * 0.5, H * 0.17);
    for (let i = 0; i < 8; i++) box(g, marble, x - H * 0.235 + i * H * 0.067, base - H * 0.028, H * 0.028, H * 0.17);
    box(g, marble, x, base - H * 0.198, H * 0.54, H * 0.038);
    fill(g, marble, [x, base - H * 0.32], [x + H * 0.27, base - H * 0.235], [x - H * 0.27, base - H * 0.235]);
  }

  function hagiaSophia(g, x, y, H, { lamps, tone }) {
    const wall = tone("#d68d71", "#c9805c");
    const lead = tone("#8f9fba", "#7f92bd");
    const gold = tone("#e2b84e", "#ffd56a");
    glow(g, x, y - H * 0.25, H * 0.46, "255,190,120", lamps * 0.3);
    for (const [at, tall] of [[-0.42, 0.6], [0.42, 0.6], [-0.31, 0.72], [0.31, 0.72]]) {
      const middle = x + at * H;
      box(g, tone("#efe3cf", "#f2cf9a"), middle, y, H * 0.026, tall * H);
      box(g, tone("#efe3cf", "#f2cf9a"), middle, y - tall * H * 0.74, H * 0.048, H * 0.018);
      fill(g, lead, [middle, y - (tall + 0.11) * H], [middle + H * 0.018, y - tall * H], [middle - H * 0.018, y - tall * H]);
    }
    box(g, wall, x, y, H * 0.58, H * 0.19);
    box(g, wall, x, y - H * 0.19, H * 0.42, H * 0.08);
    for (const side of [-1, 1]) dome(g, lead, x + side * H * 0.21, y - H * 0.19, H * 0.085, H * 0.07);
    box(g, wall, x, y - H * 0.27, H * 0.31, H * 0.06);
    dome(g, lead, x, y - H * 0.33, H * 0.165, H * 0.125);
    box(g, gold, x, y - H * 0.452, 2, H * 0.05);
    g.fillStyle = opening(lamps);
    for (let i = -4; i <= 4; i++) g.fillRect(x + i * H * 0.032 - 2, y - H * 0.318, 4, H * 0.032);
    for (let i = -3; i <= 3; i++) g.fillRect(x + i * H * 0.07 - 3, y - H * 0.13, 6, H * 0.065);
  }

  function stBasils(g, x, y, H, { lamps, tone }) {
    const brick = tone("#bb5142", "#b85040");
    const trim = tone("#f1e8da", "#ffe2b0");
    const gold = tone("#e8b93f", "#ffd45c");
    glow(g, x, y - H * 0.3, H * 0.42, "255,170,120", lamps * 0.3);
    const towers = [
      [-0.17, 0.082, 0.27, tone("#3f9a6a", "#4fc184"), trim],
      [0.17, 0.082, 0.25, tone("#c8463c", "#ef5f4f"), tone("#e8c14a", "#ffd45c")],
      [-0.088, 0.074, 0.39, tone("#3567b5", "#4f89e0"), trim],
      [0.088, 0.074, 0.37, gold, tone("#3f8f62", "#4fc184")],
    ];
    for (const [at, w, tall, color, stripe] of towers) {
      const middle = x + at * H;
      box(g, brick, middle, y, w * H, tall * H);
      box(g, trim, middle, y - tall * H + H * 0.012, w * H * 1.2, H * 0.016);
      onion(g, color, middle, y - tall * H, w * H * 0.55, stripe);
      box(g, gold, middle, y - tall * H - w * H * 1.2, 1.5, H * 0.04);
    }
    // The tall tent roof in the middle.
    box(g, brick, x, y, H * 0.1, H * 0.48);
    box(g, trim, x, y - H * 0.47, H * 0.125, H * 0.018);
    fill(g, tone("#4d7a62", "#5f9c7c"), [x, y - H * 0.73], [x + H * 0.062, y - H * 0.488], [x - H * 0.062, y - H * 0.488]);
    onion(g, gold, x, y - H * 0.72, H * 0.024);
    box(g, brick, x, y, H * 0.46, H * 0.13);
    g.fillStyle = opening(lamps);
    for (let i = -4; i <= 4; i++) g.fillRect(x + i * H * 0.047 - 3, y - H * 0.09, 6, H * 0.055);
  }

  function pyramids(g, x, y, H, { lamps, tone }) {
    const sun = tone("#e6bd78", "#c59556");
    const shadow = tone("#bd8d50", "#8f6c40");
    for (const [at, w, tall] of [[0.37, 0.52, 0.33], [-0.05, 0.74, 0.47], [-0.43, 0.4, 0.24]]) {
      const middle = x + at * H;
      glow(g, middle, y - tall * H * 0.3, tall * H, "255,200,110", lamps * 0.25);
      fill(g, sun, [middle - (w / 2) * H, y], [middle, y - tall * H], [middle + w * H * 0.12, y]);
      fill(g, shadow, [middle + w * H * 0.12, y], [middle, y - tall * H], [middle + (w / 2) * H, y]);
    }
  }

  function sagradaFamilia(g, x, y, H, { lamps, tone }) {
    const stone = tone("#cf9f66", "#c98f4b");
    const tips = [tone("#d8503f", "#ff6a55"), tone("#f0c24a", "#ffd45c"), tone("#f4f1e6", "#ffffff")];
    glow(g, x, y - H * 0.4, H * 0.45, "255,200,120", lamps * 0.3);
    const spires = [[-0.18, 0.6], [-0.12, 0.76], [-0.06, 0.68], [0.005, 0.98], [0.07, 0.7], [0.13, 0.8], [0.19, 0.58]];
    spires.forEach(([at, tall], i) => {
      const middle = x + at * H;
      const top = y - tall * H;
      const w = H * 0.058;
      g.fillStyle = stone;
      g.beginPath();
      g.moveTo(middle - w / 2, y);
      g.lineTo(middle - w * 0.42, y - tall * H * 0.62);
      g.quadraticCurveTo(middle - w * 0.3, y - tall * H * 0.9, middle, top);
      g.quadraticCurveTo(middle + w * 0.3, y - tall * H * 0.9, middle + w * 0.42, y - tall * H * 0.62);
      g.lineTo(middle + w / 2, y);
      g.fill();
      g.fillStyle = opening(lamps);
      for (let up = 0.48; up < 0.82; up += 0.065) g.fillRect(middle - 1.5, y - tall * H * up, 3, tall * H * 0.035);
      if (tall > 0.9) {
        box(g, tips[2], middle, top + 2, 2.5, H * 0.07);
        box(g, tips[2], middle, top - H * 0.035, H * 0.035, 2.5);
      } else {
        disc(g, tips[i % 3], middle, top, H * 0.015);
      }
    });
    box(g, stone, x + H * 0.005, y, H * 0.45, H * 0.28);
    for (const at of [-0.14, 0.005, 0.15]) {
      fill(g, stone, [x + at * H, y - H * 0.39], [x + (at + 0.07) * H, y - H * 0.27], [x + (at - 0.07) * H, y - H * 0.27]);
      g.fillStyle = opening(lamps);
      g.beginPath();
      g.roundRect(x + at * H - H * 0.028, y - H * 0.15, H * 0.056, H * 0.15, [H * 0.028, H * 0.028, 0, 0]);
      g.fill();
    }
  }

  function brandenburgGate(g, x, y, H, { lamps, tone }) {
    const stone = tone("#dccba4", "#e8bd68");
    const bronze = tone("#2c6553", "#7fd0b4");
    glow(g, x, y - H * 0.2, H * 0.45, "255,200,110", lamps * 0.35);
    for (const side of [-1, 1]) {
      box(g, stone, x + side * H * 0.37, y, H * 0.11, H * 0.15);
      fill(g, stone, [x + side * H * 0.37, y - H * 0.19], [x + side * H * 0.37 + H * 0.065, y - H * 0.15], [x + side * H * 0.37 - H * 0.065, y - H * 0.15]);
    }
    box(g, stone, x, y, H * 0.62, H * 0.018);
    for (let i = 0; i < 6; i++) box(g, stone, x - H * 0.255 + i * H * 0.102, y, H * 0.036, H * 0.25);
    box(g, stone, x, y - H * 0.245, H * 0.6, H * 0.058);
    box(g, stone, x, y - H * 0.3, H * 0.3, H * 0.045);
    // The chariot and its four horses.
    for (const at of [-0.065, -0.027, 0.027, 0.065]) {
      disc(g, bronze, x + at * H, y - H * 0.368, H * 0.017);
      box(g, bronze, x + at * H, y - H * 0.343, H * 0.014, H * 0.03);
    }
    box(g, bronze, x, y - H * 0.345, H * 0.016, H * 0.085);
    box(g, bronze, x, y - H * 0.425, H * 0.042, 2.5);
  }

  function berlinTower(g, x, y, H, { lamps, tone }) {
    const concrete = tone("#cdd2da", "#9fb0d4");
    fill(g, concrete, [x - H * 0.009, y - H * 0.72], [x + H * 0.009, y - H * 0.72], [x + H * 0.028, y], [x - H * 0.028, y]);
    disc(g, tone("#aebdd1", "#cfe0ff"), x, y - H * 0.73, H * 0.062);
    box(g, tone("#5b6b85", "#ffd57a"), x, y - H * 0.718, H * 0.124, H * 0.016);
    for (let i = 0; i < 6; i++) box(g, i % 2 ? tone("#f4f4f4", "#ffffff") : tone("#d9534f", "#ff6a5e"), x, y - H * (0.79 + i * 0.052), 3.5, H * 0.052);
    glow(g, x, y - H * 1.1, 10, "255,80,70", lamps * 0.9);
  }

  function operaHouse(g, x, y, H, { lamps, tone }) {
    const white = tone("#f8f5ee", "#ffe8bd");
    const base = y - H * 0.065;
    glow(g, x, base - H * 0.12, H * 0.45, "255,220,150", lamps * 0.35);
    // [centre, width, height, which way the sail faces]
    for (const [at, w, tall, facing] of [[-0.1, 0.22, 0.31, -1], [-0.22, 0.17, 0.21, -1], [0.02, 0.19, 0.24, 1], [0.13, 0.22, 0.34, 1], [0.25, 0.17, 0.22, 1]]) {
      const middle = x + at * H;
      g.beginPath();
      g.moveTo(middle - (w / 2) * H * facing, base);
      g.quadraticCurveTo(middle - w * H * 0.35 * facing, base - tall * H * 0.8, middle + (w / 2) * H * facing, base - tall * H);
      g.quadraticCurveTo(middle + w * H * 0.2 * facing, base - tall * H * 0.45, middle + w * H * 0.32 * facing, base);
      g.closePath();
      g.fillStyle = white;
      g.fill();
      g.strokeStyle = "rgba(90,100,130,0.35)";
      g.lineWidth = 1.2;
      g.stroke();
    }
    box(g, tone("#bf9f82", "#a98568"), x, y, H * 0.74, H * 0.068);
  }

  function harbourBridge(g, x, y, H, { lamps, tone }) {
    const steel = tone("#3f4a61", "#a3b9e2");
    g.strokeStyle = steel;
    for (const [foot, peak] of [[0.03, 0.62], [0.12, 0.72]]) {
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(x - H * 0.45, y - foot * H);
      g.quadraticCurveTo(x, y - peak * H, x + H * 0.45, y - foot * H);
      g.stroke();
    }
    // Struts between the two curves, and hangers down to the road.
    for (let i = 1; i < 14; i++) {
      const t = i / 14;
      const curve = (foot, peak) => y - H * (foot * (1 - t) ** 2 + 2 * peak * t * (1 - t) + foot * t ** 2);
      const at = x - H * 0.45 + H * 0.9 * t;
      line(g, steel, 1.2, [at, curve(0.12, 0.72)], [at, curve(0.03, 0.62)]);
      if (curve(0.03, 0.62) < y - H * 0.14) line(g, steel, 1, [at, curve(0.03, 0.62)], [at, y - H * 0.14]);
    }
    box(g, steel, x, y - H * 0.128, H * 1.04, H * 0.022);
    for (const side of [-1, 1]) {
      box(g, tone("#c4ab8c", "#d3a468"), x + side * H * 0.49, y, H * 0.085, H * 0.25);
      glow(g, x + side * H * 0.49, y - H * 0.26, 14, "255,220,140", lamps * 0.7);
    }
  }

  function goldenGate(g, x, y, H, { lamps, tone }) {
    const red = tone("#d5533b", "#ff7a4c");
    const road = y - H * 0.17;
    g.strokeStyle = red;
    for (const side of [-1, 1]) {
      const tower = x + side * H * 0.33;
      glow(g, tower, y - H * 0.45, H * 0.24, "255,120,80", lamps * 0.3);
      for (const leg of [-0.028, 0.028]) box(g, red, tower + leg * H, y, H * 0.026, H * 0.74);
      for (const up of [0.34, 0.48, 0.61, 0.72]) box(g, red, tower, y - up * H, H * 0.082, H * 0.022);
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(tower, y - H * 0.74);
      g.quadraticCurveTo(x + side * H * 0.46, y - H * 0.3, x + side * H * 0.65, road);
      g.stroke();
    }
    // The main cable hangs between the towers, holding up the road.
    g.beginPath();
    g.moveTo(x - H * 0.33, y - H * 0.74);
    g.quadraticCurveTo(x, y + H * 0.3, x + H * 0.33, y - H * 0.74);
    g.stroke();
    for (let i = 1; i < 14; i++) {
      const t = i / 14;
      const cable = y - H * 0.74 * ((1 - t) ** 2 + t ** 2) + H * 0.3 * 2 * t * (1 - t);
      line(g, red, 1, [x - H * 0.33 + H * 0.66 * t, cable], [x - H * 0.33 + H * 0.66 * t, road]);
    }
    box(g, red, x, road + H * 0.014, H * 1.3, H * 0.028);
  }

  function corcovado(g, x, y, H, { lamps, shade, tone }) {
    fill(g, shade("#43805c"), [x - H * 0.4, y], [x - H * 0.22, y - H * 0.19], [x - H * 0.11, y - H * 0.43], [x - H * 0.035, y - H * 0.52],
      [x + H * 0.045, y - H * 0.51], [x + H * 0.14, y - H * 0.3], [x + H * 0.37, y]);
    const white = tone("#f2efe8", "#f4f7ff");
    const feet = y - H * 0.515;
    glow(g, x, feet - H * 0.11, H * 0.2, "220,235,255", lamps * 0.75);
    fill(g, white, [x - H * 0.016, feet - H * 0.17], [x + H * 0.016, feet - H * 0.17], [x + H * 0.029, feet], [x - H * 0.029, feet]);
    box(g, white, x, feet - H * 0.132, H * 0.21, H * 0.026);
    disc(g, white, x, feet - H * 0.19, H * 0.021);
  }

  function sugarloaf(g, x, y, H, { shade, tone, time }) {
    const rock = shade("#5d7f66");
    dome(g, shade("#43805c"), x - H * 0.23, y, H * 0.14, H * 0.19);
    g.fillStyle = rock;
    g.beginPath();
    g.moveTo(x - H * 0.17, y);
    g.bezierCurveTo(x - H * 0.13, y - H * 0.2, x - H * 0.11, y - H * 0.46, x + H * 0.01, y - H * 0.46);
    g.bezierCurveTo(x + H * 0.13, y - H * 0.45, x + H * 0.12, y - H * 0.18, x + H * 0.29, y);
    g.fill();
    // The cable car going up and down.
    const from = [x - H * 0.23, y - H * 0.19];
    const to = [x, y - H * 0.458];
    line(g, "rgba(40,45,60,0.7)", 1, from, to);
    const t = 0.5 + 0.45 * Math.sin(time * 0.25);
    box(g, tone("#e8503f", "#ffd57a"), from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + 9, 10, 8);
  }

  function cnTower(g, x, y, H, { lamps, tone }) {
    const concrete = tone("#c9ced8", "#96add6");
    fill(g, concrete, [x - H * 0.014, y - H * 0.8], [x + H * 0.014, y - H * 0.8], [x + H * 0.048, y], [x - H * 0.048, y]);
    box(g, concrete, x, y - H * 0.64, H * 0.1, H * 0.06);
    g.fillStyle = tone("#eef1f6", "#e4efff");
    g.beginPath();
    g.ellipse(x, y - H * 0.68, H * 0.082, H * 0.027, 0, 0, TAU);
    g.fill();
    box(g, tone("#3f5270", "#ffd57a"), x, y - H * 0.657, H * 0.11, H * 0.014);
    box(g, concrete, x, y - H * 0.8, H * 0.048, H * 0.035);
    box(g, tone("#d9534f", "#ff6a5e"), x, y - H * 0.83, 3, H * 0.27);
    glow(g, x, y - H * 0.67, H * 0.16, "255,110,110", lamps * 0.45);
  }

  function spaceNeedle(g, x, y, H, { lamps, tone }) {
    const white = tone("#efebe1", "#d6e0f8");
    g.strokeStyle = white;
    g.lineWidth = Math.max(3, H * 0.022);
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(x + side * H * 0.11, y);
      g.quadraticCurveTo(x - side * H * 0.012, y - H * 0.42, x + side * H * 0.055, y - H * 0.7);
      g.stroke();
    }
    box(g, white, x, y, H * 0.016, H * 0.7);
    box(g, white, x, y - H * 0.69, H * 0.17, H * 0.032);
    glow(g, x, y - H * 0.73, H * 0.22, "255,220,150", lamps * 0.5);
    g.fillStyle = tone("#e0793d", "#ff9d54");
    g.beginPath();
    g.ellipse(x, y - H * 0.745, H * 0.145, H * 0.032, 0, 0, TAU);
    g.fill();
    box(g, tone("#3f5270", "#ffd57a"), x, y - H * 0.722, H * 0.2, H * 0.012);
    fill(g, white, [x, y - H * 0.86], [x + H * 0.07, y - H * 0.765], [x - H * 0.07, y - H * 0.765]);
    box(g, white, x, y - H * 0.84, 2, H * 0.15);
  }

  function orientalPearl(g, x, y, H, { lamps, tone }) {
    const concrete = tone("#cbd0da", "#94a3cc");
    const pink = tone("#d6608a", "#ff6fae");
    for (const side of [-1, 1]) line(g, concrete, H * 0.022, [x + side * H * 0.12, y], [x, y - H * 0.25]);
    for (const at of [-0.028, 0, 0.028]) box(g, concrete, x + at * H, y, H * 0.015, H * 0.65);
    box(g, concrete, x, y - H * 0.65, H * 0.018, H * 0.22);
    box(g, concrete, x, y - H * 0.86, 2.5, H * 0.24);
    for (const [up, r] of [[0.27, 0.085], [0.66, 0.064], [0.87, 0.028]]) {
      glow(g, x, y - up * H, r * H * 2.2, "255,110,180", lamps * 0.5);
      disc(g, pink, x, y - up * H, r * H);
      box(g, tone("#f4e6ee", "#fff0f8"), x, y - up * H + H * 0.008, r * H * 1.9, H * 0.014);
    }
  }

  function petronasTowers(g, x, y, H, { lamps, tone }) {
    const steel = tone("#c9d6e8", "#a9c4f2");
    glow(g, x, y - H * 0.5, H * 0.42, "170,205,255", lamps * 0.35);
    for (const side of [-1, 1]) {
      const middle = x + side * H * 0.1;
      for (const [w, tall] of [[0.11, 0.56], [0.09, 0.69], [0.066, 0.78], [0.04, 0.85]]) box(g, steel, middle, y, w * H, tall * H);
      box(g, steel, middle, y - H * 0.85, 2, H * 0.13);
      disc(g, steel, middle, y - H * 0.9, 3);
      g.fillStyle = opening(lamps, "rgba(60,80,120,0.35)");
      for (let up = 0.04; up < 0.76; up += 0.045) g.fillRect(middle - H * 0.03, y - up * H, H * 0.06, 2);
    }
    // The bridge between them.
    box(g, steel, x, y - H * 0.4, H * 0.1, H * 0.026);
    line(g, steel, 2, [x - H * 0.05, y - H * 0.31], [x, y - H * 0.4], [x + H * 0.05, y - H * 0.31]);
  }

  function marinaBay(g, x, y, H, { lamps, tone }) {
    const glass = tone("#c3d4ea", "#8aa6d8");
    for (const at of [-0.2, 0, 0.2]) {
      const middle = x + at * H;
      fill(g, glass, [middle - H * 0.032, y - H * 0.51], [middle + H * 0.032, y - H * 0.51], [middle + H * 0.064, y], [middle - H * 0.05, y]);
      g.fillStyle = opening(lamps, "rgba(60,80,120,0.3)");
      for (let up = 0.04; up < 0.48; up += 0.05) g.fillRect(middle - H * 0.028, y - up * H, H * 0.056, 2.5);
    }
    // The long boat-shaped deck on top.
    const deckTop = y - H * 0.555;
    glow(g, x, deckTop, H * 0.4, "255,210,130", lamps * 0.35);
    g.fillStyle = tone("#eef2f8", "#ffd98c");
    g.beginPath();
    g.moveTo(x - H * 0.3, deckTop);
    g.lineTo(x + H * 0.4, deckTop - H * 0.012);
    g.quadraticCurveTo(x + H * 0.2, y - H * 0.485, x, y - H * 0.497);
    g.quadraticCurveTo(x - H * 0.24, y - H * 0.5, x - H * 0.3, deckTop);
    g.fill();
  }

  function templeOfHeaven(g, x, y, H, { lamps, tone }) {
    const marble = tone("#efebe2", "#f0e2c8");
    const red = tone("#b9443a", "#d65745");
    const blue = tone("#2f5c9c", "#3f74d0");
    const gold = tone("#e6b84a", "#ffd45c");
    glow(g, x, y - H * 0.3, H * 0.42, "255,190,110", lamps * 0.35);
    [0.58, 0.49, 0.4].forEach((w, i) => box(g, marble, x, y - i * H * 0.03, w * H, H * 0.032));
    const roof = (up, w, rise) => {
      fill(g, blue, [x - w * H * 0.28, y - (up + rise) * H], [x + w * H * 0.28, y - (up + rise) * H],
        [x + (w / 2) * H, y - up * H], [x - (w / 2) * H, y - up * H]);
      box(g, gold, x, y - up * H + 2, w * H, 2.5);
    };
    box(g, red, x, y - H * 0.09, H * 0.27, H * 0.1);
    roof(0.185, 0.42, 0.065);
    box(g, red, x, y - H * 0.25, H * 0.2, H * 0.055);
    roof(0.3, 0.33, 0.065);
    box(g, red, x, y - H * 0.365, H * 0.14, H * 0.055);
    fill(g, blue, [x, y - H * 0.56], [x + H * 0.125, y - H * 0.418], [x - H * 0.125, y - H * 0.418]);
    box(g, gold, x, y - H * 0.416, H * 0.25, 2.5);
    disc(g, gold, x, y - H * 0.565, H * 0.022);
    g.fillStyle = opening(lamps);
    for (let i = -2; i <= 2; i++) g.fillRect(x + i * H * 0.048 - 3, y - H * 0.165, 6, H * 0.07);
  }

  function tajMahal(g, x, y, H, { lamps, tone }) {
    const marble = tone("#f5f0e7", "#dfe6ff");
    const recess = opening(lamps, "rgba(125,100,110,0.45)");
    glow(g, x, y - H * 0.28, H * 0.48, "200,215,255", lamps * 0.35);
    for (const at of [-0.4, -0.29, 0.29, 0.4]) {
      const middle = x + at * H;
      const tall = Math.abs(at) > 0.35 ? 0.44 : 0.38;
      box(g, marble, middle, y, H * 0.026, tall * H);
      for (const up of [0.5, 0.98]) box(g, marble, middle, y - tall * H * up, H * 0.046, H * 0.014);
      dome(g, marble, middle, y - tall * H - H * 0.01, H * 0.018, H * 0.034);
    }
    box(g, marble, x, y, H * 0.86, H * 0.05);
    box(g, marble, x, y - H * 0.05, H * 0.42, H * 0.2);
    box(g, marble, x, y - H * 0.05, H * 0.17, H * 0.235);
    for (const side of [-1, 1]) onion(g, marble, x + side * H * 0.14, y - H * 0.25, H * 0.037);
    box(g, marble, x, y - H * 0.25, H * 0.17, H * 0.06);
    onion(g, marble, x, y - H * 0.305, H * 0.095);
    box(g, tone("#e2b84e", "#ffd56a"), x, y - H * 0.515, 2, H * 0.045);
    // Pointed arches.
    const arch = (at, up, w, tall) => {
      const middle = x + at * H;
      g.fillStyle = recess;
      g.beginPath();
      g.moveTo(middle - (w / 2) * H, y - up * H);
      g.lineTo(middle - (w / 2) * H, y - (up + tall * 0.6) * H);
      g.quadraticCurveTo(middle - (w / 2) * H, y - (up + tall * 0.85) * H, middle, y - (up + tall) * H);
      g.quadraticCurveTo(middle + (w / 2) * H, y - (up + tall * 0.85) * H, middle + (w / 2) * H, y - (up + tall * 0.6) * H);
      g.lineTo(middle + (w / 2) * H, y - up * H);
      g.fill();
    };
    arch(0, 0.05, 0.1, 0.19);
    for (const at of [-0.15, 0.15]) for (const up of [0.06, 0.15]) arch(at, up, 0.055, 0.075);
  }

  function indiaGate(g, x, y, H, { lamps, tone }) {
    const stone = tone("#dcb483", "#e6a85c");
    glow(g, x, y - H * 0.25, H * 0.4, "255,190,110", lamps * 0.35);
    g.fillStyle = stone;
    g.beginPath();
    g.moveTo(x - H * 0.17, y);
    g.lineTo(x - H * 0.17, y - H * 0.43);
    g.lineTo(x + H * 0.17, y - H * 0.43);
    g.lineTo(x + H * 0.17, y);
    g.lineTo(x + H * 0.072, y);
    g.lineTo(x + H * 0.072, y - H * 0.25);
    g.arc(x, y - H * 0.25, H * 0.072, 0, Math.PI, true);
    g.lineTo(x - H * 0.072, y);
    g.fill();
    box(g, stone, x, y - H * 0.43, H * 0.38, H * 0.026);
    box(g, stone, x, y - H * 0.456, H * 0.26, H * 0.065);
    box(g, stone, x, y - H * 0.521, H * 0.19, H * 0.022);
    for (const up of [0.32, 0.37]) box(g, "rgba(100,65,30,0.3)", x, y - up * H, H * 0.34, 2);
    // The flame under the arch.
    glow(g, x, y - H * 0.04, H * 0.09, "255,160,60", 0.35 + lamps * 0.5);
    fill(g, "#ffae3d", [x, y - H * 0.08], [x + H * 0.016, y - H * 0.02], [x - H * 0.016, y - H * 0.02]);
  }

  function willisTower(g, x, y, H, { lamps, tone }) {
    const black = tone("#43516b", "#2b3856");
    for (const [at, tall] of [[-0.066, 0.68], [0.066, 0.52], [0, 0.88]]) {
      box(g, black, x + at * H, y, H * 0.068, tall * H);
      g.fillStyle = opening(lamps, "rgba(190,210,240,0.3)");
      for (let up = 0.04; up < tall - 0.02; up += 0.04) g.fillRect(x + at * H - H * 0.022, y - up * H, H * 0.044, 2);
    }
    for (const at of [-0.016, 0.018]) box(g, tone("#f2f4f8", "#e8f0ff"), x + at * H, y - H * 0.88, 2.5, H * 0.2);
    glow(g, x, y - H * 1.08, 12, "255,90,80", lamps * 0.9);
  }

  function capitol(g, x, y, H, { lamps, tone }) {
    const white = tone("#f0ece3", "#d8c69e");
    glow(g, x, y - H * 0.25, H * 0.42, "255,230,170", lamps * 0.35);
    box(g, white, x, y, H * 0.72, H * 0.12);
    box(g, white, x, y, H * 0.28, H * 0.17);
    fill(g, white, [x, y - H * 0.215], [x + H * 0.13, y - H * 0.165], [x - H * 0.13, y - H * 0.165]);
    box(g, white, x, y - H * 0.19, H * 0.18, H * 0.095);
    dome(g, white, x, y - H * 0.285, H * 0.092, H * 0.12);
    box(g, white, x, y - H * 0.398, H * 0.036, H * 0.052);
    box(g, white, x, y - H * 0.45, H * 0.012, H * 0.05);
    g.fillStyle = opening(lamps);
    for (let i = -10; i <= 10; i++) g.fillRect(x + i * H * 0.032 - 2, y - H * 0.09, 4, H * 0.065);
    for (let i = -3; i <= 3; i++) g.fillRect(x + i * H * 0.022 - 1.5, y - H * 0.27, 3, H * 0.055);
  }

  function washingtonMonument(g, x, y, H, { lamps, tone }) {
    const stone = tone("#ece7da", "#fff0cc");
    glow(g, x, y - H * 0.4, H * 0.3, "255,230,170", lamps * 0.3);
    fill(g, stone, [x - H * 0.024, y - H * 0.83], [x, y - H * 0.89], [x + H * 0.024, y - H * 0.83], [x + H * 0.037, y], [x - H * 0.037, y]);
    glow(g, x, y - H * 0.81, 8, "255,80,70", lamps);
  }

  function leaningTower(g, x, y, H, { lamps, tone }) {
    const marble = tone("#f4eee1", "#bd9b68");
    glow(g, x, y - H * 0.35, H * 0.38, "255,215,140", lamps * 0.35);
    g.translate(x, y);
    g.rotate(0.095);
    box(g, marble, 0, H * 0.04, H * 0.17, H * 0.15);
    for (let floor = 0; floor < 6; floor++) {
      const up = -H * (0.11 + floor * 0.078);
      box(g, marble, 0, up, H * 0.15, H * 0.078);
      g.fillStyle = opening(lamps);
      for (let i = -2; i <= 2; i++) g.fillRect(i * H * 0.028 - H * 0.008, up - H * 0.058, H * 0.016, H * 0.046);
      box(g, marble, 0, up - H * 0.068, H * 0.175, H * 0.012);
    }
    box(g, marble, 0, -H * 0.578, H * 0.11, H * 0.075);
    g.fillStyle = opening(lamps);
    for (let i = -1; i <= 1; i++) g.fillRect(i * H * 0.03 - H * 0.008, -H * 0.64, H * 0.016, H * 0.042);
  }

  function windmill(g, x, y, H, { lamps, shade, tone, time }) {
    fill(g, tone("#96634d", "#7a4d3d"), [x - H * 0.055, y - H * 0.34], [x + H * 0.055, y - H * 0.34], [x + H * 0.1, y], [x - H * 0.1, y]);
    dome(g, shade("#4c5a66"), x, y - H * 0.335, H * 0.066, H * 0.06);
    box(g, opening(lamps), x, y - H * 0.18, H * 0.03, H * 0.045);
    box(g, shade("#3e2d28"), x, y, H * 0.045, H * 0.07);
    const sail = tone("#f3efe4", "#ffe8bc");
    g.save();
    g.translate(x, y - H * 0.36);
    g.rotate(time * 0.45);
    for (let i = 0; i < 4; i++) {
      g.rotate(TAU / 4);
      line(g, sail, 2.5, [0, 0], [H * 0.29, 0]);
      g.strokeRect(H * 0.07, 0, H * 0.22, H * 0.05);
      for (let at = 0.11; at < 0.28; at += 0.045) line(g, sail, 1, [at * H, 0], [at * H, H * 0.05]);
    }
    g.restore();
    disc(g, shade("#3e2d28"), x, y - H * 0.36, H * 0.015);
  }

  function canalHouses(g, x, y, H, { lamps, shade }) {
    const fronts = [["#b9543f", 0.29], ["#d9a066", 0.34], ["#5f8193", 0.26], ["#8c4b53", 0.32], ["#cbb89a", 0.28]];
    const w = H * 0.098;
    fronts.forEach(([color, tall], i) => {
      const middle = x + (i - 2) * w * 1.03;
      const paint = shade(color);
      box(g, paint, middle, y, w, tall * H);
      // Stepped gables.
      [0.74, 0.48, 0.22].forEach((share, step) => box(g, paint, middle, y - tall * H - step * H * 0.024, w * share, H * 0.025));
      g.fillStyle = lamps > 0.5 ? "#ffd57a" : "rgba(240,248,255,0.75)";
      for (let up = 0.05; up < tall - 0.03; up += 0.065) {
        for (const side of [-0.27, 0.09]) g.fillRect(middle + side * w, y - up * H - H * 0.035, w * 0.18, H * 0.035);
      }
    });
  }

  function parliamentPalace(g, x, y, H, { lamps, tone, time }) {
    const stone = tone("#e6d5b4", "#e9b765");
    const cornice = tone("#f6ebd2", "#ffd98e");
    glow(g, x, y - H * 0.2, H * 0.5, "255,200,120", lamps * 0.35);
    // [width, bottom, height] of each tier, widest first.
    for (const [w, foot, tall] of [[0.9, 0, 0.14], [0.68, 0.14, 0.08], [0.44, 0.22, 0.075], [0.28, 0.295, 0.06], [0.16, 0.355, 0.04]]) {
      box(g, stone, x, y - foot * H, w * H, tall * H);
      box(g, cornice, x, y - (foot + tall) * H + 2, w * H * 1.02, 2.5);
      g.fillStyle = opening(lamps, "rgba(95,75,55,0.45)");
      const count = Math.floor(w * 30);
      for (let i = 0; i < count; i++) {
        const at = x - (w / 2) * H + ((i + 0.5) / count) * w * H;
        g.fillRect(at - 2, y - (foot + tall * 0.75) * H, 4, tall * H * 0.5);
      }
    }
    // The flag on top, stirring.
    const top = y - H * 0.5;
    box(g, "#8a93a5", x, y - H * 0.395, 1.8, H * 0.105);
    ["#1f4fae", "#f7ce3e", "#d23b3b"].forEach((color, i) => {
      g.fillStyle = color;
      g.fillRect(x + 1 + i * H * 0.022, top + Math.sin(time * 3 + i) * 1.5, H * 0.023, H * 0.042);
    });
  }

  // Cities are known by the place search's own id, so Paris in Texas gets no
  // Eiffel Tower. Each landmark is [drawing, how far across the screen, half its
  // width as a share of H], listed back to front. `people` is for previews, and
  // `size` overrides the landscape the population would give.
  const CITIES = {
    agra: { id: 1279259, people: 1_430_055, show: [[tajMahal, 0.82, 0.44]] },
    amsterdam: { id: 2759794, people: 741_636, show: [[canalHouses, 0.17, 0.26], [windmill, 0.84, 0.3]] },
    athens: { id: 264371, people: 664_046, show: [[parthenon, 0.82, 0.47]] },
    barcelona: { id: 3128760, people: 1_686_208, show: [[sagradaFamilia, 0.82, 0.24]] },
    beijing: { id: 1816670, people: 18_960_744, show: [[templeOfHeaven, 0.82, 0.3]] },
    berlin: { id: 2950159, people: 3_426_354, show: [[brandenburgGate, 0.17, 0.44], [berlinTower, 0.84, 0.08]] },
    bucharest: { id: 683506, people: 1_877_155, show: [[parliamentPalace, 0.81, 0.47]] },
    cairo: { id: 360630, people: 9_606_916, show: [[pyramids, 0.8, 0.65]] },
    giza: { id: 360995, people: 4_367_343, show: [[pyramids, 0.8, 0.65]] },
    chicago: { id: 4887398, people: 2_664_452, show: [[willisTower, 0.83, 0.11]] },
    delhi: { id: 1273294, people: 11_034_555, show: [[indiaGate, 0.82, 0.2]] },
    newdelhi: { id: 1261481, people: 317_797, size: "city", show: [[indiaGate, 0.82, 0.2]] },
    dubai: { id: 292223, people: 3_790_000, show: [[burjKhalifa, 0.17, 0.11]] },
    istanbul: { id: 745044, people: 15_701_602, show: [[hagiaSophia, 0.81, 0.45]] },
    kualalumpur: { id: 1735161, people: 1_453_975, show: [[petronasTowers, 0.83, 0.17]] },
    london: { id: 2643743, people: 8_961_989, show: [[bigBen, 0.12, 0.3], [londonEye, 0.85, 0.3]] },
    moscow: { id: 524901, people: 10_381_222, show: [[stBasils, 0.82, 0.24]] },
    newyork: { id: 5128581, people: 8_804_190, show: [[empireState, 0.17, 0.13], [liberty, 0.86, 0.14]] },
    paris: { id: 2988507, people: 2_138_551, show: [[eiffel, 0.83, 0.23]] },
    pisa: { id: 3170647, people: 109_960, show: [[leaningTower, 0.84, 0.16]] },
    rio: { id: 3451190, people: 6_747_815, show: [[corcovado, 0.16, 0.4], [sugarloaf, 0.83, 0.34]] },
    rome: { id: 3169070, people: 2_318_895, show: [[colosseum, 0.81, 0.44]] },
    sanfrancisco: { id: 5391959, people: 827_526, show: [[goldenGate, 0.76, 0.65]] },
    seattle: { id: 5809844, people: 780_995, show: [[spaceNeedle, 0.83, 0.15]] },
    shanghai: { id: 1796236, people: 24_874_500, show: [[orientalPearl, 0.83, 0.13]] },
    singapore: { id: 1880252, people: 5_638_700, show: [[marinaBay, 0.8, 0.4]] },
    sydney: { id: 2147714, people: 5_638_830, show: [[harbourBridge, 0.79, 0.54], [operaHouse, 0.2, 0.38]] },
    tokyo: { id: 1850147, people: 9_733_276, show: [[tokyoTower, 0.83, 0.18]] },
    toronto: { id: 6167865, people: 2_794_356, show: [[cnTower, 0.83, 0.09]] },
    washington: { id: 4140963, people: 689_545, show: [[washingtonMonument, 0.84, 0.05], [capitol, 0.18, 0.37]] },
  };
  const byId = new Map(Object.values(CITIES).map((city) => [city.id, city]));

  return {
    fill,
    glow,
    shape,
    at: (id) => byId.get(id),
    // A stand-in place for ?preview=…&place=rome.
    preview(name) {
      if (!Object.hasOwn(CITIES, name)) return undefined;
      return { id: CITIES[name].id, population: CITIES[name].people };
    },
  };
})();
