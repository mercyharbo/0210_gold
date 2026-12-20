import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { PGlite } = await import(pathToFileURL(resolve('.pytest_cache/pg-check/node_modules/@electric-sql/pglite/dist/index.js')).href)
const sql = JSON.parse(execFileSync(resolve('.venv/Scripts/python.exe'), ['tests/gold_pricing_migration_sql.py'], { encoding: 'utf8' }))
const database = await PGlite.create()
try {
  await database.exec(sql.baseline)
  await database.exec(`
    INSERT INTO catalog_gold_rates (karat,rate) VALUES ('18k',140000),('22k',160000);
    INSERT INTO catalog_categories (id,name,slug,category_type,is_active,is_featured,sort_order,featured_sort_order)
      VALUES ('c1','Bracelets','bracelets','Gold',true,false,0,0);
    INSERT INTO catalog_products (id,name,slug,category_id,pricing_type,stock,status,description,details,making_charge,is_gold_karat_priced,uses_gold_options)
      VALUES ('p1','Fixture','fixture','c1','fixed',3,'active','Preserved','[]'::json,0,true,true);
    INSERT INTO catalog_gold_options (id,product_id,karat,weight_grams,max_weight_grams,stock,is_active)
      VALUES ('o1','p1','18k',1,20,3,true);
    CREATE TABLE fixture_order_history (snapshot json);
    INSERT INTO fixture_order_history VALUES ('{"unit_price":"297500.00","weight_grams":"2.125"}');
  `)
  await database.exec('BEGIN;' + sql.upgrade + 'COMMIT;')
  assert.equal((await database.query('SELECT count(*)::int AS n FROM catalog_gold_purities WHERE is_active')).rows[0].n, 3)
  const rate = (await database.query("SELECT rate::text,basis,observed_at,revision::uuid FROM catalog_gold_rates WHERE karat='18k'")).rows[0]
  assert.equal(rate.rate, '140000.00')
  assert.equal(rate.basis, 'supplier')
  assert.equal(rate.observed_at, null)
  assert.equal((await database.query('SELECT count(*)::int AS n FROM catalog_gold_rate_versions')).rows[0].n, 2)
  const product = (await database.query("SELECT retail_addition_fixed::text AS fixed,retail_addition_per_gram::text AS per_gram,retail_addition_percent::text AS percent,show_gold_breakdown,stock FROM catalog_products WHERE id='p1'")).rows[0]
  assert.deepEqual(product, { fixed: '0.00', per_gram: '0.00', percent: '0.00', show_gold_breakdown: false, stock: 3 })
  // Production query expressions evolve with later additive schema migrations.
  await database.exec(sql.query_schema)
  assert.equal(Number(Object.values((await database.query(sql.price_query)).rows[0])[0]), 140000)
  await database.exec("UPDATE catalog_products SET retail_addition_fixed=1000.50,retail_addition_per_gram=250.25,retail_addition_percent=10.5 WHERE id='p1'")
  assert.equal(Number(Object.values((await database.query(sql.price_query)).rows[0])[0]), 155951)
  await assert.rejects(database.exec("UPDATE catalog_products SET retail_addition_percent=101 WHERE id='p1'"), /gold_retail_additions/)
  await assert.rejects(database.exec("UPDATE catalog_gold_options SET karat='25k' WHERE id='o1'"), /gold_option_karat_label/)
  await assert.rejects(database.exec("UPDATE catalog_gold_rates SET basis='live' WHERE karat='18k'"), /gold_rate_basis/)
  await database.exec("INSERT INTO catalog_gold_purities VALUES ('14k',false)")
  assert.equal((await database.query("SELECT is_active FROM catalog_gold_purities WHERE karat='14k'")).rows[0].is_active, false)
  assert.deepEqual((await database.query('SELECT snapshot FROM fixture_order_history')).rows[0].snapshot, { unit_price: '297500.00', weight_grams: '2.125' })
  const guard = sql.downgrade.slice(0, sql.downgrade.indexOf(';'))
  assert.equal(Object.values((await database.query(guard)).rows[0])[0], true)
  await database.exec('CREATE SCHEMA empty_case; SET search_path TO empty_case;')
  await database.exec(sql.baseline + sql.upgrade)
  assert.equal(Object.values((await database.query(guard)).rows[0])[0], false)
  await database.exec(sql.downgrade)
  assert.equal((await database.query("SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema='empty_case' AND table_name='catalog_gold_rates' AND column_name='revision'")).rows[0].n, 0)
  console.log('PostgreSQL WASM: pricing migration, preserved legacy rates/stock/history, explicit purity defaults, private basis, version backfill, production SQL totals, constraints and guarded downgrade passed. No remote DB; multi-connection concurrency unverified.')
} finally {
  await database.close()
}
