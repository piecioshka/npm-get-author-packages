const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const { version } = require("../package.json");

const CLI = path.join(__dirname, "..", "bin", "cli.js");

function cli(args) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf-8" });
}

test("--version and -v print the version and exit with 0", () => {
  for (const flag of ["--version", "-v"]) {
    const result = cli([flag]);

    assert.equal(result.status, 0, `for ${flag}`);
    assert.equal(result.stdout.trim(), version);
  }
});

test("the usage printed into a pipe has no escape codes", () => {
  const result = cli([]);

  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stdout + result.stderr, /\x1b\[/);
});
