# npm-get-author-packages

[![cli-available](https://badgen.net/static/cli/available/?icon=terminal)](#cli)
[![node version](https://img.shields.io/node/v/npm-get-author-packages.svg)](https://www.npmjs.com/package/npm-get-author-packages)
[![npm version](https://badge.fury.io/js/npm-get-author-packages.svg)](https://badge.fury.io/js/npm-get-author-packages)
[![downloads count](https://img.shields.io/npm/dt/npm-get-author-packages.svg)](https://www.npmjs.com/package/npm-get-author-packages)
[![size](https://packagephobia.com/badge?p=npm-get-author-packages)](https://packagephobia.com/result?p=npm-get-author-packages)
[![license](https://img.shields.io/npm/l/npm-get-author-packages.svg)](https://piecioshka.mit-license.org)

🔨 Display npm author packages with the creation date

![npm-get-author-packages](docs/banner.png)

[![npm-get-author-packages - demo](docs/demo-poster.png)](docs/demo.gif)

> Give a ⭐️ if this project helped you!

## Features

- ✅ Show a list of all npm packages of the passed author with the creation date
- ✅ Add `[TS]` icon if package ships TypeScript types (`types`, `typings` or `exports`)
- ✅ Add `[CLI]` icon if package declares a `bin`
- ✅ Display package dependencies with `--with-dependencies` flag
- 💾 Cache registry responses on disk, so a rerun costs no requests at all

## CLI

Installation:

```bash
npm install -g npm-get-author-packages
```

```bash
npm-get-author-packages <username> [--with-dependencies] [--no-cache]
```

### Options

- `--with-dependencies` - Display the list of dependencies for each package
- `--no-cache` - Ignore cached entries for this run and query the registry
- `-v`, `--version` - Print the version and exit

Colors are used only in a terminal. Set `NO_COLOR=1` to turn them off there
too; in a pipe or a file the badges read `[TS]` and `[CLI]`.

## Example

```bash
npm-get-author-packages piecioshka
```

```bash
Found 44 package(s):
# ...
- 2016-07-25 pokemon-picker v1.2.10  CLI
- 2016-10-26 encoding-checker v1.1.19  CLI
- 2016-11-18 github-track-followers v2.1.5  CLI
- 2017-01-16 less-compile-file v1.0.8
- 2017-04-28 create-ts-project v1.0.13  CLI
# ...
```

### With dependencies

```bash
npm-get-author-packages piecioshka --with-dependencies
```

```bash
Found 44 package(s):
# ...
- 2016-07-25 pokemon-picker v1.2.10  CLI  (deps: commander)
- 2016-10-26 encoding-checker v1.1.19  CLI  (deps: colors, glob, glob-promise, jschardet, yargs)
- 2016-11-18 github-track-followers v2.1.5  CLI  (deps: colors, commander, debug, superagent)
- 2017-01-16 less-compile-file v1.0.8 (deps: debug, fs-extra, glob, less)
- 2017-04-28 create-ts-project v1.0.13  CLI  (deps: replace-in-files, yargs)
# ...
```

## Caching

Listing an author costs one search request plus one packument request per
package - around 45 requests for a 44-package author. Those responses are
cached on disk, so a rerun (adding `--with-dependencies`, coming back to the
same author) costs nothing.

Entries live in `$XDG_CACHE_HOME/npm-get-author-packages`, falling back to
`~/.cache/npm-get-author-packages`. The cache belongs to the user, not to the
package - installed globally, the package directory sits inside `node_modules`.

Entries are valid for **12 hours**. Set `CACHE_TTL_HOURS` to change the window,
or `0` to keep them forever. `--no-cache` skips reading the cache for a single
run; fresh responses still refresh it.

```bash
# Ignore anything cached more than an hour ago
CACHE_TTL_HOURS=1 npm-get-author-packages piecioshka

# Query the registry regardless of what is stored
npm-get-author-packages piecioshka --no-cache
```

## 🤝 Contributing

Contributions, issues and feature requests are welcome!<br />
Feel free to check [issues page](https://github.com/piecioshka/npm-get-author-packages/issues/).

## Related

- [npm-list-author-packages](https://github.com/kgryte/npm-list-author-packages) - A similar project but not maintained for the last 9 years
  - ⚠️ WARNING: not working anymore

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2026
