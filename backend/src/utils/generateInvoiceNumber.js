const { Op } = require("sequelize");
const Invoice = require("../models/Invoice");

const generateInvoiceNumber = async () => {
  const year = new Date().getFullYear();

  const lastInvoice = await Invoice.findOne({
    where: {
      invoiceNumber: {
        [Op.like]: `INV-${year}-%`,
      },
    },
    order: [['id', 'DESC']],
  });

  let nextSeq = 1;

  if (lastInvoice) {
    const parts = lastInvoice.invoiceNumber.split("-");
    const lastNumber = parseInt(parts[2], 10);
    nextSeq = lastNumber + 1;
  }

  return `INV-${year}-${String(nextSeq).padStart(3, "0")}`;
};

module.exports = generateInvoiceNumber;