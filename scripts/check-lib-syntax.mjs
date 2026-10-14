#!/usr/bin/env node
// Syntax-check every shipped module. The fork edits `lib/*.js` and
// `lib/client-src/*.js` directly, so a parse check is the cheap gate that keeps
// a typo out of the packaged runtime.
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
// `lib/client-src/*.js` are ordered fragments of one module, so only whole
// modules are parseable; run `build-client.mjs` first to fold the fragments
// into `lib/client.js` and let this check cover them.
const targets = [
  ...readdirSync(path.join(root, 'lib')).filter(name => name.endsWith('.js')).map(name => path.join('lib', name)),
  ...readdirSync(path.join(root, 'scripts')).filter(name => name.endsWith('.mjs')).map(name => path.join('scripts', name)),
]

for (const target of targets) {
  execFileSync(process.execPath, ['--check', target], { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] })
}
console.log(`checked ${targets.length} modules`)
