'use strict'

// Hosted observation only. This preload never changes the manifest guard,
// compilation graph, emitted assets, installed dependency, or application source.
const fs = require('node:fs')
const crypto = require('node:crypto')
const Module = require('node:module')

const ROOT = '/work'
const SELF = ROOT + '/tests/newsletter-lifecycle-port-20261215/trace-client-manifest.cjs'
const PLUGIN = ROOT + '/node_modules/next/dist/build/webpack/plugins/flight-manifest-plugin.js'
const PLUGIN_SHA = '0ba3db12307085b9eb3f942b2f5eadad9dca46fb98516d28cbfe2d561cf9240b'
const SHELL = ROOT + '/apps/landing/src/components/LandingRouteShell.tsx'
const KEY = Symbol.for('ildr.newsletter.client-manifest.observation.v1')
const MODULE_ANCHOR = 'const modId = compilation.chunkGraph.getModuleId(clientEntryMod);'
const MANIFEST_ANCHOR = 'const json = JSON.stringify(mergedManifest);'
const ROUTES = new Map([
  ['app/buying/page', '/buying/'],
  ['app/blog/page', '/blog/'],
  ['app/newsletter/page', '/newsletter/'],
  ['app/contact/page', '/contact/'],
])

function need(value, code) {
  if (!value) throw new Error('NEWSLETTER_MANIFEST_DIAGNOSTIC_REFUSED ' + code)
}
function hash(value) { return crypto.createHash('sha256').update(value).digest('hex') }
function regular(filename) {
  const stat = fs.lstatSync(filename)
  return stat.isFile() && !stat.isSymbolicLink() && fs.realpathSync(filename) === filename
}
function occurrences(source, anchor) { return source.split(anchor).length - 1 }

need(process.platform === 'linux', 'LINUX_REQUIRED')
need(process.env.NEWSLETTER_CLIENT_MANIFEST_DIAGNOSTIC === 'synthetic-owned-off-build-v1', 'EXPLICIT_INTENT_REQUIRED')
need(process.env.CI === 'true' && process.env.NEXT_PUBLIC_NEWSLETTER_ENABLED === 'false' &&
  process.env.NEXT_PUBLIC_PUBLIC_ASSISTANT_ENABLED === 'false' &&
  process.env.NEXT_PUBLIC_API_URL === 'http://127.0.0.1:8918', 'OWNED_OFF_BUILD_REQUIRED')
need(__filename === SELF && regular(SELF) && fs.realpathSync(ROOT) === ROOT, 'OWNED_PRELOAD_PATH_REQUIRED')
need([ROOT, ROOT + '/apps/landing'].includes(process.cwd()), 'OWNED_WORKDIR_REQUIRED')
need(!fs.existsSync(ROOT + '/.env') && !fs.existsSync(ROOT + '/apps/landing/.env'), 'NO_DOTENV_REQUIRED')
need(regular(PLUGIN) && regular(ROOT + '/node_modules/next/package.json'), 'OWNED_PLUGIN_PATH_REQUIRED')
const version = JSON.parse(fs.readFileSync(ROOT + '/node_modules/next/package.json', 'utf8')).version
const originalBytes = fs.readFileSync(PLUGIN)
need(version === '15.5.18' && hash(originalBytes) === PLUGIN_SHA, 'EXACT_PLUGIN_REQUIRED')
const originalSource = originalBytes.toString('utf8')
need(occurrences(originalSource, MODULE_ANCHOR) === 1 && occurrences(originalSource, MANIFEST_ANCHOR) === 1 &&
  occurrences(originalSource, 'if (concatenatedModId) {') === 1, 'EXACT_SINGLE_ANCHORS_REQUIRED')
need(!globalThis[KEY], 'ONE_OBSERVER_PER_PROCESS_REQUIRED')

const state = { rows: 0, bytes: 0, moduleRows: 0, loads: 0, errors: 0, truncated: false }
const seenModules = new Set()
const seenRoutes = new Set()
const MAX_ROWS = 32
const MAX_BYTES = 16384
function emit(event, fields, final = false) {
  const line = 'NEWSLETTER_MANIFEST_TRACE ' + JSON.stringify({ event, pid: process.pid, ...fields }) + '\n'
  const size = Buffer.byteLength(line)
  // Reserve one small final summary even if observation limits are reached.
  const rowLimit = final ? MAX_ROWS : MAX_ROWS - 1
  const byteLimit = final ? MAX_BYTES : MAX_BYTES - 1024
  if (state.rows >= rowLimit || state.bytes + size > byteLimit) { state.truncated = true; return }
  state.rows += 1
  state.bytes += size
  process.stderr.write(line)
}
function id(value) {
  if (value === null) return { type: 'null', value: null }
  if (value === undefined) return { type: 'undefined' }
  if (typeof value === 'number' && Number.isSafeInteger(value)) return { type: 'number', value }
  if (typeof value === 'string') return /^[A-Za-z0-9_-]{1,48}$/.test(value)
    ? { type: 'string', value } : { type: 'string', sha256: hash(value) }
  return { type: 'other' }
}
function flag(value) { return typeof value === 'boolean' ? value : 'unset-or-other' }
function observeError() {
  state.errors += 1
  if (state.errors === 1) emit('observation_error', { code: 'BOUNDED_OBSERVATION_FAILED' })
}

