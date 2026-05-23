const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload folders exist
const signatureDir = path.join(__dirname, '../../uploads/signatures');
const attachmentDir = path.join(__dirname, '../../uploads/attachments');
const itemsImageDir = path.join(__dirname, '../../uploads/itemImages');
const productDir = path.join(__dirname, '../../uploads/products');

if (!fs.existsSync(signatureDir)) fs.mkdirSync(signatureDir, { recursive: true });
if (!fs.existsSync(attachmentDir)) fs.mkdirSync(attachmentDir, { recursive: true });
if (!fs.existsSync(itemsImageDir)) fs.mkdirSync(itemsImageDir, { recursive: true });
if (!fs.existsSync(productDir)) fs.mkdirSync(productDir, { recursive: true });

// Storage config for both signature and attachment
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (file.fieldname === 'signatureFile') cb(null, signatureDir);
    else if (file.fieldname === 'attachmentFile') cb(null, attachmentDir);
    else if (file.fieldname === 'ItemImageFile') cb(null, itemsImageDir);
    else if (file.fieldname === 'product_image') cb(null, productDir);
    // ✅ allow dynamic product images like image_0 image_1 image_2
    else if (file.fieldname.startsWith("image_")) cb(null, productDir);
    else cb(new Error('Unexpected field')); // <-- this prevents MulterError
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    if (file.fieldname === 'signatureFile') {
      cb(null, `signature_${Date.now()}${ext}`);
    } else if (file.fieldname === 'attachmentFile') {
      cb(null, `attachment_${Date.now()}${ext}`);
    } else if (file.fieldname === 'ItemImageFile') {
      cb(null, `itemImage_${Date.now()}${ext}`);
    } else if (file.fieldname === 'product_image') {
      cb(null, `product_${Date.now()}${ext}`);
    }// ✅ dynamic product images
    else if (file.fieldname.startsWith("image_")) {
      cb(null, `product_${Date.now()}${ext}`);
    } else {
      cb(new Error('Unexpected field'));
    }
  }
});

const uploads = multer({ storage });

module.exports = uploads;
