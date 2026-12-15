import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

assert(process.argv.length === 3, 'Usage: node docs/development/G19/audit-api.mjs <baseline-worktree>')
const candidate = fileURLToPath(new URL('../../../', import.meta.url))
const baseline = resolve(process.argv[2])
const modules = [
  'src/rebuild/storage/index.ts',
  'src/rebuild/runtime/index.ts',
  'src/game/tower/index.ts',
  'src/game/treasures/index.ts',
]

function read(root) {
  const config = ts.readConfigFile(resolve(root, 'tsconfig.app.json'), ts.sys.readFile)
  assert(!config.error, 'no TypeScript config in ' + root)
  const { options, errors } = ts.parseJsonConfigFileContent(config.config, ts.sys, root)
  assert.equal(errors.length, 0, 'TypeScript settings')
  const program = ts.createProgram({ rootNames: modules.map(path => resolve(root, path)), options })
  const checker = program.getTypeChecker()
  function collect(path) {
    const src = program.getSourceFile(resolve(root, path))
    const module = src && checker.getSymbolAtLocation(src)
    assert(module, 'unresolved public module: ' + path)
    const typeFlags = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias
    const typeName = (type, flags = typeFlags) => {
      if (checker.isArrayType(type)) {
        const [member] = checker.getTypeArguments(type)
        const container = type.getSymbol()?.name === 'ReadonlyArray' ? 'ReadonlyArray' : 'Array'
        if (member) return container + '<' + typeName(member, flags) + '>'
      }
      return checker.typeToString(type, src, flags)
        .replaceAll('\\', '/').replace(/import\("[^"]+(\/src\/[^"]+)"\)/gu, 'import("$1")')
        // These moved aliases are checked independently as public types.
        .replace(/import\("\/src\/game\/(?:treasures\/model|tower\/supplies)"\)\.(PillName|PillGrade|PillBatch)\b/gu, '$1')
    }
    const map = new Map()
    for (const alias of checker.getExportsOfModule(module).sort((a, b) => a.name < b.name ? -1 : 1)) {
      const symbol = alias.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(alias) : alias
      const declared = !!(symbol.flags & ts.SymbolFlags.Type)
      const valued = !!(symbol.flags & ts.SymbolFlags.Value)
      assert(declared || valued, 'unresolved export: ' + alias.name)
      const location = symbol.valueDeclaration ?? symbol.getDeclarations()?.[0] ?? src
      const type = declared ? checker.getDeclaredTypeOfSymbol(symbol) : checker.getTypeOfSymbolAtLocation(symbol, location)
      const props = Object.fromEntries((declared && (type.flags & ts.TypeFlags.Object) ? checker.getPropertiesOfType(type) : []).flatMap(prop => {
        const at = prop.valueDeclaration ?? prop.getDeclarations()?.[0] ?? location
        const modifiers = ts.getCombinedModifierFlags(at)
        if (modifiers & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected) || prop.name.startsWith('__#') || prop.name.startsWith('__@')) return []
        return [[prop.name, {
          type: typeName(checker.getTypeOfSymbolAtLocation(prop, at)),
          optional: !!(prop.flags & ts.SymbolFlags.Optional), readonly: !!(modifiers & ts.ModifierFlags.Readonly),
        }]]
      }))
      const signature = checker.getSignaturesOfType(type, ts.SignatureKind.Call).map(sig => ({
        args: sig.parameters.map(param => ({
          name: param.name,
          type: typeName(checker.getTypeOfSymbolAtLocation(param, param.valueDeclaration ?? location)),
          optional: !!(param.flags & ts.SymbolFlags.Optional) || !!param.valueDeclaration?.questionToken || !!param.valueDeclaration?.initializer,
          rest: !!param.valueDeclaration?.dotDotDotToken,
        })),
        returns: typeName(sig.getReturnType(), ts.TypeFormatFlags.NoTruncation),
      }))
      map.set(alias.name, { type: typeName(type), signature, props })
    }
    return map
  }
  return modules.map(collect)
}

const before = read(baseline)
const after = read(candidate)
const allowedOptions = new Set(['Options', 'Write', 'Repository'])
const results = {}
const nameSet = new Set(modules.slice(2))
for (const [i, path] of modules.entries()) {
  const original = before[i]
  const current = after[i]
  const expanded = []
  for (const [name, old] of original) {
    const now = current.get(name)
    assert(now, path + ' missing export ' + name)
    const label = path + '#' + name
    if (name === 'connect' && path === modules[0]) {
      assert.equal(now.signature.length, old.signature.length, label)
      for (const [j, oldCall] of old.signature.entries()) {
        const call = now.signature[j]
        assert.deepEqual(call.args.slice(0, oldCall.args.length), oldCall.args, label)
        assert.equal(call.returns, oldCall.returns, label)
        for (const arg of call.args.slice(oldCall.args.length)) {
          assert(arg.optional, label + ': new required argument')
          expanded.push(name + '(' + arg.name + '?)')
        }
      }
    } else if (allowedOptions.has(name) && !nameSet.has(path)) {
      for (const [key, value] of Object.entries(old.props)) assert.deepEqual(now.props[key], value, label + '.' + key)
      for (const [key, value] of Object.entries(now.props)) if (!Object.hasOwn(old.props, key)) {
        assert(value.optional, label + ': new required field ' + key)
        expanded.push(name + '.' + key + '?')
      }
    } else if (name === 'Session' && path === modules[1]) {
      // Ignore private implementation fields, but preserve public calls and properties.
      assert.deepEqual(now.props, old.props, label)
    } else assert.deepEqual(now, old, label)
  }
  const added = [...current.keys()].filter(name => !original.has(name))
  if (nameSet.has(path)) assert.deepEqual(added, [], path + ': public export set')
  results[path] = { originalExports: original.size, optionalExtensions: expanded, addedExports: added }
}
console.log(JSON.stringify({ sameExistingSignatures: true, modules: results }, null, 2))
