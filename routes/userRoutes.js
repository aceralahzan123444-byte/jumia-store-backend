const {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require("../controllers/userController");
const express = require("express");
const router = express.Router();
const {
  verifyTokenAndAuthorizeAdmin,
  verifyTokenAndAuthorize,
} = require("../middlewares/verifyToken");

// API/USERS Get All Users
router.route("/").get(verifyTokenAndAuthorizeAdmin, getAllUsers);

// API/USERS/:id Get Single User
router
  .route("/:id")
  .get(verifyTokenAndAuthorize, getUserById)
  .put(verifyTokenAndAuthorize, updateUser)
  .delete(verifyTokenAndAuthorize, deleteUser);
module.exports = router;
