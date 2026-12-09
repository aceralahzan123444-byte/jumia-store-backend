const asyncHandler = require("express-async-handler");
const redis = require("../config/redis-db");
const pool = require("../config/db");
const {
  postCategorySchema,
  updateCategorySchema,
} = require("../utils/category-schema");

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

/**
 *  @desc GET ALL CATEGORIES
 *  @route /api/categories
 *  @method GET
 *  @access public
 *  @returns Array of Categories
 */
module.exports.getAllCategories = asyncHandler(async (_req, res) => {
  const cacheKey = "categories:all";

  const cachedCategories = await safeRedisOp(
    () => redis.get(cacheKey),
    "get categories:all",
  );
  if (cachedCategories) {
    console.log("This categories are from redis");
    return res.status(200).json({
      message: "Categories Found Successfully (from redis)",
      category: JSON.parse(cachedCategories),
    });
  }

  const categoryList = await pool.query(
    "SELECT * FROM categories ORDER BY created_at DESC",
  );

  await safeRedisOp(
    () => redis.set(cacheKey, JSON.stringify(categoryList.rows), "EX", 3600),
    "set categories:all",
  );

  console.log("This categories are from psql");
  return res.status(200).json({
    message: "Categories Found Successfully",
    category: categoryList.rows,
  });
});

/**
 *  @desc GET SINGLE CATEGORY
 *  @route /api/categories/:id
 *  @method GET
 *  @access public
 *  @returns Array of Single Category
 */
module.exports.getCategoryById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const cacheKey = `categories:${id}`;

  const cachedCategory = await safeRedisOp(
    () => redis.get(cacheKey),
    `get ${cacheKey}`,
  );
  if (cachedCategory) {
    console.log("This category is from redis");
    return res.status(200).json({
      message: "Category Found Successfully (from redis)",
      category: JSON.parse(cachedCategory),
    });
  }

  const categoryList = await pool.query(
    "SELECT * FROM categories WHERE id = $1 ORDER BY created_at DESC",
    [id],
  );
  if (categoryList.rowCount === 0) {
    return res.status(404).json({ message: "Category Not Found" });
  }

  const category = categoryList.rows[0];
  await safeRedisOp(
    () => redis.set(cacheKey, JSON.stringify(category), "EX", 3600),
    `set ${cacheKey}`,
  );

  return res.status(200).json({
    message: "Category Found Successfully",
    category: category,
  });
});

/**
 *  @desc POST NEW CATEGORY
 *  @route /api/categories
 *  @method POST
 *  @access public
 *  @returns Array of Single Category
 */
module.exports.postCategory = asyncHandler(async (req, res) => {
  const validation = postCategorySchema.safeParse(req.body);
  if (!validation.success) {
    return res
      .status(400)
      .json({ message: validation.error.issues[0].message });
  }

  const { name, slug } = req.body;
  const categorySlug = slug || name.toLowerCase().trim().replace(/\s+/g, "-");
  const slugCheck = await pool.query(
    "SELECT * FROM categories WHERE slug = $1",
    [categorySlug],
  );
  if (slugCheck.rows.length > 0) {
    return res.status(400).json({ message: "Slug Already Exist" });
  }

  const newCategoryQuery = await pool.query(
    "INSERT INTO categories (name, slug) VALUES ($1, $2) RETURNING id, name, slug, created_at",
    [name, categorySlug],
  );
  const newCategory = newCategoryQuery.rows[0];

  await safeRedisOp(() => redis.del("categories:all"), "del categories:all");
  await safeRedisOp(() => redis.del("products:all"), "del products:all");

  return res
    .status(201)
    .json({ message: "Category Created Successfully", category: newCategory });
});

/**
 *  @desc PUT UPDATE CATEGORY
 *  @route /api/categories/:id
 *  @method PUT
 *  @access public
 *  @returns Array of Single Category
 */
module.exports.updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const validation = updateCategorySchema.safeParse(req.body);
  if (!validation.success) {
    return res
      .status(400)
      .json({ message: validation.error.issues[0].message });
  }

  const categoryCheck = await pool.query(
    "SELECT * FROM categories WHERE id = $1",
    [id],
  );
  if (categoryCheck.rows.length === 0) {
    return res.status(404).json({ message: "The Main Category Not Found" });
  }

  const existingCategory = categoryCheck.rows[0];
  const name = req.body.name || existingCategory.name;
  const slug = req.body.slug || existingCategory.slug;

  const updateQuery = await pool.query(
    "UPDATE categories SET name = $1, slug = $2 WHERE id = $3 RETURNING id, name, slug, created_at",
    [name, slug, id],
  );

  await safeRedisOp(
    () => redis.del(`categories:${id}`),
    `del categories:${id}`,
  );
  await safeRedisOp(() => redis.del("categories:all"), "del categories:all");
  await safeRedisOp(() => redis.del("products:all"), "del products:all");

  return res.status(200).json({
    message: "Category Updated Successfully",
    category: updateQuery.rows[0],
  });
});

/**
 *  @desc Delete a single Category
 *  @route /api/categories/:id
 *  @method DELETE
 *  @access public
 *  @returns Array of Single Category
 */
module.exports.deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const deleteQuery = await pool.query(
    "DELETE FROM categories WHERE id = $1 RETURNING id",
    [id],
  );
  if (deleteQuery.rowCount === 0) {
    return res.status(404).json({ message: "Category Not Found" });
  }

  const deletedCategory = deleteQuery.rows[0];
  await safeRedisOp(
    () => redis.del(`categories:${id}`),
    `del categories:${id}`,
  );
  await safeRedisOp(() => redis.del("categories:all"), "del categories:all");
  await safeRedisOp(() => redis.del("products:all"), "del products:all");

  return res.status(200).json({
    message: "Category Deleted Successfully",
    category: deletedCategory,
  });
});
