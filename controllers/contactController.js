const asyncHandler = require("express-async-handler");
const nodemailer = require("nodemailer");
const contactSchema = require("../utils/Contact-schema");
const pool = require("../config/db");

/**
 *  @desc CREATE A CONTACT MESSAGE
 *  @route /api/contact
 *  @method POST
 *  @access public
 */
module.exports.contactMessages = asyncHandler(async (req, res) => {
  // 1. Validate request body using Zod
  const result = contactSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ errors: result.error.errors });
  }

  const { name, email, message } = result.data;
  const userId = req.user?.id || null;
  const query = `
    INSERT INTO contact_messages (user_id, name, email, message)
    VALUES ($1, $2, $3, $4)
    RETURNING *;
  `;
  const newContact = await pool.query(query, [userId, name, email, message]);

  // 4. Send Email Notification via Nodemailer
  const transporter = nodemailer.createTransport({
    host: process.env.BREVO_HOST,
    port: process.env.BREVO_PORT,
    auth: {
      user: process.env.BREVO_USER,
      pass: process.env.BREVO_PASS,
    },
  });

  const CustmormailOptions = {
    from: process.env.SENDER_EMAIL,
    to: email,
    subject: `Thank You for Contacting Us, ${name}!`,
    html: `
        <div style="font-family: Arial, sans-serif; background-color: #f4f4f7; padding: 20px; color: #51545e;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            
            <h2 style="color: #ff8716; margin-top: 0; text-align: center;">We Received Your Message</h2>
            <p style="font-size: 16px; line-height: 1.5;">Hello ${name}, thank you for reaching out to us. We have received your message and will get back to you as soon as possible.</p>
            
            <div style="background-color: #f8f9fa; border-radius: 6px; padding: 15px; margin: 20px 0;">
              <p style="margin: 5px 0;"><strong>Your Message:</strong></p>
              <p style="margin: 10px 0; white-space: pre-wrap; color: #333;">${message}</p>
            </div>

            <p style="font-size: 14px; color: #6b6e76; text-align: center; margin-top: 30px;">
              &copy; ${new Date().getFullYear()} Jumia-Store. All rights reserved.
            </p>

          </div>
        </div>
      `,
  };

  const AdminmailOptions = {
    from: process.env.SENDER_EMAIL,
    to: process.env.SENDER_EMAIL,
    subject: `New Contact Message from: ${name}`,
    html: `
        <div style="font-family: Arial, sans-serif; background-color: #f4f4f7; padding: 20px; color: #51545e;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            
            <h2 style="color: #22bc66; margin-top: 0; text-align: center;">New Store Message</h2>
            <p style="font-size: 16px; line-height: 1.5;">You have received a new message from your store's contact page.</p>
            
            <div style="background-color: #f8f9fa; border-radius: 6px; padding: 15px; margin: 20px 0;">
              <p style="margin: 5px 0;"><strong>Name:</strong> ${name}</p>
              <p style="margin: 5px 0;"><strong>Email:</strong> ${email}</p>
              <p style="margin: 5px 0;"><strong>Message:</strong></p>
              <p style="margin: 10px 0; white-space: pre-wrap; color: #333;">${message}</p>
            </div>

            <p style="font-size: 14px; color: #6b6e76; text-align: center; margin-top: 30px;">
              &copy; ${new Date().getFullYear()} Jumia-Store. All rights reserved.
            </p>

          </div>
        </div>
      `,
  };

  try {
    await transporter.sendMail(CustmormailOptions);
    await transporter.sendMail(AdminmailOptions);
    console.log("Contact emails sent successfully!");
  } catch (error) {
    console.error("Error sending contact emails:", error);
  }

  // 5. Send Success Response to Frontend
  return res.status(201).json({
    message: "Message sent successfully",
    data: newContact.rows[0],
  });
});
