const express = require("express");
const { contactMessages } = require("../controllers/contactController");
const router = express.Router();

// API/CONTACT/MEASSAGES
router.post("/message", contactMessages);
module.exports = router;
