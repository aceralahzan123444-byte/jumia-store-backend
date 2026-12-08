const express = require("express");
const {
  registerUser,
  loginUser,
  getCurrentUser,
  logoutUser,
} = require("../controllers/authController");
const { verifyToken } = require("../middlewares/verifyToken");
const router = express.Router();

// API/AUTH/REGISTER
router.post("/register", registerUser);

// API/AUTH/LOGIN
router.post("/login", loginUser);

// API/AUTH/ME
router.get("/me", verifyToken, getCurrentUser);

// API/AUTH/LOGOUT
router.post("/logout", logoutUser);
module.exports = router;
