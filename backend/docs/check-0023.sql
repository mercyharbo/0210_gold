-- For a target at 0022 only. Run before 0023 to identify active products needing review.
BEGIN READ ONLY;
SELECT version_num FROM alembic_version;
WITH active_gold AS (
    SELECT p.sku, p.name, p.making_charge, p.retail_addition_fixed,
           p.retail_addition_per_gram, p.retail_addition_percent,
           ARRAY(
               SELECT r.karat FROM catalog_gold_rates r
               WHERE r.basis = 'supplier' AND (
                   EXISTS (SELECT 1 FROM catalog_product_options o
                           WHERE o.product_id = p.id AND o.kind = 'gold_karats' AND o.value = r.karat)
                   OR EXISTS (SELECT 1 FROM catalog_gold_options g
                              WHERE g.product_id = p.id AND g.is_active AND g.karat = r.karat)
               ) ORDER BY r.karat
           ) AS supplier_karats
    FROM catalog_products p
    WHERE p.status = 'active' AND p.is_gold_karat_priced
)
SELECT * FROM active_gold
WHERE cardinality(supplier_karats) > 0 OR making_charge <> 0
   OR retail_addition_fixed <> 0 OR retail_addition_per_gram <> 0 OR retail_addition_percent <> 0
ORDER BY sku, name;
ROLLBACK;
