import { it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import SecretHunt from "./SecretHunt";
import { SECRETS, findSecret, getFound, resetSecrets } from "../lib/secrets";

beforeEach(() => {
  localStorage.clear();
  resetSecrets();
});
afterEach(cleanup);

it("announces a secret only the first time it's found", () => {
  expect(findSecret("wall")).toBe(true);
  expect(findSecret("wall")).toBe(false);
  expect(findSecret("not-a-secret")).toBe(false);
  expect(getFound()).toEqual(["wall"]);
});

it("stays hidden until the first secret, then shows progress", () => {
  render(<SecretHunt />);
  expect(screen.queryByRole("button", { name: /secrets found/i })).not.toBeInTheDocument();

  act(() => findSecret("wall"));
  const badge = screen.getByRole("button", { name: /secrets found/i });
  expect(badge).toHaveTextContent(`1/${SECRETS.length}`);

  fireEvent.click(badge);
  expect(screen.getByRole("dialog", { name: "Secrets found" })).toHaveTextContent("Wall of Shame");
});

it("finds the sudo secret when 'sudo' is typed outside a field", () => {
  render(<SecretHunt />);
  act(() => ["s", "u", "d", "o"].forEach((key) => fireEvent.keyDown(window, { key })));
  expect(getFound()).toContain("sudo");
});

it("finds the logo secret after 7 quick clicks on the navbar logo", () => {
  render(
    <>
      <a href="#home" className="navbar-brand"><img alt="" /></a>
      <SecretHunt />
    </>
  );
  const logo = document.querySelector(".navbar-brand img");
  act(() => {
    for (let i = 0; i < 6; i++) fireEvent.click(logo);
  });
  expect(getFound()).not.toContain("logo");
  act(() => fireEvent.click(logo));
  expect(getFound()).toContain("logo");
});
