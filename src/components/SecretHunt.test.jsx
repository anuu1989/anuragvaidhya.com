import { it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SecretHuntBase from "./SecretHunt";
import { EGGS, findEgg, getFound, resetEggs } from "../lib/easterEggs";

beforeEach(() => {
  localStorage.clear();
  resetEggs();
});
afterEach(cleanup);

const SecretHunt = () => <MemoryRouter><SecretHuntBase /></MemoryRouter>;

it("announces a secret only the first time it's found", () => {
  expect(findEgg("wall")).toBe(true);
  expect(findEgg("wall")).toBe(false);
  expect(findEgg("not-a-secret")).toBe(false);
  expect(getFound()).toEqual(["wall"]);
});

it("shows progress from the start and reveals answers on request", () => {
  render(<SecretHunt />);
  expect(screen.getByRole("button", { name: /secrets found: 0 of 5/i })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /secrets found: 0 of 5/i }));
  const panel = screen.getByRole("dialog", { name: "Secrets found" });
  expect(panel).toHaveTextContent("5 secrets are hidden on this site");
  expect(panel).not.toHaveTextContent("Type sudo anywhere");
  fireEvent.click(screen.getAllByRole("button", { name: "Show me how" })[2]);
  expect(panel).toHaveTextContent("Type sudo anywhere");
  fireEvent.click(screen.getByRole("button", { name: /secrets found: 0 of 5/i }));

  act(() => findEgg("wall"));
  const badge = screen.getByRole("button", { name: /secrets found: 1 of 5/i });
  expect(badge).toHaveTextContent(`1/${EGGS.length}`);

  fireEvent.click(badge);
  expect(screen.getByRole("dialog", { name: "Secrets found" })).toHaveTextContent("Wall of Shame");
});

it("finds the sudo secret when 'sudo' is typed outside a field", () => {
  render(<SecretHunt />);
  act(() => ["s", "u", "d", "o"].forEach((key) => fireEvent.keyDown(window, { key })));
  expect(getFound()).toContain("sudo");
});

it("finds the logo secret after 5 quick clicks on the navbar logo", () => {
  render(
    <>
      <a href="#home" className="navbar-brand"><img alt="" /></a>
      <SecretHunt />
    </>
  );
  const logo = document.querySelector(".navbar-brand img");
  act(() => {
    for (let i = 0; i < 4; i++) fireEvent.click(logo);
  });
  expect(getFound()).not.toContain("logo");
  act(() => fireEvent.click(logo));
  expect(getFound()).toContain("logo");
});
