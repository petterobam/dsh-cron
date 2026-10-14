# `dsh-plugin-cron` — in-repo fork

This package is the DSH Desktop deployment's own copy of the scheduled-task
plugin. It is a **fork**, not a re-implementation: the code comes from
[`GooDAnDReaDY/dsh-cron`](https://github.com/GooDAnDReaDY/dsh-cron) (MIT) and is
maintained here so the deployment can change plugin behaviour — localization in
particular — without patching an npm install inside a user's profile.

## Provenance

| Field | Value |
| --- | --- |
| Upstream | `https://github.com/GooDAnDReaDY/dsh-cron` |
| Upstream ref | `v0.3.2` (`package.json` version `0.3.2`) |
| Licence | MIT (see `LICENSE`, kept verbatim) |
| Vendored through | `node scripts/vendor-cron-fork.mjs --ref v0.3.2` |
| File inventory | `vendor.json` (path, bytes, sha256 per file) |

`vendor.json` records exactly what the last refresh downloaded. The upstream
repository was not reachable from this build host, so the refresh script reads
the same tree through jsDelivr's GitHub mirror; when GitHub is reachable, plain
`git clone --depth 1 --branch v0.3.2` yields the identical files.

### Refreshing onto a newer upstream release

```bash
node scripts/vendor-cron-fork.mjs --ref v0.3.3          # writes ./dsh-plugin-cron
git diff --stat -- dsh-plugin-cron                      # review, then re-apply local deltas
cd dsh-plugin-cron && node scripts/build-client.mjs && node --test test/*.test.mjs
```

The refresh overwrites the tree, so local deltas listed below must be re-applied
(or the upstream release merged by hand). Bump this package's `version` and the
`dsh-plugin-desktop` dependency range together when the base changes.

## Local deltas against upstream `v0.3.2`

1. **Package identity** — `package.json#name` is `dsh-plugin-cron`, the
   `cordis.patch.yml` row and the Cordis plugin name follow it, and the client
   bundle's module id / `PLUGIN_ID` follow it too (`ROW_CONFIG_KEY` is
   `<package name>#<row id>`). The **row id stays `dsh-cron`**, so the settings
   namespace, Host routes (`/dsh-cron/…`, `/api/dsh-cron/update`), the `cron`
   tool and the task store (`$DSH_HOME/data/cron/tasks.json`) are untouched and
   existing tasks survive the switch.
2. **Chinese localization** — upstream ships `zh` text for 231 of its 344
   client strings and silently falls back to English for the rest. This fork
   translates the remaining **113 keys** (`lib/client-src/10-locales.js`, search
   for "Fork localization pass") and uses the deployment's language for the
   static Plugins-page seat label (`lib/client-src/90-close.js`).
   Keep the `zh` block complete: the locale runtime has no fallback warning.
3. **No npm self-update** — upstream registers `/api/dsh-cron/update` and will
   `npm install` its own package over the installed copy. A built-in fork must
   not be overwritten by that, so `lib/index.js` keeps the route but answers
   `{ builtin: true, updateAvailable: false }` and refuses POSTs. Updates ship
   with the application.
4. **Own display metadata** — `locale/en.json` + `locale/zh.json` carry
   `meta.title` / `meta.description`, the contract `readPluginMeta()` reads for
   the Plugins page. The built-in plugin therefore presents itself as
   「定时任务（内置）」/“Scheduled Tasks (built-in)” with its own description
   instead of the upstream package name and blurb; `package.json#description`
   holds the Chinese text as the non-localized fallback.
5. **Recipe hub localized** — the 11 built-in recipes (`lib/recipes.js`) and the
   3 extended ones (`lib/recipes-catalog.js`) now carry Chinese
   titles/descriptions/schedule text/silent rules and Chinese parameter labels;
   `type: 'llm'` prompts are Chinese instructions while `script` prompts stay
   the literal shell commands. Recipe ids, schedules, types, channels and the
   upstream `Pull Requests` token asserted by `test/perf-robustness-pack.test.mjs`
   are unchanged.
