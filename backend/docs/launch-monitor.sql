-- Read-only review for a migrated 0210 Gold database. No customer data or costs.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '8s';
SELECT version_num AS applied_revision FROM alembic_version;

-- Review advertised options against supplier confirmation and the storefront.
-- Minimum weight only for ranges. Stock is physical, before active reservations.
SELECT p.slug, p.availability_mode, p.supplier_available, o.karat, o.weight_grams,
       o.max_weight_grams, o.stock, round(o.weight_grams * r.rate) AS minimum_ngn,
       CASE WHEN o.id IS NULL THEN 'no active gold options'
            WHEN r.rate IS NULL OR r.rate <= 0 THEN 'no usable approved selling rate'
            WHEN p.making_charge <> 0 OR p.retail_addition_fixed <> 0 OR
                 p.retail_addition_per_gram <> 0 OR p.retail_addition_percent <> 0 THEN 'review duplicate charges'
            WHEN p.availability_mode = 'supplier' AND NOT p.supplier_available THEN 'supplier unavailable'
            WHEN p.availability_mode = 'owned_stock' AND o.stock = 0 THEN 'out of stock'
            ELSE 'verify price and weight' END AS review
FROM catalog_products p
LEFT JOIN catalog_gold_options o ON o.product_id = p.id AND o.is_active
LEFT JOIN catalog_gold_purities k ON k.karat = o.karat AND k.is_active
LEFT JOIN catalog_gold_rates r ON r.karat = k.karat AND r.basis = 'selling'
    AND (r.expires_at IS NULL OR r.expires_at > now())
WHERE p.status = 'active' AND p.uses_gold_options
ORDER BY p.slug, o.karat, o.weight_grams;

SELECT status, acceptance_status, count(*) FROM commerce_orders
WHERE status = 'payment_review' OR (status = 'paid' AND acceptance_status = 'pending')
GROUP BY status, acceptance_status;
SELECT status, count(*) FROM commerce_refunds GROUP BY status;
SELECT state, count(*), count(*) FILTER (WHERE state IN ('queued', 'retry', 'sending')
    AND due_at < now() - interval '5 minutes') AS overdue
FROM order_email_outbox GROUP BY state;
ROLLBACK;
