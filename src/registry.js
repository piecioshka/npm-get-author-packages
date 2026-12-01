"use strict";

const { readCache, writeCache } = require("./cache");

const REGISTRY_URL = "https://registry.npmjs.org";

// The search endpoint caps a single page at 250 objects.
const PAGE_SIZE = 250;

/**
 * GETs a JSON document, served from the disk cache when allowed.
 * @param {string} url
 * @param {boolean} useCache
 * @returns {Promise<any>}
 */
async function makeRequest(url, useCache = true) {
  if (useCache) {
    const cached = readCache(url);
    if (cached !== null) {
      return cached;
    }
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP Error: ${response.status}`);
  }

  const body = await response.json();

  // A fresh response refreshes the cache even under --no-cache: the flag is
  // about not trusting what is stored, not about refusing to store.
  writeCache(url, body);

  return body;
}

/**
 * Yields every package the user maintains, paginating the search endpoint.
 * @param {string} username
 * @param {boolean} useCache
 */
async function* fetchUserPackages(username, useCache = true) {
  let from = 0;

  while (true) {
    const searchUrl =
      `${REGISTRY_URL}/-/v1/search` +
      `?text=maintainer:${username}&from=${from}&size=${PAGE_SIZE}`;
    let data = {
      objects: [],
      total: 0,
      time: new Date().toISOString(),
    };

    try {
      data = await makeRequest(searchUrl, useCache);
    } catch (error) {
      throw new Error(error.message);
    }

    const { objects: packages, total } = data;

    for (const pkg of packages) {
      yield pkg;
    }

    const done = total <= from + PAGE_SIZE;

    if (!done) {
      console.log(`Fetched ${Math.min(total, from + PAGE_SIZE)} packages...`);
      from += PAGE_SIZE;
    } else {
      break;
    }
  }
}

// How many packument requests may be in flight at once. Sequential requests
// made a 50-package author take seconds; unbounded ones hammer the registry.
const CONCURRENCY = 8;

/**
 * Maps items through an async function with at most `limit` calls running at
 * once. The result keeps the order of `items`, not the order of completion.
 * @template T, R
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T) => Promise<R>} mapper
 * @returns {Promise<R[]>}
 */
async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let next = 0;

  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await mapper(items[index]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);

  return results;
}

/**
 * A package is a CLI when its manifest declares an executable. The `bin`
 * field is either a path (the binary takes the package name) or a map of
 * binary names to paths.
 * @param {{ bin?: unknown }} manifest
 * @returns {boolean}
 */
function hasBin(manifest) {
  const { bin } = manifest;

  if (typeof bin === "string") {
    return bin.trim() !== "";
  }

  return bin !== null && typeof bin === "object" && Object.keys(bin).length > 0;
}

/**
 * Looks for a `types` condition anywhere in an `exports` value - conditions
 * nest (`{ ".": { import: { types } } }`) and fallbacks come as arrays.
 * @param {unknown} exportsField
 * @returns {boolean}
 */
function exportsHaveTypes(exportsField) {
  if (Array.isArray(exportsField)) {
    return exportsField.some(exportsHaveTypes);
  }

  if (exportsField === null || typeof exportsField !== "object") {
    return false;
  }

  return Object.entries(exportsField).some(
    ([key, value]) =>
      (key === "types" && typeof value === "string") || exportsHaveTypes(value),
  );
}

/**
 * A package ships TypeScript declarations when it points to them with
 * `types`, its alias `typings`, or a `types` condition in `exports`.
 * @param {{ types?: unknown, typings?: unknown, exports?: unknown }} manifest
 * @returns {boolean}
 */
function hasTypeDefinitions(manifest) {
  return Boolean(
    manifest.types || manifest.typings || exportsHaveTypes(manifest.exports),
  );
}

/**
 * The registry records the first publish as `time.created`. Older documents
 * without it fall back to the earliest timestamp listed.
 * @param {{ time?: Record<string, string> }} packageData
 * @returns {Date}
 */
function getCreationDate(packageData) {
  const time = packageData.time ?? {};

  if (time.created) {
    return new Date(time.created);
  }

  const stamps = Object.values(time)
    .map((value) => new Date(value))
    .filter((date) => !Number.isNaN(date.getTime()));

  return new Date(Math.min(...stamps.map((date) => date.getTime())));
}

/**
 * @param {string} username
 * @param {{ withDependencies?: boolean, useCache?: boolean }} options
 * @returns {Promise<object[]>}
 */
async function getUserPackages(username, options = {}) {
  const { withDependencies = false, useCache = true } = options;
  const summaries = [];

  for await (const pkg of fetchUserPackages(username, useCache)) {
    summaries.push(pkg.package);
  }

  return mapWithConcurrency(summaries, CONCURRENCY, async (summary) => {
    const packageName = summary.name;
    const packageData = await makeRequest(
      `${REGISTRY_URL}/${packageName}`,
      useCache,
    );

    const latestVersion = packageData["dist-tags"]?.latest;
    const latest = packageData.versions?.[latestVersion] ?? {};

    const packageInfo = {
      date: getCreationDate(packageData),
      name: packageName,
      version: summary.version,
      hasTypes: hasTypeDefinitions(latest),
      isCLI: hasBin(latest),
    };

    if (withDependencies) {
      packageInfo.dependencies = latest.dependencies || {};
    }

    return packageInfo;
  });
}

module.exports = {
  getUserPackages,
  fetchUserPackages,
  makeRequest,
  mapWithConcurrency,
  hasBin,
  hasTypeDefinitions,
  getCreationDate,
};
