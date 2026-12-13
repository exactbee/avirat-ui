// Builds dist/manifest.json and dist/llms.txt: a machine-readable list of every component,
// with its import path, props (from the TypeScript types), data-av values, roles and
// keyboard/testing notes. AI agents and the MCP server (dist/mcp.js) read these.
import ts from "typescript";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { notes, summaries } from "./manifest-notes";
import tokens from "../src/tokens/tokens";

const root = join(import.meta.dir, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { name: string; version: string };

const entries: Array<{ file: string; importPath: string }> = [
  { file: "src/index.ts", importPath: pkg.name },
  { file: "src/three/index.tsx", importPath: `${pkg.name}/three` },
  { file: "src/table/index.tsx", importPath: `${pkg.name}/table` },
];
const categoryByFile: Record<string, string> = {
  "src/components/actions.tsx": "actions",
  "src/components/display.tsx": "display",
  "src/components/forms.tsx": "forms",
  "src/components/disclosure.tsx": "disclosure",
  "src/components/overlays.tsx": "overlays",
  "src/components/navigation.tsx": "layout",
  "src/components/data.tsx": "data",
  "src/components/pickers.tsx": "pickers",
  "src/components/tilt.tsx": "3d",
  "src/three/index.tsx": "3d",
  "src/agent/index.tsx": "agent",
  "src/agent/playground.tsx": "agent",
  "src/components/paper.tsx": "paper",
  "src/components/motion.tsx": "motion",
  "src/table/index.tsx": "data",
};

const program = ts.createProgram(
  entries.map((e) => join(root, e.file)),
  { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, skipLibCheck: true },
);
const checker = program.getTypeChecker();

type Prop = { name: string; type: string; required: boolean; description?: string };
type Component = {
  name: string;
  import: string;
  category: string;
  description: string;
  dataAv: string[];
  roles: string[];
  elements: string[];
  props: Prop[];
  keyboard?: string;
  testing?: string;
  agent?: string;
  source: string;
};

const short = (t: string) => t.replace(/import\("[^"]+"\)\./g, "").replace(/\s+/g, " ").slice(0, 160);
// Props every DOM-backed component inherits; listing them adds noise.
// Props inherited from React's DOM types (onClick, aria-*, title...) are left out, except a few that matter.
const keepFromReact = new Set(["children", "className", "style", "id", "disabled", "name", "value", "defaultValue", "placeholder", "type", "href", "required", "title"]);
const fromReact = (p: ts.Symbol) => (p.declarations ?? []).every((d) => /node_modules[\\/]@types[\\/]react/.test(d.getSourceFile().fileName));

function propsOf(decl: ts.SignatureDeclaration): Prop[] {
  const sig = checker.getSignatureFromDeclaration(decl);
  const param = sig?.getParameters()[0];
  if (!param) return [];
  const type = checker.getTypeOfSymbolAtLocation(param, decl);
  return checker
    .getPropertiesOfType(type)
    .filter((p) => !fromReact(p) || keepFromReact.has(p.name))
    .map((p) => {
      const t = checker.getTypeOfSymbolAtLocation(p, decl);
      const doc = ts.displayPartsToString(p.getDocumentationComment(checker)).trim();
      return { name: p.name, type: short(checker.typeToString(t, undefined, ts.TypeFormatFlags.NoTruncation)), required: !(p.flags & ts.SymbolFlags.Optional), ...(doc ? { description: doc } : {}) };
    })
    .slice(0, 40);
}

const seen = new Set<string>();
const components: Component[] = [];
for (const entry of entries) {
  const sf = program.getSourceFile(join(root, entry.file))!;
  const moduleSym = checker.getSymbolAtLocation(sf)!;
  for (const exp of checker.getExportsOfModule(moduleSym)) {
    if (!/^[A-Z]/.test(exp.name) || seen.has(exp.name)) continue;
    const sym = exp.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exp) : exp;
    const decl = sym.declarations?.[0];
    if (!decl || !ts.isFunctionDeclaration(decl) || !decl.body) continue;
    const file = relative(root, decl.getSourceFile().fileName).split(/[\\/]/).join("/");
    const category = categoryByFile[file];
    if (!category) continue;
    const body = decl.getText();
    if (!/<[A-Za-z]/.test(body)) continue; // not a component
    seen.add(exp.name);
    const fromCalls = [...body.matchAll(/agentAttrs\(([^,]+),/g)].flatMap((m) => [...m[1]!.matchAll(/"([a-z0-9-]+)"/g)].map((x) => x[1]!));
    const dataAv = [...new Set([...fromCalls, ...[...body.matchAll(/data-av="([a-z0-9-]+)"/g)].map((m) => m[1]!)])];
    const roles = [...new Set([...body.matchAll(/role="([a-z]+)"/g)].map((m) => m[1]!))];
    const elements = [...new Set([...body.matchAll(/<(button|input|select|textarea|dialog|details|nav|table|form|a|fieldset|figure|header|footer|section|ol|ul)\b/g)].map((m) => m[1]!))];
    const n = notes[exp.name];
    components.push({
      name: exp.name,
      import: `import { ${exp.name} } from "${entry.importPath}";`,
      category,
      description: ts.displayPartsToString(sym.getDocumentationComment(checker)).trim() || summaries[exp.name] || "",
      dataAv,
      roles,
      elements,
      props: propsOf(decl),
      ...(n?.keyboard ? { keyboard: n.keyboard } : {}),
      ...(n?.test ? { testing: n.test } : {}),
      ...(n?.agent ? { agent: n.agent } : {}),
      source: file,
    });
  }
}
components.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

const manifest = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  name: pkg.name,
  version: pkg.version,
  description: "Avirat Labs design system for React. Read this to find components, their props, roles, keyboard support and stable test selectors.",
  conventions: {
    selectors: {
      "data-av": "What the element is. Stable across versions. Example: [data-av=\"dialog\"].",
      "data-testid": "The agentId you passed. Works with Playwright getByTestId and Testing Library.",
      "data-agent-id": "Same value as data-testid, for agents.",
      "data-agent-description": "Plain-language purpose, from the agentDescription prop.",
      "data-state": "open | closed | checked | unchecked | indeterminate | loading | active | selected | the current value",
    },
    order: "Find elements by role and accessible name first, then by test id, then by data-av.",
    bridge: "With <AgentInspector /> mounted, window.__avirat.describe() returns every labelled element with role, name, state and value.",
    webmcp: "Forms with toolName become WebMCP tools. AgentInspector registers list-ui-elements (read-only).",
    modes: "[data-av=\"root\"] carries data-theme, data-mode (light | dark | system), data-resolved-mode and data-motion (system | reduce).",
    motion: "Set AviratRoot motion=\"reduce\" (or data-motion=\"reduce\" on <html>) to turn every animation off, for stable screenshots.",
    breakpoints: tokens.breakpoints,
  },
  entryPoints: {
    [pkg.name]: "All components, hooks, tokens and createTheme.",
    [`${pkg.name}/three`]: "3D views (needs three and @react-three/fiber).",
    [`${pkg.name}/table`]: "DataGrid on TanStack Table: sort, filter, pages or virtual scroll, column tools, grouping, editing, CSV (needs @tanstack/react-table and @tanstack/react-virtual).",
    [`${pkg.name}/agent`]: "AgentInspector, useAgentTool, describeUI, exposeAgentBridge.",
    [`${pkg.name}/testing`]: "Playwright helpers: av(page), checkLayout, viewports, setColorMode.",
    [`${pkg.name}/styles.css`]: "All CSS. Import once.",
    [`${pkg.name}/manifest.json`]: "This file.",
  },
  themes: tokens.themes,
  modes: tokens.modes,
  components,
};

const out = join(root, "dist");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2));

