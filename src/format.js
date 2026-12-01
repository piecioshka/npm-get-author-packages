"use strict";

const STYLES = {
  date: "\x1b[38;2;255;113;91m",
  version: "\x1b[38;2;76;84;84m",
  red: "\x1b[38;2;234;68;87m",
  orange: "\x1b[38;2;255;205;76m",
  blue: "\x1b[38;2;33;150;243m",
  yellow: "\x1b[38;2;255;235;59m",
  italic: "\x1b[3m",
  tsBadge: "\x1b[48;2;48;120;198;38;2;255;255;255m",
  cliBadge: "\x1b[48;2;48;72;94;38;2;255;255;255m",
  reset: "\x1b[0m",
};

const NO_STYLES = Object.fromEntries(
  Object.keys(STYLES).map((name) => [name, ""]),
);

/**
 * Colors belong on a terminal only: in a file or a pipe the escape codes are
 * noise. A non-empty NO_COLOR turns them off everywhere (https://no-color.org).
 * @param {{ isTTY?: boolean }} [stream]
 * @param {Record<string, string | undefined>} [env]
 * @returns {boolean}
 */
function shouldUseColor(stream = process.stdout, env = process.env) {
  if (env.NO_COLOR) {
    return false;
  }

  return Boolean(stream && stream.isTTY);
}

const printError = (text) => {
  const s = shouldUseColor(process.stderr) ? STYLES : NO_STYLES;
  console.error(`${s.red}${text}${s.reset}`);
};

const printWarning = (text) => {
  const s = shouldUseColor(process.stderr) ? STYLES : NO_STYLES;
  console.warn(`${s.orange}${text}${s.reset}`);
};

/**
 * Renders a single package line. Without colors the badges turn into
 * `[TS]` and `[CLI]`, since a badge is only visible through its background.
 * @param {{ date: Date, name: string, version: string, hasTypes: unknown, isCLI: boolean, dependencies?: Record<string, string> }} pkg
 * @param {{ color?: boolean }} [options]
 * @returns {string}
 */
const template = (
  { date, name, version, hasTypes, isCLI, dependencies },
  { color = shouldUseColor() } = {},
) => {
  const s = color ? STYLES : NO_STYLES;
  const badge = (style, label) =>
    color ? `${style} ${label} ${s.reset}` : `[${label}]`;

  const output = [`-`];
  output.push(`${s.date}${date.toISOString().split("T")[0]}${s.reset}`);
  output.push(`${name}`);
  output.push(`${s.version}v${version}${s.reset}`);
  hasTypes && output.push(badge(s.tsBadge, "TS"));
  isCLI && output.push(badge(s.cliBadge, "CLI"));
  if (dependencies) {
    const depNames = Object.keys(dependencies);
    if (depNames.length > 0) {
      output.push(
        `${s.blue}${s.italic}(deps: ${depNames
          .map((x) => `${s.yellow}${x}`)
          .join(`${s.blue}, `)}${s.blue})${s.reset}`,
      );
    }
  }
  return output.join(" ");
};

module.exports = { template, printError, printWarning, shouldUseColor };
