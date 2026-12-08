const express = require("express");
const router = express.Router();
const {
  getAllOrders,
  getUserOrders,
  getOrderById,
  CreateOrder,
  updateOrder,
  deleteOrder,
} = require("../controllers/orderController");
const {
  verifyTokenAndAuthorize,
  verifyTokenAndAuthorizeAdmin,
} = require("../middlewares/verifyToken");

// Get All AND POST Orders
router
  .route("/")
  .get(verifyTokenAndAuthorizeAdmin, getAllOrders)
  .post(verifyTokenAndAuthorize, CreateOrder);

// Get Single Order
router
  .route("/:id")
  .get(verifyTokenAndAuthorizeAdmin, getOrderById)
  .put(verifyTokenAndAuthorize, updateOrder)
  .delete(verifyTokenAndAuthorize, deleteOrder);

// Get Single User Order
router.route("/user/:id").get(verifyTokenAndAuthorize, getUserOrders);
module.exports = router;
