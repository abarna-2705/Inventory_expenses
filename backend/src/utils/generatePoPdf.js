const puppeteer = require('puppeteer');
const purchaseOrderTemplate = require('../templates/purchaseOrderTemplate');

async function generatePoPdf(purchaseOrder) {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  const html = purchaseOrderTemplate(purchaseOrder);

  await page.setContent(html, { waitUntil: 'networkidle0' });

  const pdfBuffer = await page.pdf({
    format: 'A4',
    printBackground: true
  });

  await browser.close();
  return pdfBuffer;
}

module.exports = { generatePoPdf };
