// The full-screen weather animation behind the page.
const sky = (() => {
  const canvas = document.getElementById("sky");
  const context = canvas.getContext("2d");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const FADE_SECONDS = 0.9;

  let width = 0;
  let height = 0;
  let layers = [];
  let frame = 0;
  let previous = 0;
  let showing = "";

  const random = (min, max) => min + Math.random() * (max - min);
  // Particle numbers follow the screen size, so phones aren't crowded.
  const many = (count, make) => {
    const scale = Math.min(1.6, Math.max(0.35, (width * height) / 1_000_000));
    return Array.from({ length: Math.ceil(count * scale) }, make);
  };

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
    target.arc(x, y, radius, 0, Math.PI * 2);
    target.fill();
  }

  // Each effect below returns a function that draws one frame of it.

  function sun() {
    return (time, alpha) => {
      const x = width * 0.84;
      const y = height * 0.14;
      const size = Math.min(width, height) * 0.5 * (1 + 0.03 * Math.sin(time * 0.8));
      context.globalAlpha = alpha;
      softCircle(context, x, y, size, [
        [0, "rgba(255,196,72,0.6)"],
        [0.3, "rgba(255,212,120,0.25)"],
        [1, "rgba(255,220,140,0)"],
      ]);
      context.fillStyle = "rgba(255,190,70,0.09)";
      for (let i = 0; i < 12; i++) {
        const angle = time * 0.06 + (i * Math.PI) / 6;
        context.beginPath();
        context.moveTo(x, y);
        context.arc(x, y, size * 1.5, angle, angle + 0.11);
        context.fill();
      }
      softCircle(context, x, y, size * 0.14, [
        [0.7, "rgba(255,204,84,0.95)"],
        [1, "rgba(255,204,84,0)"],
      ]);
    };
  }

  function stars(shooting) {
    const list = many(110, () => ({
      x: Math.random(),
      y: random(0, 0.8),
      radius: random(0.5, 1.7),
      speed: random(0.6, 2.2),
      phase: random(0, 6.3),
    }));
    let meteor;
    let nextMeteor;

    return (time, alpha) => {
      context.globalAlpha = alpha;
      softCircle(context, width * 0.84, height * 0.14, Math.min(width, height) * 0.3, [
        [0, "rgba(200,215,255,0.3)"],
        [1, "rgba(200,215,255,0)"],
      ]);
      context.fillStyle = "#fff";
      for (const star of list) {
        context.globalAlpha = alpha * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * star.speed + star.phase)));
        context.beginPath();
        context.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
        context.fill();
      }

      if (!shooting) return;
      nextMeteor ??= time + random(1.5, 4);
      if (time >= nextMeteor) {
        meteor = { x: random(0.2, 0.9) * width, y: random(0.05, 0.3) * height, start: time };
        nextMeteor = time + random(5, 9);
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
    }));

    return (time, alpha) => {
      const base = Math.min(1.2, Math.max(0.6, width / 900));
      for (const cloud of list) {
        const w = 400 * cloud.size * base;
        const span = width + w;
        const x = ((cloud.x * span + time * cloud.speed) % span) - w;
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
      context.strokeStyle = color;
      context.lineWidth = thickness;
      context.lineCap = "round";
      for (const drop of list) {
        const span = height + drop.length * 2;
        const y = ((drop.y * span + time * drop.speed) % span) - drop.length;
        const x = drop.x * (width + height * slant) - y * slant;
        context.globalAlpha = alpha * drop.alpha;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - drop.length * slant, y + drop.length);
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
      phase: random(0, 6.3),
    }));

    return (time, alpha) => {
      context.globalAlpha = alpha;
      for (const item of list) {
        const span = height + 20;
        const y = ((item.y * span + time * item.speed) % span) - 10;
        const x = item.x * width + Math.sin(time * 0.8 + item.phase) * item.sway;
        context.drawImage(flake, x, y, item.size, item.size);
      }
    };
  }

  function fog(color) {
    const list = Array.from({ length: 9 }, (_, i) => ({
      x: Math.random(),
      y: 0.08 + i * 0.11,
      stretch: random(0.8, 1.5),
      thickness: random(70, 150),
      speed: random(12, 34) * (i % 2 ? -1 : 1),
      alpha: random(0.5, 0.85),
    }));

    return (time, alpha) => {
      for (const band of list) {
        const w = Math.max(width * band.stretch, 500);
        const span = width + w;
        const x = ((((band.x * span + time * band.speed) % span) + span) % span) - w / 2;
        context.save();
        context.globalAlpha = alpha * band.alpha;
        context.translate(x, band.y * height);
        context.scale(w / 200, band.thickness / 200);
        softCircle(context, 0, 0, 100, [
          [0, `rgba(${color},0.95)`],
          [1, `rgba(${color},0)`],
        ]);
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
      const end = height * random(0.35, 0.6);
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

  function build(scene, isDay) {
    const white = isDay ? "255,255,255" : "120,136,172";
    const grey = isDay ? "105,125,152" : "80,94,126";
    const dropColor = isDay ? "#3b628f" : "#a9ccff";
    // Rain clouds stay at the top, clear of the temperature.
    const ceiling = [-0.1, 0.03];

    const effects = {
      clear: () => [isDay ? sun() : stars(true)],
      partly: () => [isDay ? sun() : stars(false), clouds(4, white, 0.9)],
      cloudy: () => [clouds(6, grey, 0.45), clouds(6, white, 0.95)],
      fog: () => [fog(isDay ? "255,255,255" : "150,162,190")],
      drizzle: () => [
        clouds(6, grey, 0.6, ceiling),
        rain({ count: 190, color: dropColor, length: [5, 10], speed: [300, 460], slant: 0.08, thickness: 1.1 }),
      ],
      rain: () => [
        clouds(7, grey, 0.75, ceiling),
        rain({ count: 170, color: dropColor, length: [16, 30], speed: [850, 1250], slant: 0.18, thickness: 1.4 }),
      ],
      snow: () => [clouds(5, white, 0.6, ceiling), snow()],
      storm: () => [
        clouds(9, "30,35,52", 0.9, ceiling),
        rain({ count: 230, color: "#c3d6ff", length: [18, 34], speed: [1100, 1500], slant: 0.28, thickness: 1.4 }),
        lightning(),
      ],
    }[scene]();

    return (time, alpha) => {
      for (const draw of effects) draw(time, alpha);
    };
  }

  function paint(seconds) {
    context.clearRect(0, 0, width, height);
    for (const layer of layers) {
      const step = seconds / FADE_SECONDS;
      layer.opacity = Math.min(1, Math.max(0, layer.opacity + (layer.leaving ? -step : step)));
      layer.time += seconds;
      context.save();
      layer.draw(layer.time, layer.opacity);
      context.restore();
    }
    layers = layers.filter((layer) => !layer.leaving || layer.opacity > 0);
  }

  function loop(now) {
    // Capped, so nothing jumps after the tab has been in the background.
    const seconds = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    paint(seconds);
    frame = layers.length ? requestAnimationFrame(loop) : 0;
  }

  // People who ask for less motion get one still picture instead.
  function still() {
    cancelAnimationFrame(frame);
    frame = 0;
    layers = layers.filter((layer) => !layer.leaving);
    for (const layer of layers) layer.opacity = 1;
    paint(0);
  }

  function run() {
    if (reducedMotion.matches) return still();
    if (!frame && layers.length) {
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
  reducedMotion.addEventListener("change", run);
  resize();

  return {
    // Cross-fades to a new scene. Call with nothing to clear the sky.
    show(scene, isDay) {
      const key = scene ? `${scene} ${isDay}` : "";
      if (key === showing) return;
      showing = key;

      for (const layer of layers) layer.leaving = true;
      if (scene) {
        layers.push({ draw: build(scene, isDay), opacity: 0, time: random(0, 100), leaving: false });
      }
      run();
    },
  };
})();
