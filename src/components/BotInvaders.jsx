import React, { useEffect, useRef } from "react";
import { PATHS } from "../data/wallOfShame";
import { findSecret } from "../lib/secrets";

/*
  Bot Invaders: a tiny canvas game that only exists in retro mode.
  Scanner requests fall towards the server; shoot them before they land.
  Real visitors fall too. Don't shoot the humans.
*/

const W = 360;
const H = 520;
const GREEN = "#39ff6a";
const DIM = "#1f8a3d";
const HUMAN = "#7fd8ff";
const RED = "#ff5c5c";
const BG = "#03150a";
const FONT = "IBM Plex Mono, ui-monospace, Menlo, monospace";

const BOT_LABELS = [...PATHS.map((p) => p.path), "/wp-login.php", "/.git/config", "/phpinfo.php", "/admin"];
const HUMAN_LABELS = ["/about", "/projects", "/contact", "/resume"];
const SECRET_SCORE = 100;
const HIGH_KEY = "bot-invaders-high";

const readHigh = () => {
  try {
    return Number(localStorage.getItem(HIGH_KEY)) || 0;
  } catch {
    return 0;
  }
};

const saveHigh = (n) => {
  try {
    localStorage.setItem(HIGH_KEY, String(n));
  } catch {
    /* ignore */
  }
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];

