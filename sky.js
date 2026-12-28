// The full-screen scene behind the page: sun or moon, landscape and weather.
// The landscape is a town drawn here, or a skyline from city.js.
const sky = (() => {
  const canvas = document.getElementById("sky");
  const context = canvas.getContext("2d");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const FADE_SECONDS = 0.9;
  const TAU = Math.PI * 2;

  // Hill colours, far to near.
  const HILLS = {
    clear: ["#a3cfbb", "#6aab8c", "#3c7a5f"],
    partly: ["#a6c8c2", "#6da195", "#3f7367"],
    cloudy: ["#a9b9c0", "#788e97", "#506a75"],
    fog: ["#b4bcc0", "#929da2", "#6e7c82"],
    drizzle: ["#8fa4b3", "#647e8f", "#415a6b"],
    rain: ["#8198ab", "#587388", "#374f63"],
    snow: ["#c9d7ea", "#e6edf8", "#ffffff"],
    storm: ["#3a4359", "#2a3145", "#1a1f2f"],
    night: ["#22315a", "#152042", "#0a1128"],
    snowNight: ["#54658f", "#7b8bb5", "#a3b1d6"],
    golden: ["#8b5c7e", "#573b66", "#2c2145"],
  };
  // The same for skylines: far buildings, near buildings, ground.
  const BLOCKS = {
    clear: ["#a5bcd8", "#6784a8", "#8d9bb0"],
    partly: ["#a8bdd3", "#6a849f", "#8d9bad"],
    cloudy: ["#a3aebb", "#6c7a89", "#848e9b"],
    fog: ["#b3babf", "#8b959c", "#959da3"],
    drizzle: ["#8d9daf", "#596c80", "#6c7988"],
    rain: ["#8192a8", "#4d6178", "#5d6b7c"],
    snow: ["#b4c3da", "#788bab", "#e8eef8"],
    storm: ["#3a4359", "#262d40", "#1f2534"],
    night: ["#263563", "#151f45", "#10172f"],
    snowNight: ["#48598a", "#2b3966", "#8d9cc2"],
    golden: ["#94628a", "#55386a", "#3b2a4d"],
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  let width = 0;
  let height = 0;
  let layers = [];
  let frame = 0;
  let previous = 0;
  let showing = "";
  let snowy = false;
  let elapsed = 0;
  // The skyline on screen, the one asked for, and how far the first has risen.
  // null is the town.
  let scenery = null;
  let wanted = null;
  let lift = 1;

  // `view` is eased towards `goal` every frame, so a new city glides in.
  // arc: how far the sun or moon has crossed, 0 to 1. wind: km/h, positive blows right.
  const view = { arc: 0.4, wind: 0, look: 0, lamps: 0, hills: HILLS.clear.map(rgb), blocks: BLOCKS.clear.map(rgb) };
  const goal = structuredClone(view);

  const random = (min, max) => min + Math.random() * (max - min);
  const mod = (value, size) => ((value % size) + size) % size;
  // A repeatable "random" number between 0 and 1.
  const noise = (n) => mod(Math.sin(n * 12.9898) * 43758.5453, 1);
  // Particle numbers follow the screen size, so phones aren't crowded.
  const many = (count, make) => {
    const scale = Math.min(1.6, Math.max(0.35, (width * height) / 1_000_000));
    return Array.from({ length: Math.ceil(count * scale) }, make);
  };

  const trees = Array.from({ length: 24 }, () => ({ x: Math.random(), size: random(0.11, 0.22) }));
  const houses = [0.08, 0.17, 0.8, 0.9].map((x) => ({ x, size: random(0.13, 0.18) }));

  // The landscape's height unit.
  const unit = () => Math.min(height * 0.22, 190);

  function ridge(layer, x) {
    const [rise, swell, phase] = [[0.72, 0.2, 1.3], [0.48, 0.17, 4.1], [0.24, 0.1, 2.2]][layer];
    const wave = 0.6 * Math.sin(x * 0.0062 + phase) + 0.4 * Math.sin(x * 0.0145 + phase * 2.3);
    return height - unit() * (rise + swell * wave);
  }

  // Where the sun or moon is. The path is flat across the top, above the search
  // box, and only drops to the hills near the edges, around sunrise and sunset.
  function orbit() {
    const horizon = height - unit() * 0.6;
    const top = height * 0.055 + 8;
    return {
      x: width * (0.1 + 0.8 * view.arc) - view.look * 3,
      y: top + (horizon - top) * Math.abs(2 * view.arc - 1) ** 6,
    };
  }

  function sprite(w, h, draw) {
    const image = document.createElement("canvas");
    image.width = w;
    image.height = h;
    draw(image.getContext("2d"));
    return image;
  }

  function softCircle(target, x, y, radius, stops) {
    const gradient = target.createRadialGradient(x, y, 0, x, y, radius);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    target.fillStyle = gradient;
    target.beginPath();
    target.arc(x, y, radius, 0, TAU);
    target.fill();
  }

  function polygon(color, ...points) {
    context.fillStyle = color;
    context.beginPath();
    for (const [x, y] of points) context.lineTo(x, y);
    context.fill();
  }

  function drawLand() {
    const u = unit();
    // A changing landscape sinks out of sight and the new one rises.
    const sink = (1 - lift) ** 3 * height * 0.62;
    context.globalAlpha = 1;
    const { lamps, look, blocks: colors } = view;
    const state = { width, height, unit: u, colors, lamps, snowy, look, time: elapsed, sink };
    if (scenery && !scenery.town) {
      scenery.draw(context, state);
      return;
    }
    context.save();
    context.translate(0, sink);
    const tone = (layer, shade = 1) => `rgb(${view.hills[layer].map((c) => Math.round(c * shade))})`;
    // Houses are lit by the sky by day, and by their windows after dark.
    const lit = (color) => `rgb(${rgb(color).map((c) => Math.round(c * (1 - 0.62 * view.lamps)))})`;

    for (let layer = 0; layer < 3; layer++) {
      const shift = view.look * [5, 11, 20][layer];
      context.fillStyle = tone(layer);
      context.beginPath();
      context.moveTo(-30, height);
      for (let x = -30; x <= width + 30; x += 10) context.lineTo(x, ridge(layer, x + shift));
      context.lineTo(width + 30, height);
      context.fill();

      if (layer === 1) {
        const count = Math.min(trees.length, Math.ceil(width / 50));
        for (const tree of trees.slice(0, count)) {
          const at = tree.x * width;
          const x = at - shift;
          const y = ridge(1, at) + 5;
          const size = tree.size * u;
          for (let tier = 0; tier < 3; tier++) {
            const base = y - tier * size * 0.36;
            const half = size * (0.36 - tier * 0.07);
            polygon(tone(1, snowy ? 0.55 : 0.68), [x - half, base], [x, base - size * 0.62], [x + half, base]);
          }
        }
      }

      if (layer === 2) {
        for (const house of houses) {
          const at = house.x * width;
          const x = at - shift;
          const y = ridge(2, at) + 6;
          const w = house.size * u;
          const h = w * 0.7;
          context.fillStyle = lit("#e9dccb");
          context.fillRect(x - w / 2, y - h, w, h);
          polygon(lit(snowy ? "#f4f7fd" : "#b4584a"), [x - w * 0.64, y - h], [x, y - h - w * 0.45], [x + w * 0.64, y - h]);
          context.fillStyle = lit("#6b7f99");
          context.fillRect(x - w * 0.22, y - h * 0.68, w * 0.44, h * 0.36);
          if (view.lamps > 0.02) {
            context.globalAlpha = view.lamps;
            softCircle(context, x, y - h * 0.5, w, [[0, "rgba(255,204,110,0.55)"], [1, "rgba(255,204,110,0)"]]);
            context.fillStyle = "#ffd57a";
            context.fillRect(x - w * 0.22, y - h * 0.68, w * 0.44, h * 0.36);
            context.globalAlpha = 1;
          }
        }
      }
    }
    context.restore();
    // A famous small place adds its landmark to the town.
    scenery?.draw(context, { ...state, ground: (x) => ridge(2, x + look * 20) });
  }

  // Each effect below returns a function that draws one frame of it.

  function sun(golden) {
    const glow = golden ? "255,132,72" : "255,196,72";
    const disc = golden ? "255,168,84" : "255,204,84";
    return (time, alpha) => {
      const { x, y } = orbit();
      const size = Math.min(width, height) * 0.45 * (1 + 0.03 * Math.sin(time * 0.8));
      context.globalAlpha = alpha;
      softCircle(context, x, y, size, [
        [0, `rgba(${glow},0.65)`],
        [0.3, `rgba(${glow},0.25)`],
        [1, `rgba(${glow},0)`],
      ]);
      context.fillStyle = `rgba(${glow},0.09)`;
      for (let i = 0; i < 12; i++) {
        const angle = time * 0.06 + (i * TAU) / 12;
        context.beginPath();
        context.moveTo(x, y);
        context.arc(x, y, size * 1.5, angle, angle + 0.11);
        context.fill();
      }
      softCircle(context, x, y, size * 0.16, [[0.72, `rgba(${disc},1)`], [1, `rgba(${disc},0)`]]);
    };
  }

  function moon() {
    const crescent = sprite(96, 96, (target) => {
      target.fillStyle = "#f6edc4";
      target.beginPath();
      target.arc(48, 48, 44, 0, TAU);
      target.fill();
      target.globalCompositeOperation = "destination-out";
      target.beginPath();
      target.arc(69, 34, 40, 0, TAU);
      target.fill();
    });
    return (time, alpha) => {
      const { x, y } = orbit();
      const size = Math.min(64, Math.min(width, height) * 0.13);
      context.globalAlpha = alpha;
      softCircle(context, x, y, size * (3 + 0.15 * Math.sin(time)), [
        [0, "rgba(200,215,255,0.32)"],
        [1, "rgba(200,215,255,0)"],
      ]);
      context.drawImage(crescent, x - size / 2, y - size / 2, size, size);
    };
  }

  function stars(shooting) {
    const list = many(120, () => ({
      x: Math.random(),
      y: random(0, 0.8),
      radius: random(0.5, 1.7),
      speed: random(0.6, 2.2),
      phase: random(0, TAU),
    }));
    let meteor;
    let nextMeteor;

    return (time, alpha) => {
      context.fillStyle = "#fff";
      for (const star of list) {
        context.globalAlpha = alpha * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * star.speed + star.phase)));
        context.beginPath();
        context.arc(star.x * width - view.look * star.radius * 3, star.y * height, star.radius, 0, TAU);
        context.fill();
      }

      if (!shooting || reducedMotion.matches) return;
      nextMeteor ??= time + random(1.5, 4);
      if (time >= nextMeteor) {
        meteor = { x: random(0.2, 0.9) * width, y: random(0.05, 0.3) * height, start: time };
        nextMeteor = time + random(4, 8);
      }
      const age = meteor ? time - meteor.start : 1;
      if (age >= 0.9) return;
      const x = meteor.x - age * 420;
      const y = meteor.y + age * 190;
      const trail = context.createLinearGradient(x, y, x + 110, y - 50);
      trail.addColorStop(0, "rgba(255,255,255,0.9)");
      trail.addColorStop(1, "rgba(255,255,255,0)");
      context.globalAlpha = alpha * Math.sin((age / 0.9) * Math.PI);
      context.strokeStyle = trail;
      context.lineWidth = 1.6;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 110, y - 50);
      context.stroke();
    };
  }

  // A small flock crosses the sky now and then.
  function birds() {
    let flock;
    let next;

    return (time, alpha) => {
      if (reducedMotion.matches) return;
      next ??= time + random(1, 3);
      if (time >= next) {
        flock = {
          start: time,
          y: random(0.3, 0.55),
          birds: Array.from({ length: 5 }, (_, i) => ({ x: -i * 24 - random(0, 14), y: random(-18, 18), phase: random(0, TAU) })),
        };
        next = time + Math.max(14, width / 70 + 6);
      }
      if (!flock) return;

      context.globalAlpha = alpha * 0.6;
      context.strokeStyle = "#2b3d52";
      context.lineWidth = 1.6;
      context.lineCap = "round";
      for (const bird of flock.birds) {
        const x = (time - flock.start) * 75 + bird.x;
        const y = flock.y * height + bird.y + Math.sin(time * 1.2 + bird.phase) * 5;
        const wing = Math.sin(time * 8 + bird.phase) * 4;
        context.beginPath();
        context.moveTo(x - 7, y - wing);
        context.quadraticCurveTo(x - 3, y - 2, x, y);
        context.quadraticCurveTo(x + 3, y - 2, x + 7, y - wing);
        context.stroke();
      }
    };
  }

  // `band` is how far down the screen the clouds may sit, as fractions of its height.
  function clouds(count, color, opacity, band = [-0.04, 0.45]) {
    const image = sprite(400, 200, (target) => {
      const puffs = [[90, 125, 70], [160, 95, 85], [240, 105, 75], [310, 128, 62], [200, 132, 64]];
      for (const [x, y, radius] of puffs) {
        softCircle(target, x, y, radius, [
          [0, `rgba(${color},0.9)`],
          [0.6, `rgba(${color},0.5)`],
          [1, `rgba(${color},0)`],
        ]);
      }
    });
    // Spread them out left to right, so they never all bunch up on one side.
    const list = Array.from({ length: count }, (_, i) => ({
      x: (i + random(0, 0.6)) / count,
      y: random(...band),
      size: random(0.8, 1.6),
      speed: random(7, 22),
      alpha: random(0.6, 1) * opacity,
      travelled: 0,
    }));

    return (time, alpha, seconds) => {
      const base = Math.min(1.2, Math.max(0.6, width / 900));
      const pace = (view.wind < -3 ? -1 : 1) * (1 + Math.min(3, Math.abs(view.wind) / 10));
      for (const cloud of list) {
        cloud.travelled += seconds * cloud.speed * pace;
        const w = 400 * cloud.size * base;
        const span = width + w;
        const x = mod(cloud.x * span + cloud.travelled, span) - w - view.look * 9;
        context.globalAlpha = alpha * cloud.alpha;
        context.drawImage(image, x, cloud.y * height, w, w / 2);
      }
    };
  }

  function rain({ count, color, length, speed, slant, thickness }) {
    const list = many(count, () => ({
      x: Math.random(),
      y: Math.random(),
      length: random(...length),
      speed: random(...speed),
      alpha: random(0.25, 0.65),
    }));

    return (time, alpha) => {
      const lean = Math.min(0.65, Math.max(-0.65, view.wind / 55 - slant));
      context.strokeStyle = color;
      context.lineWidth = thickness;
      context.lineCap = "round";
      for (const drop of list) {
        const span = height + drop.length * 2;
        const y = ((drop.y * span + time * drop.speed) % span) - drop.length;
        const x = mod(drop.x * width + y * lean, width);
        context.globalAlpha = alpha * drop.alpha;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + drop.length * lean, y + drop.length);
        context.stroke();
      }
    };
  }

  // Rings where the drops land on the hills.
  function splashes(color, count) {
    const list = many(count, () => ({ seed: random(0, 1000), period: random(0.35, 0.7), phase: Math.random() }));

    return (time, alpha) => {
      context.strokeStyle = color;
      context.lineWidth = 1.2;
      for (const splash of list) {
        const turn = time / splash.period + splash.phase;
        const cycle = Math.floor(turn);
        const age = turn - cycle;
        const x = noise(splash.seed + cycle) * width;
        const y = height - noise(splash.seed * 3 + cycle) * unit() * 0.45;
        context.globalAlpha = alpha * (1 - age) * 0.8;
        context.beginPath();
        context.ellipse(x, y, 2 + age * 9, 0.7 + age * 2.6, 0, Math.PI, TAU);
        context.stroke();
      }
    };
  }

  function snow() {
    const flake = sprite(32, 32, (target) => {
      softCircle(target, 16, 16, 16, [
        [0, "rgba(255,255,255,1)"],
        [0.5, "rgba(255,255,255,0.95)"],
        [0.7, "rgba(125,155,195,0.35)"],
        [1, "rgba(125,155,195,0)"],
      ]);
    });
    const list = many(170, () => ({
      x: Math.random(),
      y: Math.random(),
      size: random(5, 13),
      speed: random(28, 75),
      sway: random(8, 32),
      phase: random(0, TAU),
      blown: 0,
    }));

    return (time, alpha, seconds) => {
      context.globalAlpha = alpha;
      for (const item of list) {
        item.blown += seconds * view.wind * 1.4;
        const span = height + 20;
        const y = ((item.y * span + time * item.speed) % span) - 10;
        const x = mod(item.x * width + item.blown + Math.sin(time * 0.8 + item.phase) * item.sway, width);
        context.drawImage(flake, x, y, item.size, item.size);
      }
    };
  }

  function fog(color) {
    const list = Array.from({ length: 9 }, (_, i) => ({
      x: Math.random(),
      y: 0.14 + i * 0.1,
      stretch: random(0.8, 1.5),
      thickness: random(70, 150),
      speed: random(12, 34) * (i % 2 ? -1 : 1),
      alpha: random(0.45, 0.75),
    }));

    return (time, alpha) => {
      for (const bank of list) {
        const w = Math.max(width * bank.stretch, 500);
        const x = mod(bank.x * (width + w) + time * bank.speed, width + w) - w / 2;
        context.save();
        context.globalAlpha = alpha * bank.alpha;
        context.translate(x, bank.y * height);
        context.scale(w / 200, bank.thickness / 200);
        softCircle(context, 0, 0, 100, [[0, `rgba(${color},0.95)`], [1, `rgba(${color},0)`]]);
        context.restore();
      }
    };
  }

  // One soft flash every few seconds, well below the rate that can trigger seizures.
  function lightning() {
    let next;
    let strike;

    function newStrike(time) {
      let x = random(0.15, 0.85) * width;
      const points = [[x, 0]];
      const end = height * random(0.45, 0.75);
      for (let y = 0; y < end; ) {
        y += random(20, 45);
        x += random(-28, 28);
        points.push([x, y]);
      }
      return { points, start: time };
    }

    return (time, alpha) => {
      if (reducedMotion.matches) return;
      next ??= time + random(1, 2.5);
      if (time >= next) {
        strike = newStrike(time);
        next = time + random(4, 8);
      }
      const age = strike ? time - strike.start : 1;
      if (age >= 0.6) return;

      const glow = age < 0.08 ? age / 0.08 : Math.max(0, 1 - (age - 0.08) / 0.52);
      context.globalAlpha = alpha * glow * 0.3;
      context.fillStyle = "#dfe8ff";
      context.fillRect(0, 0, width, height);

      if (age >= 0.3) return;
      context.globalAlpha = alpha * (1 - age / 0.3);
      context.strokeStyle = "#fff";
      context.lineWidth = 2.5;
      context.lineJoin = "round";
      context.beginPath();
      strike.points.forEach(([x, y]) => context.lineTo(x, y));
      context.stroke();
    };
  }

  // Each scene has a part behind the landscape and a part in front of it.
  function build(scene, phase) {
    const night = phase === "night";
    const golden = phase === "dawn" || phase === "dusk";
    const white = night ? "120,136,172" : golden ? "255,200,184" : "255,255,255";
    const grey = night ? "80,94,126" : golden ? "150,104,134" : "105,125,152";
    const drop = night ? "#a9ccff" : "#3b628f";
    // Rain clouds stay at the top, clear of the temperature.
    const ceiling = [-0.1, 0.03];
    const fine = { color: drop, length: [5, 10], speed: [300, 460], slant: 0.08, thickness: 1.1 };
    const heavy = { color: drop, length: [16, 30], speed: [850, 1250], slant: 0.16, thickness: 1.4 };

    const scenes = {
      clear: () => ({ back: night ? [stars(true), moon()] : [sun(golden), birds()] }),
      partly: () => ({
        back: night
          ? [stars(false), moon(), clouds(4, white, 0.9)]
          : [sun(golden), clouds(4, white, 0.9), birds()],
      }),
      cloudy: () => ({ back: [clouds(6, grey, 0.45), clouds(6, white, 0.9)] }),
      fog: () => ({ front: [fog(night ? "150,162,190" : "255,255,255")] }),
      drizzle: () => ({
        back: [clouds(6, grey, 0.6, ceiling)],
        front: [rain({ count: 190, ...fine }), splashes(drop, 16)],
      }),
      rain: () => ({
        back: [clouds(7, grey, 0.75, ceiling)],
        front: [rain({ count: 170, ...heavy }), splashes(drop, 36)],
      }),
      snow: () => ({ back: [clouds(5, white, 0.6, ceiling)], front: [snow()] }),
      storm: () => ({
        back: [clouds(9, "30,35,52", 0.9, ceiling)],
        front: [
          rain({ count: 230, color: "#c3d6ff", length: [18, 34], speed: [1100, 1500], slant: 0.22, thickness: 1.4 }),
          splashes("#c3d6ff", 44),
          lightning(),
        ],
      }),
    };

    const { back = [], front = [] } = scenes[scene]();
    return { back, front };
  }

  function ease(amount) {
    for (const key of ["arc", "wind", "look", "lamps"]) view[key] += (goal[key] - view[key]) * amount;
    for (const key of ["hills", "blocks"]) {
      view[key].forEach((color, layer) => {
        color.forEach((value, i) => (color[i] = value + (goal[key][layer][i] - value) * amount));
      });
    }
  }

  // Sinks the old landscape, swaps it, then raises the new one.
  function change(seconds) {
    if (scenery?.key !== wanted?.key) {
      lift = Math.max(0, lift - seconds * 2.8);
      if (lift === 0) scenery = wanted;
    } else {
      lift = Math.min(1, lift + seconds * 1.4);
    }
  }

  function paint(seconds) {
    elapsed += seconds;
    change(seconds);
    context.clearRect(0, 0, width, height);
    for (const layer of layers) {
      const step = seconds / FADE_SECONDS;
      layer.opacity = Math.min(1, Math.max(0, layer.opacity + (layer.leaving ? -step : step)));
      layer.time += seconds;
    }
    const draw = (part) => {
      for (const layer of layers) {
        context.save();
        for (const effect of layer[part]) effect(layer.time, layer.opacity, seconds);
        context.restore();
      }
    };
    draw("back");
    if (layers.length) drawLand();
    draw("front");
    layers = layers.filter((layer) => !layer.leaving || layer.opacity > 0);
  }

  function loop(now) {
    // Capped, so nothing jumps after the tab has been in the background.
    const seconds = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    ease(Math.min(1, seconds * 2.5));
    paint(seconds);
    frame = requestAnimationFrame(loop);
  }

  // People who ask for less motion get one still picture instead.
  function still() {
    cancelAnimationFrame(frame);
    frame = 0;
    goal.look = 0;
    ease(1);
    scenery = wanted;
    lift = 1;
    layers = layers.filter((layer) => !layer.leaving);
    for (const layer of layers) layer.opacity = 1;
    paint(0);
  }

  function run() {
    if (reducedMotion.matches) return still();
    if (!frame) {
      previous = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (reducedMotion.matches) still();
  }

  addEventListener("resize", resize);
  // The hills and clouds shift a little with the pointer.
  addEventListener("pointermove", (event) => {
    if (!reducedMotion.matches) goal.look = (event.clientX / Math.max(1, width) - 0.5) * 2;
  });
  reducedMotion.addEventListener("change", run);
  resize();

  return {
    // phase is "day", "night", "dawn" or "dusk". place is the city shown, if any.
    show(scene, { phase, arc, wind, place }) {
      const golden = phase === "dawn" || phase === "dusk";
      let palette = golden ? "golden" : scene;
      if (scene === "storm") palette = "storm";
      else if (phase === "night") palette = scene === "snow" ? "snowNight" : "night";

      Object.assign(goal, {
        arc,
        wind,
        lamps: phase !== "day" || scene === "storm" ? 1 : 0,
        hills: HILLS[palette].map(rgb),
        blocks: BLOCKS[palette].map(rgb),
      });
      snowy = scene === "snow";

      const key = `${scene} ${phase}`;
      const next = cityscape(place);
      // Keep the one already built if it is the same city.
      if (next?.key !== wanted?.key) wanted = next;
      // Nothing to glide from on the first scene.
      if (!showing) {
        ease(1);
        scenery = wanted;
      }
      if (key !== showing) {
        showing = key;
        for (const layer of layers) layer.leaving = true;
        layers.push({ ...build(scene, phase), opacity: 0, time: random(0, 100), leaving: false });
      }
      run();
    },
  };
})();
