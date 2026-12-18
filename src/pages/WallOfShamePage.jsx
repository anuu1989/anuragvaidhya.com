import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import BotMugshot from "../components/BotMugshot";
import { bookingNumber } from "../utils/seeded";
import { WINDOW, STATS, PATHS, HEADLINES, HONOURABLE_MENTIONS } from "../data/wallOfShame";
import { findSecret } from "../lib/secrets";
import "../styles/wall-of-shame.css";

/** Keep this page out of search results while it's mounted. */
const useNoIndex = () => {
  useEffect(() => {
    const tag = document.createElement("meta");
    tag.name = "robots";
    tag.content = "noindex";
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);
};

const maxHits = Math.max(...PATHS.map((p) => p.hits));

const Ticker = () => (
  <div className="wos-ticker" role="region" aria-label="Breaking news">
    <span className="wos-ticker-label">Breaking</span>
    <div className="wos-ticker-window">
      <div className="wos-ticker-track">
        {[0, 1].map((copy) => (
          <ul key={copy} className="wos-ticker-list" aria-hidden={copy === 1 ? "true" : undefined}>
            {HEADLINES.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  </div>
);

const WallOfShamePage = () => {
  useNoIndex();
  useEffect(() => {
    findSecret("wall");
  }, []);

  return (
    <div>
      <PageHeader
        kicker="~/wall-of-shame"
        title="Wall of Shame"
        subtitle="Every day, bots knock on this site's door asking for passwords, keys and databases. Here's what they asked for, and what they got."
      />

      <Ticker />

      <section className="section-sm">
        <div className="container wos-wrap">
          <ul className="wos-stats" aria-label="The numbers">
            {STATS.map((s) => (
              <li key={s.label} className="card card-pad wos-stat">
                <span className="wos-stat-value">{s.value}</span>
                <span className="wos-stat-label">{s.label}</span>
              </li>
            ))}
          </ul>

          <div className="wos-board-head">
            <h2 className="wos-title">
              <i className="fas fa-robot" aria-hidden="true" /> Most wanted
            </h2>
            <span className="wos-window">{WINDOW}</span>
          </div>

          <ol className="wos-posters">
            {PATHS.map((p, i) => (
              <li key={p.path} className="wos-poster card" style={{ "--tilt": `${((i * 7) % 5) - 2}deg` }}>
                <div className="wos-poster-head">
                  <span>Wanted</span>
                  <span className="wos-rank">#{i + 1}</span>
                </div>
                <div className="wos-mug">
                  <BotMugshot seed={p.path} />
                  <span className="wos-booking">{bookingNumber(p.path)}</span>
                </div>
                <code className="wos-path">{p.path}</code>
                <span className="wos-hits">Seen {p.hits} times</span>
                <span className="wos-bar" aria-hidden="true">
                  <span style={{ width: `${(p.hits / maxHits) * 100}%` }} />
                </span>
                <dl className="wos-charges">
                  <dt>Crime</dt>
                  <dd>{p.crime}</dd>
                  <dt>Sentence</dt>
                  <dd>{p.sentence}</dd>
                </dl>
                <p className="wos-roast">{p.roast}</p>
                <a className="wos-see" href={p.path} target="_blank" rel="noopener noreferrer">
                  See what they got <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>

          <h2 className="wos-title">Honourable mentions</h2>
          <div className="wos-mentions">
            {HONOURABLE_MENTIONS.map((m) => (
              <div key={m.title} className="card card-pad">
                <h3 className="wos-mention-title">{m.title}</h3>
                <p className="wos-mention-text">{m.text}</p>
              </div>
            ))}
          </div>

          <div className="card card-pad wos-outro">
            <p>
              <strong>If you&apos;re a human:</strong> hi. No secrets were harmed in the making of this page. The good
              stuff is this way.
            </p>
            <p>
              <strong>If you&apos;re a bot:</strong> see you tomorrow.
            </p>
            <Link to="/" className="btn btn-primary">
              <i className="fas fa-house" aria-hidden="true" /> Back to the real site
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default WallOfShamePage;
