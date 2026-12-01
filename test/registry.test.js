const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { getUserPackages } = require("../src/registry");

/**
 * Builds a packument whose latest version carries the given manifest fields.
 * `modified` goes first on purpose: the creation date must come from
 * `time.created`, not from whichever key happens to be first.
 */
function packument(name, manifest = {}, created = "2020-01-02T00:00:00.000Z") {
  return {
    name,
    "dist-tags": { latest: "1.0.0" },
    time: {
      modified: "2025-06-07T00:00:00.000Z",
      created,
      "1.0.0": created,
    },
    versions: { "1.0.0": { name, version: "1.0.0", ...manifest } },
  };
}

/**
 * Replaces the global fetch with a fake registry for one test, so no test
 * talks to the network, and points the disk cache at a throwaway directory.
 * @param {import("node:test").TestContext} t
 * @param {{ search: object[], packuments: Record<string, object>, delay?: (name: string) => number }} registry
 */
function fakeRegistry(t, { search, packuments, delay = () => 0 }) {
  const stats = { inFlight: 0, maxInFlight: 0 };
  const originalFetch = global.fetch;
  const originalCache = process.env.XDG_CACHE_HOME;

  process.env.XDG_CACHE_HOME = fs.mkdtempSync(
    path.join(os.tmpdir(), "npm-get-author-packages-"),
  );

  global.fetch = async (url) => {
    const { pathname } = new URL(url);

    if (pathname === "/-/v1/search") {
      return Response.json({ total: search.length, objects: search });
    }

    const name = decodeURIComponent(pathname.slice(1));
    stats.inFlight += 1;
    stats.maxInFlight = Math.max(stats.maxInFlight, stats.inFlight);
    await new Promise((resolve) => setTimeout(resolve, delay(name)));
    stats.inFlight -= 1;

    return name in packuments
      ? Response.json(packuments[name])
      : new Response("not found", { status: 404 });
  };

  t.after(() => {
    global.fetch = originalFetch;
    if (originalCache === undefined) {
      delete process.env.XDG_CACHE_HOME;
    } else {
      process.env.XDG_CACHE_HOME = originalCache;
    }
  });

  return stats;
}

const hit = (name, extra = {}) => ({
  package: { name, version: "1.0.0", ...extra },
});

test("a package without keywords does not break the listing", async (t) => {
  fakeRegistry(t, {
    search: [hit("no-keywords"), hit("with-keywords", { keywords: ["x"] })],
    packuments: {
      "no-keywords": packument("no-keywords"),
      "with-keywords": packument("with-keywords"),
    },
  });

  const packages = await getUserPackages("someone", { useCache: false });

  assert.deepEqual(
    packages.map((pkg) => pkg.name),
    ["no-keywords", "with-keywords"],
  );
});

test("[CLI] comes from the bin field, as a string or an object", async (t) => {
  fakeRegistry(t, {
    search: [
      hit("bin-string"),
      hit("bin-object"),
      hit("cli-keyword-only", { keywords: ["cli"] }),
      hit("bin-empty-object"),
    ],
    packuments: {
      "bin-string": packument("bin-string", { bin: "cli.js" }),
      "bin-object": packument("bin-object", { bin: { tool: "bin/tool.js" } }),
      "cli-keyword-only": packument("cli-keyword-only"),
      "bin-empty-object": packument("bin-empty-object", { bin: {} }),
    },
  });

  const packages = await getUserPackages("someone", { useCache: false });
  const isCLI = Object.fromEntries(packages.map((p) => [p.name, p.isCLI]));

  assert.deepEqual(isCLI, {
    "bin-string": true,
    "bin-object": true,
    "cli-keyword-only": false,
    "bin-empty-object": false,
  });
});

test("[TS] comes from types, typings and exports conditions", async (t) => {
  const packuments = {
    types: packument("types", { types: "index.d.ts" }),
    typings: packument("typings", { typings: "index.d.ts" }),
    "exports-root": packument("exports-root", {
      exports: { types: "./index.d.ts", default: "./index.js" },
    }),
    "exports-nested": packument("exports-nested", {
      exports: {
        ".": {
          import: { types: "./index.d.mts", default: "./index.mjs" },
          require: "./index.cjs",
        },
        "./package.json": "./package.json",
      },
    }),
    "exports-array": packument("exports-array", {
      exports: { ".": [{ types: "./index.d.ts" }, "./index.js"] },
    }),
    "exports-without-types": packument("exports-without-types", {
      exports: { ".": { import: "./index.mjs", require: "./index.cjs" } },
    }),
    "exports-string": packument("exports-string", { exports: "./index.js" }),
    plain: packument("plain"),
  };

  fakeRegistry(t, {
    search: Object.keys(packuments).map((name) => hit(name)),
    packuments,
  });

  const packages = await getUserPackages("someone", { useCache: false });
  const hasTypes = Object.fromEntries(
    packages.map((p) => [p.name, p.hasTypes]),
  );

  assert.deepEqual(hasTypes, {
    types: true,
    typings: true,
    "exports-root": true,
    "exports-nested": true,
    "exports-array": true,
    "exports-without-types": false,
    "exports-string": false,
    plain: false,
  });
});

test("the creation date comes from time.created", async (t) => {
  fakeRegistry(t, {
    search: [hit("dated")],
    packuments: {
      dated: packument("dated", {}, "2016-07-25T10:00:00.000Z"),
    },
  });

  const [pkg] = await getUserPackages("someone", { useCache: false });

  assert.equal(pkg.date.toISOString(), "2016-07-25T10:00:00.000Z");
});

test("packuments are fetched in parallel, at most 8 at once, in order", async (t) => {
  const names = Array.from({ length: 20 }, (_, i) => `pkg-${i}`);
  const stats = fakeRegistry(t, {
    search: names.map((name) => hit(name)),
    packuments: Object.fromEntries(names.map((n) => [n, packument(n)])),
    // Later packages answer faster, so a naive collector would reorder them.
    delay: (name) => 40 - Number(name.split("-")[1]) * 2,
  });

  const packages = await getUserPackages("someone", { useCache: false });

  assert.deepEqual(
    packages.map((pkg) => pkg.name),
    names,
  );
  assert.equal(stats.maxInFlight, 8);
});

test("a failed packument request rejects the whole listing", async (t) => {
  fakeRegistry(t, {
    search: [hit("missing")],
    packuments: {},
  });

  await assert.rejects(
    getUserPackages("someone", { useCache: false }),
    /HTTP Error: 404/,
  );
});
