const multer = require("multer");
const path = require("path");
const fs = require("fs");

const dir = "uploads/expensesFile";

if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    const unique = `${Date.now()}-${Math.floor(Math.random() * 1e9)}-${file.originalname.replace(/\s+/g, '_')}`;
    cb(null, unique);
  },
});

const upload = multer({ storage });

module.exports = upload;