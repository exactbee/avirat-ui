import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { AgentInspector, AviratRoot, Button, createTheme, Dialog, Header, ModeToggle, Nav, tokenVars, useTheme } from "../src";
import { av } from "../src/testing";
import { axeViolations } from "./helpers";

const root = join(import.meta.dir, "..");
const dist = (f: string) => join(root, "dist", f);
afterEach(() => cleanup());

describe("light and dark mode", () => {
  test("defaults to system and resolves it", () => {
    const { container } = render(<AviratRoot applyToDocument={false}>x</AviratRoot>);
    const el = container.querySelector("[data-av='root']")!;
    expect(el.getAttribute("data-mode")).toBe("system");
    expect(["light", "dark"]).toContain(el.getAttribute("data-resolved-mode")!);
  });

  test("ModeToggle switches mode and remembers it", () => {
    localStorage.removeItem("av-test-mode");
    const Probe = () => <span data-testid="probe">{useTheme().resolvedMode}</span>;
    const { container } = render(
      <AviratRoot applyToDocument={false} storageKey="av-test-mode" mode="light">
        <ModeToggle />
        <Probe />
      </AviratRoot>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(container.querySelector("[data-av='root']")!.getAttribute("data-mode")).toBe("dark");
    expect(screen.getByTestId("probe").textContent).toBe("dark");
    expect(localStorage.getItem("av-test-mode")).toBe("dark");
    expect(screen.getByTestId("color-mode")).toBeTruthy();
  });

  test("applyToDocument puts theme and mode on <html>", () => {
    render(<AviratRoot theme="sky" mode="dark">x</AviratRoot>);
    expect(document.documentElement.dataset.theme).toBe("sky");
    expect(document.documentElement.dataset.mode).toBe("dark");
  });
});

describe("customization", () => {
  test("createTheme writes light, dark and system blocks in the themes layer", () => {
    const t = createTheme("forest", { light: { accent: "#2F7D4F" }, dark: { paper: "#0E1510" }, tokens: { "radius-base": "8px" } });
    expect(t.css).toContain("@layer avirat.themes");
    expect(t.css).toContain('[data-theme="forest"]:is([data-mode="light"], :not([data-mode]))');
    expect(t.css).toContain("--av-accent: #2F7D4F;");
    expect(t.css).toContain('[data-theme="forest"][data-mode="dark"]');
    expect(t.css).toContain("--av-paper: #0E1510;");
    expect(t.css).toContain("prefers-color-scheme: dark");
    expect(t.css).toContain("--av-radius-base: 8px;");
    // dark falls back to the built-in dark ink when not given
    expect(t.css).toMatch(/\[data-mode="dark"\] \{[^}]*--av-ink: #F1ECE0;/);
  });

  test("createTheme rejects unsafe names and values", () => {
    expect(() => createTheme("bad name")).toThrow();
    const t = createTheme("x", { light: { accent: "red; } body { display:none" } });
    expect(t.css).not.toContain("display:none");
  });

  test("AviratRoot injects custom theme CSS", () => {
    const t = createTheme("forest", { light: { accent: "#2F7D4F" } });
    const { container } = render(
      <AviratRoot theme="forest" themes={[t]} applyToDocument={false}>
        x
      </AviratRoot>,
    );
    expect(container.querySelector("style[data-av='custom-themes']")!.textContent).toContain("#2F7D4F");
    expect(container.querySelector("[data-av='root']")!.getAttribute("data-theme")).toBe("forest");
  });

  test("tokenVars makes CSS variables", () => {
    expect(tokenVars({ accent: "#000", "radius-base": "0" })).toEqual({ "--av-accent": "#000", "--av-radius-base": "0" } as never);
  });
});

describe("agent testing", () => {
  test("agentId renders data-testid and data-agent-id", () => {
    render(<Button agentId="save">Save</Button>);
    const b = screen.getByTestId("save");
    expect(b.getAttribute("data-agent-id")).toBe("save");
    expect(b.getAttribute("data-av")).toBe("button");
  });

  test("window.__avirat bridge describes the page", async () => {
    render(
      <AviratRoot applyToDocument={false} theme="pastel" mode="dark">
        <AgentInspector />
        <Button agentId="save" agentDescription="Saves the draft">
          Save
        </Button>
        <Dialog title="Hello" trigger={<Button agentId="open">Open</Button>}>
          Hi
        </Dialog>
      </AviratRoot>,
    );
    await act(async () => {});
    const bridge = window.__avirat!;
    expect(bridge).toBeDefined();
    const save = bridge.find("save")!;
    expect(save.role).toBe("button");
    expect(save.name).toBe("Save");
    expect(save.description).toBe("Saves the draft");
    expect(bridge.inventory().button).toBeGreaterThanOrEqual(2);
    expect(bridge.appearance()).toEqual({ theme: "pastel", mode: "dark", resolvedMode: "dark", motion: "system" });
    cleanup();
    expect(window.__avirat).toBeUndefined();
  });

  test("testing helpers build the right selectors", async () => {
    const calls: string[] = [];
    const fakeLocator = { first: () => fakeLocator, nth: () => fakeLocator, filter: () => fakeLocator, locator: () => fakeLocator, getAttribute: async () => "open", count: async () => 1 };
    const page = { locator: (s: string) => (calls.push(s), fakeLocator), evaluate: async () => null } as never;
    av(page).component("dialog");
    av(page).byId('a"b');
    expect(calls).toEqual(['[data-av="dialog"]', '[data-agent-id="a\\"b"]']);
    expect(await av(page).state(fakeLocator)).toBe("open");
  });
});

describe("responsive", () => {
  test("Header collapses its nav behind a Menu button", async () => {
    render(
      <AviratRoot applyToDocument={false}>
        <Header logo={<span>Logo</span>} nav={<Nav items={[{ label: "Home", href: "#" }]} />} />
      </AviratRoot>,
    );
    const btn = screen.getByTestId("header-menu-button");
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(btn);
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(document.querySelector("[data-av='header']")!.getAttribute("data-state")).toBe("open");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(await axeViolations(document.body)).toEqual([]);
  });

  test("no fixed widths over 320px in component CSS", () => {
    const css = readFileSync(join(root, "src/styles/components.css"), "utf8") + readFileSync(join(root, "src/styles/effects.css"), "utf8");
    const bad = [...css.matchAll(/(?<![-\w])(?:min-)?(?:inline-size|width)\s*:\s*(\d+)px/g)].filter((m) => Number(m[1]) > 320).map((m) => m[0]);
    expect(bad).toEqual([]);
  });
});

describe("built files", () => {
  beforeAll(() => {
    if (!existsSync(dist("manifest.json"))) spawnSync("bun", ["scripts/build.ts"], { cwd: root, env: { ...process.env, NODE_ENV: "production" } });
  });

  test("styles.css has dark mode for every theme", () => {
    const css = readFileSync(dist("styles.css"), "utf8");
    expect(css).toContain("@layer avirat.tokens, avirat.themes, avirat.base, avirat.components;");
    for (const t of ["washi", "pastel", "sky", "sakura", "summer", "autumn", "snow"]) {
      expect(css).toContain(`[data-mode="dark"][data-theme="${t}"]`);
      expect(css).toContain(`[data-mode="system"][data-theme="${t}"]`);
    }
    expect(css).toContain("@media (prefers-color-scheme: dark)");
  });

  test("manifest lists every component with selectors and props", () => {
    const m = JSON.parse(readFileSync(dist("manifest.json"), "utf8"));
    expect(m.components.length).toBeGreaterThan(60);
    for (const c of m.components) {
      expect(c.description.length).toBeGreaterThan(0);
      expect(c.import).toContain("import {");
    }
    const dialog = m.components.find((c: { name: string }) => c.name === "Dialog");
    expect(dialog.dataAv).toContain("dialog");
    expect(dialog.keyboard).toBeTruthy();
    expect(dialog.props.map((p: { name: string }) => p.name)).toContain("onOpenChange");
  });

  test("every data-av on the demo page is in the manifest", async () => {
    const m = JSON.parse(readFileSync(dist("manifest.json"), "utf8"));
    const known = new Set<string>(m.components.flatMap((c: { dataAv: string[] }) => c.dataAv));
    document.body.innerHTML = '<div id="app"></div>';
    await import("../docs/main.tsx");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    const seen = new Set([...document.querySelectorAll("[data-av]")].map((e) => e.getAttribute("data-av")!));
    const missing = [...seen].filter((s) => !known.has(s));
    expect(missing).toEqual([]);
    document.body.innerHTML = "";
  });

  test("MCP server answers over stdio", () => {
    const input = [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_component", arguments: { name: "Tabs" } } },
    ]
      .map((x) => JSON.stringify(x))
      .join("\n");
    const res = spawnSync("node", [dist("mcp.js")], { input: input + "\n", encoding: "utf8", timeout: 10000 });
    const lines = res.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    expect(lines[0].result.serverInfo.name).toBe("avirat-ui");
    expect(lines[1].result.tools.map((t: { name: string }) => t.name)).toEqual(["list_components", "get_component", "search_components", "get_guide", "get_tokens"]);
    expect(JSON.parse(lines[2].result.content[0].text).name).toBe("Tabs");
  });
});
