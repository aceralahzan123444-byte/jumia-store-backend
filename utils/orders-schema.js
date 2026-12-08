const { z } = require("zod");

// Post Order Schema
const postOrderSchema = z.object({
  userid: z.uuid().optional(),
  status: z.enum(["Pending", "Paid", "Delivered", "Cancelled"]).optional(),
  shippingaddress: z.string(),
  paymentmethod: z.string().optional(),
  items: z
    .array(
      z.object({
        product_id: z.uuid(),
        quantity: z.number().min(1),
      }),
    )
    .min(1, { message: "Order must have at least one item" }),
});

// Update Order Schema
const updateOrderSchema = postOrderSchema.partial();

module.exports = { postOrderSchema, updateOrderSchema };
