import { afterEach, describe, expect, test } from "bun:test";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { useState } from "react";
import {
  AgentPlayground, AviratRoot, BrushStroke, Checkbox, createAgentDriver, InkBleed, InkTransition, MotionToggle, Reveal, SeasonalAmbience,
  SeasonPicker, seasonFor, seasons, startInkTransition, themes, TornPaper, useReducedMotion, useTheme, WashiPaper, type AgentStep,
} from "../src";
import { LanternHero, OrigamiCard } from "../src/three";
import { motifColors } from "../src/tokens/tokens";
import { axeViolations } from "./helpers";

const root = join(import.meta.dir, "..");
afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.motion;
});

describe("seasonal themes", () => {
  test("seasonFor follows the calendar, flipped in the south", () => {
    expect(seasonFor(new Date(2026, 3, 2))).toBe("sakura");
    expect(seasonFor(new Date(2026, 6, 15))).toBe("summer");
    expect(seasonFor(new Date(2026, 9, 1))).toBe("autumn");
    expect(seasonFor(new Date(2026, 11, 11))).toBe("snow");
    expect(seasonFor(new Date(2026, 0, 20))).toBe("snow");
    expect(seasonFor(new Date(2026, 11, 11), "south")).toBe("summer");
    expect(seasonFor(new Date(2026, 3, 2), "south")).toBe("autumn");
  });

  test("every season is a theme with a motif colour in both modes", () => {
    for (const s of seasons) {
      expect(themes).toContain(s);
      expect(motifColors.light[s]).toMatch(/^#/);
      expect(motifColors.dark[s]).toMatch(/^#/);
    }
  });

  test('theme="season" resolves to today\'s season and keeps the choice', () => {
    const Probe = () => <span data-testid="probe">{useTheme().resolvedTheme}</span>;
    const { container } = render(
      <AviratRoot applyToDocument={false} theme="season">
        <Probe />
      </AviratRoot>,
    );
    const el = container.querySelector("[data-av='root']")!;
    expect(el.getAttribute("data-theme")).toBe(seasonFor());
    expect(el.getAttribute("data-theme-choice")).toBe("season");
    expect(screen.getByTestId("probe").textContent).toBe(seasonFor());
  });

  test("SeasonPicker switches themes", () => {
    const { container } = render(
      <AviratRoot applyToDocument={false}>
        <SeasonPicker />
      </AviratRoot>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Autumn" }));
    expect(container.querySelector("[data-av='root']")!.getAttribute("data-theme")).toBe("autumn");
    expect(screen.getByTestId("season-picker")).toBeTruthy();
  });

  test("styles.css has light and dark blocks with a motif for every season", () => {
    const css = readFileSync(join(root, "dist/styles.css"), "utf8");
    for (const s of seasons) {
      expect(css).toContain(`[data-theme="${s}"] {`);
      expect(css).toContain(`[data-mode="dark"][data-theme="${s}"]`);
      expect(css).toContain(`--av-motif: ${motifColors.dark[s]}`);
    }
  });
});

describe("washi paper", () => {
  test("WashiPaper, TornPaper and InkBleed render their classes and agent attributes", async () => {
    const { container } = render(
      <AviratRoot applyToDocument={false}>
        <WashiPaper grain="strong" tone="surface" agentId="w">
          Paper
        </WashiPaper>
        <TornPaper edge="both" tone="blush" washi agentId="t">
          Torn
        </TornPaper>
        <InkBleed color="mint" agentId="i">
          <button type="button">Ink</button>
        </InkBleed>
      </AviratRoot>,
    );
    expect(screen.getByTestId("w").className).toContain("av-washi--strong");
    expect(screen.getByTestId("t").getAttribute("data-state")).toBe("both");
    expect(screen.getByTestId("t").querySelector(".av-torn__paper--blush.av-washi")).toBeTruthy();
    expect(screen.getByTestId("i").className).toContain("av-ink-bleed--mint");
    expect(await axeViolations(container)).toEqual([]);
  });

  test("InkBleed tracks where the pointer came in", () => {
    render(
      <AviratRoot applyToDocument={false}>
        <InkBleed agentId="i">Ink</InkBleed>
      </AviratRoot>,
    );
    const el = screen.getByTestId("i");
    fireEvent.pointerEnter(el, { clientX: 0, clientY: 0 });
    expect(el.style.getPropertyValue("--av-bleed-x")).toMatch(/%$/);
  });

  test("effects CSS covers forced colours and reduced motion", () => {
    const css = readFileSync(join(root, "src/styles/effects.css"), "utf8");
    expect(css).toContain("forced-colors: active");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain('[data-motion="reduce"] *');
  });
});

describe("calm motion", () => {
  test('motion="reduce" turns motion off everywhere', () => {
    const Probe = () => <span data-testid="probe">{String(useReducedMotion())}</span>;
    const { container } = render(
      <AviratRoot applyToDocument={false} motion="reduce">
        <Probe />
        <SeasonalAmbience agentId="amb" />
      </AviratRoot>,
    );
    expect(container.querySelector("[data-av='root']")!.getAttribute("data-motion")).toBe("reduce");
    expect(screen.getByTestId("probe").textContent).toBe("true");
    expect(screen.getByTestId("amb").getAttribute("data-state")).toBe("off");
    expect(screen.getByTestId("amb").querySelector(".av-ambience__bit")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("MotionToggle sets the preference", () => {
    const { container } = render(
      <AviratRoot applyToDocument={false}>
        <MotionToggle />
      </AviratRoot>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Off" }));
    expect(container.querySelector("[data-av='root']")!.getAttribute("data-motion")).toBe("reduce");
  });

  test("SeasonalAmbience is decorative and can be paused", async () => {
    const { container } = render(
      <AviratRoot applyToDocument={false} theme="snow">
        <SeasonalAmbience agentId="amb" count={6} />
      </AviratRoot>,
    );
    const amb = screen.getByTestId("amb");
    expect(amb.getAttribute("data-season")).toBe("snow");
    expect(amb.querySelectorAll(".av-ambience__bit").length).toBe(6);
    expect(amb.querySelector(".av-ambience__layer")!.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Pause snow" }));
    expect(amb.getAttribute("data-state")).toBe("paused");
    expect(screen.getByRole("button", { name: "Play snow" }).getAttribute("aria-pressed")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });

  test("Reveal starts visible so crawlers and agents always see it", () => {
    render(
      <AviratRoot applyToDocument={false}>
        <Reveal agentId="r">Hello</Reveal>
      </AviratRoot>,
    );
    expect(screen.getByTestId("r").getAttribute("data-state")).toBe("shown");
  });

  test("InkTransition wipes when its key changes, and not under reduced motion", async () => {
    function Demo({ motion }: { motion: "system" | "reduce" }) {
      const [k, setK] = useState(0);
      return (
        <AviratRoot applyToDocument={false} motion={motion}>
          <button type="button" onClick={() => setK(k + 1)}>
            Next
          </button>
          <InkTransition transitionKey={k} agentId="wipe">
            Panel {k}
          </InkTransition>
        </AviratRoot>
      );
    }
    const { unmount } = render(<Demo motion="system" />);
    expect(screen.getByTestId("wipe").getAttribute("data-state")).toBe("idle");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getByTestId("wipe").getAttribute("data-state")).toBe("wiping"));
    fireEvent.animationEnd(screen.getByTestId("wipe"));
    expect(screen.getByTestId("wipe").getAttribute("data-state")).toBe("idle");
    unmount();
    render(<Demo motion="reduce" />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByTestId("wipe").getAttribute("data-state")).toBe("idle");
  });

  test("startInkTransition still updates without the View Transitions API", async () => {
    let ran = false;
    await startInkTransition(() => (ran = true));
    expect(ran).toBe(true);
  });

  test("BrushStroke is hidden from assistive tech", () => {
    const { container } = render(
      <AviratRoot applyToDocument={false}>
        <BrushStroke />
      </AviratRoot>,
    );
    expect(container.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("agent driver and playground", () => {
  function Stage() {
    const [done, setDone] = useState("");
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setDone(String(new FormData(e.currentTarget).get("name")));
        }}
      >
        <label>
          Name <input name="name" data-agent-id="name" data-av="input" />
        </label>
        <label>
          Secret <input name="pw" type="password" data-agent-id="pw" data-av="input" />
        </label>
        <Checkbox name="remind" label="Remind me" agentId="remind" />
        <button type="submit" data-av="button">
          Send it
        </button>
        {done && (
          <p data-agent-id="done" data-av="alert">
            Thanks, {done}
          </p>
        )}
      </form>
    );
  }

  test("runs fill, click, wait and check steps and reports each one", async () => {
    document.documentElement.dataset.motion = "reduce"; // instant, no cursor gliding
    render(
      <AviratRoot applyToDocument={false}>
        <Stage />
      </AviratRoot>,
    );
    const seen: string[] = [];
    const steps: AgentStep[] = [
      { do: "say", text: "Hello" },
      { do: "fill", target: "name", value: "Asha" },
      { do: "click", target: "remind" },
      { do: "check", target: "remind", expect: { value: "true" } },
      { do: "click", target: { component: "button", name: "Send it" } },
      { do: "waitFor", target: "done" },
      { do: "check", target: "done", expect: { name: "Asha" } },
    ];
    let out: Awaited<ReturnType<ReturnType<typeof createAgentDriver>["run"]>> = [];
    await act(async () => {
      out = await createAgentDriver({ onStep: (r) => r.status !== "running" && seen.push(r.status) }).run(steps);
    });
    expect(out.map((r) => r.status)).toEqual(steps.map(() => "done"));
    expect(seen.length).toBe(steps.length);
    expect(screen.getByText("Thanks, Asha")).toBeTruthy();
    expect(document.querySelector(".av-agent-cursor")).toBeNull(); // cleaned up
  });

  test("refuses password fields and stops at the first failure", async () => {
    document.documentElement.dataset.motion = "reduce";
    render(
      <AviratRoot applyToDocument={false}>
        <Stage />
      </AviratRoot>,
    );
    let out: Awaited<ReturnType<ReturnType<typeof createAgentDriver>["run"]>> = [];
    await act(async () => {
      out = await createAgentDriver().run([
        { do: "fill", target: "pw", value: "hunter2" },
        { do: "fill", target: "name", value: "never" },
      ]);
    });
    expect(out.length).toBe(1);
    expect(out[0]!.status).toBe("failed");
    expect(out[0]!.message).toContain("Password");
    expect((document.querySelector("[name=pw]") as HTMLInputElement).value).toBe("");
  });

  test("AgentPlayground runs its script and logs every step", async () => {
    document.documentElement.dataset.motion = "reduce";
    const steps: AgentStep[] = [
      { do: "fill", target: "name", value: "Ravi", note: "Type the name" },
      { do: "click", target: { component: "button", name: "Send it" }, note: "Send" },
      { do: "waitFor", target: "done", note: "Wait for thanks" },
    ];
    const { container } = render(
      <AviratRoot applyToDocument={false}>
        <AgentPlayground steps={steps} agentId="pg">
          <Stage />
        </AgentPlayground>
      </AviratRoot>,
    );
    expect(screen.getByTestId("pg").getAttribute("data-state")).toBe("idle");
    expect(await axeViolations(container)).toEqual([]);
    await act(async () => {
      fireEvent.click(screen.getByTestId("playground-run"));
    });
    await waitFor(() => expect(screen.getByTestId("pg").getAttribute("data-state")).toBe("done"), { timeout: 3000 });
    const log = screen.getByRole("log");
    expect(log.querySelectorAll('li[data-state="done"]').length).toBe(3);
    expect(screen.getByRole("status").textContent).toBe("All steps passed");
    expect(screen.getByText("Thanks, Ravi")).toBeTruthy();
  });

  test("AgentPlayground speed is a readable radio group, not a native list", () => {
    render(
      <AviratRoot applyToDocument={false} mode="dark">
        <AgentPlayground steps={[]} agentId="pg2"><Stage /></AgentPlayground>
      </AviratRoot>,
    );
    const group = screen.getByTestId("playground-speed");
    expect(group.querySelector("select")).toBeNull();
    const radios = group.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect(radios.length).toBe(3);
    fireEvent.click(radios[2]!);
    expect(radios[2]!.checked).toBe(true);
    expect(radios[2]!.closest("label")!.textContent).toBe("Fast");
  });
});

describe("3D paper scenes without WebGL", () => {
  test("OrigamiCard is a working disclosure", async () => {
    const { container } = render(
      <AviratRoot applyToDocument={false}>
        <OrigamiCard label="Invitation" agentId="card">
          <p>See you on 20 March</p>
        </OrigamiCard>
      </AviratRoot>,
    );
    const btn = screen.getByRole("button", { name: "Open the card" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("See you on 20 March").closest("[hidden]")).toBeTruthy();
    fireEvent.click(btn);
    expect(screen.getByTestId("card").getAttribute("data-state")).toBe("open");
    expect(screen.getByRole("button", { name: "Fold it closed" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("See you on 20 March").closest("[hidden]")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  test("LanternHero keeps its content as plain HTML", async () => {
    const { container } = render(
      <AviratRoot applyToDocument={false}>
        <LanternHero agentId="hero">
          <h2>Lights</h2>
        </LanternHero>
      </AviratRoot>,
    );
    expect(screen.getByRole("heading", { name: "Lights" })).toBeTruthy();
    expect(screen.getByTestId("hero").getAttribute("data-av")).toBe("lantern-hero");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("agent docs", () => {
  test("the MCP server serves the effects guide", () => {
    const input = [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_guide", arguments: { topic: "effects" } } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_component", arguments: { name: "AgentPlayground" } } },
    ]
      .map((x) => JSON.stringify(x))
      .join("\n");
    const res = spawnSync("node", [join(root, "dist/mcp.js")], { input: input + "\n", encoding: "utf8", timeout: 10000 });
    const lines = res.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    expect(lines[1].result.content[0].text).toContain("Seasonal themes");
    expect(JSON.parse(lines[2].result.content[0].text).category).toBe("agent");
  });
});
