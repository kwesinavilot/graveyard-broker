import { describe, expect, test } from "vitest";
import { dependencyFindings, parseManifests } from "./deps";
import { isEligible } from "./files";
import { identifyLicense, scanLicense } from "./license";
import { redactText, scanSecrets } from "./secrets";
import type { DependencyIntel } from "./types";

// Built at runtime so this file itself does not contain key-shaped strings.
const AWS = "AKIA" + "IOSFODNN7EXAMPLE";
const GH = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8";

describe("secrets pass (FR-04)", () => {
  test("finds known key formats with path, line and rule", () => {
    const f = scanSecrets({ "src/aws.ts": `const a = 1;\nconst key = "${AWS}";\n` }, []);
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ severity: "blocker", evidence: { path: "src/aws.ts", line: 2, rule: "aws-access-key-id" } });
  });

  test("never returns the secret value anywhere in a finding", () => {
    const f = scanSecrets({ "config.js": `token: "${GH}"`, "k.pem": "-----BEGIN RSA PRIVATE KEY-----" }, []);
    expect(f.length).toBe(2);
    const serialised = JSON.stringify(f);
    expect(serialised).not.toContain(GH);
    expect(serialised).not.toContain(GH.slice(4, 20));
  });

  test("every secret fix says to rotate the key", () => {
    const [f] = scanSecrets({ "a.ts": `x = "${AWS}"` }, []);
    expect(f.fix).toMatch(/Rotate this key/);
    expect(f.fix).toMatch(/history does not make it safe/);
  });

  test("example and test paths are downgraded one level", () => {
    const [f] = scanSecrets({ "examples/demo.ts": `x = "${AWS}"` }, []);
    expect(f.severity).toBe("high");
  });

  test("entropy check flags random-looking assignments but not placeholders", () => {
    const hit = scanSecrets({ "app.py": `API_KEY = "q8Zt3LmP0vXa9RkW2sJd7Hn4"` }, []);
    expect(hit[0]?.evidence.rule).toBe("high-entropy-assignment");
    const miss = scanSecrets({ "app.py": `API_KEY = "your-api-key-here-please"\nSECRET = "process.env.SECRET_VALUE"` }, []);
    expect(miss).toHaveLength(0);
  });

  test("committed .env files are reported", () => {
    const f = scanSecrets({}, [{ path: ".env" }, { path: ".env.example" }]);
    expect(f.map((x) => x.evidence.rule)).toEqual(["committed-env-file"]);
  });

  test("redactText removes secret lines before model input (NFR-02)", () => {
    const out = redactText(`# App\nuse key ${AWS} to start\nnormal line`);
    expect(out).not.toContain(AWS);
    expect(out).toContain("normal line");
  });
});

describe("license pass (FR-05)", () => {
  test("identifies common licenses", () => {
    expect(identifyLicense("MIT License\n\nPermission is hereby granted, free of charge, to any person")).toBe("MIT");
    expect(identifyLicense("Apache License\nVersion 2.0, January 2004")).toBe("Apache-2.0");
    expect(identifyLicense("GNU AFFERO GENERAL PUBLIC LICENSE Version 3")).toBe("AGPL-3.0");
  });

  test("missing license is a high finding", () => {
    const { findings } = scanLicense({ "README.md": "# x" });
    expect(findings[0]).toMatchObject({ severity: "high", evidence: { rule: "missing-license" } });
  });

  test("conflicting declarations are flagged", () => {
    const { findings } = scanLicense({
      LICENSE: "Permission is hereby granted, free of charge, to any person",
      "package.json": JSON.stringify({ license: "Apache-2.0" }),
    });
    expect(findings.map((f) => f.evidence.rule)).toContain("conflicting-license-declarations");
  });

  test("copyleft license notes the resale limit", () => {
    const { findings } = scanLicense({ LICENSE: "GNU GENERAL PUBLIC LICENSE Version 3, 29 June 2007" });
    expect(findings.map((f) => f.evidence.rule)).toContain("copyleft-license");
  });
});

