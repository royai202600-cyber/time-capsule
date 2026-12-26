import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import appName from "./appName.json";

const read = (path: string) => readFileSync(join(__dirname, "..", path), "utf8");

// These can't read appName.json. scripts/rename-app.py changes them all together.
describe("the app's name", () => {
  it.each(["app.json", "public/index.html", "public/privacy/index.html", "public/terms/index.html", "public/support/index.html", "../supabase/templates/code.html"])("is the same in %s", (path) => {
    expect(read(path)).toContain(appName.zh);
    expect(read(path)).toContain(appName.en);
  });
});
