const asyncHandler = require("express-async-handler");
const bcrypt = require("bcrypt");
const redis = require("../config/redis-db");
const { updateUserSchema } = require("../utils/auth-schema");
const pool = require("../config/db");
const { safeRedisOp } = require("../utils/safeRedis");

/**
 *  @desc GET ALL USERS
 *  @route /api/user/all
 *  @method GET
 *  @access private
 *  @returns Array of Users
 */
module.exports.getAllUsers = asyncHandler(async (req, res) => {
  const cashKey = "users:all";
  const cachedUsers = await safeRedisOp(
    () => redis.get(cashKey),
    "get users:all",
  );
  if (cachedUsers) {
    console.log("This users are from redis");
    return res
      .status(200)
      .json({
        message: "Users Found Successfully",
        users: JSON.parse(cachedUsers),
      });
  }
  const UserList = await pool.query(
    "SELECT id, username, email, role, created_at FROM users",
  );
  await safeRedisOp(
    () => redis.set(cashKey, JSON.stringify(UserList.rows), "EX", 3600),
    "set users:all",
  );
  console.log("This users are from psql");
  return res
    .status(200)
    .json({ message: "Users Found Successfully", users: UserList.rows });
});

/**
 *  @desc GET USER BY ID
 *  @route /api/user/:id
 *  @method GET
 *  @access private
 *  @returns Array of Single User
 */
module.exports.getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const cashKey = `users:${id}`;
  const cachedUsers = await safeRedisOp(
    () => redis.get(cashKey),
    "get users:id",
  );
  if (cachedUsers) {
    console.log("This users are from redis");
    return res
      .status(200)
      .json({
        message: "User Found Successfully",
        user: JSON.parse(cachedUsers),
      });
  }
  const UserList = await pool.query(
    "SELECT id, username, email, role, phone_number, created_at FROM users WHERE id = $1",
    [id],
  );
  await safeRedisOp(
    () => redis.set(cashKey, JSON.stringify(UserList.rows[0]), "EX", 3600),
    "set users:id",
  );
  console.log("This users are from psql");
  return res
    .status(200)
    .json({ message: "User Found Successfully", user: UserList.rows[0] });
});

/**
 *  @desc Update a single User
 *  @route /api/user/:id
 *  @method PUT
 *  @access private
 *  @returns Array of Single User
 */
module.exports.updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const validation = updateUserSchema.safeParse(req.body);
  if (!validation.success) {
    return res
      .status(400)
      .json({ message: validation.error.issues[0].message });
  }
  const userCheck = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
  if (userCheck.rows.length === 0) {
    return res.status(400).json({ message: "User Not Found" });
  }
  const existingUser = userCheck.rows[0];
  let { email, username, password, phone_number, role } = req.body;
  email = email || existingUser.email;
  username = username || existingUser.username;
  phone_number = phone_number || existingUser.phone_number;
  let hashedPassword = existingUser.password;
  if (password) {
    hashedPassword = await bcrypt.hash(password, 10);
  }
  if (role) {
    role = existingUser.role;
    return res.status(400).json({ message: "Role Can't Be Updated" });
  }
  const updateQuery = await pool.query(
    "UPDATE users SET email = $1, username = $2, password = $3, phone_number = $4 WHERE id = $5 RETURNING id, username, phone_number, email, role, created_at",
    [email, username, hashedPassword, phone_number, id],
  );
  await safeRedisOp(() => redis.del(`users:${id}`), "del users:id");
  await safeRedisOp(() => redis.del("users:all"), "del users:all");
  return res
    .status(200)
    .json({ message: "User Updated Successfully", user: updateQuery.rows[0] });
});

/**
 *  @desc Delete a single User
 *  @route /api/user/:id
 *  @method DELETE
 *  @access private
 *  @returns Array of Single User
 */
module.exports.deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let user = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
  if (user.rowCount === 0) {
    return res.status(400).json({ message: "User Not Found" });
  } else {
    user = await pool.query(
      "DELETE FROM users WHERE id = $1 RETURNING id, username, email",
      [id],
    );
    await safeRedisOp(() => redis.del("users:all"), "del users:all");
    await safeRedisOp(() => redis.del(`users:${id}`), "del users:id");
    return res
      .status(200)
      .json({ message: "User Deleted Successfully", user: user.rows[0] });
  }
});
