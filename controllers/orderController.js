const asyncHandler = require("express-async-handler");
const redis = require("../config/redis-db");
const pool = require("../config/db");
const {
  postOrderSchema,
  updateOrderSchema,
} = require("../utils/orders-schema");
const { safeRedisOp } = require("../utils/safeRedis");

/**
 *  @desc GET ALL ORDERS
 *  @route /api/orders
 *  @method GET
 *  @access pub3lic
 *  @returns Array of Orders
 */
module.exports.getAllOrders = asyncHandler(async (_req, res) => {
  const cashKey = "orders:all";
  const cachedOrders = await safeRedisOp(
    () => redis.get(cashKey),
    "get orders:all",
  );
  if (cachedOrders) {
    return res.status(200).json({
      message: "Orders Found Successfully (from redis)",
      order: JSON.parse(cachedOrders),
    });
  }
  const OrderList = await pool.query(
    `SELECT 
      o.id,
      o.userid,
      o.totalprice,
      o.shippingaddress,
      o.paymentmethod,
      o.status,
      o.createdat,
      u.username AS username
    FROM orders o
    LEFT JOIN users u ON o.userid = u.id
    ORDER BY o.createdat DESC;
  `,
  );
  await safeRedisOp(
    () => redis.set(cashKey, JSON.stringify(OrderList.rows), "EX", 3600),
    "set orders:all",
  );
  console.log("This orders are from psql");
  return res.status(200).json({
    message: "Orders Found Successfully",
    order: OrderList.rows,
  });
});

/**
 *  @desc GET The user ORDER
 *  @route /api/orders/:id
 *  @method GET
 *  @access public
 *  @returns Array of Single Order
 */
module.exports.getUserOrders = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const cashKey = `user:${id}`;
  const cachedOrders = await safeRedisOp(
    () => redis.get(cashKey),
    "get user:orders",
  );
  if (cachedOrders) {
    return res.status(200).json({
      message: "Order Found Successfully (from redis)",
      order: JSON.parse(cachedOrders),
    });
  }
  const query = `
    SELECT 
      o.id AS order_id,
      o.userid,
      o.totalprice,
      o.shippingaddress,
      o.paymentmethod,
      o.status,
      o.createdat,
      ot.quantity,
      ot.unit_price,
      p.id AS product_id,
      p.name AS product_name,
      p.price AS product_price,
      p.description AS product_description,
      p.imageurl AS product_image
    FROM orders o
    LEFT JOIN order_items ot ON o.id = ot.order_id
    LEFT JOIN products p ON ot.product_id = p.id
    WHERE o.userid = $1
    ORDER BY o.createdat DESC;
  `;
  const OrderList = await pool.query(query, [id]);
  if (OrderList.rowCount === 0) {
    return res.status(404).json({ message: "Order Not Found" });
  }
  const ordersMap = {};
  OrderList.rows.forEach((row) => {
    if (!ordersMap[row.order_id]) {
      ordersMap[row.order_id] = {
        id: row.order_id,
        userid: row.userid,
        totalprice: row.totalprice,
        shippingaddress: row.shippingaddress,
        paymentmethod: row.paymentmethod,
        status: row.status,
        createdat: row.createdat,
        items: [],
      };
    }
    if (row.product_id) {
      ordersMap[row.order_id].items.push({
        product_id: row.product_id,
        name: row.product_name,
        price: row.product_price,
        quantity: row.quantity,
        unit_price: row.unit_price,
        imageurl: row.product_image,
      });
    }
  });

  const formattedOrders = Object.values(ordersMap);
  await safeRedisOp(
    () => redis.set(cashKey, JSON.stringify(formattedOrders), "EX", 3600),
    "set user:orders",
  );
  console.log("This orders are from psql");
  return res.status(200).json({
    message: "Order Found Successfully",
    order: formattedOrders,
  });
});

/**
 *  @desc GET SINGLE ORDER
 *  @route /api/orders/:id
 *  @method GET
 *  @access public
 *  @returns Array of Single Order
 */