const BotInvaders = ({ onClose }) => {
  const canvasRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext?.("2d");
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    canvas.focus();

    const g = {
      phase: "ready", // ready | playing | over
      x: W / 2,
      lives: 3,
      score: 0,
      high: readHigh(),
      bullets: [],
      falling: [],
      sparks: [],
      messages: [],
      spawnIn: 0,
      cooldown: 0,
      keys: new Set(),
      pointerDown: false,
      secretFound: false,
      t: 0,
    };

    const say = (text, color = GREEN) => g.messages.push({ text, color, life: 1.6 });

    const start = () => {
      Object.assign(g, { phase: "playing", lives: 3, score: 0, bullets: [], falling: [], sparks: [], messages: [], spawnIn: 0.4 });
      say("Defend the server!");
    };

    const fire = () => {
      if (g.phase !== "playing") return start();
      if (g.cooldown > 0) return undefined;
      g.bullets.push({ x: g.x, y: H - 52 });
      g.cooldown = 0.22;
      return undefined;
    };

    const burst = (x, y, color) => {
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        g.sparks.push({ x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.5, color });
      }
    };

    const gameOver = () => {
      g.phase = "over";
      if (g.score > g.high) {
        g.high = g.score;
        saveHigh(g.score);
      }
    };

    const spawn = () => {
      const human = Math.random() < 0.18;
      const label = human ? pick(HUMAN_LABELS) : pick(BOT_LABELS);
      ctx.font = `600 12px ${FONT}`;
      const w = ctx.measureText(label).width + 14;
      const level = 1 + g.score / 150;
      g.falling.push({
        label,
        human,
        w,
        x: Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, Math.random() * W)),
        y: -12,
        vy: (38 + Math.random() * 30) * Math.min(level, 3),
      });
      g.spawnIn = Math.max(0.35, 1.3 - g.score / 400) * (0.6 + Math.random() * 0.8);
    };

    const update = (dt) => {
      g.t += dt;
      g.messages.forEach((m) => (m.life -= dt));
      g.messages = g.messages.filter((m) => m.life > 0);
      g.sparks.forEach((s) => {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
      });
      g.sparks = g.sparks.filter((s) => s.life > 0);
      if (g.phase !== "playing") return;

      const dir = (g.keys.has("ArrowRight") || g.keys.has("d") ? 1 : 0) - (g.keys.has("ArrowLeft") || g.keys.has("a") ? 1 : 0);
      g.x = Math.max(22, Math.min(W - 22, g.x + dir * 260 * dt));
      g.cooldown -= dt;
      if (g.keys.has(" ") || g.pointerDown) fire();

      g.spawnIn -= dt;
      if (g.spawnIn <= 0) spawn();

      g.bullets.forEach((b) => (b.y -= 420 * dt));
      g.bullets = g.bullets.filter((b) => b.y > -10);
      g.falling.forEach((f) => (f.y += f.vy * dt));

      for (const f of g.falling) {
        const hit = g.bullets.find((b) => Math.abs(b.x - f.x) < f.w / 2 && Math.abs(b.y - f.y) < 12);
        if (!hit) continue;
        hit.y = -100;
        f.dead = true;
        if (f.human) {
          g.score = Math.max(0, g.score - 25);
          burst(f.x, f.y, HUMAN);
          say("That was a recruiter! -25", RED);
        } else {
          g.score += 10;
          burst(f.x, f.y, GREEN);
        }
      }

      for (const f of g.falling) {
        if (f.dead || f.y < H - 40) continue;
        f.dead = true;
        if (f.human) {
          g.score += 5;
          say("Welcome, human! +5", HUMAN);
        } else {
          g.lives -= 1;
          burst(f.x, H - 40, RED);
          say(`${f.label} got through!`, RED);
          if (g.lives <= 0) gameOver();
        }
      }
      g.falling = g.falling.filter((f) => !f.dead);

      if (!g.secretFound && g.score >= SECRET_SCORE) {
        g.secretFound = true;
        findSecret("invader");
      }
    };

    const text = (str, x, y, { size = 12, color = GREEN, align = "center", weight = 600 } = {}) => {
      ctx.font = `${weight} ${size}px ${FONT}`;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(str, x, y);
    };

    const draw = () => {
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, W, H);

      // Ground and the server being defended.
      ctx.fillStyle = DIM;
      ctx.fillRect(0, H - 30, W, 1);
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 2;
      ctx.strokeRect(g.x - 18, H - 48, 36, 18);
      ctx.fillStyle = GREEN;
      ctx.fillRect(g.x - 2, H - 56, 4, 8);
      ctx.fillRect(g.x - 12, H - 42, 3, 3);
      ctx.fillRect(g.x - 6, H - 42, 3, 3);

      g.bullets.forEach((b) => ctx.fillRect(b.x - 1.5, b.y - 6, 3, 10));

      g.falling.forEach((f) => {
        const color = f.human ? HUMAN : GREEN;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.strokeRect(f.x - f.w / 2, f.y - 10, f.w, 18);
        text(f.label, f.x, f.y + 4, { color });
      });

      g.sparks.forEach((s) => {
        ctx.globalAlpha = Math.max(0, s.life / 0.5);
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x, s.y, 3, 3);
      });
      ctx.globalAlpha = 1;

      text(`SCORE ${g.score}`, 10, 20, { align: "left" });
      text(`HI ${g.high}`, W / 2, 20, { color: DIM });
      text("♥".repeat(Math.max(0, g.lives)), W - 10, 20, { align: "right", color: RED, size: 14 });

      g.messages.forEach((m, i) => {
        ctx.globalAlpha = Math.min(1, m.life);
        text(m.text, W / 2, H / 2 - 40 - i * 18, { color: m.color });
      });
      ctx.globalAlpha = 1;

      if (g.phase === "ready") {
        text("BOT INVADERS", W / 2, 170, { size: 28, weight: 700 });
        text("Scanners are coming for your .env", W / 2, 205, { color: DIM });
        text("← → move   SPACE shoot", W / 2, 260);
        text("tap and drag on touch screens", W / 2, 280, { color: DIM });
        text("Don't shoot the humans:", W / 2, 320);
        text("/about  /projects  /contact", W / 2, 340, { color: HUMAN });
        if (Math.floor(g.t * 2) % 2 === 0) text("PRESS SPACE TO START", W / 2, 400, { size: 14 });
      } else if (g.phase === "over") {
        text("SERVER BREACHED", W / 2, 200, { size: 26, weight: 700, color: RED });
        text("(it was only joke files)", W / 2, 228, { color: DIM });
        text(`Score ${g.score}${g.score >= g.high && g.score > 0 ? "  NEW HIGH SCORE" : ""}`, W / 2, 280, { size: 14 });
        if (Math.floor(g.t * 2) % 2 === 0) text("PRESS SPACE TO PLAY AGAIN", W / 2, 360, { size: 14 });
      }
    };

    let last = performance.now();
    let raf = 0;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "a", "d"]);
    const onKeyDown = (e) => {
      if (e.key === "Escape") return closeRef.current();
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!GAME_KEYS.has(key)) return undefined;
      e.preventDefault();
      e.stopPropagation();
      if (key === " " && g.phase !== "playing") start();
      g.keys.add(key);
      return undefined;
    };
    const onKeyUp = (e) => g.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);

    const toGameX = (e) => {
      const rect = canvas.getBoundingClientRect();
      return ((e.clientX - rect.left) / rect.width) * W;
    };
    const onPointerDown = (e) => {
      g.pointerDown = true;
      g.x = toGameX(e);
      if (g.phase !== "playing") start();
    };
    const onPointerMove = (e) => {
      if (g.pointerDown || e.pointerType === "mouse") g.x = Math.max(22, Math.min(W - 22, toGameX(e)));
    };
    const onPointerUp = () => (g.pointerDown = false);

    // Capture phase, so arrow keys reach the game before the page's own shortcuts.
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  return (
    <div className="bi-backdrop" role="dialog" aria-modal="true" aria-label="Bot Invaders game">
      <div className="bi-frame">
        <div className="bi-bar">
          <span>bot-invaders.exe</span>
          <button type="button" className="bi-close" onClick={onClose} aria-label="Close the game">
            ✕
          </button>
        </div>
        <canvas
          ref={canvasRef}
          className="bi-canvas"
          tabIndex={0}
          aria-label="Bot Invaders. Use the left and right arrow keys to move and Space to shoot falling scanner requests. Don't shoot the human visitors. Press Escape to quit."
        />
        <p className="bi-help">← → move · Space shoot · Esc quit</p>
      </div>
    </div>
  );
};

export default BotInvaders;
