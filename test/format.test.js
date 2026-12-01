const test = require("node:test");
const assert = require("node:assert");

const { template, shouldUseColor } = require("../src/format");

const pkg = {
  date: new Date("2016-07-25T10:00:00.000Z"),
  name: "pokemon-picker",
  version: "1.2.10",
  hasTypes: true,
  isCLI: true,
  dependencies: { commander: "^2.0.0" },
};

const ANSI = /\x1b\[/;

test("colors are used only on a terminal", () => {
  assert.equal(shouldUseColor({ isTTY: true }, {}), true);
  assert.equal(shouldUseColor({ isTTY: false }, {}), false);
  assert.equal(shouldUseColor({}, {}), false);
});

test("NO_COLOR turns colors off even on a terminal", () => {
  assert.equal(shouldUseColor({ isTTY: true }, { NO_COLOR: "1" }), false);
  // An empty NO_COLOR is "unset", as the no-color.org convention says.
  assert.equal(shouldUseColor({ isTTY: true }, { NO_COLOR: "" }), true);
});

test("a line without colors has no escape codes and keeps the markers", () => {
  const line = template(pkg, { color: false });

  assert.doesNotMatch(line, ANSI);
  assert.equal(
    line,
    "- 2016-07-25 pokemon-picker v1.2.10 [TS] [CLI] (deps: commander)",
  );
});

test("a colored line keeps the escape codes", () => {
  assert.match(template(pkg, { color: true }), ANSI);
});
