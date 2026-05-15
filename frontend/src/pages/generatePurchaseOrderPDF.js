import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import logo from "../assets/images/Ninja_media_logo.png";

export const generatePurchaseOrderPDF = (po) => {
    const doc = new jsPDF("p", "mm", "a4");

    let currentY = 10;

    // ================= HEADER =================
    const logoHeight = 25;

    doc.addImage(logo, "PNG", 14, currentY, 30, logoHeight);

    doc.setFontSize(16);
    doc.text("Purchase Order", 200, currentY + 8, { align: "right" });

    doc.setFontSize(11);
    doc.text("Antenna router-Cofe-BBS", 200, currentY + 15, { align: "right" });

    currentY += logoHeight + 8;

    // ================= ORDER INFO =================
    const infoStartY = currentY;
    const infoHeight = 8;

    doc.setFontSize(10);
    doc.text(`Release Order No: # ${po.poNumber}`, 16, currentY + 5);
    doc.text(
        `Release Order Date: ${new Date(po.orderDate).toDateString()}`,
        110,
        currentY + 5
    );

    // BORDER
    doc.rect(14, infoStartY, 182, infoHeight);

    currentY += infoHeight + 6;


    // ================= ORDER BY / ORDER TO =================
    const sectionX = 14;
    const sectionY = currentY;
    const sectionWidth = 182;
    const sectionHeight = 45;

    // OUTER BORDER
    doc.rect(sectionX, sectionY, sectionWidth, sectionHeight);

    // VERTICAL DIVIDER
    doc.line(sectionX + sectionWidth / 2, sectionY, sectionX + sectionWidth / 2, sectionY + sectionHeight);

    // HEADERS
    doc.setFontSize(11);
    doc.text("Order By", sectionX + 4, sectionY + 6);
    doc.text("Order To", sectionX + sectionWidth / 2 + 4, sectionY + 6);

    // HORIZONTAL HEADER LINE
    doc.line(sectionX, sectionY + 8, sectionX + sectionWidth, sectionY + 8);

    // CONTENT
    doc.setFontSize(10);

    let leftTextY = sectionY + 14;
    let rightTextY = sectionY + 14;

    // LEFT
    doc.text("Ninja Media Creations", sectionX + 4, leftTextY); leftTextY += 5;
    doc.text("Old No : 808D, New No - 324 D,", sectionX + 4, leftTextY); leftTextY += 5;
    doc.text("Prof Subramanian Street,", sectionX + 4, leftTextY); leftTextY += 5;
    doc.text("Poonamalle High Road, Kilpauk,", sectionX + 4, leftTextY); leftTextY += 5;
    doc.text("Chennai, Tamil Nadu - 600010", sectionX + 4, leftTextY); leftTextY += 5;
    doc.text("GSTIN: 33AALFN2194D1ZE", sectionX + 4, leftTextY); leftTextY += 5;
    doc.text("PAN: AALFN2194D", sectionX + 4, leftTextY);

    // RIGHT
    doc.text(po.orderName || "-", sectionX + sectionWidth / 2 + 4, rightTextY); rightTextY += 5;

    const addressLines = doc.splitTextToSize(po.deliveryAddress || "-", 80);
    doc.text(addressLines, sectionX + sectionWidth / 2 + 4, rightTextY);
    rightTextY += addressLines.length * 5;

    doc.text(`GSTIN: ${po.supplier?.gst_number || "-"}`, sectionX + sectionWidth / 2 + 4, rightTextY); rightTextY += 5;
    doc.text(`PAN: ${po.supplier?.pan_number || "-"}`, sectionX + sectionWidth / 2 + 4, rightTextY);

    currentY += sectionHeight + 8;


    // ================= ITEMS TABLE =================
    autoTable(doc, {
        startY: currentY,
        head: [[
            "Particulars",
            "Qty",
            "Rate",
            "GST %",
            "GST Amt",
            "Total"
        ]],
        body: (po.items || []).map(item => [
            item.itemDescription || "-",
            item.quantity || 0,
            item.unitPrice || 0,
            `${item.gstRate || 0}%`,
            item.taxRate || 0,
            item.totalPrice || 0
        ]),
        styles: { fontSize: 9 },
        headStyles: {
            fillColor: [41, 128, 185], // 🔵 RGB color
            textColor: 255,            // white text
            fontStyle: "bold"
        }
    });

    currentY = doc.lastAutoTable.finalY + 10;

    // ================= TOTAL SUMMARY (RIGHT SIDE TABLE) =================
    const pageWidth = doc.internal.pageSize.getWidth();
    const rightMargin = 14;

    const totalTableWidth = 100;          // width of total summary table
    const labelColWidth = 45;
    const valueColWidth = totalTableWidth - labelColWidth;

    const totalX = pageWidth - rightMargin - totalTableWidth;
    const totalY = currentY;
    const rowHeight = 7;

    const totals = [
        ["Amount", po.totalAmount],
        ["IGST", po.taxAmount],
        ["Discount", po.discountAmount],
        ["Total (INR)", po.netAmount]
    ];

    // OUTER BORDER
    doc.rect(
        totalX,
        totalY,
        totalTableWidth,
        totals.length * rowHeight
    );

    totals.forEach((row, i) => {
        const y = totalY + i * rowHeight;

        // ROW BORDER
        doc.line(totalX, y, totalX + totalTableWidth, y);

        // COLUMN DIVIDER
        doc.line(totalX + labelColWidth, y, totalX + labelColWidth, y + rowHeight);

        // TEXT
        doc.setFontSize(10);
        doc.text(row[0], totalX + 4, y + 5);
        doc.text(
            ` ${Number(row[1]).toLocaleString("en-IN")}`,
            totalX + totalTableWidth - 4,
            y + 5,
            { align: "right" }
        );
    });

    // BOTTOM BORDER
    doc.line(
        totalX,
        totalY + totals.length * rowHeight,
        totalX + totalTableWidth,
        totalY + totals.length * rowHeight
    );

    currentY += totals.length * rowHeight + 10;




    // ================= TERMS =================
    const termsStartY = currentY;
    doc.setFontSize(11);
    doc.text("Terms and Conditions", 16, currentY + 6);

    doc.rect(14, termsStartY, 182, 40);

    doc.setFontSize(10);
    let termsY = currentY + 14;
    doc.text("1. 100% advance", 16, termsY); termsY += 6;
    doc.text("2. Warranty - 1 year by Manufacturer", 16, termsY); termsY += 6;
    doc.text("3. GST included", 16, termsY); termsY += 6;

    const dispatchLines = doc.splitTextToSize(
        "4. Dispatch: SUJIT KUMAR BEHERA, UNIT 9 BHOINAGAR, BBSR - 751022, MOB - 8249554747",
        170
    );
    doc.text(dispatchLines, 16, termsY);

    currentY += 48;


    // ================= PAYMENTS TERMS ================= 
    doc.rect(14, currentY, 182, 25);
    doc.setFontSize(11);
    doc.text("Payment Terms", 16, currentY + 6);

    doc.setFontSize(10);
    const payLines = doc.splitTextToSize(po.paymentTerms || "-", 170);
    doc.text(payLines, 16, currentY + 14);

    currentY += 32;



    // ================= FOOTER =================
    doc.setFontSize(9);
    doc.text(
        "This is an electronically generated document, no signature is required.",
        105,
        290,
        { align: "center" }
    );

    doc.save(`PO-${po.poNumber}.pdf`);
};
