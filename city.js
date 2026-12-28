// Big places get a skyline and traffic instead of hills and houses.
const cityscape = (() => {
  // How many people a place needs before it stops looking like a town.
  const CITY = 600_000;
  const METROPOLIS = 2_500_000;
  const TAU = Math.PI * 2;

  // Building sizes are [smallest, largest], in landscape units.
  const STYLES = {
    city: {
      far: { wide: [0.22, 0.42], tall: [0.55, 1.05] },
      near: { wide: [0.36, 0.7], tall: [0.32, 0.82] },
      carGap: 250,
    },
    metropolis: {
      far: { wide: [0.18, 0.36], tall: [0.85, 1.85] },
      near: { wide: [0.26, 0.52], tall: [0.5, 1.5] },
      carGap: 92,
    },
  };

  const PAINT = ["#e8eef7", "#d9534f", "#4d8fd6", "#2f3947", "#9aa7b8", "#59b38a"];

  const rgb = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const css = (parts, shade = 1) => `rgb(${parts.map((c) => Math.round(c * shade))})`;

  // The same city always gets the same skyline.
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Shapes are all drawn clockwise, so that overlapping ones merge.
  function shape(path, ...points) {
    points.forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"](x, y));
    path.closePath();
  }

  // One row of buildings, standing on y = 0.
  function row(random, { wide, tall }, unit, width, limit, clearings) {
    const between = ([low, high]) => low + random() * (high - low);
    const body = new Path2D();
    const windows = new Path2D();
    const lit = new Path2D();
    const caps = new Path2D();

    for (let left = -40; left < width + 40; ) {
      const w = Math.round(between(wide) * unit);
      let h = Math.round(Math.min(limit, between(tall) * unit));
      // Stay low around a landmark, so it can be seen.
      if (clearings.some(([at, half]) => left < at + half && left + w > at - half)) h = Math.round(h * 0.38);
      const middle = left + w / 2;
      const roof = random();

      body.rect(left, -h, w, h + 4);
      if (roof < 0.18) {
        // A mast.
        body.rect(middle - 1, -h - unit * 0.24, 2, unit * 0.24);
        caps.rect(left, -h - 2, w, 3);
      } else if (roof < 0.34) {
        // Two setbacks.
        body.rect(left + w * 0.18, -h - unit * 0.1, w * 0.64, unit * 0.1 + 1);
        body.rect(left + w * 0.34, -h - unit * 0.18, w * 0.32, unit * 0.08 + 1);
        caps.rect(left + w * 0.34, -h - unit * 0.18 - 2, w * 0.32, 3);
      } else if (roof < 0.44) {
        // A pointed crown.
        shape(body, [middle, -h - unit * 0.22], [left + w, -h + 1], [left, -h + 1]);
      } else if (roof < 0.54) {
        // A slanted top.
        shape(body, [left, -h - unit * 0.14], [left + w, -h], [left + w, -h + 1], [left, -h + 1]);
      } else {
        body.rect(left + w * 0.55, -h - 6, w * 0.25, 7);
        caps.rect(left, -h - 2, w, 3);
      }

      const columns = Math.floor((w - 5) / 8);
      const margin = (w - columns * 8 + 5) / 2;
      for (let y = -h + 7; y < -8; y += 11) {
        for (let column = 0; column < columns; column++) {
          const x = Math.round(left + margin + column * 8);
          windows.rect(x, y, 3, 5);
          if (random() < 0.36) lit.rect(x, y, 3, 5);
        }
      }

      left += w + Math.round(random() * unit * 0.05);
    }
    return { body, windows, lit, caps };
  }

  // Landmarks stand at x on the ground line y, and are H tall.
  function glow(g, x, y, radius, color, alpha) {
    if (alpha < 0.02) return;
    const gradient = g.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(${color},${alpha})`);
    gradient.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gradient;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function fill(g, color, ...points) {
    const path = new Path2D();
    shape(path, ...points);
    g.fillStyle = color;
    g.fill(path);
  }

  function empireState(g, x, y, H, { lamps, shade }) {
    const stone = shade("#d2bd98");
    g.fillStyle = stone;
    for (const [w, h] of [[0.22, 0.24], [0.15, 0.66], [0.11, 0.76], [0.065, 0.83], [0.035, 0.88]]) {
      g.fillRect(x - (w * H) / 2, y - h * H, w * H, h * H);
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
    g.fillRect(x - H * 0.055, y - H * 0.76, H * 0.11, H * 0.025);
    g.fillRect(x - H * 0.032, y - H * 0.83, H * 0.065, H * 0.025);
    g.globalAlpha = 1;
    glow(g, x, y - H * 0.8, H * 0.2, "255,213,122", lamps * 0.45);
  }

  function liberty(g, x, y, H, { lamps, shade }) {
    const s = H * 0.62;
    const copper = shade("#79b8a2");
    fill(g, shade("#b9ae9c"), [x - s * 0.13, y - s * 0.34], [x + s * 0.13, y - s * 0.34], [x + s * 0.19, y], [x - s * 0.19, y]);
    fill(g, copper, [x - s * 0.055, y - s * 0.72], [x + s * 0.055, y - s * 0.72], [x + s * 0.11, y - s * 0.33], [x - s * 0.11, y - s * 0.33]);
    g.fillStyle = copper;
    g.beginPath();
    g.arc(x, y - s * 0.77, s * 0.048, 0, TAU);
    g.fill();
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
    g.strokeStyle = color;
    g.lineCap = "round";
    for (const side of [-1, 1]) {
      g.lineWidth = Math.max(2.5, H * 0.016);
      g.beginPath();
      for (let up = 0; up <= 0.9; up += 0.05) g.lineTo(x + side * half(up), y - up * H);
      g.stroke();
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
    g.fillStyle = color;
    g.fillRect(x - half(up) - H * 0.022, y - up * H - H * 0.014, (half(up) + H * 0.022) * 2, H * 0.028);
  }

  function tokyoTower(g, x, y, H, { lamps, shade }) {
    const red = lamps > 0.5 ? "#ff8a3d" : shade("#e4573a");
    glow(g, x, y - H * 0.4, H * 0.42, "255,128,60", lamps * 0.35);
    const half = lattice(g, x, y, H, red, 0.19);
    deck(g, x, y, H, 0.42, half, lamps > 0.5 ? "#ffe3a8" : "#f2f4f8");
    deck(g, x, y, H, 0.68, half, lamps > 0.5 ? "#ffe3a8" : "#f2f4f8");
  }

  function eiffel(g, x, y, H, { lamps, shade }) {
    const iron = lamps > 0.5 ? "#ffc65c" : shade("#8c6a55");
    glow(g, x, y - H * 0.4, H * 0.42, "255,196,90", lamps * 0.38);
    const half = lattice(g, x, y, H, iron, 0.24);
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(x, y, H * 0.13, H * 0.14, 0, Math.PI, TAU);
    g.stroke();
    deck(g, x, y, H, 0.19, half, iron);
    deck(g, x, y, H, 0.42, half, iron);
    deck(g, x, y, H, 0.82, half, iron);
  }

  function bigBen(g, x, y, H, { lamps, shade }) {
    const stone = lamps > 0.5 ? "#a9854c" : shade("#c3a26a"); // floodlit at night
    const w = H * 0.12;
    g.fillStyle = stone;
    g.fillRect(x - w / 2, y - H * 0.72, w, H * 0.72);
    g.fillRect(x - w * 0.62, y - H * 0.75, w * 1.24, H * 0.035);
    fill(g, shade("#5d6f7d"), [x, y - H * 0.92], [x + w * 0.56, y - H * 0.75], [x - w * 0.56, y - H * 0.75]);
    g.fillStyle = stone;
    g.fillRect(x - 1, y - H, 2, H * 0.1);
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
    g.fillStyle = lamps > 0.5 ? "#fff0bd" : "#f7f1e2";
    g.beginPath();
    g.arc(x, face, w * 0.4, 0, TAU);
    g.fill();
    g.strokeStyle = "#3b3226";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x, face - w * 0.3);
    g.lineTo(x, face);
    g.lineTo(x + w * 0.2, face + w * 0.1);
    g.stroke();
  }

  function londonEye(g, x, y, H, { lamps, shade, time }) {
    const radius = H * 0.27;
    const hub = y - H * 0.33;
    g.strokeStyle = lamps > 0.5 ? "#a9d4ff" : shade("#eef3fa");
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x - radius * 0.55, y);
    g.lineTo(x, hub);
    g.lineTo(x + radius * 0.55, y);
    g.stroke();
    g.beginPath();
    g.arc(x, hub, radius, 0, TAU);
    g.stroke();
    g.lineWidth = 0.8;
    g.fillStyle = lamps > 0.5 ? "#ffd57a" : shade("#4f6b8f");
    for (let i = 0; i < 18; i++) {
      const angle = time * 0.08 + (i * TAU) / 18;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      g.beginPath();
      g.moveTo(x, hub);
      g.lineTo(x + cos * radius, hub + sin * radius);
      g.stroke();
      g.beginPath();
      g.arc(x + cos * (radius + 4), hub + sin * (radius + 4), 3.2, 0, TAU);
      g.fill();
    }
  }

  function burjKhalifa(g, x, y, H, { lamps, shade }) {
    glow(g, x, y - H * 0.5, H * 0.42, "150,200,255", lamps * 0.35);
    g.fillStyle = lamps > 0.5 ? "#8fb6e6" : shade("#b9cbe0");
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

  // Known by the place search's own id, so Paris in Texas gets no Eiffel Tower.
  // Each entry is [drawing, how far across the screen, half its width].
  const LANDMARKS = {
    5128581: [[empireState, 0.17, 0.13], [liberty, 0.86, 0.14]], // New York
    1850147: [[tokyoTower, 0.83, 0.18]],
    2643743: [[bigBen, 0.12, 0.3], [londonEye, 0.85, 0.3]], // London
    2988507: [[eiffel, 0.83, 0.23]], // Paris
    292223: [[burjKhalifa, 0.17, 0.11]], // Dubai
  };
  // Vehicles that belong to one city: [colour, share of the traffic, double-decker].
  const LOCAL_TRAFFIC = {
    5128581: ["#ffc31f", 0.45, false], // yellow taxis
    2643743: ["#d8342f", 0.22, true], // red buses
  };

  function vehicle(g, { paint, bus }, lamps, shade) {
    g.fillStyle = shade(paint);
    g.beginPath();
    if (bus) g.roundRect(-21, -29, 42, 25, 4);
    else g.roundRect(-18, -13, 36, 9, 3);
    g.fill();
    if (!bus) fill(g, shade(paint), [-9, -12.5], [-5, -20], [7, -20], [13, -12.5]);

    g.fillStyle = lamps > 0.5 ? "#ffdf95" : "#b9d6ee";
    if (bus) {
      for (const y of [-26, -16]) for (let x = -17; x < 17; x += 9) g.fillRect(x, y, 6, 6);
    } else {
      fill(g, g.fillStyle, [-6.5, -13], [-3.8, -18], [0, -18], [0, -13]);
      fill(g, g.fillStyle, [2, -13], [2, -18], [6, -18], [9.5, -13]);
    }

    const end = bus ? 21 : 18;
    if (lamps > 0.02) {
      glow(g, end + 9, -8, 18, "255,232,160", lamps * 0.6);
      glow(g, -end, -9, 9, "255,60,50", lamps * 0.8);
      g.fillStyle = "#fff3bf";
      g.fillRect(end - 2.5, -11, 3, 3);
      g.fillStyle = "#ff4a3d";
      g.fillRect(-end - 0.5, -11, 3, 3);
    }
    for (const x of [-11, 11]) {
      g.fillStyle = "#161b26";
      g.beginPath();
      g.arc(x, -4, 4.2, 0, TAU);
      g.fill();
      g.fillStyle = "#9aa4b5";
      g.beginPath();
      g.arc(x, -4, 1.6, 0, TAU);
      g.fill();
    }
  }

  // Both lanes keep to one speed each, so vehicles never run into each other.
  function traffic(random, width, gap, id) {
    const local = LOCAL_TRAFFIC[id];
    return [1, -1].map((direction) => {
      const count = Math.max(2, Math.round((width + 120) / gap));
      const span = count * gap;
      const vehicles = Array.from({ length: count }, (_, i) => {
        const special = local && random() < local[1];
        return {
          at: i * gap + random() * Math.max(0, gap - 56),
          paint: special ? local[0] : PAINT[Math.floor(random() * PAINT.length)],
          bus: Boolean(special && local[2]),
        };
      });
      return { direction, span, speed: direction > 0 ? 46 : 62, vehicles };
    });
  }

  function create(size, id) {
    const style = STYLES[size];
    const landmarks = LANDMARKS[id] ?? [];
    let built;

    function build(width, height, unit) {
      const random = seeded(id);
      const limit = height * 0.36;
      const tower = Math.min(unit * 2.15, height * 0.42, width * 0.85);
      // Narrow screens push a landmark inwards rather than cut it off.
      const placed = landmarks.map(([drawing, at, half]) => {
        const room = half * tower;
        return [drawing, Math.min(width - room, Math.max(room, at * width)), room];
      });
      const clearings = placed.map(([, x, room]) => [x, room]);
      return {
        key: `${width}x${height}`,
        tower,
        placed,
        far: row(random, style.far, unit, width, limit, []),
        near: row(random, style.near, unit, width, limit, clearings),
        lanes: traffic(random, width, style.carGap, id),
      };
    }

    // `colors` are [far buildings, near buildings, ground], each as [r, g, b].
    function draw(g, { width, height, unit, colors, lamps, snowy, look, time, sink }) {
      if (built?.key !== `${width}x${height}`) built = build(width, height, unit);
      const shade = (color) => css(rgb(color), 1 - 0.55 * lamps);

      const road = Math.min(54, Math.max(38, unit * 0.3));
      const roadTop = height - 10 - road;
      const ground = roadTop - 5;

      g.save();
      g.translate(0, sink);

      for (const [index, part] of [built.far, built.near].entries()) {
        g.save();
        g.translate(-look * [7, 14][index], ground - [unit * 0.12, 0][index]);
        g.fillStyle = css(colors[index]);
        g.fill(part.body);
        // The far row stands on a base, so no sky shows underneath it.
        if (index === 0) g.fillRect(-40, 0, width + 80, unit * 0.12 + 2);
        g.globalAlpha = 0.16 * (1 - lamps);
        g.fillStyle = "#fff";
        g.fill(part.windows);
        g.globalAlpha = lamps * [0.6, 0.95][index];
        g.fillStyle = "#ffd57a";
        g.fill(part.lit);
        if (snowy) {
          g.globalAlpha = 0.92;
          g.fillStyle = shade("#f6f9ff");
          g.fill(part.caps);
        }
        g.restore();
      }

      for (const [landmark, x] of built.placed) {
        g.save();
        landmark(g, x - look * 17, ground, built.tower, { lamps, shade, time });
        g.restore();
      }

      // Pavement, street lamps, then the road in front of them.
      g.fillStyle = css(colors[2]);
      g.fillRect(-30, ground, width + 60, height - ground + 4);
      for (let x = 60; x < width; x += 190) {
        g.fillStyle = shade("#3b4557");
        g.fillRect(x - look * 18, ground - 34, 2.5, 36);
        g.fillRect(x - look * 18, ground - 34, 9, 2.5);
        glow(g, x + 8 - look * 18, ground - 30, 26, "255,214,130", lamps * 0.7);
      }
      g.fillStyle = shade("#525c6e");
      g.fillRect(-30, roadTop, width + 60, road);
      g.fillStyle = "rgba(255,255,255,0.45)";
      for (let x = -look * 20 - 40; x < width + 40; x += 46) g.fillRect(x, roadTop + road / 2 - 1, 22, 2);

      const scale = road / 50;
      for (const [index, lane] of built.lanes.entries()) {
        const y = roadTop + road * (index ? 0.98 : 0.5);
        for (const item of lane.vehicles) {
          const along = item.at + lane.direction * lane.speed * time;
          const x = (((along % lane.span) + lane.span) % lane.span) - 60;
          g.save();
          g.translate(x, y);
          g.scale(lane.direction * scale, scale);
          vehicle(g, item, lamps, shade);
          g.restore();
        }
      }
      g.restore();
    }

    return { key: `${size} ${id}`, draw };
  }

  function sizeOf(population = 0) {
    if (population >= METROPOLIS) return "metropolis";
    return population >= CITY ? "city" : "town";
  }

  // Returns null for a town, which keeps the hills and houses.
  return function (place) {
    const size = sizeOf(place?.population);
    return size === "town" ? null : create(size, place.id);
  };
})();
