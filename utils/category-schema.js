const { z } = require("zod");

// Post Category Schema
const postCategorySchema = z.object({
  name: z
    .string()
    .min(2, { message: "Category Name Must Be More Than 2 Letter" })
    .max(50, { message: "Category Name Can't Exceed 100 Characters" }),
  slug: z
    .string()
    .min(2, { message: "Category Slug Must Be More Than 2 Letter" })
    .max(50, { message: "Category Slug Can't Exceed 100 Characters" }),
});

// Update Category Schema
const updateCategorySchema = postCategorySchema.partial();

module.exports = { postCategorySchema, updateCategorySchema };
