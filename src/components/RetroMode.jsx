import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { useKonami } from "../hooks/useKonami";
import { toast } from "../lib/toast";
import { findSecret } from "../lib/secrets";

const BotInvaders = lazy(() => import("./BotInvaders"));

/**
 * Easter egg: ↑ ↑ ↓ ↓ ← → ← → B A turns the site into an old green-phosphor
 * terminal (scanlines, glow, monospace) and unlocks the Bot Invaders game.
 * The same code turns it off again. Nothing here is downloaded until someone
 * finds it.
 */
const RetroMode = () => {
  const [on, setOn] = useState(false);
  const [playing, setPlaying] = useState(false);
  const onRef = useRef(false);

  const toggle = useCallback(() => {
    import("../styles/retro.css").then(() => {
      const next = !onRef.current;
      onRef.current = next;
      setOn(next);
      if (!next) setPlaying(false);
      // The first unlock is announced by the secret hunt instead.
      if (next && findSecret("konami")) return;
      toast(next ? "Retro mode on. Enter the code again to exit." : "Back to the present. Retro mode off.", {
        icon: "fas fa-terminal",
      });
    });
  }, []);

  useKonami(toggle);

  useEffect(() => {
    const root = document.documentElement;
    if (on) root.setAttribute("data-retro", "");
    else root.removeAttribute("data-retro");
    return () => root.removeAttribute("data-retro");
  }, [on]);

  if (!on) return null;

  return (
    <>
      <div className="retro-overlay" aria-hidden="true" data-testid="retro-overlay" />
      {!playing && (
        <button type="button" className="retro-play" onClick={() => setPlaying(true)}>
          ▶ Defend the server
        </button>
      )}
      {playing && (
        <Suspense fallback={null}>
          <BotInvaders onClose={() => setPlaying(false)} />
        </Suspense>
      )}
    </>
  );
};

export default RetroMode;
