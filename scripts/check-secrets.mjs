import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const patterns = [
  { name: "AWS access key", regex: /AKIA[0-9A-Z]{16}/g },
  { name: "GitHub token", regex: /(?:ghp|gho|github_pat)_[A-Za-z0-9_]{20,}/g },
  { name: "OpenAI secret", regex: /sk-(?:proj-)?[A-Za-z0-9_-]{24,}/g },
  { name: "OpenRouter secret", regex: /sk-or-v1-[A-Za-z0-9_-]{20,}/g },
  { name: "Stripe live secret", regex: /sk_live_[A-Za-z0-9]{20,}/g },
  { name: "Slack token", regex: /xox[baprs]-[A-Za-z0-9-]{20,}/g },
  { name: "Private key", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g }
];

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
const findings = [];

for (const file of files) {
  let content;
  try {
    content = readFileSync(file, "utf8");
  } catch {
    continue;
  }

  for (const pattern of patterns) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(content)) findings.push(`${pattern.name}: ${file}`);
  }
}

if (findings.length) {
  console.error(`Credential patterns found:\n${[...new Set(findings)].join("\n")}`);
  process.exit(1);
}

console.log(`Secret scan passed across ${files.length} tracked files.`);
