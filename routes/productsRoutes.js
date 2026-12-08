const express = require("express");
const router = express.Router();
const {
  getAllProducts,
  getProductById,
  postProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productsController");
const { verifyTokenAndAuthorizeAdmin } = require("../middlewares/verifyToken");
const Filesmiddleware = require("../middlewares/Filesmiddleware");

// Get All AND POST Products
router
  .route("/")
  .get(getAllProducts)
  .post(
    Filesmiddleware.single("imageurl"),
    verifyTokenAndAuthorizeAdmin,
    postProduct,
  );

// Get Single Product
router
  .route("/:id")
  .get(getProductById)
  .put(
    Filesmiddleware.single("imageurl"),
    verifyTokenAndAuthorizeAdmin,
    updateProduct,
  )
  .delete(verifyTokenAndAuthorizeAdmin, deleteProduct);

module.exports = router;