module.exports.getOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const cashKey = `detail:${id}`;
  const cachedOrders = await safeRedisOp(
    () => redis.get(cashKey),
    "get order:detail",
  );
  if (cachedOrders) {
    return res.status(200).json({
      message: "Order Found Successfully (from redis)",
      order: JSON.parse(cachedOrders),
    });
  }
  const Orderlist = await pool.query(
    "SELECT u.username AS username, u.email AS email, u.phone_number AS phone_number, ot.order_id AS order_id, ot.quantity AS quantity, ot.unit_price AS unit_price, p.id AS product_id, p.name AS product_name, p.price AS product_price, p.description AS product_description, c.name AS category_name FROM orders o INNER JOIN users u ON o.userid = u.id INNER JOIN order_items ot ON o.id = ot.order_id INNER JOIN products p ON p.id = ot.product_id INNER JOIN categories c ON p.foreignid = c.id WHERE o.id = $1;",
    [id],
  );
  if (Orderlist.rowCount === 0) {
    return res.status(404).json({ message: "Order Not Found" });
  }
  const order = Orderlist.rows;
  await safeRedisOp(
    () => redis.set(cashKey, JSON.stringify(order), "EX", 3600),
    "set order:detail",
  );
  return res.status(200).json({
    message: "Order Found Successfully",
    order: order,
  });
});

/**
 *  @desc POST NEW ORDER
 *  @route /api/orders
 *  @method POST
 *  @access public
 *  @returns Array of Single Order
 */
module.exports.CreateOrder = asyncHandler(async (req, res) => {
  const result = postOrderSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: result.error.issues[0].message });
  }
  const client = await pool.connect();
  try {
    //     1/ START A TRANSACTION
    await client.query("BEGIN");
    const { items, userid, shippingaddress, paymentmethod } = req.body;
    let totalPrice = 0;
    const itemsToinsert = [];
    //     2/ SELECT THE PRODUCT BY THE PRODUCT_ID
    for (const item of items) {
      const productResult = await client.query(
        "SELECT price, stock FROM products WHERE id = $1",
        [item.product_id],
      );
      //     3/ CHECK IF THE PROUDCT EXSIST
      if (productResult.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: "Product not found" });
      }
      const Product = productResult.rows[0];
      //     4/ CHECK IF THE STOCK IS ENOUGH
      if (item.quantity > Product.stock) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: "Stock is not enough" });
      }
      const unitPrice = Number(Product.price);
      totalPrice += unitPrice * item.quantity;
      itemsToinsert.push({
        unitPrice,
        product_id: item.product_id,
        quantity: item.quantity,
      });
    }
    //     5/ INSERT THE MAIN ORDER ONE TIME ONLY
    const newOrder = await client.query(
      "INSERT INTO orders (userid, totalprice, shippingaddress, paymentmethod) VALUES ($1, $2, $3, $4) RETURNING *",
      [userid, totalPrice, shippingaddress, paymentmethod],
    );
    const createdOrder = newOrder.rows[0];
    const orderId = newOrder.rows[0].id;
    //     6/ ADDING ORDER ITEMS AND DEDUCTIING INVENTORY
    let createItems = [];
    for (const item of itemsToinsert) {
      //     7/ INSERTING ELEMENT INTO ORDER_ITEMS
      const newOrderItem = await client.query(
        "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES ($1, $2, $3, $4) RETURNING id",
        [orderId, item.product_id, item.quantity, item.unitPrice],
      );
      createItems.push(newOrderItem.rows[0]);
      //     8/ DEDUCTING THE PURCHASED QUANTITY FROM INVENTORY
      await client.query(
        "UPDATE products SET stock = stock - $1 WHERE id = $2",
        [item.quantity, item.product_id],
      );
      await safeRedisOp(
        () => redis.del(`product:${item.product_id}`),
        "del product",
      );
    }
    await client.query("DELETE FROM cart_items WHERE user_id = $1", [userid]);
    //     9/ COMMIT THE TRANSACTION
    await client.query("COMMIT");
    //     10/ CLEAN THE REDIS CACHE
    await safeRedisOp(() => redis.del("orders:all"), "del orders:all");
    await safeRedisOp(() => redis.del(`user:${userid}`), "del user:orders");
    await safeRedisOp(() => redis.del("products:all"), "del products:all");
    await safeRedisOp(() => redis.del(`detail:${orderId}`), "del order:detail");
    //     11/ RETURN THE CREATED ORDER
    return res.status(201).json({
      message: "Order Created Successfully",
      ...createdOrder,
      orderItems: createItems,
    });
  } catch (err) {
    console.log(err.message);
    await client.query("ROLLBACK");
    return res.status(500).json({ message: "Internal Server Error" });
  } finally {
    client.release();
  }
});

/**
 *  @desc UPDATE A SINGLE ORDER
 *  @route /api/orders
 *  @method PUT
 *  @access public
 *  @returns Array of Orders
 */
