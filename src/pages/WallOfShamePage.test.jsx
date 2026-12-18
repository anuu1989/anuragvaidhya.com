import { it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WallOfShamePage from "./WallOfShamePage";
import { PATHS } from "../data/wallOfShame";

afterEach(cleanup);

it("lists every scanned path with a link to its joke file", () => {
  render(<MemoryRouter><WallOfShamePage /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1, name: "Wall of Shame" })).toBeInTheDocument();
  const links = screen.getAllByRole("link", { name: /see what they got/i });
  expect(links.map((a) => a.getAttribute("href"))).toEqual(PATHS.map((p) => p.path));
});

it("asks search engines not to index the page while it's shown", () => {
  const { unmount } = render(<MemoryRouter><WallOfShamePage /></MemoryRouter>);
  expect(document.head.querySelector('meta[name="robots"][content="noindex"]')).not.toBeNull();
  unmount();
  expect(document.head.querySelector('meta[name="robots"][content="noindex"]')).toBeNull();
});
