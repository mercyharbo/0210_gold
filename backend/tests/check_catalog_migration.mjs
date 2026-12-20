// Run from backend after installing PGlite into the ignored .pytest_cache/pg-check directory.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { PGlite } = await import(pathToFileURL(resolve('.pytest_cache/pg-check/node_modules/@electric-sql/pglite/dist/index.js')).href)
const python = resolve('.venv/Scripts/python.exe')
const sql = JSON.parse(execFileSync(python, ['tests/catalog_migration_sql.py'], { encoding: 'utf8' }))
const database = await PGlite.create()

try {
  await database.exec(sql.baseline)
  await database.exec(`
    INSERT INTO catalog_categories
      (id, name, slug, category_type, is_active, is_featured, sort_order, featured_sort_order)
    VALUES ('c1','Bracelets','bracelets','Gold',true,false,0,0),
           ('c2','Bracelet','bracelet','Gold',true,false,0,0),
           ('c3','Unmapped','unmapped','Gold',true,false,0,0);
    INSERT INTO catalog_products
      (id,name,slug,category_id,pricing_type,price,stock,status,description,details,making_charge,is_gold_karat_priced)
    SELECT 'p' || g, 'Fixture ' || g, 'fixture-' || g,
           CASE WHEN g % 2 = 0 THEN 'c1' ELSE 'c2' END,
           'fixed',123.45,2,'draft','Preserved description','["Preserved detail"]'::json,0,false
    FROM generate_series(1,10005) AS g;
    INSERT INTO catalog_products
      (id,name,slug,category_id,pricing_type,price,stock,status,description,details,making_charge,is_gold_karat_priced)
    VALUES ('unknown','Unknown','unknown','c3','fixed',99,1,'draft','Original','[]'::json,0,false);
    CREATE TABLE fixture_order_history (product_id varchar(36) REFERENCES catalog_products(id), snapshot json);
    INSERT INTO fixture_order_history VALUES ('p1','{"unit_price":"123.45","name":"Purchased name"}');
  `)
  await database.exec('BEGIN;' + sql.upgrade + 'COMMIT;')
  const count = await database.query('SELECT count(*)::int AS count, count(DISTINCT sku)::int AS codes FROM catalog_products')
  assert.deepEqual(count.rows[0], { count: 10006, codes: 10005 })
  assert.equal((await database.query("SELECT last_value FROM catalog_sku_counters WHERE code='BR'")).rows[0].last_value, 10005)
  assert.equal((await database.query("SELECT count(*)::int AS count FROM catalog_products WHERE sku='0210-BR-10000'")).rows[0].count, 1)
  assert.equal((await database.query(sql.allocation)).rows[0].last_value, 10006)
  const original = (await database.query("SELECT description, details, price::text, stock, short_description, product_type FROM catalog_products WHERE id='p1'")).rows[0]
  assert.deepEqual(original, { description: 'Preserved description', details: ['Preserved detail'], price: '123.45', stock: 2, short_description: '', product_type: 'other' })
  assert.equal((await database.query("SELECT sku FROM catalog_products WHERE id='unknown'")).rows[0].sku, null)
  assert.deepEqual((await database.query('SELECT snapshot FROM fixture_order_history')).rows[0].snapshot, { unit_price: '123.45', name: 'Purchased name' })
  await assert.rejects(database.exec("UPDATE catalog_products SET length_mm=0 WHERE id='p1'"), /product_dimensions/)
  await assert.rejects(database.exec("UPDATE catalog_products SET product_type='food' WHERE id='p1'"), /product_type/)
  await assert.rejects(database.exec("UPDATE catalog_products SET sku=(SELECT sku FROM catalog_products WHERE id='p1') WHERE id='p2'"), /catalog_products_sku_key/)
  await assert.rejects(database.exec("INSERT INTO catalog_related_products VALUES ('p1','p1',0)"), /related_not_self/)
  await assert.rejects(database.exec("UPDATE catalog_products SET care_guide_id='missing' WHERE id='p1'"), /foreign key/)
  const guardEnd = sql.downgrade.indexOf(';')
  const guard = await database.query(sql.downgrade.slice(0, guardEnd))
  assert.equal(Object.values(guard.rows[0])[0], true)

  // Rollback support is verified only in a fresh, unused schema.
  await database.exec('CREATE SCHEMA empty_case; SET search_path TO empty_case;')
  await database.exec(sql.baseline)
  await database.exec(sql.upgrade)
  await database.exec(sql.downgrade)
  assert.equal((await database.query("SELECT count(*)::int AS count FROM information_schema.columns WHERE table_schema='empty_case' AND table_name='catalog_products' AND column_name='sku'")).rows[0].count, 0)
  console.log('PostgreSQL WASM: actual migration DDL/backfill, 10,005 unique codes, shared family counter, overflow, retained content/history, constraints and unused-schema downgrade passed. No remote database accessed; multi-connection concurrency remains unverified.')
} finally {
  await database.close()
}
