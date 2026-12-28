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

  const { fill, glow, shape } = landmarks;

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

  // What a landmark needs to know about the light it stands in.
  function surroundings(lamps, time) {
    const shade = (color) => css(rgb(color), 1 - 0.55 * lamps);
    return { lamps, time, shade, tone: (day, night) => (lamps > 0.5 ? night : shade(day)) };
  }

  // Sizes and places a city's landmarks for this width of screen.
  function arrange(list, width, tallest) {
    return list.map(([drawing, at, half]) => {
      // Wide landmarks shrink, and narrow screens push them inwards.
      const H = Math.min(tallest, (width * 0.48) / half);
      const room = half * H;
      return { drawing, H, room, x: Math.min(width - room, Math.max(room, at * width)) };
    });
  }

  function stand(g, { drawing, H }, x, y, env) {
    g.save();
    drawing(g, x, y, H, env);
    g.restore();
  }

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

  function create(size, id, list) {
    const style = STYLES[size];
    let built;

    function build(width, height, unit) {
      const random = seeded(id);
      const limit = height * 0.36;
      const tower = Math.min(unit * 2.15, height * 0.42, width * 0.85);
      const placed = arrange(list, width, tower);
      const clearings = placed.map(({ x, room }) => [x, room]);
      return {
        key: `${width}x${height}`,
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

      const env = surroundings(lamps, time);
      for (const item of built.placed) stand(g, item, item.x - look * 17, ground, env);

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

  // A famous small place keeps the hills, with its landmark standing on them.
  function hometown(id, list) {
    // `ground(x)` is where the front hill is at x.
    function draw(g, { width, height, unit, lamps, look, time, sink, ground }) {
      const env = surroundings(lamps, time);
      g.save();
      g.translate(0, sink);
      for (const item of arrange(list, width, Math.min(unit * 1.9, height * 0.34))) {
        // Stand on the lowest bit of hill underneath, so it never floats.
        const feet = Math.max(ground(item.x - item.room), ground(item.x), ground(item.x + item.room));
        stand(g, item, item.x - look * 20, feet + 4, env);
      }
      g.restore();
    }

    return { key: `town ${id}`, town: true, draw };
  }

  function sizeOf(population = 0) {
    if (population >= METROPOLIS) return "metropolis";
    return population >= CITY ? "city" : "town";
  }

  // Returns null for a plain town, which is just the hills and houses.
  return function (place) {
    const famous = landmarks.at(place?.id);
    const size = famous?.size ?? sizeOf(place?.population);
    if (size !== "town") return create(size, place.id, famous?.show ?? []);
    return famous ? hometown(place.id, famous.show) : null;
  };
})();
