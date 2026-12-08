-- SELECT THE BILLING INFORMATION OF THE USER
SELECT
    u.username AS username,
    u.email AS email,
    u.phone_number AS phone_number,
    ot.order_id AS order_id,
    ot.quantity AS quantity,
    ot.unit_price AS unit_price,
    p.id AS product_id,
    p.name AS product_name,
    p.price AS product_price,
    p.description AS product_description,
    c.name AS category_name
FROM
    orders o
    INNER JOIN users u ON o.userid = u.id
    INNER JOIN order_items ot ON o.id = ot.order_id
    INNER JOIN products p ON p.id = ot.product_id
    INNER JOIN categories c ON p.foreignid = c.id;

-- ALTER THE USER ID TO GENERATE A RANDOM ID
ALTER TABLE users
ALTER COLUMN id
DROP DEFAULT,
ALTER COLUMN id TYPE uuid USING gen_random_uuid (),
ALTER COLUMN id
SET DEFAULT gen_random_uuid ();

-- ALTER THE ORDER ID TO GENERATE A RANDOM ID
ALTER TABLE orders
ALTER COLUMN id
DROP DEFAULT,
ALTER COLUMN userid
DROP DEFAULT,
ALTER COLUMN id TYPE uuid USING gen_random_uuid (),
ALTER COLUMN id
SET DEFAULT gen_random_uuid (),
ALTER COLUMN userid TYPE uuid USING gen_random_uuid ();

-- ALTER THE ID OF THE CATEGORIES TO GENERATE A RANDOM ID
ALTER TABLE categories
ALTER COLUMN id
DROP DEFAULT,
ALTER COLUMN id TYPE uuid USING gen_random_uuid (),
ALTER COLUMN id
SET DEFAULT gen_random_uuid ();

-- ALTER THE ID OF THE ORDER ITEM TO GENERATE A RANDOM ID
ALTER TABLE order_items
ALTER COLUMN id
DROP DEFAULT,
ALTER COLUMN order_id
DROP DEFAULT,
ALTER COLUMN product_id
DROP DEFAULT,
ALTER COLUMN quantity
DROP DEFAULT,
ALTER COLUMN id TYPE uuid USING gen_random_uuid (),
ALTER COLUMN order_id TYPE uuid USING gen_random_uuid (),
ALTER COLUMN product_id TYPE uuid USING gen_random_uuid (),
ALTER COLUMN quantity TYPE INTEGER USING 1,
ALTER COLUMN id
SET DEFAULT gen_random_uuid (),
ALTER COLUMN quantity
SET DEFAULT 1;

-- ALTER THE ID OF THE PRODUCTS TO GENERATE A RANDOM ID
ALTER TABLE products
ALTER COLUMN id
DROP DEFAULT,
ALTER COLUMN foreignid
DROP DEFAULT,
ALTER COLUMN stock
DROP DEFAULT,
ALTER COLUMN id TYPE uuid USING gen_random_uuid (),
ALTER COLUMN id
SET DEFAULT gen_random_uuid (),
ALTER COLUMN foreignid TYPE uuid USING gen_random_uuid (),
ALTER COLUMN stock TYPE INTEGER USING 1,
ALTER COLUMN stock
SET DEFAULT 1;