globalThis[KEY] = Object.freeze({
  module(entryName, clientEntryMod, connection, compilation, directId) {
    try {
      const resource = clientEntryMod && clientEntryMod.resource
      if (typeof resource !== 'string' || resource.split('?', 1)[0] !== SHELL) return
      const entry = typeof entryName === 'string' && entryName.length > 0 && entryName.length <= 96 &&
        [...entryName].every(character => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_/().-[]'.includes(character)) ? entryName : 'other'
      const parent = connection && connection.module
      const rawClass = parent && parent.constructor && parent.constructor.name
      const moduleClass = ['ConcatenatedModule', 'NormalModule', 'ContextModule', 'CssModule'].includes(rawClass) ? rawClass : 'other'
      const parentId = moduleClass === 'ConcatenatedModule' ? compilation.chunkGraph.getModuleId(parent) : undefined
      const signature = JSON.stringify([entry, id(directId), moduleClass, id(parentId)])
      if (seenModules.has(signature)) return
      if (state.moduleRows >= 20) { state.truncated = true; return }
      seenModules.add(signature)
      state.moduleRows += 1
      emit('shell_module', { entry, direct_id: id(directId), connection_class: moduleClass, parent_id: id(parentId),
        concatenate_modules: flag(compilation.compiler && compilation.compiler.options && compilation.compiler.options.optimization &&
          compilation.compiler.options.optimization.concatenateModules),
        old_fallback_would_skip_zero: directId === null && moduleClass === 'ConcatenatedModule' && parentId === 0 })
    } catch { observeError() }
  },
  manifest(pageName, manifest) {
    try {
      const route = ROUTES.get(pageName)
      if (!route || seenRoutes.has(route)) return
      seenRoutes.add(route)
      const modules = manifest && manifest.clientModules
      need(modules && typeof modules === 'object', 'OBSERVED_MANIFEST_SHAPE_REQUIRED')
      const exact = Object.prototype.hasOwnProperty.call(modules, SHELL)
      const derived = Object.keys(modules).filter(key => key.startsWith(SHELL + '@') || key.startsWith(SHELL + '?'))
      const reference = exact ? modules[SHELL] : undefined
      const referenceId = reference && reference.id
      emit('route_manifest', { route, shell_exact_present: exact, shell_id: id(referenceId),
        shell_derived_keys: derived.length, shell_derived_ids: derived.slice(0, 4).map(key => id(modules[key] && modules[key].id)),
        shell_ssr_mapping_present: referenceId !== undefined && referenceId !== null &&
          Object.prototype.hasOwnProperty.call(manifest.ssrModuleMapping || {}, String(referenceId)) })
    } catch { observeError() }
  },
})

const transformed = originalSource
  .replace(MODULE_ANCHOR, MODULE_ANCHOR + '\n                            globalThis[Symbol.for("ildr.newsletter.client-manifest.observation.v1")].module(entryName, clientEntryMod, connection, compilation, modId);')
  .replace(MANIFEST_ANCHOR, MANIFEST_ANCHOR + '\n            globalThis[Symbol.for("ildr.newsletter.client-manifest.observation.v1")].manifest(pageName, mergedManifest);')
need(transformed !== originalSource && occurrences(transformed, 'if (concatenatedModId) {') === 1, 'OBSERVATION_ONLY_REQUIRED')
const originalLoader = Module._extensions['.js']
Module._extensions['.js'] = function newsletterManifestObserver(module, filename) {
  if (filename !== PLUGIN) return Reflect.apply(originalLoader, this, [module, filename])
  need(regular(filename) && hash(fs.readFileSync(filename)) === PLUGIN_SHA, 'PLUGIN_UNCHANGED_AT_LOAD_REQUIRED')
  state.loads += 1
  need(state.loads === 1, 'ONE_PLUGIN_LOAD_REQUIRED')
  emit('plugin_loaded', { version, plugin_sha256: PLUGIN_SHA, guard_unchanged: true })
  // Compile the observation-only text in memory using the original filename.
  // No installed bytes, module graph, manifest value or guard is rewritten.
  return module._compile(transformed, filename)
}
emit('observer_ready', { version, plugin_sha256: PLUGIN_SHA, max_rows: MAX_ROWS, max_bytes: MAX_BYTES, routes: 4 })
process.on('exit', code => {
  emit('observer_summary', { exit_code: code, plugin_loads: state.loads, shell_observations: state.moduleRows,
    manifest_routes: [...seenRoutes], observation_errors: state.errors, truncated: state.truncated }, true)
})
