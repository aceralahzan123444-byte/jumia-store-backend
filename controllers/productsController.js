const asyncHandler = require("express-async-handler");
const redis = require("../config/redis-db");
const pool = require("../config/db");
const {
  postProductSchema,
  updateProductSchema,
} = require("../utils/product-schema");
const fs = require("fs");
const path = require("path");

const deleteImageFile = (imageurl) => {
  // Safety Guard
  if (!imageurl) return;

  // Clean Text Path
  const cleanPath = imageurl.startsWith("/") ? imageurl.slice(1) : imageurl;

  // Build the Absolute Path on the hard disk
  const fullpath = path.join(__dirname, "..", cleanPath);

  // Physically Delete from the start system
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
const withTimeout = (promise, ms = 1500) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Redis operation timeout")), ms),
    ),
  ]);

module.exports.getAllProducts = asyncHandler(async (_req, res) => {
  const cashKey = "products:all";

  try {
    const cachedProducts = await withTimeout(redis.get(cashKey), 1500);
    if (cachedProducts) {
      console.log("This products are from redis");
      return res.status(200).json({
        message: "Products Found Successfully (from redis)",
        product: JSON.parse(cachedProducts),
      });
    }
  } catch (err) {
    console.warn("Redis cache read skipped:", err.message);
  }

  const ProductList = await pool.query(
    `SELECT 
      products.*, 
      categories.name AS category_name, 
      categories.slug AS category_slug 
    FROM products
    LEFT JOIN categories ON products.foreignid = categories.id;`,
  );

  try {
    await withTimeout(
      redis.set(cashKey, JSON.stringify(ProductList.rows), "EX", 3600),
      1500,
    );
  } catch (err) {
    console.warn("Redis cache write skipped:", err.message);
  }

  console.log("This products are from psql");
  return res.status(200).json({
    message: "Products Found Successfully",
    product: ProductList.rows,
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
  const cashKey = `products:${id}`;
  const cachedProducts = await redis.get(cashKey);
  if (cachedProducts) {
    return res.status(200).json({
      message: "Products Found Successfully (from redis)",
      product: JSON.parse(cachedProducts),
    });
  }
  const ProductList = await pool.query(
    "SELECT * FROM products WHERE id = $1 ORDER BY createdat DESC",
    [id],
  );
  if (ProductList.rowCount === 0) {
    return res.status(404).json({ message: "Product Not Found" });
  }
  const product = ProductList.rows[0];
  await redis.set(cashKey, JSON.stringify(product), "EX", 3600);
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
  await redis.del("products:all");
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

  let productCheck = await pool.query("SELECT * FROM products WHERE id = $1", [
    id,
  ]);
  if (productCheck.rows.length === 0) {
    return res.status(404).json({ message: "The Main Product Not Found" });
  }
  const existingProduct = productCheck.rows[0];
  let { name, description, price, imageurl, stock, foreignid, old_price } =
    req.body;
  imageurl = req.file
    ? `/images/${req.file.filename}`
    : existingProduct.imageurl;
  name = name || existingProduct.name;
  description = description || existingProduct.description;
  price = price || existingProduct.price;
  stock = stock || existingProduct.stock;
  foreignid = foreignid || existingProduct.foreignid;
  old_price = old_price || existingProduct.old_price;
  productCheck = await pool.query(
    "UPDATE products SET name = $1, description = $2, price = $3, imageurl = $4, stock = $5, foreignid = $6, old_price = $7 WHERE id = $8 RETURNING id, name, description, price, imageurl, stock, foreignid, old_price",
    [name, description, price, imageurl, stock, foreignid, old_price, id],
  );
  if (req.file && existingProduct.imageurl) {
    deleteImageFile(existingProduct.imageurl);
  }
  await redis.del(`products:${id}`);
  await redis.del("products:all");
  return res.status(200).json({
    message: "Product Updated Successfully",
    product: productCheck.rows[0],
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
  let deleteQuery = await pool.query(
    "DELETE FROM products WHERE id = $1 RETURNING id , name, imageurl",
    [id],
  );
  if (deleteQuery.rowCount === 0) {
    return res.status(404).json({ message: "Product Not Found" });
  }
  const deletedProduct = deleteQuery.rows[0];
  deleteImageFile(deletedProduct.imageurl);
  await redis.del(`products:${id}`);
  await redis.del("products:all");
  return res.status(200).json({
    message: "Product Deleted Successfully",
    product: {
      id: deletedProduct.id,
      name: deletedProduct.name,
      imageurl: deletedProduct.imageurl,
    },
  });
});
