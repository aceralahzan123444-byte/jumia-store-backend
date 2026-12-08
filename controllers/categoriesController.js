const asyncHandler = require("express-async-handler");
const redis = require("../config/redis-db");
const pool = require("../config/db");
const {
  postCategorySchema,
  updateCategorySchema,
} = require("../utils/category-schema");

/**
 *  @desc GET ALL CATEGORIES
 *  @route /api/categories
 *  @method GET
 *  @access public
 *  @returns Array of Categories
 */
module.exports.getAllCategories = asyncHandler(async (_req, res) => {
  const cashKey = "categories:all";
  const cachedCategories = await redis.get(cashKey);
  if (cachedCategories) {
    console.log("This categories are from redis");
    return res.status(200).json({
      message: "Categories Found Successfully (from redis)",
      category: JSON.parse(cachedCategories),
    });
  }
  const CategoryList = await pool.query(
    "SELECT * FROM categories ORDER BY created_at DESC",
  );
  await redis.set(cashKey, JSON.stringify(CategoryList.rows), "EX", 3600);
  console.log("This categories are from psql");
  return res.status(200).json({
    message: "Categories Found Successfully",
    category: CategoryList.rows,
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
  const cashKey = `categories:${id}`;
  const cachedCategories = await redis.get(cashKey);
  if (cachedCategories) {
    return res.status(200).json({
      message: "Categories Found Successfully (from redis)",
      category: JSON.parse(cachedCategories),
    });
  }
  const CategoryList = await pool.query(
    "SELECT * FROM categories WHERE id = $1 ORDER BY created_at DESC",
    [id],
  );
  if (CategoryList.rowCount === 0) {
    return res.status(404).json({ message: "Category Not Found" });
  }
  const category = CategoryList.rows[0];
  await redis.set(cashKey, JSON.stringify(category), "EX", 3600);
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
  await redis.del("categories:all");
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
  let { name, slug } = req.body;
  slug = slug || existingCategory.slug;
  name = name || existingCategory.name;
  const updateQuery = await pool.query(
    "UPDATE categories SET name = $1,  slug = $2 WHERE id = $3 RETURNING id, name, slug, created_at",
    [name, slug, id],
  );
  await redis.del(`categories:${id}`);
  await redis.del("categories:all");
  await redis.del("products:all");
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
  await redis.del(`categories:${id}`);
  await redis.del("categories:all");
  await redis.del("products:all");
  return res.status(200).json({
    message: "Category Deleted Successfully",
    category: deleteQuery.rows[0],
  });
});
