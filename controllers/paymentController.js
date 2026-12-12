const asyncHandler = require("express-async-handler");
const redis = require("../config/redis-db");
const pool = require("../config/db");
const axios = require("axios");
const nodemailer = require("nodemailer");
const { paymobClearCart } = require("./cart_itemsController");
const { safeRedisOp } = require("../utils/safeRedis");

/**
 *  @desc CREATE A PAYMENT INTENT
 *  @route /api/payment/create-checkout
 *  @method POST
 *  @access public
 *  @returns Array of Link
 */
module.exports.createPaymentIntent = asyncHandler(async (req, res) => {
  const { orderData } = req.body;
  let calculatedTotalPrice = 0;
  let orderdata = null;
  for (const item of orderData.items) {
    const product_id = item.product_id;
    const productResult = await pool.query(
      "SELECT * FROM products WHERE id = $1",
      [product_id],
    );
    const product = productResult.rows[0];
    if (!product) {
      return res
        .status(404)
        .json({ message: `Product with ID ${product_id} not found` });
    }
    if (product.stock < item.quantity) {
      return res.status(400).json({
        message: `Insufficient stock for product ${product.name}. Available stock: ${product.stock}`,
      });
    }
    item.price = product.price;
    const totalprice = product.price * item.quantity;
    calculatedTotalPrice += totalprice;
  }
  orderdata = {
    userid: req.user.id,
    items: orderData.items,
    shippingaddress: orderData.shippingaddress,
    totalprice: calculatedTotalPrice,
  };
  const totalPrice = Math.round(calculatedTotalPrice * 100);

  const card = [Number(process.env.PAYMOB_INTEGRATION_ID)];
  const billing_data = {
    first_name: req.user.username || "CUSTOMER",
    last_name: "USER",
    email: req.user.email || "customer@email.com",
    phone_number: req.user.phone_number || "01000000000",
    address: orderData.shippingaddress || "NA",
  };
  try {
    const referenceId = `${req.user.id}-${Date.now()}`;
    const response = await axios.post(
      "https://accept.paymob.com/v1/intention/",
      {
        amount: totalPrice,
        currency: "EGP",
        payment_methods: card,
        billing_data,
        special_reference: referenceId,
        redirection_url: `${process.env.FRONTEND_URL}/orders`,
      },
      { headers: { Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}` } },
    );
    const clientSecret = response.data.client_secret;
    const checkoutUrl = `https://accept.paymob.com/unifiedcheckout/?publicKey=${process.env.PAYMOB_PUBLIC_KEY}&clientSecret=${clientSecret}`;
    await safeRedisOp(
      () => redis.set(referenceId, JSON.stringify(orderdata), "EX", 3600),
      "set checkout url",
    );
    return res.status(200).json({
      message: "Payment Intent Created",
      checkoutUrl,
    });
  } catch (err) {
    console.error(
      "Paymob API error Details:",
      err.response?.data || err.message,
    );
    return res.status(500).json({
      message: "Paymob Authentication Failed",
      details: err.message,
      paymobDetails: err.response?.data,
    });
  }
});

/**
 *  @desc PAYMOB WEBHOOK
 *  @route /api/payment/paymob-webhook
 *  @method POST
 *  @access public
 *  @returns Array of Response from Paymob
 */
module.exports.paymobWebhook = asyncHandler(async (req, res) => {
  const webhookData =
    req.body && Object.keys(req.body).length > 0 ? req.body : req.query;

  const obj = webhookData?.obj || webhookData || {};

  const success =
    obj.success === "true" ||
    obj.success === true ||
    webhookData.success === "true" ||
    webhookData.success === true;

  const referenceNum =
    obj.special_reference ||
    obj.merchant_order_id ||
    obj.order?.merchant_order_id ||
    obj.payment_key_claims?.extra?.reference ||
    obj.payment_key_claims?.merchant_order_id ||
    webhookData.special_reference ||
    webhookData.merchant_order_id ||
    "";

  console.log("Paymob Webhook Debug:", {
    success,
    referenceNum,
    objMerchantOrderId: obj.merchant_order_id,
    nestedOrderMerchantId: obj.order?.merchant_order_id,
  });

  if (success && referenceNum) {
    const cachedOrderData = await safeRedisOp(
      () => redis.get(referenceNum),
      "get reference Number",
    );
    if (!cachedOrderData) {
      console.warn("Order data not found in Redis for key:", referenceNum);
      return res.status(200).send("Order data not found");
    }

    const orderData = JSON.parse(cachedOrderData);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const orderResult = await client.query(
        "INSERT INTO orders (userid, totalprice, status, shippingaddress, paymentmethod) VALUES ($1, $2, 'Paid', $3, 'Paymob') RETURNING id",
        [orderData.userid, orderData.totalprice, orderData.shippingaddress],
      );
      orderData.id = orderResult.rows[0].id;
      for (const item of orderData.items) {
        await client.query(
          "UPDATE products SET stock = stock - $1 WHERE id = $2",
          [item.quantity, item.product_id],
        );
        await client.query(
          "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES ($1, $2, $3, $4)",
          [orderData.id, item.product_id, item.quantity, item.price],
        );
      }
      await client.query("COMMIT");
      await paymobClearCart(orderData.userid);
      await safeRedisOp(
        () => redis.del(referenceNum),
        "delete reference Number",
      );
      await safeRedisOp(() => redis.del("orders:all"), "delete all orders");
      await safeRedisOp(() => redis.del("products:all"), "delete all products");
      await safeRedisOp(
        () => redis.del(`user:${orderData.userid}`),
        "delete user order",
      );
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }

    const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [
      orderData.userid,
    ]);
    const user = userResult.rows[0];
    const email = user.email;
    const name = user.username || "CUSTOMER";
    const transporter = nodemailer.createTransport({
      host: process.env.BREVO_HOST,
      port: process.env.BREVO_PORT,
      auth: {
        user: process.env.BREVO_USER,
        pass: process.env.BREVO_PASS,
      },
    });

    const itemsHtml = orderData.items
      .map(
        (item) =>
          `<li>${item.product_name} - Quantity: ${item.quantity}, Price: $${item.price}</li>`,
      )
      .join("");

    const CustomermailOptions = {
      from: process.env.SENDER_EMAIL,
      to: email,
      subject: `Your Order Id, ${orderData.id}!`,
      html: `
          <div style="font-family: Arial, sans-serif; background-color: #f4f4f7; padding: 20px; color: #51545e;">
          <h1 style="color: #ff8716; margin-top: 0; text-align: center;">Your Order Confirmation ${name}</h1>
            <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <h2 style="color: #ff8716; margin-top: 0; text-align: center;">Order Confirmation</h2>
              <p style="font-size: 16px; line-height: 1.5;">Hello, thank you for your order! Your order ID is <strong>${orderData.id}</strong>.</p>
              <p style="font-size: 16px; line-height: 1.5;">We are processing your order and will notify you once it is shipped.</p>
              <ul style="font-size: 16px; line-height: 1.5;">${itemsHtml}</ul>
              <p style="font-size: 14px; color: #6b6e76; text-align: center; margin-top: 30px;">
                &copy; ${new Date().getFullYear()} Jumia-Store. All rights reserved.
              </p>
            </div>
          </div>`,
    };

    const AdminmailOptions = {
      from: process.env.SENDER_EMAIL,
      to: process.env.SENDER_EMAIL,
      subject: `New Order by this id: ${orderData.id} And User: ${name}`,
      html: `
          <div style="font-family: Arial, sans-serif; background-color: #f4f4f7; padding: 20px; color: #51545e;">
            <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <h2 style="color: #ff8716; margin-top: 0; text-align: center;">Order Confirmation</h2>
              <p style="font-size: 16px; line-height: 1.5;">Hello, thank you for your order! Your order ID is <strong>${orderData.id}</strong>.</p>
              <p style="font-size: 16px; line-height: 1.5;">We are processing your order and will notify you once it is shipped.</p>
              <ul style="font-size: 16px; line-height: 1.5;">${itemsHtml}</ul>
              <p style="font-size: 14px; color: #6b6e76; text-align: center; margin-top: 30px;">
                &copy; ${new Date().getFullYear()} Jumia-Store. All rights reserved.
              </p>
            </div>
          </div>`,
    };
    try {
      await transporter.sendMail(CustomermailOptions);
      await transporter.sendMail(AdminmailOptions);
      console.log("Contact emails sent successfully!");
    } catch (error) {
      console.error("Error sending contact emails:", error);
    }
  }

  return res.status(200).send("Transaction Successful");
});
