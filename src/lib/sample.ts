// Fixture repo for the public sample report and the unit tests. Fictional.
// The AWS key is AWS's own documented example value, split so scanners of
// this repo don't flag it.

import { buildReport } from "./scanner/assemble";
import { parseManifests } from "./scanner/deps";
import type { DependencyIntel, RepoSnapshot } from "./scanner/types";
import type { StoredScan } from "./scan-service";
import { decide, valueRange } from "./verdict";

const EXAMPLE_AWS_KEY = "AKIA" + "IOSFODNN7EXAMPLE";

export const SAMPLE_NOW = new Date("2026-11-28T12:00:00Z");

export function sampleSnapshot(): RepoSnapshot {
  const files: Record<string, string> = {
    "README.md": `# ghost-invoice

Ghost Invoice turns time entries from a CSV export into PDF invoices and emails them to clients.
I built it for my freelance work in 2022 and used it for about a year.

## Features

- Import time entries from Toggl or Harvest CSV exports
- Per-client hourly rates and currencies
- PDF invoices with your logo
- Sends invoices by email through Amazon SES
- Tracks which invoices are paid

Screenshots are in the docs folder.
`,
    "package.json": JSON.stringify(
      {
        name: "ghost-invoice",
        version: "1.4.0",
        private: true,
        scripts: { dev: "next dev", build: "next build" },
        dependencies: { next: "12.3.1", react: "18.2.0", "react-dom": "18.2.0", "aws-sdk": "^2.1200.0", pdfkit: "^0.13.0", axios: "0.21.1" },
        devDependencies: { typescript: "4.8.4", eslint: "8.25.0" },
      },
      null,
      2,
    ),
    "src/lib/aws.ts": `import AWS from "aws-sdk";

// TODO move to env
AWS.config.update({
  region: "eu-west-1",
  accessKeyId: "${EXAMPLE_AWS_KEY}",
});

export const ses = new AWS.SES();
`,
    "src/lib/pdf.ts": `import PDFDocument from "pdfkit";\nexport function renderInvoice() {\n  return new PDFDocument();\n}\n`,
    "src/pages/index.tsx": `export default function Home() {\n  return <main>Ghost Invoice</main>;\n}\n`,
    "src/pages/api/send.ts": `import { ses } from "../../lib/aws";\nexport default async function handler() {\n  return ses;\n}\n`,
    "src/lib/csv.ts": `export function parseCsv(text: string) {\n  return text.split("\\n").map((l) => l.split(","));\n}\n`,
    "tsconfig.json": `{ "compilerOptions": { "strict": true } }\n`,
  };
  const tree = Object.entries(files).map(([path, content]) => ({ path, size: content.length }));
  tree.push({ path: "docs/screenshot-invoice.png", size: 184_000 }, { path: "public/logo.svg", size: 2_300 });
  return {
    meta: {
      owner: "sample-dev",
      name: "ghost-invoice",
      fullName: "sample-dev/ghost-invoice",
      ownerId: "0",
      description: "Turn time-tracking CSV exports into PDF invoices and email them to clients.",
      homepage: null,
      defaultBranch: "main",
      commitSha: "3f9c2a7d1e4b5c6a7f8e9d0c1b2a3f4e5d6c7b8a",
      pushedAt: "2024-03-02T10:00:00Z",
      createdAt: "2022-01-15T10:00:00Z",
      stars: 46,
      forks: 9,
      openIssues: 3,
      archived: false,
      topics: ["invoicing", "freelance", "nextjs", "pdf"],
      languages: { TypeScript: 41_200, CSS: 3_100, JavaScript: 900 },
      recentCommits: 0,
    },
    tree,
    files,
    eligibleFiles: Object.keys(files).length + 1,
    sampled: false,
  };
}

export function sampleIntel(): DependencyIntel {
  return {
    latest: {
      "npm:next": "16.4.6",
      "npm:react": "19.3.1",
      "npm:react-dom": "19.3.1",
      "npm:aws-sdk": "2.1692.0",
      "npm:pdfkit": "0.17.2",
      "npm:axios": "1.13.2",
      "npm:typescript": "5.9.3",
      "npm:eslint": "9.39.1",
    },
    licenses: { "npm:next": "MIT", "npm:react": "MIT", "npm:axios": "MIT", "npm:pdfkit": "MIT" },
    vulns: { "npm:axios@0.21.1": ["GHSA-cph5-m8f7-6c5x", "GHSA-wf5p-g6vw-rhxx"] },
    registryChecked: true,
    osvChecked: true,
  };
}

export function sampleStoredScan(): StoredScan {
  const snapshot = sampleSnapshot();
  const report = buildReport(snapshot, parseManifests(snapshot.files), sampleIntel(), SAMPLE_NOW);
  const verdict = decide(report);
  return { report, verdict, range: valueRange(report, verdict) };
}
