const asyncHandler = require("express-async-handler");
const pool = require("../config/db");
const redis = require("../config/redis-db");
const { safeRedisOp } = require("../utils/safeRedis");

/**
 *  @desc POST PRODUCTS TO CART
 *  @route /api/cart/add
 *  @method POST
 *  @access public
 *  @returns Array of Products
 */
module.exports.addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const userId = req.user.id;
  const CheckProduct = await pool.query(
    "SELECT * FROM products WHERE id = $1",
    [productId],
  );
  if (CheckProduct.rows.length === 0) {
    return res.status(404).json({ message: "Product not found" });
  }
  const result = await pool.query(
    "INSERT INTO cart_items (user_id, product_id, quantity) VALUES ($1, $2, $3) ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = cart_items.quantity + $3 RETURNING *",
    [userId, productId, quantity],
  );
  await safeRedisOp(() => redis.del(`cart:${userId}`), "del cart");
  return res.status(200).json({
    message: "Product added to cart",
    cart: result.rows,
  });
});

/**
 *  @desc GET ALL PRODUCTS IN CART
 *  @route /api/cart
 *  @method GET
 *  @access public
 *  @returns Array of Products
 */
module.exports.getCart = asyncHandler(async (req, res) => {
  const cashKey = `cart:${req.user.id}`;
  const cachedCart = await safeRedisOp(() => redis.get(cashKey), "get cart");
  if (cachedCart) {
    return res.status(200).json({
      message: "Products in cart",
      cart: JSON.parse(cachedCart),
    });
  }
  const userId = req.user.id;
  const result = await pool.query(
    `SELECT 
        ci.id AS cart_items_id,
        p.id AS product_id,
        p.name AS product_name, 
        p.imageurl AS product_imageurl,
        p.price AS product_price,
        p.old_price AS product_old_price,
        ci.quantity
     FROM cart_items ci 
     INNER JOIN products p ON ci.product_id = p.id 
     WHERE ci.user_id = $1`,
    [userId],
  );
  const totalPrice = result.rows.reduce((acc, item) => {
    return acc + Number(item.product_price) * item.quantity;
  }, 0);
  const responseData = {
    cart: result.rows,
    totalPrice: totalPrice.toFixed(2),
  };
  await safeRedisOp(() => redis.set(cashKey, JSON.stringify(responseData), "EX", 3600), "set cart");
  return res.status(200).json({
    message: "Products in cart",
    ...responseData,
  });
});

/**
 *  @desc UPDATE PRODUCTS FROM CART
 *  @route /api/cart/update
 *  @method PUT
 *  @access public
 *  @returns Array of Product
 */
module.exports.updateCart = asyncHandler(async (req, res) => {
  const { productId, quantity } = req.body;
  const userId = req.user.id;
  if (quantity <= 0) {
    return res.status(400).json({ message: "Quantity Must Be Greater Than 0" });
  }
  const result = await pool.query(
    "UPDATE cart_items SET quantity = $1 WHERE user_id = $2 AND product_id = $3 RETURNING *",
    [quantity, userId, productId],
  );
  if (result.rowCount === 0) {
    return res.status(404).json({ message: "Product Not Found" });
  }
  await safeRedisOp(() => redis.del(`cart:${userId}`), "del cart");
  return res.status(200).json({
    message: "Product Updated in cart",
    cart: result.rows,
  });
});

/**
 *  @desc DELETE SINGLE PRODUCTS FROM CART
 *  @route /api/cart/delete
 *  @method DELETE
 *  @access public
 *  @returns Array of Products
 */
module.exports.deleteCart = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { productId } = req.body;
  const result = await pool.query(
    "DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2",
    [userId, productId],
  );
  if (result.rowCount === 0) {
    return res.status(404).json({ message: "Product Not Found" });
  }
  await safeRedisOp(() => redis.del(`cart:${userId}`), "del cart");
  return res.status(200).json({
    message: "Product Deleted from cart",
  });
});

/**
 *  @desc DELETE ALL PRODUCTS FROM CART
 *  @route /api/cart/delete
 *  @method DELETE
 *  @access public
 *  @returns Array of Products
 */
module.exports.clearCart = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  await pool.query("DELETE FROM cart_items WHERE user_id = $1", [userId]);
  await safeRedisOp(() => redis.del(`cart:${userId}`), "del cart");
  return res.status(200).json({ message: "Cart Cleared" });
});

/**
 * @desc DELETE ALL PRODUCTS FROM CART
 * @route /api/cart/clear
 * @method DELETE
 * @access public
 * @returns Array of Products
 */
module.exports.paymobClearCart = async (userId) => {
  await pool.query("DELETE FROM cart_items WHERE user_id = $1", [userId]);
  await safeRedisOp(() => redis.del(`cart:${userId}`), "del cart");
  return true;
};
