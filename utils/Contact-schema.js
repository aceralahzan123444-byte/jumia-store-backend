const { z } = require("zod");

// Contact Schema
const contactSchema = z.object({
  name: z
    .string()
    .min(3, { message: "Name Must Be More Than 2 letter" })
    .max(100, { message: "Name Can't Exceed 100 Characters" }),
  email: z
    .email({ message: "Please provide a valid email address" })
    .trim()
    .min(5, { message: "Email must be at least 5 letters long" })
    .max(100, { message: "Email cannot exceed 100 characters" }),
  message: z
    .string()
    .trim()
    .min(10, { message: "Message must be at least 10 letters long" })
    .max(1000, { message: "Message Can't Exceed 1000 Characters" }),
});

module.exports = contactSchema;
