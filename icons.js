// Animated weather icons, drawn as SVG. The motion itself is in style.css.
const weatherIcon = (() => {
  const CLOUD = "M28 70H72A14 14 0 0 0 74 42.2A20 20 0 0 0 36 38A16 16 0 0 0 28 70Z";
  const SPARKLE = "M0-6L1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.6Z";

  // Position goes on an outer group, because a CSS animation replaces the
  // transform of whatever element it runs on.
  const at = (transform, content) => `<g transform="${transform}">${content}</g>`;
  const delay = (seconds) => `style="animation-delay:${seconds}s"`;

  const rays = [0, 45, 90, 135, 180, 225, 270, 315]
    .map((angle) => `<path d="M50 15v9" transform="rotate(${angle} 50 50)"/>`)
    .join("");
  const sun = `<g class="sun"><circle cx="50" cy="50" r="17"/><g class="rays">${rays}</g></g>`;

  const star = (x, y, scale, wait) =>
    at(`translate(${x} ${y}) scale(${scale})`, `<path class="twinkle" d="${SPARKLE}" ${delay(wait)}/>`);
  const moon =
    `<path class="moon" d="M58 22a29 29 0 1 0 20 44a24 24 0 0 1-20-44z"/>` +
    star(76, 26, 1, 0) + star(87, 45, 0.7, 0.8) + star(62, 46, 0.55, 1.5);

  const cloud = (transform) => at(transform, `<path class="cloud" d="${CLOUD}"/>`);
  const backCloud = (transform) => at(transform, `<path class="cloud-back" d="${CLOUD}"/>`);

  const falling = (className, path, spots, gap) =>
    spots
      .map(([x, y], i) => at(`translate(${x} ${y})`, `<path class="${className}" d="${path}" ${delay(i * gap)}/>`))
      .join("");

  const drops = falling("drop", "M2 0l-4 9", [[38, 68], [52, 68], [66, 68]], 0.35);
  const drizzle = falling("drop small", "M1 0l-2 4", [[34, 68], [45, 72], [56, 68], [67, 72]], 0.45);
  const flakes = falling("flake", "M0-5V5M-4.3-2.5L4.3 2.5M-4.3 2.5L4.3-2.5", [[36, 72], [52, 76], [68, 72]], 0.8);

  const mist = [[22, 36], [14, 50], [28, 64], [18, 78]]
    .map(([x, y], i) => `<path class="mist" d="M${x} ${y}h56" ${delay(i * -0.9)}/>`)
    .join("");

  const bolt = `<path class="bolt" d="M52 56L39 78h10l-5 17 21-25H54l7-14z"/>`;

  const art = {
    clear: (isDay) => (isDay ? sun : moon),
    partly: (isDay) => at("translate(-6 -10) scale(0.82)", isDay ? sun : moon) + cloud("translate(12 14) scale(0.85)"),
    cloudy: () => backCloud("translate(28 -4) scale(0.7)") + cloud("translate(-4 8)"),
    fog: () => mist,
    drizzle: () => cloud("translate(0 -10)") + drizzle,
    rain: () => cloud("translate(0 -10)") + drops,
    snow: () => cloud("translate(0 -10)") + flakes,
    storm: () => backCloud("translate(0 -12)") + drops + bolt,
  };

  return (scene, isDay) => {
    const template = document.createElement("template");
    template.innerHTML = `<svg class="icon" viewBox="0 0 100 100" aria-hidden="true">${art[scene](isDay)}</svg>`;
    return template.content.firstElementChild;
  };
})();
