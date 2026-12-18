import { it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import RetroMode from "./RetroMode";
import { KONAMI } from "../hooks/useKonami";

afterEach(cleanup);

const typeKeys = (keys) => keys.forEach((key) => fireEvent.keyDown(window, { key }));

it("turns retro mode on with the Konami code and off again", async () => {
  render(<RetroMode />);
  expect(screen.queryByTestId("retro-overlay")).not.toBeInTheDocument();

  typeKeys(KONAMI);
  expect(await screen.findByTestId("retro-overlay")).toBeInTheDocument();
  await waitFor(() => expect(document.documentElement).toHaveAttribute("data-retro"));

  typeKeys(KONAMI);
  await waitFor(() => expect(document.documentElement).not.toHaveAttribute("data-retro"));
  expect(screen.queryByTestId("retro-overlay")).not.toBeInTheDocument();
});

it("offers the Bot Invaders game in retro mode", async () => {
  // jsdom has no canvas; the game skips drawing without a 2D context.
  HTMLCanvasElement.prototype.getContext = () => null;
  render(<RetroMode />);
  typeKeys(KONAMI);
  fireEvent.click(await screen.findByRole("button", { name: /defend the server/i }));
  expect(await screen.findByRole("dialog", { name: "Bot Invaders game" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close the game" }));
  expect(screen.queryByRole("dialog", { name: "Bot Invaders game" })).not.toBeInTheDocument();
});

it("still unlocks after an extra ↑ at the start", async () => {
  render(<RetroMode />);
  typeKeys(["ArrowUp", ...KONAMI]);
  expect(await screen.findByTestId("retro-overlay")).toBeInTheDocument();
});

it("ignores a wrong sequence and keys typed into a field", async () => {
  render(
    <>
      <input aria-label="name" />
      <RetroMode />
    </>
  );
  typeKeys(["ArrowUp", "ArrowDown", ...KONAMI.slice(2)]);

  const input = screen.getByLabelText("name");
  input.focus();
  KONAMI.forEach((key) => fireEvent.keyDown(input, { key }));

  await new Promise((r) => setTimeout(r, 0));
  expect(screen.queryByTestId("retro-overlay")).not.toBeInTheDocument();
});

it("also unlocks when 'retro' is typed", async () => {
  render(<RetroMode />);
  typeKeys(["r", "e", "t", "r", "o"]);
  expect(await screen.findByTestId("retro-overlay")).toBeInTheDocument();
});
