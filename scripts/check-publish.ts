// Runs before `npm publish` (prepublishOnly). Stops a release that isn't ready.
import { readFileSync } from "node:fs";

const problems: string[] = [];
const license = readFileSync("LICENSE", "utf8").replace(/\r\n/g, "\n");
if (!/^Copyright \(c\) \d{4} (?!COPYRIGHT HOLDER\b)\S.*$/m.test(license)) problems.push("LICENSE still says COPYRIGHT HOLDER: put the real name on its copyright line.");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
if (pkg.license !== "MIT") problems.push(`package.json license is ${pkg.license}, but LICENSE is MIT.`);
if (problems.length) {
  console.error("Not ready to publish:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("Ready to publish " + pkg.name + "@" + pkg.version);