module.exports.updateOrder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const validation = updateOrderSchema.safeParse(req.body);
  if (!validation.success) {
    return res
      .status(400)
      .json({ message: validation.error.issues[0].message });
  }
  const ExistingOrder = await pool.query("SELECT * FROM orders WHERE id = $1", [
    id,
  ]);
  if (ExistingOrder.rowCount === 0) {
    return res.status(404).json({ message: "Order Not Found" });
  }
  const currentOrder = ExistingOrder.rows[0];
  if (
    currentOrder.status === "Delivered" ||
    currentOrder.status === "Cancelled"
  ) {
    return res.status(400).json({ message: "Order Can't be updated" });
  }
  if (req.body.status === "Delivered" && req.user.role !== "isAdmin") {
    return res
      .status(400)
      .json({ message: "You Can't Update The Order Status" });
  }
  if (req.body.status === "Cancelled") {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const orderItems = await client.query(
        "SELECT * FROM order_items WHERE order_id = $1",
        [id],
      );
      for (const item of orderItems.rows) {
        await client.query(
          "UPDATE products SET stock = stock + $1 WHERE id = $2",
          [item.quantity, item.product_id],
        );
      }
      await client.query("UPDATE orders SET status = $1 WHERE id = $2", [
        req.body.status,
        id,
      ]);
      await safeRedisOp(() => redis.del(`orders:all`), "del orders:all");
      await safeRedisOp(() => redis.del(`products:all`), "del products:all");
      await safeRedisOp(() => redis.del(`detail:${id}`), "del order:detail");
      await safeRedisOp(
        () => redis.del(`user:${currentOrder.userid}`),
        "del user:orders",
      );
      await client.query("COMMIT");
      return res
        .status(200)
        .json({ message: `Order By ID ${id} have been Cancelled` });
    } catch (error) {
      await client.query("ROLLBACK");
      return res.status(500).json({ message: "Internal Server Error" });
    } finally {
      client.release();
    }
  }
  const { status, shippingaddress } = req.body;
  let updateQuery = await pool.query(
    "UPDATE orders SET status = COALESCE($1, status), shippingaddress = COALESCE($2, shippingaddress) WHERE id = $3 RETURNING *",
    [status, shippingaddress, id],
  );
  await safeRedisOp(() => redis.del(`orders:all`), "del orders:all");
  await safeRedisOp(() => redis.del(`products:all`), "del products:all");
  await safeRedisOp(() => redis.del(`detail:${id}`), "del order:detail");
  await safeRedisOp(
    () => redis.del(`user:${currentOrder.userid}`),
    "del user:orders",
  );
  return res.status(200).json({
    message: "Order Updated Successfully",
    order: updateQuery.rows[0],
  });
});

/**
 *  @desc DELETE A SINGLE ORDER
 *  @route /api/orders/:id
 *  @method DELETE
 *  @access public
 *  @returns Array of Orders
 */
module.exports.deleteOrder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const ExistingOrder = await pool.query("SELECT * FROM orders WHERE id = $1", [
    id,
  ]);
  if (ExistingOrder.rowCount === 0) {
    return res.status(404).json({ message: "Order Not Found" });
  }
  const currentOrder = ExistingOrder.rows[0];
  if (
    currentOrder.status === "Delivered" ||
    currentOrder.status === "Cancelled"
  ) {
    return res.status(400).json({ message: "Order Can't be deleted" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const orderItems = await client.query(
      "SELECT * FROM order_items WHERE order_id = $1",
      [id],
    );
    for (const item of orderItems.rows) {
      await client.query(
        "UPDATE products SET stock = stock + $1 WHERE id = $2",
        [item.quantity, item.product_id],
      );
    }
    await client.query("DELETE FROM order_items WHERE order_id = $1", [id]);
    await client.query("DELETE FROM orders WHERE id = $1", [id]);
    await safeRedisOp(() => redis.del(`orders:all`), "del orders:all");
    await safeRedisOp(() => redis.del(`products:all`), "del products:all");
    await safeRedisOp(() => redis.del(`detail:${id}`), "del order:detail");
    await safeRedisOp(
      () => redis.del(`user:${currentOrder.userid}`),
      "del user:orders",
    );
    await client.query("COMMIT");
    return res
      .status(200)
      .json({ message: `Order By ID ${id} have been Deleted` });
  } catch (error) {
    console.log(error.message);
    await client.query("ROLLBACK");
    return res.status(500).json({ message: "Internal Server Error" });
  } finally {
    client.release();
  }
});
