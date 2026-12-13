/**
 * avirat-ui-mcp — a small Model Context Protocol server (stdio) that lets coding agents
 * look up Avirat UI components, props, tokens and testing conventions while they write
 * or test UI. Read-only: it never writes files or reaches the network.
 *
 *   claude mcp add avirat-ui -- npx -y -p @exactbee/avirat-ui avirat-ui-mcp
 *   { "mcpServers": { "avirat-ui": { "command": "npx", "args": ["-y", "-p", "@exactbee/avirat-ui", "avirat-ui-mcp"] } } }
 */
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import theming from "../../docs/THEMING.md" with { type: "text" };
import agentTesting from "../../docs/AGENT_TESTING.md" with { type: "text" };
import responsive from "../../docs/RESPONSIVE.md" with { type: "text" };
import effects from "../../docs/EFFECTS.md" with { type: "text" };
import tables from "../../docs/TABLES.md" with { type: "text" };

type Prop = { name: string; type: string; required: boolean; description?: string };
type Component = { name: string; import: string; category: string; description: string; dataAv: string[]; roles: string[]; props: Prop[]; keyboard?: string; testing?: string; agent?: string };
type Manifest = { name: string; version: string; conventions: unknown; entryPoints: Record<string, string>; themes: readonly string[]; modes: readonly string[]; components: Component[] };

const read = (f: string) => readFileSync(new URL(`./${f}`, import.meta.url), "utf8");
const manifest = JSON.parse(read("manifest.json")) as Manifest;
const tokens = JSON.parse(read("tokens.json")) as Record<string, unknown>;

const setup = `# Set up ${manifest.name}

\`\`\`sh
bun add ${manifest.name}
bun add three @react-three/fiber@9   # only for ${manifest.name}/three
\`\`\`

\`\`\`tsx
import "${manifest.name}/fonts.css";
import "${manifest.name}/styles.css";
import { AviratRoot, AgentInspector } from "${manifest.name}";

export function App() {
  return (
    <AviratRoot theme="washi" mode="system" storageKey="color-mode">
      <AgentInspector />  {/* read-only agent view + window.__avirat for tests */}
      {/* your app */}
    </AviratRoot>
  );
}
\`\`\`
`;

const guides: Record<string, string> = { setup, theming, "agent-testing": agentTesting, responsive, effects, tables };

const tools = [
  {
    name: "list_components",
    description: `Lists ${manifest.name} components with a one-line description, optionally for one category.`,
    inputSchema: { type: "object", properties: { category: { type: "string", enum: [...new Set(manifest.components.map((c) => c.category))] } } },
  },
  {
    name: "get_component",
    description: "Full details for one component: import line, props with types, data-av selector, roles, keyboard support and how to test it.",
    inputSchema: { type: "object", required: ["name"], properties: { name: { type: "string", description: "Component name, e.g. Dialog" } } },
  },
  {
    name: "search_components",
    description: "Finds components whose name, description or props match a word, e.g. 'date', 'upload', 'menu'.",
    inputSchema: { type: "object", required: ["query"], properties: { query: { type: "string" } } },
  },
  {
    name: "get_guide",
    description: "Returns a guide: setup, theming (light/dark, createTheme, token overrides), agent-testing (Playwright, selectors, window.__avirat) or responsive.",
    inputSchema: { type: "object", required: ["topic"], properties: { topic: { type: "string", enum: Object.keys(guides) } } },
  },
  {
    name: "get_tokens",
    description: "Returns the design tokens (colours for each theme and mode, spacing, radius, shadows, fonts, breakpoints) as JSON.",
    inputSchema: { type: "object", properties: {} },
  },
].map((t) => ({ ...t, annotations: { readOnlyHint: true, openWorldHint: false } }));

function call(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case "list_components": {
      const list = manifest.components.filter((c) => !args.category || c.category === args.category);
      return list.map((c) => `${c.name} (${c.category})${c.description ? ` — ${c.description.split("\n")[0]}` : ""}`).join("\n");
    }
    case "get_component": {
      const q = String(args.name ?? "").toLowerCase();
      const c = manifest.components.find((x) => x.name.toLowerCase() === q);
      if (!c) throw new Error(`No component named "${args.name}". Try search_components.`);
      return JSON.stringify(c, null, 2);
    }
    case "search_components": {
      const q = String(args.query ?? "").toLowerCase().trim();
      if (!q) throw new Error("query is empty");
      const hits = manifest.components.filter(
        (c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || c.props.some((p) => p.name.toLowerCase().includes(q)) || c.dataAv.some((d) => d.includes(q)),
      );
      return hits.length ? hits.map((c) => `${c.name} (${c.category}): ${c.import}`).join("\n") : `Nothing matched "${args.query}".`;
    }
    case "get_guide": {
      const g = guides[String(args.topic)];
      if (!g) throw new Error(`Unknown topic. Use one of: ${Object.keys(guides).join(", ")}`);
      return g;
    }
    case "get_tokens":
      return JSON.stringify(tokens, null, 2);
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

type Req = { jsonrpc: "2.0"; id?: number | string; method: string; params?: Record<string, unknown> };
const send = (msg: unknown) => process.stdout.write(JSON.stringify(msg) + "\n");

function handle(req: Req) {
  const reply = (result: unknown) => req.id !== undefined && send({ jsonrpc: "2.0", id: req.id, result });
  const fail = (code: number, message: string) => req.id !== undefined && send({ jsonrpc: "2.0", id: req.id, error: { code, message } });
  switch (req.method) {
    case "initialize":
      return reply({
        protocolVersion: (req.params?.protocolVersion as string) ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "avirat-ui", version: manifest.version },
        instructions: `Use these tools to look up ${manifest.name} components before writing or testing UI with them. Prefer role + accessible name selectors, then data-testid (agentId), then [data-av].`,
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools });
    case "tools/call": {
      const name = String(req.params?.name ?? "");
      try {
        return reply({ content: [{ type: "text", text: call(name, (req.params?.arguments as Record<string, unknown>) ?? {}) }] });
      } catch (e) {
        return reply({ content: [{ type: "text", text: (e as Error).message }], isError: true });
      }
    }
    default:
      if (req.method.startsWith("notifications/")) return;
      return fail(-32601, `Method not found: ${req.method}`);
  }
}

createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  try {
    handle(JSON.parse(line) as Req);
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
});
