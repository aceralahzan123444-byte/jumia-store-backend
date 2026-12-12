const bcrypt = require("bcrypt");
const asyncHandler = require("express-async-handler");
const redis = require("../config/redis-db");
const generateToken = require("../generateToken");
const { regiesterSchema, LoginSchema } = require("../utils/auth-schema");
const pool = require("../config/db");
const { safeRedisOp } = require("../utils/safeRedis");

/**
 * Register User
 * @route /api/auth/register
 * @method POST
 * @access public
 * @returns Object of a Single User
 */
module.exports.registerUser = asyncHandler(async (req, res) => {
  const validation = regiesterSchema.safeParse(req.body);
  if (!validation.success) {
    return res
      .status(400)
      .json({ message: validation.error.issues[0].message });
  }
  let { email, username, password, phone_number } = req.body;
  email = email.trim().toLowerCase();
  username = username.trim();
  phone_number = phone_number.trim();

  const user = await pool.query(
    "SELECT * FROM users WHERE LOWER(email) = $1 OR username = $2 OR phone_number = $3",
    [email, username, phone_number],
  );
  if (user.rows.length > 0) {
    const existingUser = user.rows[0];
    if (existingUser.email?.toLowerCase() === email) {
      return res.status(400).json({ message: "Email already exists" });
    }
    if (existingUser.username === username) {
      return res.status(400).json({ message: "Username already exists" });
    }
    if (existingUser.phone_number === phone_number) {
      return res.status(400).json({ message: "Phone number already exists" });
    }
  } else {
    const hashedPassword = await bcrypt.hash(password, 10);
    password = hashedPassword;
    const newUserQuery = await pool.query(
      "INSERT INTO users (email, username, password, phone_number) VALUES ($1, $2, $3, $4) RETURNING id, username, email, role, created_at",
      [email, username, password, phone_number],
    );
    const newUser = newUserQuery.rows[0];
    await safeRedisOp(() => redis.del("users:all"), "del users:all");
    const userPayload = {
      id: newUser.id,
      username: newUser.username,
      role: newUser.role,
    };
    const token = generateToken(userPayload);
    res.cookie("access_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 60 * 60 * 24 * 30 * 1000, // 30 days
      path: "/",
    });
    res.status(201).json({
      message: "User Registered Successfully",
      user: newUser,
      token,
    });
  }
});

/**
 * Login User
 * @route /api/auth/login
 * @method POST
 * @access public
 * @returns Object of a Single User
 */
module.exports.loginUser = asyncHandler(async (req, res) => {
  const validation = LoginSchema.safeParse(req.body);
  if (!validation.success) {
    return res
      .status(400)
      .json({ message: validation.error.issues[0].message });
  }
  let { email, password } = req.body;
  email = email.trim().toLowerCase();

  const user = await pool.query("SELECT * FROM users WHERE LOWER(email) = $1", [
    email,
  ]);
  if (user.rows.length === 0) {
    return res.status(400).json({ message: "User Not Found" });
  }
  const foundUser = user.rows[0];
  const isPasswordCorrect = await bcrypt.compare(password, foundUser.password);
  if (!isPasswordCorrect) {
    return res.status(400).json({ message: "Wrong Email or Password" });
  }
  const userPayload = {
    id: foundUser.id,
    username: foundUser.username,
    role: foundUser.role,
  };
  const token = generateToken(userPayload);
  res.cookie("access_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 60 * 60 * 24 * 30 * 1000, // 30 days
    path: "/",
  });
  const { password: _, ...userWithoutPassword } = foundUser;
  res.status(200).json({
    message: "Login Successful",
    user: userWithoutPassword,
    token,
  });
});

/**
 * Check Current User
 * @route /api/auth/me
 * @method GET
 * @access public
 * @returns Object of a single User
 */
module.exports.getCurrentUser = asyncHandler(async (req, res, next) => {
  try {
    const userId = req.user.id;
    const user = await pool.query("SELECT * FROM users WHERE id = $1", [
      userId,
    ]);

    if (user.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }
    const { password: _, ...currentUser } = user.rows[0];

    res.status(200).json({ success: true, user: currentUser });
  } catch (error) {
    next(error);
  }
});

/**
 * Logout User
 * @route /api/auth/logout
 * @method POST
 * @access public
 * @return None
 */
module.exports.logoutUser = asyncHandler(async (_req, res) => {
  res.cookie("access_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    expires: new Date(0),
    path: "/",
  });
  res.status(200).json({ message: "Logged out successfully" });
});
