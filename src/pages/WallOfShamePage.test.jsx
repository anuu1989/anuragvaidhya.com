import { it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WallOfShamePage from "./WallOfShamePage";
import { PATHS, FALLBACK, buildWall } from "../data/wallOfShame";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderPage = () => render(<MemoryRouter><WallOfShamePage /></MemoryRouter>);

it("shows the built-in numbers when there's no stats file", async () => {
  global.fetch = vi.fn(() => Promise.resolve({ ok: false }));
  renderPage();
  expect(screen.getByRole("heading", { level: 1, name: "Wall of Shame" })).toBeInTheDocument();
  expect(screen.getByText("3,550")).toBeInTheDocument();
  expect(screen.getByText("One 24-hour window, December 2026")).toBeInTheDocument();
  const links = screen.getAllByRole("link", { name: /see what they got/i });
  expect(links.map((a) => a.getAttribute("href")).sort()).toEqual(PATHS.map((p) => p.path).sort());
});

it("shows today's numbers from wall-stats.json, busiest path first", async () => {
  const live = {
    ...FALLBACK,
    version: 1,
    generatedAt: "2026-12-18T19:17:00.000Z",
    totalRequests: 4321,
    paths: { ...FALLBACK.paths, "/host.key": 99 },
  };
  global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(live) }));
  renderPage();
  expect(await screen.findByText("4,321")).toBeInTheDocument();
  expect(screen.getByText(/Last 24 hours · updated/)).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: /see what they got/i })[0]).toHaveAttribute("href", "/host.key");
});

it("ignores a stats file in the wrong shape", async () => {
  global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ hello: "bot" }) }));
  renderPage();
  await new Promise((r) => setTimeout(r, 0));
  expect(screen.getByText("3,550")).toBeInTheDocument();
});

it("words zero and one sensibly", () => {
  const quiet = buildWall({ ...FALLBACK, robots: 1, paths: {} });
  expect(quiet.headlines[0]).toMatch(/day off/);
  expect(quiet.mentions[0].text).toContain("asked for once");
});

it("asks search engines not to index the page while it's shown", () => {
  global.fetch = vi.fn(() => Promise.resolve({ ok: false }));
  const { unmount } = renderPage();
  expect(document.head.querySelector('meta[name="robots"][content="noindex"]')).not.toBeNull();
  unmount();
  expect(document.head.querySelector('meta[name="robots"][content="noindex"]')).toBeNull();
});
