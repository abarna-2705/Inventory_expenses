import React, { useEffect, useState, useRef, useMemo } from "react";
import { Box, Grid, Typography, Button, useTheme, useMediaQuery } from "@mui/material";
import { useSearchParams } from "react-router-dom";
import { useReactToPrint } from "react-to-print";
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from "../services/api";
import AssignmentReturnIcon from "@mui/icons-material/AssignmentReturn";
import LocalAtmIcon from "@mui/icons-material/LocalAtm";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";

const fs = "11px";

const UserTemplate1 = ({ poId: propPoId, theme: themeProp, font: fontProp, saveAction, extra } = {}) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const [pdfMode, setPdfMode] = useState(false);
    const em = isMobile && !pdfMode; // effectiveMobile
    const [searchParams] = useSearchParams();
    const poId = propPoId || searchParams.get("poId");
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    // Design Configuration State
    const [designConfig, setDesignConfig] = useState(null);

    // Theme colors: prioritize props (live preview), then design API, then defaults
    const primaryColor = themeProp?.primary || designConfig?.primaryColor || "#09a2db";
    const secondaryColor = themeProp?.secondary || designConfig?.secondaryColor || "#ffffff";
    const headingColor = themeProp?.heading || designConfig?.headingColor || "#09a2db";
    const font = fontProp || designConfig?.fontFamily || "Inter";
    const [poData, setPoData] = useState(null);
    const printRef = useRef();

    const handlePrint = useReactToPrint({
        content: () => printRef.current
    });

    const parseJSON = (val) => {
        if (!val) return null;
        if (typeof val === 'object') return val;
        try {
            return JSON.parse(val);
        } catch (e) {
            console.error("Error parsing JSON:", e);
            return null;
        }
    };

    useEffect(() => {
        if (!poId) return;
        // Fetch PO Data
        api.get(`/procurement/purchase-orders/${poId}`).then(res => {
            setPoData(res.data.poData);
        });

        // Fetch Design Data (for direct preview)
        api.get(`/po-design/${poId}`).then(res => {
            if (res.data?.success && res.data.data) {
                setDesignConfig(res.data.data);
            }
        }).catch(err => console.error("Error fetching PO design:", err));
    }, [poId]);

    const dynamicHeaders = useMemo(() => {
        const firstItem = poData?.items?.[0];
        if (!firstItem) return [];
        const fields = parseJSON(firstItem.dynamicFields);
        return fields ? Object.keys(fields) : [];
    }, [poData?.items]);

    if (!poData) return <Typography>Loading...</Typography>;

    const formatCurrency = v =>
        `₹${Number(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2
        })}`;

    const fixedWidth = 0.5 + 2.5 + 1 + 1 + 1; // 8
    const remainingWidth = 12 - fixedWidth;
    const dynamicXs = dynamicHeaders.length > 0 ? remainingWidth / dynamicHeaders.length : 1;

    const totals = poData.items.reduce(
        (acc, it) => {
            acc.qty += Number(it.quantity) || 0;
            acc.amount += Number(it.amount) || 0;
            acc.igst += Number(it.igstAmount) || 0;
            acc.cgst += Number(it.cgstAmount) || 0;
            acc.sgst += Number(it.sgstAmount) || 0;
            acc.discount += Number(it.discountAmount) || 0;
            acc.extra += Number(it.extraChargeAmount) || 0;
            acc.net += Number(it.totalAmount) || 0;
            return acc;
        },
        {
            qty: 0,
            amount: 0,
            igst: 0,
            cgst: 0,
            sgst: 0,
            discount: 0,
            extra: 0,
            net: 0
        }
    );

    const totalInWordsObj = parseJSON(poData?.totalInWords);
    const poExtra = parseJSON(poData?.extra);
    const termsAndConditions = parseJSON(poExtra?.termsAndConditions);
    const paymentTerms = parseJSON(poExtra?.paymentTerms);
    const signature = parseJSON(poExtra?.signature);
    const notes = parseJSON(poExtra?.notes);
    const additionalInfo = parseJSON(poExtra?.additionalInfo);
    const attachment = parseJSON(poExtra?.attachment);
    const dbAdvancedOptions = parseJSON(poExtra?.advancedOptions);
    const catalogProductInfo = parseJSON(poExtra?.catalogProductInfo);

    const handleDownloadPDF = async () => {
        const loadImg = (url) => new Promise(resolve => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                const c = document.createElement('canvas');
                c.width = img.width; c.height = img.height;
                c.getContext('2d').drawImage(img, 0, 0);
                resolve(c.toDataURL('image/jpeg'));
            };
            img.onerror = () => resolve(null);
            img.src = url;
        });

        const rgb = (hex) => {
            const h = (hex || '#000000').replace('#', '');
            return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
        };
        const formatRs = (val) => `Rs. ${Number(val || 0).toFixed(2)}`;

        const [pr, pg, pb] = rgb(primaryColor);
        const [sr, sg, sb] = rgb(secondaryColor);
        const [hr, hg, hb] = rgb(headingColor);

        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        const PW = 210, PH = 297, M = 8, W = PW - 2 * M, lh = 5, pad = 3;
        let y = M;

        const checkPage = (h) => { if (y + h > PH - M) { doc.addPage(); y = M; } };

        // ── OUTER PAGE BORDER ──────────────────────────────────────
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.4);
        doc.rect(M, M, W, PH - 2 * M);
        y += 4;

        // ── HEADER: logo left, "Purchase Order" right, NO border box ──
        const headerH = 22;
        if (poData.orderedBy?.logoFile) {
            const logoData = await loadImg(`${API_BASE}/${poData.orderedBy.logoFile}`);
            if (logoData) doc.addImage(logoData, 'JPEG', M + pad + 5, y, 20, 20);
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(18);
        doc.setTextColor(hr, hg, hb);
        doc.text('Purchase Order', PW - M - pad, y + 14, { align: 'right' });
        y += headerH + 4;

        // ── 3-COLUMN INFO: no borders, plain text ─────────────────
        const colW = W / 3;
        const maxCW = colW - 2 * pad;

        // Col 1 – Order By
        let cy1 = y;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(hr, hg, hb);
        doc.text('Order By', M + pad, cy1); cy1 += lh + 1;
        doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0);
        [
            poData.orderedBy?.businessName || '-',
            poData.orderedBy?.address || '-',
            `GSTIN: ${poData.orderedBy?.gstin || '-'}`,
            `PAN: ${poData.orderedBy?.pan || '-'}`,
        ].forEach(line => {
            const w = doc.splitTextToSize(line, maxCW);
            doc.text(w, M + pad, cy1); cy1 += w.length * lh;
        });

        // Col 2 – Order To
        let cy2 = y;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(hr, hg, hb);
        doc.text('Order To', M + colW + pad, cy2); cy2 += lh + 1;
        doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0);
        [
            poData.supplier?.name || '-',
            poData.supplier?.address || '-',
            `GSTIN: ${poData.supplier?.gstNumber || '-'}`,
            `PAN: ${poData.supplier?.panNumber || '-'}`,
        ].forEach(line => {
            const w = doc.splitTextToSize(line, maxCW);
            doc.text(w, M + colW + pad, cy2); cy2 += w.length * lh;
        });

        // Col 3 – Release Details (inline label: value, no heading)
        let cy3 = y;
        doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
        const relLines = [
            ['Release Order No:', poData.poNumber || '-'],
            ['Release Order Date:', poData.orderDate || '-'],
            ...(dbAdvancedOptions?.hidePlaceOfSupply === false && poData.supplier ? [
                ['Country of Supply:', poData.supplier.country || '-'],
                ['Place of Supply:', poData.supplier.state || '-'],
            ] : [])
        ];
        relLines.forEach(([label, val]) => {
            doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0);
            const labelW = doc.getTextWidth(label + ' ');
            doc.text(label, M + 2 * colW + pad, cy3);
            const vl = doc.splitTextToSize(val, maxCW - labelW);
            doc.text(vl, M + 2 * colW + pad + labelW, cy3);
            cy3 += vl.length * lh;
        });

        y = Math.max(cy1, cy2, cy3) + 5;

        // ── ITEMS TABLE: black borders ─────────────────────────────
        checkPage(20);
        const tHead = ['#', 'Particulars', 'Qty', 'Unit Price', 'GST%', ...dynamicHeaders];
        const tBody = poData.items.map((it, i) => {
            const df = parseJSON(it.dynamicFields) || {};
            return [
                String(i + 1),
                it.itemDescription || '-',
                String(it.quantity || '-'),
                formatRs(it.unitPrice),
                `${it.gstRate || 0}%`,
                ...dynamicHeaders.map(h => {
                    const v = df[h];
                    return typeof v === 'number' ? formatRs(v) : (v || '-');
                })
            ];
        });

        autoTable(doc, {
            head: [tHead],
            body: tBody,
            startY: y,
            margin: { left: M, right: M },
            styles: {
                fontSize: 8,
                cellPadding: 2,
                lineColor: [0, 0, 0], // black borders matching UI
                lineWidth: 0.3,
                textColor: [0, 0, 0]
            },
            headStyles: {
                fillColor: [pr, pg, pb],
                textColor: [sr, sg, sb],
                fontStyle: 'bold',
                lineColor: [0, 0, 0],
                lineWidth: 0.4
            },
            theme: 'grid',
        });
        y = doc.lastAutoTable.finalY;

        // Summarized Qty total row
        if (extra?.advancedOptions?.showSummarizedQty === true) {
            const rowH = 7;
            checkPage(rowH);
            doc.setDrawColor(pr, pg, pb);
            doc.setLineWidth(0.3);
            doc.rect(M, y, W, rowH);
            doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            doc.text('Total', M + pad, y + 5);
            doc.text(formatRs(totals.net), M + W - pad, y + 5, { align: 'right' });
            y += rowH;
        }

        y += 4;

        // ── TOTAL IN WORDS (left, plain) + SUMMARY BOX (right, bordered) ──
        // Matches UI: Grid xs=6 plain | Grid xs=6 bordered box
        const sumRows = [
            ['Amount', totals.amount],
            ['Discount', totals.discount],
            ['Extra Charges', totals.extra],
            ['CGST', totals.cgst],
            ['SGST', totals.sgst],
            ['IGST', totals.igst],
        ].filter(r => r[1] > 0);

        const rowH = 7;
        const totalSummaryH = sumRows.length * rowH + rowH; // rows + net row
        checkPage(totalSummaryH + 10);

        const summaryStartY = y;
        const tX = M + W / 2;
        const tW = W / 2;

        // Left: Total in Words (plain, no border)
        if (totalInWordsObj?.show) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(hr, hg, hb);
            doc.text(`${totalInWordsObj.title || 'Total (in words)'}:`, M + pad, summaryStartY + 5);
            doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0);
            const wl = doc.splitTextToSize(totalInWordsObj.value || '', tW - pad * 2);
            doc.text(wl, M + pad, summaryStartY + 11);
        }

        // Right: Summary box with primaryColor borders
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.3);

        let ry = summaryStartY;
        sumRows.forEach(([label, val]) => {
            // Two-cell row: label cell | value cell
            doc.rect(tX, ry, tW / 2, rowH);
            doc.rect(tX + tW / 2, ry, tW / 2, rowH);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            doc.text(label, tX + pad, ry + 5);
            doc.text(formatRs(val), tX + tW - pad, ry + 5, { align: 'right' });
            ry += rowH;
        });

        // Net Amount row — headingColor text, NO fill (matches UI)
        doc.rect(tX, ry, tW / 2, rowH);
        doc.rect(tX + tW / 2, ry, tW / 2, rowH);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(hr, hg, hb);
        doc.text('Net Amount', tX + pad, ry + 5);
        doc.text(formatRs(totals.net), tX + tW - pad, ry + 5, { align: 'right' });
        ry += rowH;

        y = Math.max(ry, summaryStartY + totalSummaryH) + 5;

        // ── TERMS & CONDITIONS (full width, plain, no border box) ──
        // ── PRODUCT INFO (Return Policy / COD / Warranty) with icons ──
        if (catalogProductInfo) {
            const infoItems = [];
            if (catalogProductInfo.returnPolicy) {
                infoItems.push({
                    icon: 'return',
                    text: `Return Policy: ${catalogProductInfo.returnPolicyDays || 0} Day${Number(catalogProductInfo.returnPolicyDays) === 1 ? '' : 's'}`
                });
            }
            infoItems.push({
                icon: 'cod',
                text: `Cash on Delivery: ${catalogProductInfo.cashOnDelivery ? 'Available' : 'Not Available'}`
            });
            if (catalogProductInfo.warranty) {
                infoItems.push({
                    icon: 'warranty',
                    text: `Warranty: ${catalogProductInfo.warrantyValue} ${catalogProductInfo.warrantyUnit}${Number(catalogProductInfo.warrantyValue) === 1 ? '' : 'S'}`
                });
            }

            if (infoItems.length) {
                checkPage(14);
                doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
                doc.text('Product Information', M + pad, y); y += 6;

                const iconX = M + pad + 1.5;
                const textX = M + pad + 7;

                infoItems.forEach(({ icon, text }) => {
                    const lines = doc.splitTextToSize(text, W - pad * 2 - 7);
                    checkPage(lines.length * lh + 2);

                    doc.setDrawColor(hr, hg, hb);
                    doc.setFillColor(hr, hg, hb);

                    if (icon === 'return') {
                        doc.setLineWidth(0.5);
                        doc.circle(iconX, y - 2, 2, 'S');
                        doc.line(iconX + 1.4, y - 3.2, iconX + 2.2, y - 2.6);
                        doc.line(iconX + 1.4, y - 3.2, iconX + 1.0, y - 4.0);
                    } else if (icon === 'cod') {
                        doc.circle(iconX, y - 2, 2, 'F');
                    } else if (icon === 'warranty') {
                        doc.triangle(iconX - 2, y - 3.5, iconX + 2, y - 3.5, iconX, y - 0.3, 'F');
                        doc.rect(iconX - 2, y - 3.5, 4, 2, 'F');
                    }

                    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
                    doc.text(lines, textX, y);
                    y += lines.length * lh + 1;
                });

                y += 3;
            }
        }

        // ── TERMS & CONDITIONS (full width, plain, no border box) ──
        if (termsAndConditions?.items?.length) {

            checkPage(14);
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
            doc.text(termsAndConditions.title || 'Terms & Conditions', M + pad, y); y += 6;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            termsAndConditions.items.forEach(t => {
                const lines = doc.splitTextToSize(`•   ${t.text}`, W - pad * 2);
                checkPage(lines.length * lh + 2);
                doc.text(lines, M + pad, y); y += lines.length * lh + 1;
            });
            y += 3;
        }

        // ── LEFT COL: Payment Terms / Notes / Attachment / Additional Info
        // ── RIGHT COL: Authorised Signatory
        // Both sit side by side (xs=6 | xs=6)
        checkPage(30);
        const bottomStartY = y;
        const halfW = W / 2;
        let leftY = bottomStartY;
        let rightY = bottomStartY;

        // --- LEFT: Payment Terms ---
        if (paymentTerms) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
            doc.text(paymentTerms.title || 'Payment Terms', M + pad, leftY); leftY += 6;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            const items = Array.isArray(paymentTerms.items) ? paymentTerms.items : [];
            items.forEach(x => {
                const lines = doc.splitTextToSize(`• ${x.text}`, halfW - pad * 2);
                checkPage(lines.length * lh + 2);
                doc.text(lines, M + pad, leftY); leftY += lines.length * lh + 1;
            });
            leftY += 3;
        }

        // --- LEFT: Notes ---
        if (notes) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
            doc.text(notes.title || 'Additional Notes', M + pad, leftY); leftY += 6;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            const content = notes.content ? String(notes.content).replace(/<\/?p>|<br\s*\/?>/gi, '') : '';
            if (content) {
                const lines = doc.splitTextToSize(content, halfW - pad * 2);
                checkPage(lines.length * lh + 2);
                doc.text(lines, M + pad, leftY); leftY += lines.length * lh + 1;
            }
            leftY += 3;
        }

        // --- LEFT: Attachment ---
        if (attachment?.path) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
            doc.text(attachment.title || 'Attachments', M + pad, leftY); leftY += 6;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 255);
            doc.text(`• View Attachment`, M + pad, leftY); leftY += lh + 3;
            doc.setTextColor(0, 0, 0);
        }

        // --- LEFT: Additional Info ---
        if (Array.isArray(additionalInfo) && additionalInfo.length > 0) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
            doc.text(additionalInfo[0]?.title || 'Additional Info', M + pad, leftY); leftY += 6;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            additionalInfo.forEach(info => {
                const lines = doc.splitTextToSize(`• ${info.label}: ${info.value}`, halfW - pad * 2);
                checkPage(lines.length * lh + 1);
                doc.text(lines, M + pad, leftY); leftY += lines.length * lh + 1;
            });
        }

        // --- RIGHT: Authorised Signatory (bottom-right aligned) ---
        const sigBoxBottom = Math.max(leftY, rightY + 30);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(hr, hg, hb);
        doc.text('Authorised Signatory', PW - M - pad, bottomStartY + 6, { align: 'right' });

        if (signature?.path) {
            const sigImg = await loadImg(`${API_BASE}/${signature.path.replace(/^\/?/, '')}`);
            if (sigImg) {
                // Bottom-right of the right column, matches UI: alignItems flex-end, justifyContent flex-end
                const sigY = Math.max(bottomStartY + 10, sigBoxBottom - 18);
                doc.addImage(sigImg, 'JPEG', PW - M - 34, sigY, 30, 14);
            }
        }

        doc.save(`Purchase_Order_${poData.poNumber}.pdf`);
    };

    const cell = {
        borderRight: `1px solid ${primaryColor}`,
        p: em ? 0.25 : 0.5,
        fontSize: em ? "9px" : fs,
        wordBreak: 'break-word'
    };

    const firstCell = {
        ...cell,
        borderLeft: `1px solid ${primaryColor}`
    };

    return (
        <>
            {/* ACTIONS */}
            <Box mb={1}>
                {isIphoneCompact ? (
                    <>
                        {/* Row 1 — Save & Print */}
                        <Box display="flex" gap={1} mb={1}>
                            {saveAction && (
                                <Button
                                    size="small"
                                    variant="contained"
                                    color="primary"
                                    onClick={saveAction}
                                    fullWidth
                                >
                                    Save
                                </Button>
                            )}
                            <Button
                                size="small"
                                variant="outlined"
                                onClick={handlePrint}
                                fullWidth
                            >
                                Print
                            </Button>
                        </Box>

                        {/* Row 2 — Download PDF full width */}
                        <Button
                            size="small"
                            variant="contained"
                            onClick={handleDownloadPDF}
                            fullWidth
                        >
                            Download PDF
                        </Button>
                    </>
                ) : (
                    /* Normal layout — all in one row */
                    <Box display="flex" justifyContent="flex-end" gap={1} flexWrap="wrap">
                        {saveAction && (
                            <Button size="small" variant="contained" color="primary" onClick={saveAction}>
                                Save
                            </Button>
                        )}
                        <Button size="small" variant="outlined" onClick={handlePrint}>
                            Print
                        </Button>
                        <Button size="small" variant="contained" onClick={handleDownloadPDF}>
                            Download PDF
                        </Button>
                    </Box>
                )}
            </Box>

            {/* PAGE */}
            <Box
                ref={printRef}
                sx={{
                    width: "100%",
                    minHeight: "297mm",
                    border: `1px solid ${primaryColor}`,
                    p: em ? 0.5 : 1,
                    bgcolor: "#fff",
                    fontFamily: `"Inter", Roboto, Helvetica, Arial, sans-serif`,
                    fontSize: em ? "9px" : "11px"
                }}
            >
                {/* ================= HEADER ================= */}
                <Grid container alignItems="center" mb={1}>
                    <Grid item xs={6} style={{ padding: "15px" }}>
                        {poData.orderedBy?.logoFile && (
                            <img
                                src={`${API_BASE}/${poData.orderedBy.logoFile}`}
                                width={80}
                                height={80}
                                alt="logo"
                            />
                        )}
                    </Grid>
                    <Grid item xs={6} textAlign="right">
                        <Typography fontSize={em ? "16px" : "22px"} fontWeight={500} fontFamily={font} color={headingColor}>
                            Purchase Order
                        </Typography>
                    </Grid>
                </Grid>

                {/* ================= 3 COLUMN INFO ================= */}
                <Grid container spacing={1} mb={1} sx={{ display: { xs: 'none', sm: 'flex' }, '@media print': { display: 'flex !important' } }}>
                    {/* ORDER BY */}
                    <Grid item xs={4}>
                        <Box p={1} height="100%">
                            <Typography fontWeight={600} color={headingColor} fontSize={"14px"} fontFamily={font}>Order By</Typography>
                            <Typography fontSize={"14px"} fontFamily={font}>{poData.orderedBy.businessName}</Typography>
                            <Typography fontSize={"14px"} fontFamily={font}>{poData.orderedBy.address}</Typography>
                            <Typography fontSize={"14px"} fontFamily={font}>GSTIN: {poData.orderedBy.gstin}</Typography>
                            <Typography fontSize={"14px"} fontFamily={font}>PAN: {poData.orderedBy.pan}</Typography>
                        </Box>
                    </Grid>

                    {/* ORDER TO */}
                    <Grid item xs={4}>
                        <Box p={1} height="100%">
                            <Typography fontWeight={600} color={headingColor} fontSize={"14px"} fontFamily={font}>Order To</Typography>
                            <Typography fontSize={"14px"} fontFamily={font}>{poData.supplier.name}</Typography>
                            <Typography fontSize={"14px"} fontFamily={font}>{poData.supplier.address}</Typography>
                            <Typography fontSize={"14px"} fontFamily={font}>GSTIN: {poData.supplier.gstNumber}</Typography>
                            <Typography fontSize={"14px"} fontFamily={font}>PAN: {poData.supplier.panNumber}</Typography>
                        </Box>
                    </Grid>

                    {/* RELEASE DETAILS */}
                    <Grid item xs={4}>
                        <Box p={1} height="100%">
                            <Grid style={{ display: "flex" }}>
                                <Typography fontSize={"14px"} fontFamily={font}>Release Order No:</Typography>
                                <Typography fontSize={"14px"} pl={1} fontFamily={font}>{poData.poNumber}</Typography>
                            </Grid>
                            <Grid style={{ display: "flex" }}>
                                <Typography fontSize={"14px"} fontFamily={font}>Release Order Date:</Typography>
                                <Typography fontSize={"14px"} pl={1} fontFamily={font}> {poData.orderDate}</Typography>
                            </Grid>
                            {/* 🔥 Conditional Country and Place of Supply */}
                            {extra?.advancedOptions?.hidePlaceOfSupply === false && poData.supplier && (
                                <>
                                    <Grid style={{ display: "flex" }}>
                                        <Typography fontSize={"14px"} fontFamily={font}>Country of Supply: </Typography>
                                        <Typography fontSize={"14px"} pl={1} fontFamily={font}>{poData.supplier.country}</Typography>
                                    </Grid>
                                    <Grid style={{ display: "flex" }}>
                                        <Typography fontSize={"14px"} fontFamily={font}>Place of Supply: </Typography>
                                        <Typography fontSize={"14px"} pl={1} fontFamily={font}>{poData.supplier.state}</Typography>
                                    </Grid>
                                </>
                            )}
                        </Box>
                    </Grid>
                </Grid>

                {/* ================= MOBILE INFO BLOCKS ================= */}
                <Box sx={{ display: { xs: 'block', sm: 'none' }, '@media print': { display: 'none !important' }, mb: 1 }}>
                    <Grid container spacing={1}>
                        <Grid item xs={isIphoneCompact ? 12 : 6}>
                            <Box sx={{ p: 1, height: '100%' }}>
                                <Typography fontWeight={700} color={headingColor} fontSize="13px" fontFamily={font}>Order By</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>Business Name</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.orderedBy.businessName || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>Address</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.orderedBy.address || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>GSTIN</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.orderedBy.gstin || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>PAN</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.orderedBy.pan || '-'}</Typography>
                            </Box>
                        </Grid>
                        <Grid item xs={isIphoneCompact ? 12 : 6}>
                            <Box sx={{ p: 1, height: '100%' }}>
                                <Typography fontWeight={700} color={headingColor} fontSize="13px" fontFamily={font}>Order To</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>Supplier Name</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.name || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>Address</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.address || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>GSTIN</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.gstNumber || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>PAN</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.panNumber || '-'}</Typography>
                            </Box>
                        </Grid>
                    </Grid>

                    <Box sx={{ p: 1, mt: 1 }}>
                        <Typography fontWeight={700} color={headingColor} fontSize="13px" fontFamily={font}>Release Details</Typography>
                        <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>Release Order No</Typography>
                        <Typography fontSize="12px" fontFamily={font}>{poData.poNumber || '-'}</Typography>
                        <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>Release Order Date</Typography>
                        <Typography fontSize="12px" fontFamily={font}>{poData.orderDate || '-'}</Typography>
                        {extra?.advancedOptions?.hidePlaceOfSupply === false && (
                            <>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>Country of Supply</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.country || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} mt={0.5}>Place of Supply</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.state || '-'}</Typography>
                            </>
                        )}
                    </Box>
                </Box>

                {/* ================= TABLE ================= */}
                <Box mt={1} sx={{ display: { xs: 'none', md: 'block' }, '@media print': { display: 'block !important' } }}>
                    {/* HEADER */}
                    <Grid container sx={{ borderTop: "1px solid #000", borderBottom: "1px solid #000", background: primaryColor }}>
                        <Grid item xs={0.5} sx={firstCell} fontWeight={700} color={secondaryColor} fontFamily={font}>#</Grid>
                        <Grid item xs={2.5} sx={cell} fontWeight={700} color={secondaryColor} fontFamily={font}>Particulars</Grid>
                        <Grid item xs={0.8} sx={cell} fontWeight={700} color={secondaryColor} fontFamily={font}>Qty</Grid>
                        <Grid item xs={1.2} sx={cell} fontWeight={700} color={secondaryColor} fontFamily={font}>Unit Price</Grid>
                        <Grid item xs={0.8} sx={cell} fontWeight={700} color={secondaryColor} fontFamily={font}>GST%</Grid>
                        {dynamicHeaders.map((header, index) => (
                            <Grid
                                key={index}
                                item
                                xs={dynamicXs}
                                sx={cell}
                                fontWeight={600}
                                color={secondaryColor}
                                fontFamily={font}
                            >
                                {header}
                            </Grid>
                        ))}
                    </Grid>

                    {/* ROWS */}
                    {poData.items.map((it, i) => (
                        <React.Fragment key={i}>
                            <Grid container sx={{ borderBottom: "1px solid #000" }}>
                                <Grid item xs={0.5} sx={firstCell} fontFamily={font}>{i + 1}</Grid>
                                <Grid item xs={2.5} sx={cell} fontFamily={font}>{it.itemDescription}</Grid>
                                <Grid item xs={0.8} sx={cell} fontFamily={font}>{it.quantity}</Grid>
                                <Grid item xs={1.2} sx={cell} fontFamily={font}>{formatCurrency(it.unitPrice)}</Grid>
                                <Grid item xs={0.8} sx={cell} fontFamily={font}>{it.gstRate}%</Grid>
                                {/* ✅ Only dynamic fields inside map */}
                                {dynamicHeaders.map((field, idx) => {
                                    const dynamicFields = parseJSON(it.dynamicFields);
                                    const val = dynamicFields?.[field];
                                    return (
                                        <Grid
                                            key={idx}
                                            item
                                            xs={dynamicXs}
                                            sx={cell}
                                            fontFamily={font}
                                        >
                                            {typeof val === "number"
                                                ? formatCurrency(val)
                                                : (val || "-")}
                                        </Grid>
                                    );
                                })}
                            </Grid>

                            {/* DESCRIPTION */}
                            {(extra?.advancedOptions?.showFullWidthDesc === true &&
                                String(it.remarks || "").trim()) ||
                                (extra?.advancedOptions?.addOriginalImages === true &&
                                    String(it.purchaseImage || "").trim()) ? (

                                <Grid
                                    container
                                    sx={{
                                        borderLeft: `1px solid ${primaryColor}`,
                                        borderRight: `1px solid ${primaryColor}`,
                                        borderBottom: `1px solid ${primaryColor}`,
                                        p: 1,
                                        fontFamily: font
                                    }}
                                // spacing={2}
                                >
                                    {/* Remarks Section */}
                                    {extra?.advancedOptions?.showFullWidthDesc === true &&
                                        String(it.remarks || "").trim() && (
                                            <Grid item xs={4}>
                                                <Typography
                                                    variant="body2"
                                                    color={headingColor}
                                                    sx={{ fontWeight: 600, fontSize: "13px", mb: 0.5, fontFamily: font }}
                                                >
                                                    Item Description :
                                                </Typography>
                                                <Typography variant="body2" sx={{ fontSize: "13px", fontFamily: font }}>
                                                    {it.remarks}
                                                </Typography>
                                            </Grid>
                                        )}

                                    {/* Image URL */}
                                    {extra?.advancedOptions?.addImageUrl === true &&
                                        String(it.imgUrl || "").trim() && (
                                            <Grid item xs={4}>
                                                <Typography
                                                    variant="body2"
                                                    sx={{ fontWeight: 600, fontSize: "13px", mb: 0.5 }}
                                                    color={headingColor}
                                                    fontFamily={font}
                                                >
                                                    Image URL :
                                                </Typography>
                                                <Typography variant="body2" sx={{ fontSize: "13px", fontFamily: font }}>
                                                    <a href={it.imgUrl} target="_blank" rel="noopener noreferrer" style={{ color: "blue", textDecoration: "underline" }}>
                                                        View URL
                                                    </a>

                                                </Typography>
                                            </Grid>
                                        )}

                                    {/* Image Section */}
                                    {extra?.advancedOptions?.addOriginalImages === true &&
                                        String(it.purchaseImage || "").trim() && (
                                            <Grid item xs={4} sx={{ textAlign: "center" }}>
                                                <Typography
                                                    variant="body2"
                                                    sx={{ fontWeight: 600, fontSize: "13px", mb: 0.5 }}
                                                    color={headingColor}
                                                    fontFamily={font}
                                                >
                                                    Item Image :
                                                </Typography>

                                                <img
                                                    src={`${API_BASE}/${it.purchaseImage}`}
                                                    alt="Item"
                                                    style={{
                                                        maxWidth: "80px",
                                                        maxHeight: "80px",
                                                        borderRadius: "4px",
                                                        border: "1px solid #ccc",
                                                        cursor: "pointer"
                                                    }}
                                                    onClick={() =>
                                                        window.open(
                                                            `${API_BASE}/${it.purchaseImage}`,
                                                            "_blank"
                                                        )
                                                    }
                                                />
                                            </Grid>
                                        )}
                                </Grid>
                            ) : null}
                        </React.Fragment>
                    ))}

                    {/* TOTAL ROW */}
                    <Grid container sx={{ borderBottom: `1px solid ${primaryColor}`, fontWeight: 700 }}>
                        {extra?.advancedOptions?.showSummarizedQty === true && (
                            <>
                                <Grid item xs={3.5} sx={firstCell} fontFamily={font}>Total</Grid>
                                <Grid item xs={0.8} sx={cell} fontFamily={font}>{totals.qty}</Grid>
                                <Grid item xs={7.7} sx={cell} textAlign="right" fontFamily={font}>
                                    {formatCurrency(totals.net)}
                                </Grid>
                            </>
                        )}
                    </Grid>
                </Box>

                {/* ================= MOBILE ITEM CARDS ================= */}
                <Box mt={1} sx={{ display: { xs: 'block', md: 'none' }, '@media print': { display: 'none !important' } }}>
                    {poData.items.map((it, i) => {
                        const dynamicFields = parseJSON(it.dynamicFields) || {};
                        return (
                            <Box key={i} sx={{ mb: 2 }}>
                                <Typography fontSize="12px" fontWeight={700} color={headingColor} fontFamily={font} sx={{ mb: 1 }}>#{i + 1} {it.itemDescription || '-'}</Typography>
                                <Grid container spacing={0.5}>
                                    <Grid item xs={6} style={{ backgroundColor: primaryColor, color: secondaryColor }}><Typography fontSize="11px" fontWeight={700} fontFamily={font}>Qty</Typography></Grid>
                                    <Grid item xs={6} style={{ border: `1px solid ${primaryColor}` }}><Typography fontSize="11px" fontFamily={font}>{it.quantity}</Typography></Grid>
                                    <Grid item xs={6} style={{ backgroundColor: primaryColor, color: secondaryColor }}><Typography fontSize="11px" fontWeight={700} fontFamily={font}>Unit Price</Typography></Grid>
                                    <Grid item xs={6} style={{ border: `1px solid ${primaryColor}` }}><Typography fontSize="11px" fontFamily={font}>{formatCurrency(it.unitPrice)}</Typography></Grid>
                                    <Grid item xs={6} style={{ backgroundColor: primaryColor, color: secondaryColor }}><Typography fontSize="11px" fontWeight={700} fontFamily={font}>GST %</Typography></Grid>
                                    <Grid item xs={6} style={{ border: `1px solid ${primaryColor}` }}><Typography fontSize="11px" fontFamily={font}>{it.gstRate}%</Typography></Grid>
                                    {dynamicHeaders.map((field) => (
                                        <React.Fragment key={field}>
                                            <Grid item xs={6} style={{ backgroundColor: primaryColor, color: secondaryColor }}><Typography fontSize="11px" fontWeight={700} fontFamily={font}>{field}</Typography></Grid>
                                            <Grid item xs={6} style={{ border: `1px solid ${primaryColor}` }}>
                                                <Typography fontSize="11px" fontFamily={font}>
                                                    {typeof dynamicFields[field] === 'number' ? formatCurrency(dynamicFields[field]) : (dynamicFields[field] || '-')}
                                                </Typography>
                                            </Grid>
                                        </React.Fragment>
                                    ))}
                                </Grid>
                            </Box>
                        );
                    })}
                </Box>

                {/* ================= MOBILE AMOUNT SUMMARY ================= */}
                <Box mt={2} sx={{ display: { xs: 'block', md: 'none' }, '@media print': { display: 'none !important' } }}>
                    <Grid container spacing={2} direction={isIphoneCompact ? 'column' : 'row'}>
                        <Grid item xs={6}>
                            {totalInWordsObj?.show && (
                                <Typography fontSize="12px" fontFamily={font}>
                                    <b style={{ color: headingColor }}>{totalInWordsObj.title || "Total (in words)"}: </b>
                                    <br />{totalInWordsObj.value}
                                </Typography>
                            )}
                        </Grid>
                        <Grid item xs={6}>
                            <Box sx={{ border: `1px solid ${primaryColor}`, fontFamily: font }}>
                                {[
                                    ["Amount", totals.amount],
                                    ["Discount", totals.discount],
                                    ["Extra Charges", totals.extra],
                                    ["CGST", totals.cgst],
                                    ["SGST", totals.sgst],
                                    ["IGST", totals.igst]
                                ].map(
                                    (r, i) =>
                                        r[1] > 0 && (
                                            <Grid
                                                key={i}
                                                container
                                                sx={{
                                                    borderBottom: `1px solid ${primaryColor}`
                                                }}
                                            >
                                                <Grid item xs={6} sx={{ p: "4px", borderRight: `1px solid ${primaryColor}` }}>
                                                    <Typography fontSize="11px">{r[0]}</Typography>
                                                </Grid>
                                                <Grid item xs={6} sx={{ p: "4px", textAlign: "right" }}>
                                                    <Typography fontSize="11px">{formatCurrency(r[1])}</Typography>
                                                </Grid>
                                            </Grid>
                                        )
                                )}
                                <Grid container>
                                    <Grid item xs={6} sx={{ p: "4px", borderRight: `1px solid ${primaryColor}` }} fontFamily={font}>
                                        <Typography fontSize="11px" fontWeight={700} color={headingColor}>Net Amount</Typography>
                                    </Grid>
                                    <Grid item xs={6} sx={{ p: "4px", textAlign: "right" }}>
                                        <Typography fontSize="11px" fontWeight={700} color={headingColor}>{formatCurrency(totals.net)}</Typography>
                                    </Grid>
                                </Grid>
                            </Box>
                        </Grid>
                    </Grid>
                </Box>

                {/* ================= TERMS + SUMMARY ================= */}
                <Grid container mt={3} sx={{ display: { xs: 'none', md: 'flex' }, '@media print': { display: 'block !important' } }}>
                    <Grid item xs={6}>
                        {totalInWordsObj?.show && (
                            <Typography fontSize="13px" fontFamily={font}>
                                <b style={{ color: headingColor }}>{totalInWordsObj.title || "Total (in words)"}:</b> {totalInWordsObj.value}
                            </Typography>
                        )}
                    </Grid>

                    <Grid item xs={6}>
                        <Box sx={{ border: `1px solid ${primaryColor}`, fontFamily: font }}>
                            {[
                                ["Amount", totals.amount],
                                ["Discount", totals.discount],
                                ["Extra Charges", totals.extra],
                                ["CGST", totals.cgst],
                                ["SGST", totals.sgst],
                                ["IGST", totals.igst]
                            ].map(
                                (r, i) =>
                                    r[1] > 0 && (
                                        <Grid
                                            key={i}
                                            container
                                            sx={{
                                                borderBottom: `1px solid ${primaryColor}`
                                            }}
                                        >
                                            {/* LABEL */}
                                            <Grid
                                                item
                                                xs={6}
                                                sx={{
                                                    p: "4px",
                                                    borderRight: `1px solid ${primaryColor}`
                                                }}
                                            >
                                                <Typography fontSize="13px">{r[0]}</Typography>
                                            </Grid>

                                            {/* VALUE */}
                                            <Grid item xs={6} sx={{ p: "4px", textAlign: "right" }}>
                                                <Typography fontSize="13px">
                                                    {formatCurrency(r[1])}
                                                </Typography>
                                            </Grid>
                                        </Grid>
                                    )
                            )}

                            {/* NET AMOUNT */}
                            <Grid container>
                                <Grid
                                    item
                                    xs={6}
                                    sx={{
                                        p: "4px",
                                        borderRight: `1px solid ${primaryColor}`
                                    }}
                                    fontFamily={font}
                                >
                                    <Typography fontSize="13px" fontWeight={700} color={headingColor}>
                                        Net Amount
                                    </Typography>
                                </Grid>

                                <Grid item xs={6} sx={{ p: "4px", textAlign: "right" }}>
                                    <Typography fontSize="13px" fontWeight={700} color={headingColor}>
                                        {formatCurrency(totals.net)}
                                    </Typography>
                                </Grid>
                            </Grid>
                        </Box>
                    </Grid>

                </Grid>

                {/* ================= PRODUCT INFORMATION ================= */}
                {catalogProductInfo && (
                    <Grid item xs={12}>
                        <Box p={1}>
                            <Typography fontWeight={600} color={headingColor} fontSize={"14px"} fontFamily={font}>
                                Product Information
                            </Typography>
                            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mt: 0.5 }}>
                                {catalogProductInfo.returnPolicy && (
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                        <AssignmentReturnIcon sx={{ fontSize: 16, color: headingColor }} />
                                        <Typography fontSize="13px" fontFamily={font}>
                                            Return Policy: {catalogProductInfo.returnPolicyDays || 0} Day
                                            {Number(catalogProductInfo.returnPolicyDays) === 1 ? "" : "s"}
                                        </Typography>
                                    </Box>
                                )}

                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                    <LocalAtmIcon sx={{ fontSize: 16, color: headingColor }} />
                                    <Typography fontSize="13px" fontFamily={font}>
                                        Cash on Delivery: {catalogProductInfo.cashOnDelivery ? "Available" : "Not Available"}
                                    </Typography>
                                </Box>

                                {catalogProductInfo.warranty && (
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                        <VerifiedUserIcon sx={{ fontSize: 16, color: headingColor }} />
                                        <Typography fontSize="13px" fontFamily={font}>
                                            Warranty: {catalogProductInfo.warrantyValue} {catalogProductInfo.warrantyUnit}
                                            {Number(catalogProductInfo.warrantyValue) === 1 ? "" : "S"}
                                        </Typography>
                                    </Box>
                                )}
                            </Box>
                        </Box>
                    </Grid>
                )}

                <Grid item xs={12} sm={6}>
                    <Box p={1}>
                        <Typography fontWeight={600} color={headingColor} fontSize={"14px"} fontFamily={font}>Terms & Conditions</Typography>
                        <ul style={{ paddingLeft: 16, fontSize: "13px", fontFamily: font }}>
                            {termsAndConditions?.items?.map((t, i) => (
                                <li key={i}>•   {t.text}</li>
                            ))}
                        </ul>
                    </Box>
                </Grid>
                {/* ================= OTHER INFO + SIGN ================= */}
                <Grid container mt={1}>
                    <Grid item xs={6}>
                        {[paymentTerms, notes].map(
                            (sec, i) =>
                                sec && (
                                    <Box key={i} p={1} mb={1}>
                                        <Typography fontWeight={600} color={headingColor} fontSize={"14px"} fontFamily={font}>{sec.title}</Typography>
                                        {Array.isArray(sec.items)
                                            ? sec.items.map((x, j) => <Typography fontSize={"13px"} key={j} fontFamily={font}>• {x.text}</Typography>)
                                            : <Typography fontSize={"13px"} fontFamily={font}>{sec.content}</Typography>}
                                    </Box>
                                )
                        )}
                        {/* 🔗 Attachments Section */}
                        {attachment?.path && (
                            <Box p={1} mt={1}>
                                <Typography fontWeight={600} color={headingColor} fontSize="14px" fontFamily={font}>
                                    {attachment.title || "Attachments"}
                                </Typography>
                                <Typography fontSize="13px" fontFamily={font}>
                                    • <a href={`${API_BASE}${attachment.path}`} target="_blank" rel="noreferrer">
                                        View Attachment
                                    </a>
                                </Typography>
                            </Box>
                        )}

                        {/* Additional Info */}
                        {Array.isArray(additionalInfo) && additionalInfo.length > 0 && (
                            <Box p={1} mb={1}>
                                <Typography fontWeight={600} color={headingColor} fontSize="14px" fontFamily={font}>
                                    Additional Info
                                </Typography>
                                {additionalInfo.map((info, i) => (
                                    <Typography fontSize="13px" key={i} fontFamily={font}>
                                        • {info.label}: {info.value}
                                    </Typography>
                                ))}
                            </Box>
                        )}
                    </Grid>



                    <Grid item xs={6}>
                        <Box
                            p={1}
                            height="100%"
                            display="flex"
                            alignItems="flex-end"
                            justifyContent="flex-end"
                            fontFamily={font}
                        >
                            <Box textAlign="right">
                                <Typography fontWeight={600} color={headingColor} fontSize={"14px"} fontFamily={font}>Authorised Signatory</Typography>
                                {signature?.path && (
                                    <img
                                        src={`${API_BASE}/${signature.path.replace(/^\/?/, "")}`}
                                        height={50}
                                        alt="sign"
                                        crossOrigin="anonymous"
                                        style={{ marginTop: "4px" }}
                                    />
                                )}
                            </Box>
                        </Box>
                    </Grid>
                </Grid>
            </Box>
        </>
    );
};

export default UserTemplate1;
