const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Ensure folder exists
// Ensure folder exists
const uploadPath = path.join(__dirname, '../../uploads/supplierProfileImage');
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueName = Date.now() + "-" + file.originalname.replace(/\s/g, "");
        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpg|jpeg|png|gif|webp/;
    const ext = path.extname(file.originalname).toLowerCase();

    if (allowedTypes.test(ext)) {
        cb(null, true);
    } else {
        cb(new Error("Only JPG, JPEG, PNG, GIF, WEBP allowed"));
    }
};

const upload = multer({
    storage,
    fileFilter
});

module.exports = upload;