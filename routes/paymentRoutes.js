const express = require("express");
const router = express.Router();
const {
  createPaymentIntent,
  paymobWebhook,
} = require("../controllers/paymentController");
const { verifyToken } = require("../middlewares/verifyToken");
router.post("/create-checkout", verifyToken, createPaymentIntent);
router.all("/paymob-webhook", paymobWebhook);
module.exports = router;
