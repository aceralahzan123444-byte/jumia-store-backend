const { z } = require("zod");

// Register Schema
const regiesterSchema = z.object({
  email: z
    .email()
    .min(5, { message: "Email must be at least 5 letters long" })
    .max(100, { message: "Email cannot exceed 100 characters" }),
  username: z
    .string()
    .min(3, { message: "Username Must Be More Than 2 Letter" })
    .max(100, { message: "Username Can't Exceed 100 Characters" }),
  password: z
    .string()
    .min(8, { message: "Password Must Be More Than 8 Letter" })
    .max(100, { message: "Password Can't Exceed 100 Characters" })
    .regex(/[A-Z]/, {
      message: "Password Must Contain At Least One Uppercase Letter (A-Z)",
    })
    .regex(/[a-z]/, {
      message: "Password Must Contain At Least One Lowercase Letter (a-z)",
    })
    .regex(/[0-9]/, {
      message: "Password Must Contain At Least One Number (0-9)",
    })
    .regex(/[^a-zA-Z0-9]/, {
      message: "Password Must Contain At Least One Special Character",
    }),
  phone_number: z
    .string()
    .min(11, { message: "Phone Number Must Be More Than 11 Letter" })
    .max(11, { message: "Phone Number Can't Exceed 11 Characters" })
    .regex(/[0-9]/, {
      message: "Phone Number Must Contain At Least One Number (0-9)",
    }),
});

// Login Schema
const LoginSchema = z.object({
  email: z
    .email()
    .min(5, { message: "Email must be at least 5 letters long" })
    .max(100, { message: "Email cannot exceed 100 characters" }),
  password: z
    .string()
    .min(1, { message: "Password Must Be More Than 1 Letter" }),
});

// Update User Schema
const updateUserSchema = z.object({
  email: z
    .email()
    .min(5, { message: "Email must be at least 5 letters long" })
    .max(100, { message: "Email cannot exceed 100 characters" })
    .optional(),
  username: z
    .string()
    .min(3, { message: "Username Must Be More Than 2 Letter" })
    .max(100, { message: "Username Can't Exceed 100 Characters" })
    .optional(),
  password: z
    .string()
    .min(8, { message: "Password Must Be More Than 8 Letter" })
    .max(100, { message: "Password Can't Exceed 100 Characters" })
    .regex(/[A-Z]/, {
      message: "Password Must Contain At Least One Uppercase Letter (A-Z)",
    })
    .regex(/[a-z]/, {
      message: "Password Must Contain At Least One Lowercase Letter (a-z)",
    })
    .regex(/[0-9]/, {
      message: "Password Must Contain At Least One Number (0-9)",
    })
    .regex(/[^a-zA-Z0-9]/, {
      message: "Password Must Contain At Least One Special Character",
    })
    .optional(),
  phone_number: z
    .string()
    .min(11, { message: "Phone Number Must Be More Than 11 Letter" })
    .max(11, { message: "Phone Number Can't Exceed 11 Characters" })
    .regex(/[0-9]/, {
      message: "Phone Number Must Contain At Least One Number (0-9)",
    })
    .optional(),
});

module.exports = { regiesterSchema, LoginSchema, updateUserSchema };
