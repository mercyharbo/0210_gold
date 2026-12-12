import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { NextRequest, NextResponse } from 'next/server.js'

function profileProxy(readSessionRole) {
  const source = ts.transpileModule(fs.readFileSync('proxy.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const modules = {
    'next/server': { NextResponse },
    '@/lib/supabase/proxy': {},
    '@/lib/auth/provider': {},
    '@/lib/auth/neon-proxy': {},
    '@/lib/auth/backend-session': { readSessionRole },
    '@/lib/auth/login-destination': {},
    '@/lib/site/removed-services': {},
  }
  const compiled = { exports: {} }
  new Function('require', 'module', 'exports', source)((name) => {
    assert.ok(name in modules, `Unexpected dependency: ${name}`)
    return modules[name]
  }, compiled, compiled.exports)
  return compiled.exports.proxy
}

for (const role of [null, 'customer', 'admin', 'super_admin']) {
  test(`profile route validates the backend session: ${role ?? 'guest'}`, async () => {
    const proxy = profileProxy(async (cookie) => {
      assert.equal(cookie, 'fmluxe_session=fixture')
      return role
    })
    const response = await proxy(new NextRequest('http://localhost:4100/profile', {
      headers: { Cookie: 'fmluxe_session=fixture' },
    }))
    assert.equal(response.status, role ? 200 : 307)
    assert.equal(response.headers.get('location'), role ? null : 'http://localhost:4100/login')
  })
}

test('profile session service failure returns 503 without granting page access', async () => {
  const proxy = profileProxy(async () => { throw new Error('Service unavailable') })
  const response = await proxy(new NextRequest('http://localhost:4100/profile'))
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

for (const role of [null, 'customer', 'admin', 'super_admin']) {
  test(`every admin route validates backend permissions: ${role ?? 'guest'}`, async () => {
    const proxy = profileProxy(async () => role)
    for (const path of ['/admin', '/admin/categories', '/admin/orders', '/admin/settings', '/admin/user-roles']) {
      const response = await proxy(new NextRequest(`http://localhost:4100${path}`))
      assert.equal(response.status, role === 'admin' || role === 'super_admin' ? 200 : 307)
      assert.equal(response.headers.get('location'), !role ? 'http://localhost:4100/login'
        : role === 'customer' ? 'http://localhost:4100/' : null)
    }
  })
}

test('admin session failures fail closed instead of showing a preview', async () => {
  const proxy = profileProxy(async () => { throw new Error('Unavailable') })
  const response = await proxy(new NextRequest('http://localhost:4100/admin/categories'))
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})