describe("dependency pass (FR-06)", () => {
  const files = {
    "package.json": JSON.stringify({ dependencies: { express: "^4.17.1", local: "file:../x" }, devDependencies: { jest: "26.0.0" } }, null, 2),
    "requirements.txt": "django==3.2.0\nrequests>=2.0  # http\n-e git+https://x\n",
    "go.mod": "module x\n\nrequire (\n\tgithub.com/gin-gonic/gin v1.7.0\n)\n",
    "Cargo.toml": '[package]\nname="x"\n\n[dependencies]\nserde = "1.0"\ntokio = { version = "0.2", features = ["full"] }\n',
    "composer.json": JSON.stringify({ require: { php: ">=8", "monolog/monolog": "^2.0" } }),
    Gemfile: "source 'https://rubygems.org'\ngem 'rails', '~> 6.1.0'\n",
  };

  test("parses pyproject.toml (PEP 621 and Poetry)", () => {
    const { dependencies } = parseManifests({
      "pyproject.toml": `[project]
name = "x"
dependencies = [
    "asgiref>=3.8.1",
    "sqlparse>=0.3.1",  # comment
]

[project.optional-dependencies]
argon2 = ["argon2-cffi>=19.1.0"]
`,
      "svc/pyproject.toml": `[tool.poetry.dependencies]
python = "^3.11"
fastapi = "^0.110.0"
httpx = { version = "0.27.0", extras = ["http2"] }

[tool.poetry.group.dev.dependencies]
pytest = "^8.0"
`,
    });
    const byName = Object.fromEntries(dependencies.map((d) => [d.name, d]));
    expect(byName.asgiref).toMatchObject({ version: "3.8.1", dev: false, line: 4 });
    expect(byName.sqlparse).toMatchObject({ version: "0.3.1", line: 5 });
    expect(byName["argon2-cffi"].dev).toBe(true);
    expect(byName.fastapi).toMatchObject({ manifest: "svc/pyproject.toml", version: "0.110.0", dev: false });
    expect(byName.httpx.version).toBe("0.27.0");
    expect(byName.pytest.dev).toBe(true);
    expect(byName.python).toBeUndefined();
  });

  test("parses every supported manifest with line numbers", () => {
    const { dependencies, manifests } = parseManifests(files);
    expect(manifests).toHaveLength(6);
    const byName = Object.fromEntries(dependencies.map((d) => [d.name, d]));
    expect(byName.express).toMatchObject({ ecosystem: "npm", version: "4.17.1", dev: false, line: 3 });
    expect(byName.local).toBeUndefined();
    expect(byName.jest.dev).toBe(true);
    expect(byName.django).toMatchObject({ ecosystem: "PyPI", version: "3.2.0", line: 1 });
    expect(byName["github.com/gin-gonic/gin"]).toMatchObject({ ecosystem: "Go", version: "1.7.0" });
    expect(byName.tokio).toMatchObject({ ecosystem: "crates.io", version: "0.2.0" });
    expect(byName["monolog/monolog"].ecosystem).toBe("Packagist");
    expect(byName.php).toBeUndefined();
    expect(byName.rails).toMatchObject({ ecosystem: "RubyGems", version: "6.1.0" });
  });

  test("reports vulnerable and outdated packages with manifest evidence", () => {
    const { dependencies } = parseManifests(files);
    const intel: DependencyIntel = {
      latest: { "npm:express": "5.1.0", "PyPI:django": "5.2.0" },
      licenses: {},
      vulns: { "npm:express@4.17.1": ["GHSA-test-0001"] },
      registryChecked: true,
      osvChecked: true,
    };
    const { findings, vulnerable, outdated } = dependencyFindings(dependencies, intel, "MIT");
    expect(vulnerable).toBe(1);
    expect(outdated).toBe(2);
    expect(findings[0]).toMatchObject({ severity: "high", evidence: { path: "package.json", rule: "osv-vulnerability" } });
    expect(findings.find((f) => f.title.startsWith("django"))?.severity).toBe("medium");
  });

  test("strong-copyleft runtime dependency conflicts with a permissive repo", () => {
    const { dependencies } = parseManifests({ "package.json": JSON.stringify({ dependencies: { gplthing: "1.0.0" } }) });
    const { findings } = dependencyFindings(dependencies, { latest: {}, licenses: { "npm:gplthing": "GPL-3.0" }, vulns: {}, registryChecked: true, osvChecked: true }, "MIT");
    expect(findings[0]).toMatchObject({ category: "license", evidence: { rule: "dependency-license-conflict" } });
  });
});

describe("file selection (FR-02)", () => {
  test("skips vendored, binary, lock and oversized files", () => {
    expect(isEligible("src/index.ts", 1000)).toBe(true);
    expect(isEligible("node_modules/x/index.js", 10)).toBe(false);
    expect(isEligible("logo.png", 10)).toBe(false);
    expect(isEligible("package-lock.json", 10)).toBe(false);
    expect(isEligible("big.ts", 10_000_000)).toBe(false);
  });
});
