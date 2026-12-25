import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import ts from 'typescript'

const require = createRequire(import.meta.url)

// Execute the real pure modules with isolated dependencies; no app server or provider calls.
export function sourceLoader(stubs = {}) {
  const cache = new Map()

  function load(filename) {
    const resolved = path.resolve(filename)
    if (cache.has(resolved)) return cache.get(resolved)

    const source = ts.transpileModule(fs.readFileSync(resolved, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    }).outputText
    const compiled = { exports: {} }
    const localRequire = (name) => {
      if (Object.hasOwn(stubs, name)) return stubs[name]
      if (name.startsWith('@/')) {
        const file = name.slice(2)
        return load(fs.existsSync(file + '.ts') ? file + '.ts' : file + '.tsx')
      }
      if (name.startsWith('.')) {
        const file = path.resolve(path.dirname(resolved), name)
        return load(fs.existsSync(file + '.ts') ? file + '.ts' : file + '.tsx')
      }
      return require(name)
    }

    new Function('require', 'module', 'exports', source)(localRequire, compiled, compiled.exports)
    cache.set(resolved, compiled.exports)
    return compiled.exports
  }

  return load
}
