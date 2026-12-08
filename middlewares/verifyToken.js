// Importing the required modules
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

// Verify Token Middleware
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : req.cookies?.access_token;

  if (!token) {
    return res.status(401).json({ message: "No token provided" });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    console.log("Token Verified Successfully");
    next();
  } catch (err) {
    return res.status(401).json({ message: "unauthorized" });
  }
};

// Verify Token and authorize the User
const verifyTokenAndAuthorize = (req, res, next) => {
  verifyToken(req, res, async () => {
    try {
      if (req.user.role === "isAdmin") {
        return next();
      }
      if (req.params.id === req.user.id) {
        return next();
      }
      if (!req.params.id) {
        return next();
      }
      const order = await pool.query("SELECT * FROM orders WHERE id = $1", [
        req.params.id,
      ]);
      if (order.rows.length === 0) {
        return res.status(403).json({ message: "unauthorized" });
      }
      if (order.rows[0].userid === req.user.id) {
        return next();
      } else {
        return res.status(403).json({ message: "unauthorized" });
      }
    } catch (err) {
      return res.status(401).json({ message: "Internal Server Error" });
    }
  });
};

// Verify Token and authorize the Admin
const verifyTokenAndAuthorizeAdmin = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user.role === "isAdmin") {
      console.log("Token And Authorized The Admin Verified Successfully");
      next();
    } else {
      return res.status(403).json({ message: "unauthorized" });
    }
  });
};

module.exports = {
  verifyToken,
  verifyTokenAndAuthorize,
  verifyTokenAndAuthorizeAdmin,
};
