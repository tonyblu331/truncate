import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "truncate-"));
const pack = (dir) =>
  join(
    cwd,
    execFileSync("npm", ["pack", "--ignore-scripts", "--silent", "--pack-destination", cwd], {
      cwd: dir,
      encoding: "utf8",
    }).trim(),
  );
const run = (source) =>
  execFileSync(process.execPath, ["--input-type=module", "-e", source], { cwd, stdio: "inherit" });
try {
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ private: true, type: "module" }));
  const tarball = pack(process.cwd());
  const install = (...files) =>
    execFileSync(
      "npm",
      ["install", "--ignore-scripts", "--no-audit", "--no-fund", "--offline", ...files],
      { cwd, stdio: "inherit" },
    );
  install(tarball);
  const manifest = JSON.parse(
    readFileSync(join(cwd, "node_modules/@tonybonet/truncate/package.json"), "utf8"),
  );
  assert.deepEqual(manifest.dependencies ?? {}, {});
  assert.equal(manifest.peerDependenciesMeta["@chenglou/pretext"].optional, true);
  assert(!existsSync(join(cwd, "node_modules/@chenglou/pretext")));
  const source = `
    import {createFit, createCut, createWrap} from "@tonybonet/truncate";
    import {createFit as fit} from "@tonybonet/truncate/fit";
    import {createWrap as wrap} from "@tonybonet/truncate/wrap";
    const width = (s) => s.length;
    if (fit !== createFit || wrap !== createWrap) throw Error("Unexpected exports");
    if (createCut(width)("hello",3) !== "he…" || fit(width)("abc",2) !== "a…") throw Error("Cut failed");
    if (wrap(width,{lineHeight:10}).height("abc def",3)!==20) throw Error("Wrap failed");
  `;
  run(
    source +
      `
    import "@tonybonet/truncate/reveal";
    import assert from "node:assert/strict";
    await assert.rejects(import("@tonybonet/truncate/compat"),{code:"ERR_MODULE_NOT_FOUND",message:/@chenglou\\/pretext/});
  `,
  );
  writeFileSync(join(cwd, "consumer.ts"), source.replace("(s)", "(s: string)"));
  writeFileSync(
    join(cwd, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        types: [],
        lib: ["es2023"],
        target: "es2023",
        module: "nodenext",
        noEmit: true,
      },
    }),
  );
  execFileSync(resolve("node_modules/.bin/tsrs"), [], { cwd, stdio: "inherit" });
  install(tarball, pack(realpathSync("node_modules/@chenglou/pretext")));
  run(`import {createFit,truncateByWidth,createTruncator} from "@tonybonet/truncate/compat";
  if (![createFit,truncateByWidth,createTruncator].every(f=>typeof f==="function")) throw Error("Compatibility exports missing");`);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
