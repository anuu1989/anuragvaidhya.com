import React, { useEffect, useRef, useState } from "react";
import { EGGS, getFound, findEgg, resetEggs, onEggsChange } from "../lib/easterEggs";
import { Link } from "react-router-dom";
import { toast } from "../lib/toast";
import "../styles/secret-hunt.css";

const LOGO_CLICKS = 5;
const LOGO_WINDOW_MS = 6000;

const isTypingContext = () => {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
};

const flash = (el, className, ms) => {
  el.classList.remove(className);
  // Force a reflow so the animation restarts when triggered twice in a row.
  void el.offsetWidth;
  el.classList.add(className);
  setTimeout(() => el.classList.remove(className), ms);
};

/** Typing "sudo" anywhere outside a field. */
const useSudo = () => {
  useEffect(() => {
    let typed = "";
    const onKey = (e) => {
      if (isTypingContext() || e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-4);
      if (typed !== "sudo") return;
      typed = "";
      // Shake the page content, not <body>: a transform on <body> would knock fixed elements loose.
      const main = document.getElementById("main-content");
      if (main) flash(main, "sh-shake", 600);
      if (!findEgg("sudo")) {
        toast("visitor is not in the sudoers file. This incident will be reported.", { icon: "fas fa-shield-halved" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
};

/** Clicking the navbar logo 5 times in quick succession. */
const useLogoClicks = () => {
  useEffect(() => {
    let clicks = [];
    const onClick = (e) => {
      const brand = e.target.closest?.(".navbar-brand");
      if (!brand) return;
      const now = Date.now();
      clicks = [...clicks.filter((t) => now - t < LOGO_WINDOW_MS), now];
      const img = brand.querySelector("img");
      if (img) flash(img, "sh-wiggle", 400);
      if (clicks.length >= LOGO_CLICKS) {
        clicks = [];
        if (img) flash(img, "sh-spin", 1200);
        if (!findEgg("logo")) toast("Okay okay, I'm dizzy now.", { icon: "fas fa-star" });
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
};

const useConsoleHint = () => {
  useEffect(() => {
    if (import.meta.env.MODE === "test") return;
    console.log(
      `%c👋 Looking under the hood?%c\nThere are ${EGGS.length} secrets hidden on this site. Happy hunting.`,
      "font: 600 16px monospace; color: #c2410c",
      "font: 13px monospace"
    );
  }, []);
};

/** The progress badge, with a hint and an optional answer for every secret not yet found. */
const SecretHunt = () => {
  const [found, setFound] = useState(getFound);
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState([]);
  const wrap = useRef(null);

  useSudo();
  useLogoClicks();
  useConsoleHint();

  useEffect(() => onEggsChange(setFound), []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const onDown = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const done = found.length === EGGS.length;
  const title = done
    ? "Every secret found. Impressive."
    : found.length === 0
      ? `${EGGS.length} secrets are hidden on this site. Can you find them?`
      : `${found.length} of ${EGGS.length} secrets found`;

  return (
    <div className="sh" ref={wrap}>
      {open && (
        <div className="sh-panel card" id="secret-panel" role="dialog" aria-label="Secrets found">
          <p className="sh-panel-title">{title}</p>
          <ul className="sh-list">
            {EGGS.map((s) => {
              const got = found.includes(s.id);
              const showAnswer = revealed.includes(s.id);
              return (
                <li key={s.id} className={got ? "is-found" : ""}>
                  <i className={got ? s.icon : "fas fa-lock"} aria-hidden="true" />
                  <span>
                    <strong>{got ? s.name : "???"}</strong>
                    {!got && <span className="sh-hint">{s.hint}</span>}
                    {!got && showAnswer && (
                      <span className="sh-answer">
                        {s.to ? <Link to={s.to} onClick={() => setOpen(false)}>{s.answer}</Link> : s.answer}
                      </span>
                    )}
                    {!got && !showAnswer && (
                      <button type="button" className="sh-reveal" onClick={() => setRevealed((r) => [...r, s.id])}>
                        Show me how
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {done && (
            <a className="btn btn-primary btn-sm" href="/contact">
              <i className="fas fa-paper-plane" aria-hidden="true" /> Claim your prize: say hi
            </a>
          )}
          <button type="button" className="sh-reset" onClick={() => { resetEggs(); setOpen(false); }}>
            Forget my progress
          </button>
        </div>
      )}
      <button
        type="button"
        className={`sh-badge ${done ? "is-done" : ""}`}
        aria-expanded={open}
        aria-controls="secret-panel"
        aria-label={`Secrets found: ${found.length} of ${EGGS.length}`}
        onClick={() => setOpen((v) => !v)}
      >
        <i className={done ? "fas fa-certificate" : "fas fa-star"} aria-hidden="true" />
        Secrets {found.length}/{EGGS.length}
      </button>
    </div>
  );
};

export default SecretHunt;
