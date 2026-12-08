const jwt = require("jsonwebtoken");
function generateToken(userPayload) {
  return jwt.sign(userPayload, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });
}
module.exports = generateToken;
