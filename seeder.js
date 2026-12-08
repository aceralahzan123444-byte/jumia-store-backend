const pool = require("./config/db");
const bcrypt = require("bcrypt");
const products = require("./utils/products.json");
const redis = require("./config/redis-db");

const ImportData = async () => {
  try {
    console.log("Data is being entered.");

    //     1/ INCREASE THE USER DATA TO SEED THE DATABASE
    const hashedPassword = await bcrypt.hash(
      "123456789101112131415161718192021222324252627282930",
      10,
    );
    const userRes = await pool.query(
      `INSERT INTO users (username, email, password, role, phone_number)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id;`,
      [
        "علاء عبدالعزيز",
        "alaaAbdullaziz@gmail.com",
        hashedPassword,
        "isAdmin",
        "0123456789",
      ],
    );
    const userId = userRes.rows[0].id;
    console.log(`✅ User created with number(ID): ${userId}`);

    //     2/ INCREASE THE CATEGORIES DATA TO SEED THE DATABASE
    const CategoryMap = {};
    const uniqueCategories = [...new Set(products.map((p) => p.category))];
    for (const category of uniqueCategories) {
      const catRes = await pool.query(
        `INSERT INTO categories (name, slug)
          VALUES ($1, $2)
          ON CONFLICT (name) DO UPDATE SET slug = EXCLUDED.slug
          RETURNING id;`,
        [category, category.toLowerCase()],
      );
      CategoryMap[category] = catRes.rows[0].id;
      console.log(`✅ Category created with number(ID): ${catRes.rows[0].id}`);
    }

    //      3/ INCREASE THE PRODUCTS DATA TO SEED THE DATABASE
    let firstProduct = null;
    for (const item of products) {
      const categoryId = CategoryMap[item.category];
      const prodRes = await pool.query(
        `INSERT INTO products (name, description ,imageurl, price, foreignid, old_price,stock)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id;`,
        [
          item.name,
          item.description || "",
          item.img,
          item.price,
          categoryId,
          item.old_price || null,
          item.stock || 1,
        ],
      );
      if (!firstProduct) {
        firstProduct = prodRes.rows[0].id;
      }
      console.log(`✅ Product created with number(ID): ${prodRes.rows[0].id}`);
    }
    //     4/ INCREASE THE ORDERS DATA TO SEED THE DATABASE
    const orderRes = await pool.query(
      `INSERT INTO orders(userid, totalprice, shippingaddress)
          VALUES ($1,$2,$3)
          RETURNING id;`,
      [userId, 100, "مصر القاهرة بلاق الدهرور"],
    );
    const orderId = orderRes.rows[0].id;
    console.log(`✅ Order created with number(ID): ${orderId}`);

    //     5/ INCREASE THE ORDER_ITMES PRODUCTS DATA TO SEED THE DATABASE
    const orderItemRes = await pool.query(
      `INSERT INTO order_items(order_id, product_id, quantity, unit_price)
          VALUES ($1, $2, $3, $4)
          RETURNING id;`,
      [orderId, firstProduct, 1, 100],
    );
    console.log(
      `✅ Order Item created with number(ID): ${orderItemRes.rows[0].id}`,
    );
    await redis.del("products:all");
    await redis.del("categories:all");
    console.log("✅ Redis cache cleared after import!");
    console.log("✅ Data entered successfully!");
  } catch (err) {
    console.log("❌ Error while entering data");
    console.log(err);
  } finally {
    await pool.end();
  }
};

const RemoveData = async () => {
  try {
    console.log("Data is being removed.");
    //     TRUNCATE WITH RESTART IDENTITY : RESETS THE IDENTITY VALUES OF ALL SEQUENCES TO THEIR MINIMUM VALUES
    await pool.query(
      "TRUNCATE users, categories, products, orders, order_items RESTART IDENTITY CASCADE;",
    );
    await redis.del("products:all");
    await redis.del("categories:all");
    console.log("✅ Redis cache cleared after import!");
    console.log("✅ Data removed successfully!");
  } catch (err) {
    console.log(" ❌ Error while removing data");
    console.log(err);
  } finally {
    await pool.end();
  }
};
// ImportData()&& RemoveData();
if (process.argv[2] === "-removeDATA") {
  RemoveData();
} else {
  ImportData();
}
