import { describe, expect, test } from "bun:test";
import { placePanel } from "../src/lib/platform";

const view = { width: 1024, height: 768 };
const btn = (left: number, top: number, w = 100, h = 40) => ({ left, top, right: left + w, bottom: top + h });
const inside = (p: ReturnType<typeof placePanel>, v = view) => {
  if (p.mode !== "float") return true;
  return p.left >= 8 && p.left + p.width <= v.width - 8 && p.top >= 8 && p.top + Math.min(p.maxHeight, 10_000) <= v.height - 8 + 1;
};

describe("placePanel keeps a menu on the screen", () => {
  test("hangs under the button, lined up with its end edge", () => {
    const p = placePanel(btn(800, 100), { width: 360, height: 300 }, view);
    expect(p).toMatchObject({ mode: "float", left: 540, top: 148, width: 360, flipped: false });
  });
  test("a button near the left edge lines the panel up with its start edge instead", () => {
    const p = placePanel(btn(20, 100), { width: 360, height: 300 }, view);
    expect(p).toMatchObject({ mode: "float", left: 20 });
    expect(inside(p)).toBe(true);
  });
  test("a button in the middle of a narrow window is clamped inside both edges", () => {
    const v = { width: 700, height: 600 };
    const p = placePanel(btn(300, 100), { width: 440, height: 300 }, v);
    expect(p.mode).toBe("float");
    if (p.mode === "float") {
      expect(p.left).toBeGreaterThanOrEqual(8);
      expect(p.left + p.width).toBeLessThanOrEqual(692);
    }
  });
  test("flips above the button when there's more room above", () => {
    const p = placePanel(btn(600, 650), { width: 360, height: 400 }, view);
    expect(p).toMatchObject({ mode: "float", flipped: true });
    if (p.mode === "float") expect(p.top).toBeGreaterThanOrEqual(8);
  });
  test("a tall panel with no room either way is capped to the room below and scrolls", () => {
    const p = placePanel(btn(600, 200), { width: 360, height: 2000 }, view);
    expect(p).toMatchObject({ mode: "float", flipped: false, top: 248, maxHeight: 768 - 248 - 8 });
  });
  test("never wider than the window", () => {
    const p = placePanel(btn(10, 10), { width: 900, height: 200 }, { width: 700, height: 600 });
    if (p.mode === "float") expect(p.width).toBe(684);
  });
  test("phones get a bottom sheet", () => {
    expect(placePanel(btn(10, 10), { width: 360, height: 300 }, { width: 375, height: 700 })).toEqual({ mode: "sheet", maxHeight: 560 });
  });
  test("right-to-left lines the panel up with the button's left edge", () => {
    const p = placePanel(btn(100, 100), { width: 360, height: 300 }, view, { rtl: true });
    expect(p).toMatchObject({ left: 100 });
  });
});
