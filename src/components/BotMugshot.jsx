import React from "react";
import { seededRandom } from "../utils/seeded";

/** A 12×14 pixel-art robot in front of a police line-up height chart. Same seed, same robot. */
const BotMugshot = ({ seed, size = 96 }) => {
  const rnd = seededRandom(seed);
  const roll = (n) => Math.floor(rnd() * n);

  const hue = roll(360);
  const body = `hsl(${hue} 55% 58%)`;
  const shade = `hsl(${hue} 45% 32%)`;
  const glow = roll(2) ? "#ff4d4d" : "#39ff6a";

  const headW = roll(2) ? 8 : 6;
  const hx = (12 - headW) / 2;
  const hy = 4;
  const headH = 5 + roll(2);
  const px = [];
  const add = (x, y, w, h, fill) => px.push({ x, y, w, h, fill });

  // Antenna
  const antenna = roll(3);
  if (antenna === 0) {
    add(5, 2, 2, 2, shade);
    add(4, 1, 4, 1, glow);
  } else if (antenna === 1) {
    add(hx + 1, 2, 1, 2, shade);
    add(hx + headW - 2, 2, 1, 2, shade);
  } else {
    add(hx - 1, hy + 2, 1, 2, shade);
    add(hx + headW, hy + 2, 1, 2, shade);
  }

  // Head
  add(hx, hy, headW, headH, body);
  add(hx, hy, headW, 1, shade);

  // Eyes
  const eyes = roll(3);
  if (eyes === 0) {
    add(hx + 1, hy + 2, 1, 1, glow);
    add(hx + headW - 2, hy + 2, 1, 1, glow);
  } else if (eyes === 1) {
    add(hx + 1, hy + 2, headW - 2, 1, glow);
  } else {
    add(hx + 1, hy + 2, 2, 2, "#fff");
    add(hx + headW - 3, hy + 2, 2, 2, "#fff");
    add(hx + 2, hy + 3, 1, 1, "#111");
    add(hx + headW - 3, hy + 3, 1, 1, "#111");
  }

  // Mouth
  const mouthY = hy + headH - 2;
  const mouth = roll(3);
  if (mouth === 0) {
    for (let x = hx + 1; x < hx + headW - 1; x += 2) add(x, mouthY, 1, 1, shade);
  } else if (mouth === 1) {
    add(hx + 2, mouthY, headW - 4, 1, shade);
  } else {
    add(5, mouthY, 2, 1, "#111");
  }

  // Neck and shoulders
  const neckY = hy + headH;
  add(5, neckY, 2, 1, shade);
  add(2, neckY + 1, 8, 14 - neckY - 1, body);
  add(5, neckY + 2, 2, 1, glow);

  return (
    <svg
      className="bot-mugshot"
      width={size}
      height={(size * 14) / 12}
      viewBox="0 0 12 14"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Mugshot of the bot that requested ${seed}`}
    >
      <rect width="12" height="14" fill="var(--color-bg-subtle)" />
      {[2, 4, 6, 8, 10, 12].map((y) => (
        <rect key={y} x="0" y={y} width="12" height="0.08" fill="var(--color-border-strong)" opacity="0.6" />
      ))}
      {px.map((p, i) => (
        <rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} fill={p.fill} />
      ))}
    </svg>
  );
};

export default BotMugshot;
