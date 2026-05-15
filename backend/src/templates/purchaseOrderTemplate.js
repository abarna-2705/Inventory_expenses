module.exports = function purchaseOrderTemplate(po) {
  const numberToWords = require('number-to-words');

  po.amountInWords = numberToWords.toWords(po.netAmount);
  po.amountInWords = po.amountInWords.charAt(0).toUpperCase() + po.amountInWords.slice(1) + ' only.';

  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      font-family: Arial, sans-serif;
      font-size: 12px;
      margin: 30px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .title {
      text-align: right;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 15px;
    }
    th, td {
      border: 1px solid #000;
      padding: 6px;
    }
    th {
      background: #2980b9;
      color: #fff;
    }
    .two-col {
      display: flex;
      border: 1px solid #000;
      margin-top: 15px;
    }
    .col {
      width: 50%;
      padding: 10px;
      border-right: 1px solid #000;
    }
    .col:last-child {
      border-right: none;
    }
    .totals {
      width: 40%;
      float: right;
      margin-top: 20px;
    }
    .footer {
      position: fixed;
      bottom: 20px;
      width: 100%;
      text-align: center;
      font-size: 10px;
    }
  </style>
</head>

<body>

<div class="header">
  <img src="https://api.inventory.indianrailwayads.com/public/images/Ninja_media_logo.png" width="120" />
  <div class="title">
    <h2>Purchase Order</h2>
    <div>Antenna router-Cofe-BBS</div>
  </div>
</div>

<p>
  <b>Release Order No:</b> ${po.poNumber} <br/>
  <b>Release Order Date:</b> ${new Date(po.orderDate).toDateString()}
</p>

<div class="two-col">
  <div class="col">
    <b>Order By</b><br/>
    Ninja Media Creations<br/>
    Old No : 808D, New No - 324 D<br/>
    Prof Subramanian Street<br/>
    Chennai – 600010<br/>
    GSTIN: 33AALFN2194D1ZE<br/>
    PAN: AALFN2194D
  </div>
  <div class="col">
    <b>Order To</b><br/>
    ${po.orderName}<br/>
    ${po.deliveryAddress}<br/>
    GSTIN: ${po.supplier?.gstNumber || '-'}<br/>
    PAN: ${po.supplier?.panNumber || '-'}
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>Particulars</th>
      <th>Qty</th>
      <th>Rate</th>
      <th>GST %</th>
      <th>GST Amt</th>
      <th>Total</th>
    </tr>
  </thead>
  <tbody>
    ${po.items.map(i => `
      <tr>
        <td>${i.itemDescription}</td>
        <td>${i.quantity}</td>
        <td>${i.unitPrice}</td>
        <td>${i.gstRate}%</td>
        <td>${i.taxRate}</td>
        <td>${i.totalPrice}</td>
      </tr>
    `).join("")}
  </tbody>
</table>

<table class="totals" style="width:100%;">
  <tr><td>Amount</td><td>${po.totalAmount}</td></tr>
  <tr><td>IGST</td><td>${po.taxAmount}</td></tr>
  <tr><td>Discount</td><td>${po.discountAmount}</td></tr>
  <tr><td><b>Total</b></td><td><b>${po.netAmount}</b></td></tr>
  <tr>
  <td colspan="2"><i>${po.amountInWords}</i></td>
</tr>

</table>

<div class="terms_condition" style="margin-top:20px;">
 <h2>Terms and Conditions</h2>
 <p>1. 100% advance</p>
 <p>2. Warranty-1 year by Manufacturer</p>
 <p>3. GST included</p>
 <p>4. Dispatch 2 numbers-NAME- SUJIT KUMAR BEHERA AT , BABA BABA MATHA BACK SIDE ,UNIT 9 BHOINAGAR BBSR ,PIN -751022 ,MOB -8249554747</p>
 <p>5. Balance Chennai dispatch</p>
 </ul>
</div>

<div class="payment_terms" style="margin-top:20px;">
<h2>Payments Terms</h2>
<p>${po.paymentTerms}</p>
</div>

<div class="footer">
  This is an electronically generated document, no signature required.
</div>

</body>
</html>
`;
};
