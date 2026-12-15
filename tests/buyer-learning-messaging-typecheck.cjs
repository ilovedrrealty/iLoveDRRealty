// Strict no-emit project check, optionally resolving from already-installed read-only dependencies.
const assert = require('node:assert/strict')
const path = require('node:path')
const deps = process.env.ILDR_TEST_DEPENDENCIES
const ts = require(deps ? path.join(deps, 'typescript') : 'typescript')
const config = path.resolve(__dirname, '../apps/dashboard/tsconfig.json')
const source = ts.readConfigFile(config, ts.sys.readFile)
if (source.error) throw Error(ts.flattenDiagnosticMessageText(source.error.messageText, '\n'))
const parsed = ts.parseJsonConfigFileContent(source.config, ts.sys, path.dirname(config), { noEmit: true, strict: true })
assert.equal(parsed.errors.length, 0)
const host = ts.createCompilerHost(parsed.options)
if (deps) {
  const referenceFile = path.join(path.dirname(deps), '__readonly_learning_typecheck__.ts')
  parsed.options.typeRoots = [path.join(deps, '@types')]
  host.resolveModuleNames = (names, containingFile) => names.map(name => {
    const local = ts.resolveModuleName(name, containingFile, parsed.options, host).resolvedModule
    return local ?? (!name.startsWith('.') ? ts.resolveModuleName(name, referenceFile, parsed.options, host).resolvedModule : undefined)
  })
  host.resolveTypeReferenceDirectives = (names, containingFile) => names.map(name => {
    const text = typeof name === 'string' ? name : name.fileName
    return ts.resolveTypeReferenceDirective(text, containingFile, parsed.options, host).resolvedTypeReferenceDirective ??
      ts.resolveTypeReferenceDirective(text, referenceFile, parsed.options, host).resolvedTypeReferenceDirective
  })
}
const program = ts.createProgram(parsed.fileNames, parsed.options, host)
const diagnostics = ts.getPreEmitDiagnostics(program)
if (diagnostics.length) {
  process.stderr.write(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCurrentDirectory: ts.sys.getCurrentDirectory, getCanonicalFileName: value => value, getNewLine: () => '\n',
  }))
  process.exitCode = 1
} else process.stdout.write(`BUYER_LEARNING_MESSAGING_STRICT_TYPECHECK_PASS root_files=${parsed.fileNames.length} readonly_dependencies=${!!deps} emit=false\n`)
