const multer = require('multer');
const path = require('path');
const fs = require('fs');

const courierBillDir = path.join(__dirname, '..', 'uploads', 'CourierBills');
if (!fs.existsSync(courierBillDir)) {
    fs.mkdirSync(courierBillDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, courierBillDir),
    filename: (req, file, cb) => {
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
        cb(null, unique);
    }
});
const courierBillUploads = multer({ storage });

module.exports = courierBillUploads;
