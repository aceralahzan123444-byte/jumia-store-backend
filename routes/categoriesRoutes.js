const express = require("express");
const {
  getAllCategories,
  getCategoryById,
  postCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/categoriesController");
const router = express.Router();
const { verifyTokenAndAuthorizeAdmin } = require("../middlewares/verifyToken");

// API/CATEGORIES Get All Categories
router.route("/").get(getAllCategories);

// API/CATEGORIES/:id Get Single Category
router
  .route("/:id")
  .get(getCategoryById)
  .put(verifyTokenAndAuthorizeAdmin, updateCategory)
  .delete(verifyTokenAndAuthorizeAdmin, deleteCategory);

// API/CATEGORIES Post New Category
router.route("/").post(verifyTokenAndAuthorizeAdmin, postCategory);

module.exports = router;
