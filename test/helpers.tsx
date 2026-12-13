import axe from "axe-core";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { AviratRoot } from "../src";

export function renderAv(ui: ReactElement) {
  return render(<AviratRoot applyToDocument={false}>{ui}</AviratRoot>);
}

/** Runs axe (WCAG 2.2 A/AA rules that work without layout) and returns violations. */
export async function axeViolations(container: Element) {
  const res = await axe.run(container, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
    rules: {
      // Needs real layout and paint, which happy-dom doesn't do. Contrast is checked separately.
      "color-contrast": { enabled: false },
      region: { enabled: false },
      "landmark-one-main": { enabled: false },
      "page-has-heading-one": { enabled: false },
    },
  });
  if (process.env.AXE_DEBUG) console.log(JSON.stringify(res.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => [n.target.join(" "), n.failureSummary]) })), null, 1));
  return res.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}
