import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function getAllSourceFiles(dir: string): string[] {
  let results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(getAllSourceFiles(fullPath));
    } else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx"))) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Typography Scale & Design Token Integrity", () => {
  const srcDir = path.resolve(__dirname, "..");
  const tailwindConfigPath = path.resolve(__dirname, "../../tailwind.config.ts");
  const tailwindConfig = fs.readFileSync(tailwindConfigPath, "utf8");

  it("configures 2xs (10px) token in tailwind.config.ts", () => {
    expect(tailwindConfig).toContain('"2xs"');
    expect(tailwindConfig).toContain("0.625rem");
  });

  it("strictly bans fractional font sizes (8.5px, 9.5px, 10.5px, 11.5px) across all source files", () => {
    const files = getAllSourceFiles(srcDir);
    const fractionalRegex = /text-\[(?:\d+\.\d+)px\]/g;
    const violations: { file: string; match: string }[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(fractionalRegex);
      if (matches) {
        for (const match of matches) {
          violations.push({ file: path.relative(srcDir, file), match });
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("strictly bans arbitrary px font sizes in favor of design tokens", () => {
    const files = getAllSourceFiles(srcDir);
    const arbitraryPxRegex = /text-\[\d+(?:\.\d+)?px\]/g;
    const violations: { file: string; match: string }[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(arbitraryPxRegex);
      if (matches) {
        for (const match of matches) {
          violations.push({ file: path.relative(srcDir, file), match });
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("strictly bans 8px font sizes (text-3xs) across all source files (minimum is 10px / text-2xs)", () => {
    const files = getAllSourceFiles(srcDir).filter((f) => f !== __filename);
    const banned8pxRegex = /\btext-3xs\b|text-\[8px\]/g;
    const violations: { file: string; match: string }[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(banned8pxRegex);
      if (matches) {
        for (const match of matches) {
          violations.push({ file: path.relative(srcDir, file), match });
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("strictly bans uppercase class across all source files", () => {
    const files = getAllSourceFiles(srcDir).filter((f) => f !== __filename);
    const uppercaseRegex = /\buppercase\b/g;
    const violations: { file: string; match: string }[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(uppercaseRegex);
      if (matches) {
        for (const match of matches) {
          violations.push({ file: path.relative(srcDir, file), match });
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("strictly bans font-mono class across all source files in favor of unified font-sans & tabular-nums", () => {
    const files = getAllSourceFiles(srcDir).filter((f) => f !== __filename);
    const fontMonoRegex = /\bfont-mono\b/g;
    const violations: { file: string; match: string }[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(fontMonoRegex);
      if (matches) {
        for (const match of matches) {
          violations.push({ file: path.relative(srcDir, file), match });
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
