const multer = require("multer");
const path = require("path");

// Init Multer
const Newpath = path.join(__dirname, "../images");
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, Newpath);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = new Date().toISOString() + file.originalname;
    cb(null, uniqueSuffix.replace(/:/g, "-"));
  },
});
const upload = multer({ storage });

module.exports = upload;
