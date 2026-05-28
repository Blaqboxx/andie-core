import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const srcRoot = path.join(repoRoot, "src");

const forbiddenPatterns = [
  { pattern: /\bchild_process\b/, reason: "direct process execution" },
  { pattern: /\bspawn\s*\(/, reason: "subprocess spawn" },
  { pattern: /\bexec\s*\(/, reason: "subprocess exec" },
  { pattern: /\bdocker\b/i, reason: "direct docker execution cues" },
  { pattern: /\bkubectl\b/i, reason: "direct kubernetes execution cues" },
  { pattern: /\bsystemctl\b/i, reason: "direct systemd execution cues" },
  { pattern: /\bredis-cli\b/i, reason: "direct redis cli execution cues" },
  { pattern: /\bssh\b/i, reason: "direct ssh execution cues" }
];

const allowedExtensions = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);

function collectFiles(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const out = [];
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (!allowedExtensions.has(path.extname(entry.name))) {
        continue;
      }
      out.push(full);
    }
  }
  return out;
}

const files = collectFiles(srcRoot);
const violations = [];

for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.includes("architecture-allow:")) {
      continue;
    }

    for (const item of forbiddenPatterns) {
      if (item.pattern.test(line)) {
        violations.push({
          file: path.relative(repoRoot, file),
          line: index + 1,
          reason: item.reason,
          text: line.trim()
        });
      }
    }
  }
}

if (violations.length > 0) {
  console.error("ANDIE core architecture boundary violations detected:");
  for (const issue of violations) {
    console.error(`- ${issue.file}:${issue.line} [${issue.reason}] ${issue.text}`);
  }
  process.exit(1);
}

console.log("ANDIE core boundary validation passed: no direct infrastructure execution cues found in src/.");
