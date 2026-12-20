import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { PGlite } = await import(pathToFileURL(resolve('.pytest_cache/pg-check/node_modules/@electric-sql/pglite/dist/index.js')).href)
const sql = JSON.parse(execFileSync(resolve('.venv/Scripts/python.exe'), ['tests/supplier_migration_sql.py'], { encoding: 'utf8' }))
const database = await PGlite.create()
const value = async query => Object.values((await database.query(query)).rows[0])[0]
try {
  await database.exec(sql.baseline)
  await database.exec(`
    INSERT INTO app_profiles (id,email,name) VALUES ('u1','fixture@example.test','Fixture');
    INSERT INTO commerce_quotes (id,customer_id,request,snapshot,expires_at)
      VALUES ('q1','u1','{}','{}',now()+interval '30 minutes');
    INSERT INTO catalog_categories (id,name,slug,category_type,is_active,is_featured,sort_order,featured_sort_order)
      VALUES ('c1','Bracelets','bracelets','Gold',true,false,0,0);
    INSERT INTO catalog_products (id,name,slug,category_id,pricing_type,stock,status,description,details,making_charge,is_gold_karat_priced,uses_gold_options)
      VALUES ('p1','Fixture','fixture','c1','fixed',3,'active','Preserved','[]',0,true,true);
    INSERT INTO catalog_gold_options (id,product_id,karat,weight_grams,stock,is_active)
      VALUES ('g1','p1','18k',2,3,true);
    INSERT INTO catalog_gold_rates (karat,rate) VALUES ('18k',140000);
    INSERT INTO commerce_orders (id,customer_id,quote_id,request_key,request_hash,customer_email,shipping,subtotal,delivery,total,currency,status,expires_at)
      VALUES ('o1','u1','q1','key1','hash','fixture@example.test','{}',100,0,100,'NGN','paid',now()+interval '30 minutes');
    INSERT INTO commerce_order_items (id,order_id,product_id,snapshot,quantity,unit_price,position)
      VALUES ('i1','o1','p1','{"unit_price":"100.00","name":"Saved name"}',1,100,0);
    INSERT INTO commerce_reservations (id,order_id,product_id,gold_option_id,quantity,status,expires_at)
      VALUES ('r1','o1','p1','g1',1,'consumed',now()+interval '30 minutes');
  `)
  await database.exec('BEGIN;' + sql.upgrade + 'COMMIT;')
  assert.equal(await value("SELECT availability_mode FROM catalog_products WHERE id='p1'"), 'owned_stock')
  assert.equal(await value("SELECT supplier_available FROM catalog_products WHERE id='p1'"), false)
  assert.equal(await value("SELECT acceptance_status FROM commerce_orders WHERE id='o1'"), 'not_required')
  assert.equal(await value("SELECT availability_mode FROM commerce_reservations WHERE id='r1'"), 'owned_stock')
  assert.deepEqual(await value("SELECT snapshot FROM commerce_order_items WHERE id='i1'"), { unit_price: '100.00', name: 'Saved name' })
  await database.exec("UPDATE catalog_products SET availability_mode='supplier',supplier_available=true,stock=0 WHERE id='p1'; UPDATE catalog_gold_options SET stock=0 WHERE id='g1'")
  assert.equal(Number(await value(sql.availability)), 1)
  await database.exec("UPDATE catalog_products SET supplier_available=false WHERE id='p1'")
  assert.equal(Number(await value(sql.availability)), 0)
  await assert.rejects(database.exec("UPDATE catalog_products SET availability_mode='unlimited' WHERE id='p1'"), /product_availability_mode/)
  await assert.rejects(database.exec("UPDATE commerce_orders SET acceptance_status='refunded' WHERE id='o1'"), /order_acceptance_status/)
  await database.exec("INSERT INTO commerce_order_acceptances (id,order_id,decision,actor_id,note) VALUES ('a1','o1','accepted','u1','Confirmed')")
  await assert.rejects(database.exec("INSERT INTO commerce_order_acceptances (id,order_id,decision,actor_id,note) VALUES ('a2','o1','declined','u1','Changed')"), /unique/)
  await database.exec("UPDATE commerce_orders SET acceptance_status='declined' WHERE id='o1'")
  await database.exec(sql.refunds)
  assert.equal(await value("SELECT refund_status FROM commerce_orders WHERE id='o1'"), 'requested')
  await database.exec("INSERT INTO commerce_payment_audits (id,order_id,kind,charge_id,amount,currency) VALUES ('a','o1','payment_received','ch_test',100,'NGN')")
  const insert = "INSERT INTO commerce_refunds (id,order_id,charge_id,sequence,actor_id,amount,currency,status) VALUES "
  await database.exec(insert + "('f1','o1','ch_test',1,'u1',100,'NGN','processing')")
  await assert.rejects(database.exec(insert + "('f2','o1','ch_test',1,'u1',100,'NGN','processing')"), /unique/)
  await assert.rejects(database.exec("UPDATE commerce_refunds SET amount=0"), /full_refund_money/)
  const refundGuard = sql.refund_down.split(';')[0]
  assert.equal(await value(refundGuard), true)
  assert.equal(await value("SELECT status FROM commerce_orders WHERE id='o1'"), 'paid')
  await database.exec(`
    INSERT INTO commerce_quotes (id,customer_id,request,snapshot,expires_at) VALUES ('q2','u1','{}','{}',now());
    INSERT INTO commerce_orders (id,customer_id,quote_id,request_key,request_hash,customer_email,shipping,subtotal,delivery,total,currency,status,expires_at,acceptance_status)
      VALUES ('o2','u1','q2','key2','hash','fixture@example.test','{}',100,0,100,'NGN','paid',now(),'accepted');
    INSERT INTO commerce_order_items (id,order_id,product_id,snapshot,quantity,unit_price,position)
      VALUES ('i2','o2','p1','{"availability_mode":"supplier"}',1,100,0);
  `)
  await database.exec(sql.procurement)
  await database.exec(sql.external)
  await database.exec(sql.variants)
  assert.equal(Number(await value(sql.price)), 280000)
  await database.exec("UPDATE catalog_products SET availability_mode='owned_stock',stock=1 WHERE id='p1'; UPDATE catalog_gold_options SET stock=1 WHERE id='g1'")
  assert.equal(Number(await value(sql.price)), 280000)
  const variantGuard = sql.variant_down.split(';')[0]
  await database.exec(`INSERT INTO catalog_variants (id,product_id,sku,size,color,price,stock,image_ids,is_active)
    VALUES ('v1','p1','TEST-01','s','black',100,1,'[]',true)`)
  assert.equal(await value(variantGuard), true)
  await assert.rejects(database.exec("UPDATE commerce_reservations SET variant_id='v1' WHERE id='r1'"), /selection/)
  await database.exec(`INSERT INTO inventory_external_sales
    (id,reference,channel,product_id,snapshot,quantity,total,collected,status)
    VALUES ('s1','EXT1','offline','p1','{}',1,100,50,'deposit')`)
  await assert.rejects(database.exec("UPDATE inventory_external_sales SET collected=110"), /external_amounts/)
  const movement = "INSERT INTO inventory_movements (id,sale_id,product_id,kind,stock_before,stock_after,amount,reason,receipt,request_key) VALUES "
  await database.exec(movement + "('m1','s1','p1','sale',2,1,50,'sale','R1','key1')")
  await assert.rejects(database.exec(movement + "('m2','s1','p1','balance',1,1,50,'balance','R1','key2')"), /unique/)
  await assert.rejects(database.exec(movement + "('m3','s1','p1','balance',1,1,50,'balance','R2','key1')"), /unique/)
  const externalGuard = sql.external_down.split(';')[0]
  assert.equal(await value(externalGuard), true)
  assert.equal(await value("SELECT procurement_status FROM commerce_orders WHERE id='o2'"), 'pending')
  assert.equal(await value("SELECT procurement_status FROM commerce_orders WHERE id='o1'"), null)
  const event = "INSERT INTO commerce_procurement_events (order_id,sequence,request_key,actor_id,status,details) VALUES "
  await database.exec(event + "('o2',1,'key1','u1','ordered','{}')")
  await assert.rejects(database.exec(event + "('o2',2,'key1','u1','ordered','{}')"), /unique/)
  const procurementGuard = sql.procurement_down.split(';')[0]
  assert.equal(await value(procurementGuard), true)
  const guard = sql.downgrade.slice(0, sql.downgrade.indexOf(';'))
  assert.equal(await value(guard), true)
  await database.exec('CREATE SCHEMA empty_case; SET search_path TO empty_case;')
  await database.exec(sql.baseline + sql.upgrade + sql.refunds + sql.procurement)
  assert.equal(await value(procurementGuard), false)
  await database.exec(sql.external)
  assert.equal(await value(externalGuard), false)
  await database.exec(sql.variants)
  assert.equal(await value(variantGuard), false)
  await database.exec(sql.variant_down)
  await database.exec(sql.external_down)
  await database.exec(sql.procurement_down)
  assert.equal(await value(refundGuard), false)
  await database.exec(sql.refund_down)
  assert.equal(await value(guard), false)
  await database.exec(sql.downgrade)
  assert.equal(await value("SELECT to_regclass('empty_case.commerce_order_acceptances') IS NULL"), true)
  console.log('PostgreSQL WASM passed: migration, legacy records and snapshots, supplier SQL price/availability, constraints, unique decisions and guarded downgrade. No remote database or multi-connection load test.')
} finally {
  await database.close()
}