// llms.txt: the same, as compact Markdown for language models.
const md: string[] = [
  `# ${pkg.name}`,
  "",
  `> ${manifest.description}`,
  "",
  "## Conventions",
  ...Object.entries(manifest.conventions.selectors).map(([k, v]) => `- \`${k}\`: ${v}`),
  `- ${manifest.conventions.order}`,
  `- ${manifest.conventions.bridge}`,
  `- ${manifest.conventions.modes}`,
  "",
  "## Setup",
  "```tsx",
  `import "${pkg.name}/fonts.css";`,
  `import "${pkg.name}/styles.css";`,
  `import { AviratRoot } from "${pkg.name}";`,
  `<AviratRoot theme="washi" mode="system">{app}</AviratRoot>`,
  "```",
  "",
  "## Components",
];
let cat = "";
for (const c of components) {
  if (c.category !== cat) md.push("", `### ${(cat = c.category)}`);
  const req = c.props.filter((p) => p.required).map((p) => p.name);
  md.push(
    `- **${c.name}**${c.description ? `: ${c.description.split("\n")[0]}` : ""}` +
      (c.dataAv.length ? ` data-av=${c.dataAv.map((d) => `"${d}"`).join("/")}.` : "") +
      (req.length ? ` Required: ${req.join(", ")}.` : "") +
      (c.keyboard ? ` Keys: ${c.keyboard}` : "") +
      (c.testing ? ` Test: ${c.testing}` : ""),
  );
}
writeFileSync(join(out, "llms.txt"), md.join("\n") + "\n");
console.log(`manifest: ${components.length} components → dist/manifest.json, dist/llms.txt`);
