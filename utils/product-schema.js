const { z } = require("zod");

// Post Product Schema
const postProductSchema = z.object({
  name: z
    .string()
    .min(2, { message: "Product Name Must Be More Than 2 Letter" })
    .max(200, { message: "Product Name Can't Exceed 200 Characters" }),
  description: z.string().optional(),
  price: z.coerce
    .number()
    .min(1, { message: "Product Price Must Be More Than 1 Dollar" })
    .max(10000, { message: "Product Price Can't Exceed 1000 Dollar" }),
  old_price: z.coerce
    .number()
    .min(1, { message: "Product Old Price Must Be More Than 1 Dollar" })
    .max(10000, { message: "Product Old Price Can't Exceed 1000 Dollar" })
    .optional(),
  imageurl: z.string().optional(),
  stock: z.coerce
    .number()
    .min(1, { message: "Product Stock Must Be More Than 1 " }),
  foreignid: z.uuid().optional(),
});

// Update Product Schema
const updateProductSchema = postProductSchema.partial();

module.exports = { postProductSchema, updateProductSchema };