6. **Bundled skill catalog** — `skills/scheduled-tasks/SKILL.md` (frontmatter
   `wind-group: cron` / `wind-group-label: 定时任务`) is published through
   `ctx.skills` from the Host face (`lib/skill-root.js` + an injected
   `@deepseek-ai/dsh-skill-filesystem` provider named `wind-cron`), so the
   composer picker shows a 定时任务 skill and the model can load the procedure
   with the `skill` tool. The skill routes every reminder through the plugin's
   own `cron` tool: this deployment does not mount the upstream experimental
   schedule bundle, so `schedule_create` / `schedule_list` do not exist here.
7. **Upstream repository hygiene tests removed** — the vendored `test/` tree
   contains checks that assert on the upstream repository itself
   (`index.md`, `AGENTS.md`, `publish.sh`, `.gitattributes`, README/version
   sync). Those files are not part of this fork, so the checks were replaced
   with a one-line `FORK:` note at their original location. All behaviour,
   client-bundle, i18n, storage, scheduler and channel tests remain.
8. **Test-only devDependencies** — the harness packages the plugin imports are
   declared here at the versions the desktop package pins (`@deepseek-ai/*`), so
   the fork's own `node scripts/build-client.mjs && node --test test/*.test.mjs`
   runs standalone. `croner` stays the only runtime dependency.
9. **Bounded test exit** — the vendored suite spawns scheduler timers and shell
   runtimes, so a run occasionally finishes its assertions but keeps the runner
   alive waiting on a stray handle. `test`/`check` therefore run
   `node --test --test-force-exit`; the suite itself is green (494 tests).
10. **Build scripts** — `scripts/build-client.mjs` is upstream's fragment
   concatenator (keep it: it enforces the client bundle size cap);
   `scripts/check-lib-syntax.mjs` is added here to parse every shipped module.
11. **Leaving the panel by using the app (#266)** — upstream dismissed the cron
   screen only when the click landed on a session row of one upstream class
   naming (`sessionRow`, `projectRow`, `searchResultRow`, `newSession`), so
   selecting a workspace, opening another panel (the Plugins page) or expanding
   a scenario heading left the screen hiding the conversation column with
   nothing happening. `lib/client-src/30-utils.js` now decides with
   `shouldDismissPanel()`: the panel closes on any click outside its own
   controls — `[data-dsh-cron-view]` (the panel and the modals it renders) plus
   `[data-dsh-plugin="dsh-cron"]` (the session-header chip, the sidebar entry
   and the sidebar job list, which now carries that marker too). The entry's
   own toggle also behaves now: upstream's capture-phase rule matched the
   cloned entry as a session row and closed it just before the entry reopened
   it, so its own button could never close the panel. Covered by
   `test/client-panel-dismiss.test.mjs`.

## How the Desktop loads it

`dsh-plugin-desktop` depends on this package and lists `dsh-plugin-cron` in
`DESKTOP_BUILTIN_BUNDLES`, so every desktop profile composes it. The market copy
`@goodandready/dsh-cron` is filtered out of the profile bundle list
(`SUPERSEDED_DESKTOP_BUNDLE_SET` in `dsh-plugin-desktop/src/profile.ts`): both
declare the `dsh-cron` row, and a profile that loaded both would fail
composition with a duplicate entry id.

## Working on it

```bash
cd dsh-plugin-cron
node scripts/build-client.mjs          # folds lib/client-src/*.js into lib/client.js
node scripts/check-lib-syntax.mjs      # parse check for every shipped module
node --test test/*.test.mjs            # upstream behaviour suite (494 tests)
yarn check                             # build + parse check + tests
```

Client strings live in `lib/client-src/10-locales.js`; `lib/client.js` is
generated and must be rebuilt (and committed) after any `client-src` edit. The
bundle must stay under the 256 KiB cap enforced by `build-client.mjs`.
