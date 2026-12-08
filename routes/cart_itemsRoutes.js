const express = require("express");
const router = express.Router();
const {
  addToCart,
  getCart,
  updateCart,
  deleteCart,
  clearCart,
} = require("../controllers/cart_itemsController");
const { verifyToken } = require("../middlewares/verifyToken");
router.post("/add", verifyToken, addToCart);
router.get("/", verifyToken, getCart);
router.put("/update", verifyToken, updateCart);
router.delete("/delete", verifyToken, deleteCart);
router.delete("/clear", verifyToken, clearCart);
module.exports = router;
