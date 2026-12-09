const asyncHandler = require("express-async-handler");
const redis = require("../config/redis-db");
const pool = require("../config/db");
const {
  postProductSchema,
  updateProductSchema,
} = require("../utils/product-schema");
const fs = require("fs");
const path = require("path");

const withTimeout = (promise, ms = 1500) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Redis operation timeout")), ms),
    ),
  ]);

const safeRedisOp = async (fn, label) => {
  try {
    return await withTimeout(fn(), 1500);
  } catch (err) {
    console.warn(`Redis ${label} skipped:`, err.message);
    return null;
  }
};

const deleteImageFile = (imageurl) => {
  if (!imageurl) return;

  const cleanPath = imageurl.startsWith("/") ? imageurl.slice(1) : imageurl;
  const fullpath = path.join(__dirname, "..", cleanPath);

  fs.unlink(fullpath, (err) => {
    if (err) {
      console.log("لم يتم العثور على ملف", err.message);
    } else {
      console.log("تم حذف الملف", cleanPath);
    }
  });
};

/**
 *  @desc GET ALL PRODUCTS
 *  @route /api/products
 *  @method GET
 *  @access public
 *  @returns Array of Products
 */
module.exports.getAllProducts = asyncHandler(async (_req, res) => {
  const cacheKey = "products:all";

  const cachedProducts = await safeRedisOp(
    () => redis.get(cacheKey),
    "get products:all",
  );
  if (cachedProducts) {
    console.log("This products are from redis");
    return res.status(200).json({
      message: "Products Found Successfully (from redis)",
      product: JSON.parse(cachedProducts),
    });
  }

  const productList = await pool.query(
    `SELECT 
      products.*, 
      categories.name AS category_name, 
      categories.slug AS category_slug 
    FROM products
    LEFT JOIN categories ON products.foreignid = categories.id;`,
  );

  await safeRedisOp(
    () => redis.set(cacheKey, JSON.stringify(productList.rows), "EX", 3600),
    "set products:all",
  );

  console.log("This products are from psql");
  return res.status(200).json({
    message: "Products Found Successfully",
    product: productList.rows,
  });
});

/**
 *  @desc GET SINGLE PRODUCT
 *  @route /api/products/:id
 *  @method GET
 *  @access public
 *  @returns Array of Single Product
 */
module.exports.getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const cacheKey = `products:${id}`;

  const cachedProduct = await safeRedisOp(
    () => redis.get(cacheKey),
    `get ${cacheKey}`,
  );
  if (cachedProduct) {
    return res.status(200).json({
      message: "Product Found Successfully (from redis)",
      product: JSON.parse(cachedProduct),
    });
  }

  const productList = await pool.query(
    "SELECT * FROM products WHERE id = $1 ORDER BY createdat DESC",
    [id],
  );
  if (productList.rowCount === 0) {
    return res.status(404).json({ message: "Product Not Found" });
  }

  const product = productList.rows[0];
  await safeRedisOp(
    () => redis.set(cacheKey, JSON.stringify(product), "EX", 3600),
    `set ${cacheKey}`,
  );

  return res.status(200).json({
    message: "Product Found Successfully",
    product: product,
  });
});

/**
 *  @desc POST NEW PRODUCT
 *  @route /api/products
 *  @method POST
 *  @access public
 *  @returns Array of Single Product
 */
module.exports.postProduct = asyncHandler(async (req, res) => {
  const validation = postProductSchema.safeParse(req.body);
  if (!validation.success) {
    return res
      .status(400)
      .json({ message: validation.error.issues[0].message });
  }

  const { name, description, price, imageurl, stock, foreignid } = req.body;
  const imageUrlPath = req.file ? `/images/${req.file.filename}` : imageurl;
  const newProductQuery = await pool.query(
    "INSERT INTO products (name, description, price, imageurl, stock, foreignid) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, description, price, imageurl, stock, foreignid",
    [name, description, price, imageUrlPath, stock, foreignid],
  );
  const newProduct = newProductQuery.rows[0];

  await safeRedisOp(() => redis.del("products:all"), "del products:all");

  return res
    .status(201)
    .json({ message: "Product Created Successfully", product: newProduct });
});

/**
 *  @desc PUT UPDATE PRODUCT
 *  @route /api/products/:id
 *  @method PUT
 *  @access public
 *  @returns Array of Single Product
 */
module.exports.updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const validation = updateProductSchema.safeParse(req.body);
  if (!validation.success) {
    return res
      .status(400)
      .json({ message: validation.error.issues[0].message });
  }

  const productCheck = await pool.query(
    "SELECT * FROM products WHERE id = $1",
    [id],
  );
  if (productCheck.rows.length === 0) {
    return res.status(404).json({ message: "The Main Product Not Found" });
  }

  const existingProduct = productCheck.rows[0];
  const imageurl = req.file
    ? `/images/${req.file.filename}`
    : existingProduct.imageurl;
  const name = req.body.name || existingProduct.name;
  const description = req.body.description || existingProduct.description;
  const price = req.body.price || existingProduct.price;
  const stock = req.body.stock || existingProduct.stock;
  const foreignid = req.body.foreignid || existingProduct.foreignid;
  const old_price = req.body.old_price || existingProduct.old_price;

  const updateQuery = await pool.query(
    "UPDATE products SET name = $1, description = $2, price = $3, imageurl = $4, stock = $5, foreignid = $6, old_price = $7 WHERE id = $8 RETURNING id, name, description, price, imageurl, stock, foreignid, old_price",
    [name, description, price, imageurl, stock, foreignid, old_price, id],
  );

  if (req.file && existingProduct.imageurl) {
    deleteImageFile(existingProduct.imageurl);
  }

  await safeRedisOp(() => redis.del(`products:${id}`), `del products:${id}`);
  await safeRedisOp(() => redis.del("products:all"), "del products:all");

  return res.status(200).json({
    message: "Product Updated Successfully",
    product: updateQuery.rows[0],
  });
});
/**
 *  @desc Delete a single Product
 *  @route /api/products/:id
 *  @method DELETE
 *  @access public
 *  @returns Array of Single Product
 */
module.exports.deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const deleteQuery = await pool.query(
    "DELETE FROM products WHERE id = $1 RETURNING id, name, imageurl",
    [id],
  );
  if (deleteQuery.rowCount === 0) {
    return res.status(404).json({ message: "Product Not Found" });
  }

  const deletedProduct = deleteQuery.rows[0];
  deleteImageFile(deletedProduct.imageurl);

  await safeRedisOp(() => redis.del(`products:${id}`), `del products:${id}`);
  await safeRedisOp(() => redis.del("products:all"), "del products:all");

  return res.status(200).json({
    message: "Product Deleted Successfully",
    product: {
      id: deletedProduct.id,
      name: deletedProduct.name,
      imageurl: deletedProduct.imageurl,
    },
  });
});
