/**
 * Physical path of the fork's bundled skill catalog.
 *
 * Packaged Electron unpacks `node_modules/**` beside `app.asar`, so the built
 * module must read the catalog from `app.asar.unpacked` while the repository
 * checkout keeps its plain path. Mirrors `dsh-plugin-daily-office/src/skill-root.ts`.
 */
import { fileURLToPath } from 'node:url';

/** Map one logical ASAR path to the sibling physical unpacked tree. */
export function unpackedAsarPath(filename) {
  return filename.replace(/([\\/])app\.asar\1/u, '$1app.asar.unpacked$1');
}

/**
 * Resolve the plugin's own bundled skill directory from a built module URL.
 * @param {string} moduleUrl - URL of a module emitted below the package's `lib` directory.
 * @returns {string} absolute path of the package's `skills` directory.
 */
export function bundledSkillRoot(moduleUrl) {
  return unpackedAsarPath(fileURLToPath(new URL('../skills/', moduleUrl)));
}
