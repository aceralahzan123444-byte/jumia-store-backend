// Importing the required modules
const express = require("express");
require("dotenv").config();
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const Logger = require("./middlewares/Logger");
const path = require("path");

// Init the express app
const app = express();

// Apply Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/images", express.static(path.join(__dirname, "images")));

// Connection To DataBase
require("./config/db");

// Apply Helmet Security
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// Apply Cors Security
const allowedOrigins = [
  "http://localhost:3000",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Apply Cookie Parser
app.use(cookieParser());

// Cusrtom Middleware
app.use(Logger);

// Routers
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/categories", require("./routes/categoriesRoutes"));
app.use("/api/products", require("./routes/productsRoutes"));
app.use("/api/orders", require("./routes/ordersRoutes"));
app.use("/api/payment", require("./routes/paymentRoutes"));
app.use("/api/cart", require("./routes/cart_itemsRoutes"));
app.use("/api/contact", require("./routes/contactRoutes"));

// Error Handler
app.use(require("./middlewares/Error").ErrorNotFoundHandler);
app.use(require("./middlewares/Error").ErrorServerHandler);
// Running The Server
const PORT = process.env.PORT || 8080;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
