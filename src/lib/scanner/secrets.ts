// FR-04 secrets pass. Pattern rules for well-known key formats plus an entropy
// check on assignment values. Only path, line and rule name leave this module:
// matched values are tested and dropped inside the loop, never returned.

import type { Finding, Severity } from "./types";

interface Rule {
  id: string;
  label: string;
  pattern: RegExp;
  /** Severity when found in normal code. Example/test paths drop one level. */
  severity: Severity;
}

// Known formats. These look live, so they are Blockers.
const RULES: Rule[] = [
  { id: "aws-access-key-id", label: "AWS access key ID", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, severity: "blocker" },
  {
    id: "aws-secret-access-key",
    label: "AWS secret access key",
    pattern: /aws_?secret_?access_?key["'\s]*[:=]\s*["']?[A-Za-z0-9/+=]{40}\b/i,
    severity: "blocker",
  },
  { id: "github-token", label: "GitHub token", pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{60,255})\b/, severity: "blocker" },
  { id: "gitlab-token", label: "GitLab token", pattern: /\bglpat-[A-Za-z0-9_-]{20,}\b/, severity: "blocker" },
  { id: "slack-token", label: "Slack token", pattern: /\bxox[abposr]-[A-Za-z0-9-]{10,}\b/, severity: "blocker" },
  { id: "slack-webhook", label: "Slack webhook URL", pattern: /https:\/\/hooks\.slack\.com\/services\/T[A-Za-z0-9]+\/B[A-Za-z0-9]+\/[A-Za-z0-9]+/, severity: "blocker" },
  { id: "stripe-live-key", label: "Stripe live secret key", pattern: /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b/, severity: "blocker" },
  { id: "stripe-test-key", label: "Stripe test secret key", pattern: /\b(?:sk|rk)_test_[0-9A-Za-z]{20,}\b/, severity: "high" },
  { id: "google-api-key", label: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/, severity: "blocker" },
  { id: "anthropic-api-key", label: "Anthropic API key", pattern: /\bsk-ant-[A-Za-z0-9_-]{30,}\b/, severity: "blocker" },
  { id: "openai-api-key", label: "OpenAI API key", pattern: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}T3BlbkFJ[A-Za-z0-9_-]{20,}\b|\bsk-proj-[A-Za-z0-9_-]{40,}\b/, severity: "blocker" },
  { id: "twilio-api-key", label: "Twilio API key", pattern: /\bSK[0-9a-f]{32}\b/, severity: "blocker" },
  { id: "sendgrid-api-key", label: "SendGrid API key", pattern: /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}\b/, severity: "blocker" },
  { id: "mailgun-api-key", label: "Mailgun API key", pattern: /\bkey-[0-9a-f]{32}\b/, severity: "high" },
  { id: "npm-token", label: "npm token", pattern: /\bnpm_[A-Za-z0-9]{36}\b/, severity: "blocker" },
  {
    id: "private-key",
    label: "Private key",
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/,
    severity: "blocker",
  },
  {
    id: "database-url-password",
    label: "Database URL with a password",
    pattern: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^\s:@/"']+:[^\s@/"']{6,}@[^\s"']+/,
    severity: "high",
  },
];

// Generic "secret-looking name = long random string".
const ASSIGNMENT =
  /(?:^|[^A-Za-z0-9_])([A-Za-z0-9_.-]*(?:api[_-]?key|secret|token|passw(?:or)?d|pwd|auth[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret)[A-Za-z0-9_.-]*)["']?\s*(?:[:=]|=>)\s*["'`]([^"'`\s]{16,})["'`]/i;

const PLACEHOLDER =
  /^(?:x+|\*+|\.+|<.*>|\{.*\}|\$\{.*\}|%.*%|your|change|replace|example|sample|dummy|test|fake|placeholder|todo|null|none|undefined|process\.env|os\.environ|env\(|getenv)/i;

const EXAMPLE_PATH = /(^|\/)(tests?|__tests__|spec|specs|fixtures?|examples?|samples?|docs?|mocks?|testdata)(\/|$)|\.(example|sample|template|dist)(\.|$)|(^|\/)README/i;

/** True when a line would trigger any secret rule. Used to redact model input. */
export function lineLooksSecret(line: string): boolean {
  if (RULES.some((r) => r.pattern.test(line))) return true;
  const m = ASSIGNMENT.exec(line);
  return Boolean(m && !PLACEHOLDER.test(m[2]) && shannonEntropy(m[2]) >= 3.5);
}

export function redactText(text: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => (lineLooksSecret(l) ? "[line redacted: possible secret]" : l))
    .join("\n");
}

export function shannonEntropy(s: string): number {
  const counts = new Map<string, number>();
  for (const ch of s) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let h = 0;
  for (const c of counts.values()) {
    const p = c / s.length;
    h -= p * Math.log2(p);
  }
  return h;
}

function downgrade(sev: Severity): Severity {
  return sev === "blocker" ? "high" : sev === "high" ? "medium" : "low";
}

const MAX_PER_FILE = 5;
const MAX_TOTAL = 40;

export function scanSecrets(files: Record<string, string>, tree: { path: string }[]): Finding[] {
  const findings: Finding[] = [];
  let n = 0;
  const add = (f: Omit<Finding, "id" | "category" | "effort" | "fix"> & { fix?: string }) => {
    findings.push({
      id: `sec-${++n}`,
      category: "secrets",
      effort: "small",
      fix:
        f.fix ??
        "Rotate this key with its provider now, then remove it from the code and load it from an environment variable. Removing it from git history does not make it safe again.",
      ...f,
    });
  };

  // Committed .env files are a finding even when no rule matches inside them.
  for (const { path } of tree) {
    const base = path.split("/").pop() ?? "";
    if (/^\.env(\.(local|production|prod|development|dev|staging))?$/.test(base)) {
      add({
        severity: "high",
        title: `Environment file committed: ${path}`,
        evidence: { path, line: null, rule: "committed-env-file" },
        fix: "Delete this file from the repo, add it to .gitignore, and rotate every value it contained. Commit a .env.example with empty values instead.",
      });
    }
  }

  for (const [path, content] of Object.entries(files)) {
    if (findings.length >= MAX_TOTAL) break;
    const isExample = EXAMPLE_PATH.test(path);
    const lines = content.split(/\r?\n/);
    let inFile = 0;
    for (let i = 0; i < lines.length && inFile < MAX_PER_FILE; i++) {
      const line = lines[i];
      if (line.length > 2000) continue; // minified or data lines
      let matched = false;
      for (const rule of RULES) {
        if (rule.pattern.test(line)) {
          add({
            severity: isExample ? downgrade(rule.severity) : rule.severity,
            title: `${rule.label} in ${path}`,
            evidence: { path, line: i + 1, rule: rule.id },
          });
          inFile++;
          matched = true;
          break;
        }
      }
      if (matched) continue;
      const m = ASSIGNMENT.exec(line);
      if (m) {
        const value = m[2];
        const looksReal =
          !PLACEHOLDER.test(value) && shannonEntropy(value) >= 3.5 && /[0-9]/.test(value) && /[A-Za-z]/.test(value);
        if (looksReal) {
          add({
            severity: isExample ? "low" : "high",
            title: `Possible hard-coded secret in ${path}`,
            evidence: { path, line: i + 1, rule: "high-entropy-assignment" },
            fix: "Check whether this value is a real credential. If it is, rotate it, then move it to an environment variable. If not, ignore this finding.",
          });
          inFile++;
        }
      }
    }
  }
  return findings;
}
