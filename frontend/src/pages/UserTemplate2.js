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

const UserTemplate2 = ({ poId: propPoId, theme: themeProp, font: fontProp, saveAction, extra } = {}) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const [pdfMode, setPdfMode] = useState(false);
    const em = isMobile && !pdfMode; // effectiveMobile
    const [searchParams] = useSearchParams();
    const poId = propPoId || searchParams.get("poId");
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
    // Design Configuration State
    const [designConfig, setDesignConfig] = useState(null);
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    // Theme colors: prioritize props (live preview), then design API, then defaults
    const primaryColor = themeProp?.primary || designConfig?.primaryColor || "#26ae60";
    const secondaryColor = themeProp?.secondary || designConfig?.secondaryColor || "#ffffff";
    const headingColor = themeProp?.heading || designConfig?.headingColor || "#000000";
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

    const isSameState =
        poData?.orderedBy?.state === poData?.supplier?.state;

    const fixedWidth = 0.5 + 2.5 + 1 + 1 + 1; // 8
    const remainingWidth = 12 - fixedWidth;
    const dynamicXs = dynamicHeaders.length > 0 ? remainingWidth / dynamicHeaders.length : 1;

    const formatCurrency = (value) => {
        if (!value) return "₹0.00";
        return `₹${Number(value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };

    const totals = poData.items.reduce(
        (acc, it) => {
            acc.qty += Number(it.quantity || 0);
            acc.amount += Number(it.amount) || 0;
            acc.discount += Number(it.discountAmount) || 0;
            acc.extra += Number(it.extraChargeAmount) || 0;
            acc.igst += Number(it.igstAmount) || 0;
            acc.cgst += Number(it.cgstAmount) || 0;
            acc.sgst += Number(it.sgstAmount) || 0;
            acc.net += Number(it.totalAmount) || 0;
            return acc;
        },
        {
            qty: 0,
            amount: 0,
            discount: 0,
            extra: 0,
            igst: 0,
            cgst: 0,
            sgst: 0,
            net: 0
        }
    );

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

        // primaryColor + "22" tint (~13% opacity blend with white)
        const lpr = Math.round(pr + (255 - pr) * 0.87);
        const lpg = Math.round(pg + (255 - pg) * 0.87);
        const lpb = Math.round(pb + (255 - pb) * 0.87);

        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        const PW = 210, PH = 297, M = 8, W = PW - 2 * M, lh = 5, pad = 3;
        let y = M;
        const checkPage = (h) => { if (y + h > PH - M) { doc.addPage(); y = M; } };

        // ── HEADER 1: full-width primaryColor bar ──────────────────
        // "Purchase Order" left | bizName+address center | logo right
        const barH = 30;
        doc.setFillColor(pr, pg, pb);
        doc.rect(M, y, W, barH, 'F');

        // Left: "Purchase Order"
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(sr, sg, sb);
        doc.text('Purchase Order', M + 6, y + barH / 2 + 2);

        // Center: bizName + address — block centered in middle third, text LEFT-aligned
        const bizName = poData.orderedBy?.businessName || '';
        const bizAddr = poData.orderedBy?.address || '';
        const colThird = W / 3;
        const centerColX = M + colThird; // start of middle third
        const centerTextMaxW = colThird - pad * 2;

        let barTextY = y + 7;
        if (bizName) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(sr, sg, sb);
            const bl = doc.splitTextToSize(bizName, centerTextMaxW);
            doc.text(bl, centerColX + pad, barTextY); // LEFT-aligned start of center column
            barTextY += bl.length * 4.5;
        }
        if (bizAddr) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(sr, sg, sb);
            const al = doc.splitTextToSize(bizAddr, centerTextMaxW);
            doc.text(al, centerColX + pad, barTextY);
        }

        // Right: white box + logo
        const logoBoxSize = barH - 4;
        const logoX = PW - M - logoBoxSize - 3;
        const logoY = y + 2;
        doc.setFillColor(255, 255, 255);
        doc.rect(logoX, logoY, logoBoxSize, logoBoxSize, 'F');
        if (poData.orderedBy?.logoFile) {
            const logoData = await loadImg(`${API_BASE}/${poData.orderedBy.logoFile}`);
            if (logoData) {
                const logoPad = 2;
                doc.addImage(logoData, 'JPEG', logoX + logoPad, logoY + logoPad, logoBoxSize - logoPad * 2, logoBoxSize - logoPad * 2);
            }
        }
        y += barH + 5;

        // ── HEADER 2: accent sections ──────────────────────────────
        const colW = W / 3;
        const accentBarW = 1.5;
        const maxCW = colW - accentBarW - 2 * pad;
        const labelBoxH = 7;

        const c1Items = [
            `Release Order No: ${poData.poNumber || '-'}`,
            `Release Order Date: ${poData.orderDate || '-'}`,
            ...(dbAdvancedOptions?.hidePlaceOfSupply === false && poData.supplier ? [
                `Country of Supply: ${poData.supplier.country || '-'}`,
                `Place of Supply: ${poData.supplier.state || '-'}`,
            ] : [])
        ];
        const c2Items = [
            `GSTIN: ${poData.orderedBy?.gstin || '-'}`,
            `PAN: ${poData.orderedBy?.pan || '-'}`,
        ];
        const c3Items = [
            poData.supplier?.name || '-',
            poData.supplier?.address || '-',
        ];

        const measureSection = (items) => {
            const contentH = items.reduce((s, l) => s + doc.splitTextToSize(l, maxCW).length * lh, 0);
            return labelBoxH + contentH + pad + 2;
        };
        const infoH = Math.max(measureSection(c1Items), measureSection(c2Items), measureSection(c3Items), 28);

        checkPage(infoH + 4);

        const drawAccentSection = (col, title, items) => {
            const x = M + col * colW;

            // Title accent box ONLY (not full column height)
            // Matches UI: Box with backgroundColor primaryColor+"22" + borderLeft 4px solid primaryColor
            // Only around the title, not the content below
            doc.setFillColor(lpr, lpg, lpb);
            doc.rect(x, y, colW - 1, labelBoxH, 'F');        // tinted bg on title row only

            doc.setFillColor(pr, pg, pb);
            doc.rect(x, y, accentBarW, labelBoxH, 'F');       // left bar on title row only

            // Title text (bold, primaryColor)
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(pr, pg, pb);
            doc.text(title, x + accentBarW + pad, y + labelBoxH - 1.5);

            // Content below (plain black, no bg)
            let cy = y + labelBoxH + lh;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(0, 0, 0);
            items.forEach(line => {
                const w = doc.splitTextToSize(line, maxCW);
                doc.text(w, x + accentBarW + pad, cy);
                cy += w.length * lh;
            });
        };

        drawAccentSection(0, 'Purchase Order Details', c1Items);
        drawAccentSection(1, 'Order By', c2Items);
        drawAccentSection(2, 'Order To', c3Items);
        y += infoH + 5;

        // ── ITEMS TABLE: border primaryColor, header fill primaryColor ──
        checkPage(20);
        const tHead = ['#', 'Particulars', 'Qty', 'Unit Price', 'GST%', ...dynamicHeaders];
        const tBody = poData.items.map((it, idx) => {
            const df = parseJSON(it.dynamicFields) || {};
            return [
                String(idx + 1),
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
                lineColor: [pr, pg, pb], // primaryColor borders matching UI
                lineWidth: 0.3,
                textColor: [0, 0, 0]
            },
            headStyles: {
                fillColor: [pr, pg, pb],
                textColor: [sr, sg, sb],
                fontStyle: 'bold',
                lineColor: [pr, pg, pb]
            },
            theme: 'grid',
        });
        y = doc.lastAutoTable.finalY;

        // Summarized Qty total row
        if (extra?.advancedOptions?.showSummarizedQty === true) {
            const rH = 7;
            checkPage(rH);
            doc.setDrawColor(pr, pg, pb);
            doc.setLineWidth(0.3);
            doc.rect(M, y, W, rH);
            doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            doc.text('Total', M + pad, y + 5);
            doc.text(formatRs(totals.net), M + W - pad, y + 5, { align: 'right' });
            y += rH;
        }

        y += 5;

        // ── SUPPLY + SUMMARY: left empty | right bordered summary box ──
        // Matches UI: Grid xs=6 empty | Grid xs=6 border box
        const sumRows = [
            ['Amount', totals.amount],
            ['Discount', totals.discount],
            ['Extra Charges', totals.extra],
            ['CGST', totals.cgst],
            ['SGST', totals.sgst],
            ['IGST', totals.igst],
        ].filter(r => r[1] > 0);

        const rowH = 7;
        const summaryH = sumRows.length * rowH + rowH; // rows + net row
        checkPage(summaryH);

        const tX = M + W / 2;
        const tW = W / 2;
        const summaryStartY = y;

        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.3);

        let ry = summaryStartY;
        sumRows.forEach(([label, val]) => {
            // Two-cell row with primaryColor border
            doc.rect(tX, ry, tW / 2, rowH);
            doc.rect(tX + tW / 2, ry, tW / 2, rowH);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            doc.text(label, tX + pad, ry + 5);
            doc.text(formatRs(val), tX + tW - pad, ry + 5, { align: 'right' });
            ry += rowH;
        });

        // Net Amount row — headingColor text, NO fill (matches UI: color={headingColor}, no bgcolor)
        doc.rect(tX, ry, tW / 2, rowH);
        doc.rect(tX + tW / 2, ry, tW / 2, rowH);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(hr, hg, hb);
        doc.text('Net Amount', tX + pad, ry + 5);
        doc.text(formatRs(totals.net), tX + tW - pad, ry + 5, { align: 'right' });
        ry += rowH;

        y = ry + 8; // mt:3 gap before signatory (~8mm)

        // ── SIGNATORY: right side, below summary box (mt:3) ────────
        // Matches UI: Box textAlign="right" mt={3} — right aligned, after summary
        checkPage(20);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(hr, hg, hb);
        doc.text('Authorised Signatory', PW - M - pad, y + 5, { align: 'right' });

        if (signature?.path) {
            const sigImg = await loadImg(`${API_BASE}/${signature.path.replace(/^\/?/, '')}`);
            if (sigImg) doc.addImage(sigImg, 'JPEG', PW - M - 34, y + 8, 30, 14);
        }
        y += 28;

        // ── TOTAL IN WORDS: plain text, AFTER summary+signatory ────
        // Matches UI: Grid item xs=12 below the summary Grid
        if (totalInWordsObj?.show) {
            checkPage(12);
            doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(hr, hg, hb);
            doc.text(`${totalInWordsObj.title || 'Total (in words)'}:`, M + pad, y);
            doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0);
            const wl = doc.splitTextToSize(totalInWordsObj.value || '', W - pad * 2);
            doc.text(wl, M + pad + doc.getTextWidth(`${totalInWordsObj.title || 'Total (in words)'}: `), y);
            y += wl.length * lh + 6;
        }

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
                y += 5; // mt:3, matches spacing before this section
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

        // ── TERMS / PAYMENT / NOTES / ATTACHMENT / ADDITIONAL INFO ─
        // Matches UI: Box mt={3}, plain text, no border boxes
        y += 5; // mt:3

        [
            { sec: termsAndConditions, defaultTitle: 'Terms & Conditions' },
            { sec: paymentTerms, defaultTitle: 'Payment Terms' },
            { sec: notes, defaultTitle: 'Additional Notes' },
        ].forEach(({ sec, defaultTitle }) => {
            if (!sec) return;
            const items = Array.isArray(sec.items)
                ? sec.items.map(i => i.text)
                : (sec.content ? [String(sec.content).replace(/<\/?p>|<br\s*\/?>/gi, '')] : []);
            if (!items.length) return;

            checkPage(12);
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
            doc.text(sec.title || defaultTitle, M + pad, y); y += 6;

            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            items.filter(Boolean).forEach(txt => {
                const lines = doc.splitTextToSize(`• ${txt}`, W - pad * 2);
                checkPage(lines.length * lh + 2);
                doc.text(lines, M + pad, y); y += lines.length * lh + 1;
            });
            y += 3;
        });

        // Attachment
        if (attachment?.path) {
            checkPage(12);
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
            doc.text(attachment.title || 'Attachments', M + pad, y); y += 6;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 255);
            doc.text('• View Attachment', M + pad, y); y += lh + 3;
            doc.setTextColor(0, 0, 0);
        }

        // Additional Info
        if (Array.isArray(additionalInfo) && additionalInfo.length > 0) {
            checkPage(12);
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(hr, hg, hb);
            doc.text('Additional Info', M + pad, y); y += 6;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
            additionalInfo.forEach(info => {
                const lines = doc.splitTextToSize(`• ${info.label}: ${info.value}`, W - pad * 2);
                checkPage(lines.length * lh + 1);
                doc.text(lines, M + pad, y); y += lines.length * lh + 1;
            });
        }

        doc.save(`Purchase_Order_${poData.poNumber}.pdf`);
    };

    const cell = {
        p: em ? "3px" : "6px",
        fontSize: em ? "9px" : fs,
        wordBreak: 'break-word',
        borderRight: `1px solid ${primaryColor}`
    };

    const firstCell = {
        ...cell,
        borderLeft: `1px solid ${primaryColor}`
    };

    const totalInWordsObj = parseJSON(poData?.totalInWords);
    const poExtra = parseJSON(poData?.extra);
    // 👇 Parse each nested JSON string field
    const termsAndConditions = parseJSON(poExtra?.termsAndConditions);
    const paymentTerms = parseJSON(poExtra?.paymentTerms);
    const signature = parseJSON(poExtra?.signature);
    const notes = parseJSON(poExtra?.notes);
    const additionalInfo = parseJSON(poExtra?.additionalInfo);
    const attachment = parseJSON(poExtra?.attachment);
    const dbAdvancedOptions = parseJSON(poExtra?.advancedOptions);
    const catalogProductInfo = parseJSON(poExtra?.catalogProductInfo);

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
                    bgcolor: "#fff",
                    fontSize: em ? "9px" : fs,
                    padding: em ? "8px" : "15px",
                    color: "#3c3c3c"
                }}
            >
                {/* ================= HEADER 1 ================= */}
                <Box sx={{ bgcolor: primaryColor, p: "20px" }}>
                    <Grid container alignItems="center">
                        <Grid item xs={6} sm={4}>
                            <Typography fontSize={em ? "16px" : "24px"} fontWeight={500} color={secondaryColor} fontFamily={font}>
                                Purchase Order
                            </Typography>
                        </Grid>

                        <Grid item xs={4} sx={{ display: { xs: 'none', sm: 'block' } }}>
                            <Typography style={{ fontSize: "14px" }} fontFamily={font} color={secondaryColor}>{poData.orderedBy.businessName}</Typography>
                            <Typography style={{ fontSize: "14px" }} fontFamily={font} color={secondaryColor}>{poData.orderedBy.address}</Typography>
                        </Grid>

                        <Grid item xs={6} sm={4} textAlign="right" sx={{ margin: "auto", display: { xs: 'flex', sm: 'flex' }, alignItems: "center", justifyContent: "flex-end" }}>
                            {poData.orderedBy.logoFile && (
                                <img
                                    src={`${API_BASE}/${poData.orderedBy.logoFile}`}
                                    alt="logo"
                                    width={80}
                                    height={80}

                                    crossOrigin="anonymous"
                                />
                            )}
                        </Grid>
                    </Grid>
                    <Box sx={{ display: { xs: 'block', sm: 'none' }, mt: 1 }}>
                        <Typography style={{ fontSize: "12px" }} fontFamily={font} color={secondaryColor}>{poData.orderedBy.businessName}</Typography>
                        <Typography style={{ fontSize: "12px" }} fontFamily={font} color={secondaryColor}>{poData.orderedBy.address}</Typography>
                    </Box>
                </Box>

                {/* ================= HEADER 2 ================= */}
                <Grid container mt={2} sx={{ display: { xs: 'none', sm: 'flex' }, '@media print': { display: 'flex !important' } }}>
                    <Grid item xs={4}>
                        <Box
                            sx={{
                                backgroundColor: `${primaryColor}22`,
                                borderLeft: `4px solid ${primaryColor}`,
                                px: 1.5,
                                py: 0.5,
                                mb: 1,
                                width: em ? "100%" : "230px",
                            }}
                        >
                            <Typography fontWeight={700} color={primaryColor} fontSize="13px" fontFamily={font}>
                                Purchase Order Details
                            </Typography>
                        </Box>
                        <Typography style={{ fontSize: "13px" }} fontFamily={font}>Release Order No: {poData.poNumber}</Typography>
                        <Typography style={{ fontSize: "13px" }} fontFamily={font}>Release Order Date: {poData.orderDate}</Typography>
                        {extra?.advancedOptions?.hidePlaceOfSupply === false && (
                            <>
                                <Grid style={{ display: "flex" }}>
                                    <Typography fontSize={"13px"} fontFamily={font}>Country of Supply: </Typography>
                                    <Typography fontSize={"13px"} ml={1} fontFamily={font}>{poData.supplier.country}</Typography>
                                </Grid>
                                <Grid style={{ display: "flex" }}>
                                    <Typography fontSize={"13px"} fontFamily={font}>Place of Supply: </Typography>
                                    <Typography fontSize={"13px"} ml={1} fontFamily={font}>{poData.supplier.state}</Typography>
                                </Grid>
                            </>
                        )}
                    </Grid>

                    <Grid item xs={4}>
                        <Box
                            sx={{
                                backgroundColor: `${primaryColor}22`,
                                borderLeft: `4px solid ${primaryColor}`,
                                px: 1.5,
                                py: 0.5,
                                mb: 1,
                                width: em ? "100%" : "230px",
                            }}
                        >
                            <Typography fontWeight={700} color={primaryColor} fontSize="13px" fontFamily={font}>
                                Order By
                            </Typography>
                        </Box>
                        <Typography style={{ fontSize: "13px" }} fontFamily={font}>GSTIN: {poData.orderedBy.gstin}</Typography>
                        <Typography style={{ fontSize: "13px" }} fontFamily={font}>PAN: {poData.orderedBy.pan}</Typography>
                    </Grid>

                    <Grid item xs={4}>
                        <Box
                            sx={{
                                backgroundColor: `${primaryColor}22`,
                                borderLeft: `4px solid ${primaryColor}`,
                                px: 1.5,
                                py: 0.5,
                                mb: 1,
                                width: em ? "100%" : "230px",
                            }}
                        >
                            <Typography fontWeight={700} color={primaryColor} fontSize="13px" fontFamily={font}>
                                Order To
                            </Typography>
                        </Box>
                        <Typography style={{ fontSize: "13px" }} fontFamily={font}>{poData.supplier.name}</Typography>
                        <Typography style={{ fontSize: "13px" }} fontFamily={font}>{poData.supplier.address}</Typography>
                    </Grid>
                </Grid>

                {/* ================= MOBILE INFO BLOCKS ================= */}
                <Box sx={{ display: { xs: 'block', sm: 'none' }, '@media print': { display: 'none !important' }, mt: 1 }}>
                    <Grid container spacing={1}>
                        <Grid item xs={isIphoneCompact ? 12 : 6}>
                            <Box sx={{ p: 1, height: '100%' }}>
                                <Box
                                    sx={{
                                        backgroundColor: `${primaryColor}22`,
                                        borderLeft: `4px solid ${primaryColor}`,
                                        px: 1.5,
                                        py: 0.5,
                                        mb: 1,
                                        width: em ? "100%" : "230px",
                                    }}
                                >
                                    <Typography fontWeight={700} color={headingColor} fontSize="13px" fontFamily={font}>Order By</Typography>
                                </Box>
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
                                <Box
                                    sx={{
                                        backgroundColor: `${primaryColor}22`,
                                        borderLeft: `4px solid ${primaryColor}`,
                                        px: 1.5,
                                        py: 0.5,
                                        mb: 1,
                                        width: em ? "100%" : "230px",
                                    }}
                                >
                                    <Typography fontWeight={700} color={headingColor} fontSize="13px" fontFamily={font}>Order To</Typography>
                                </Box>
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
                        <Box
                            sx={{
                                backgroundColor: `${primaryColor}22`,
                                borderLeft: `4px solid ${primaryColor}`,
                                px: 1.5,
                                py: 0.5,
                                mb: 1,
                                width: em ? "100%" : "230px",
                            }}
                        >
                            <Typography fontWeight={700} color={headingColor} fontSize="13px" fontFamily={font}>Release Details</Typography>
                        </Box>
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
                <Box mt={2} border={`1px solid ${primaryColor}`} sx={{ display: { xs: 'none', md: 'block' }, '@media print': { display: 'block !important' } }}>
                    {/* TABLE HEAD */}
                    <Grid container sx={{ bgcolor: primaryColor, color: secondaryColor, fontWeight: 700, fontFamily: font }}>
                        <Grid item xs={0.5} sx={firstCell}>#</Grid>
                        <Grid item xs={2.5} sx={cell}>Particulars</Grid>
                        <Grid item xs={1} sx={cell}>Qty</Grid>
                        <Grid item xs={1} sx={cell}>Unit Price</Grid>
                        <Grid item xs={1} sx={cell}>GST%</Grid>
                        {dynamicHeaders.map((h) => (
                            <Grid key={h} item xs={dynamicXs} sx={cell}>
                                {h}
                            </Grid>
                        ))}
                    </Grid>

                    {/* ROWS */}
                    {poData.items.map((it, i) => (
                        <React.Fragment key={i}>
                            <Grid container sx={{ borderTop: `1px solid ${primaryColor}`, fontFamily: font }}>
                                <Grid item xs={0.5} sx={firstCell}>{i + 1}</Grid>
                                <Grid item xs={2.5} sx={cell}>{it.itemDescription}</Grid>
                                <Grid item xs={1} sx={cell}>{it.quantity}</Grid>
                                <Grid item xs={1} sx={cell}>{formatCurrency(it.unitPrice)}</Grid>
                                <Grid item xs={1} sx={cell}>{it.gstRate}%</Grid>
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
                                        borderTop: `1px solid ${primaryColor}`,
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
                                                    sx={{ fontWeight: 600, fontSize: "13px", mb: 0.5, fontFamily: font, color: headingColor }}
                                                >
                                                    Item Description :
                                                </Typography>
                                                <Typography variant="body2" sx={{ fontSize: "13px", fontFamily: font }}>
                                                    {it.remarks}
                                                </Typography>
                                            </Grid>
                                        )}

                                    {extra?.advancedOptions?.addImageUrl === true &&
                                        String(it.imgUrl || "").trim() && (
                                            <Grid item xs={4}>
                                                <Typography
                                                    variant="body2"
                                                    sx={{ fontWeight: 600, fontSize: "13px", mb: 0.5, fontFamily: font, color: headingColor }}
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
                                                    sx={{ fontWeight: 600, fontSize: "13px", mb: 0.5, fontFamily: font, color: headingColor }}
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
                    {extra?.advancedOptions?.showSummarizedQty === true && (
                        <Grid container sx={{ borderTop: `1px solid ${primaryColor}`, fontWeight: 700, fontFamily: font }}>

                            <Grid item xs={3.5} sx={firstCell}>Total</Grid>
                            <Grid item xs={1} sx={cell}>{totals.qty}</Grid>
                            <Grid item xs={7.5} sx={cell} textAlign="right">
                                {formatCurrency(totals.net)}
                            </Grid>
                        </Grid>
                    )}
                </Box>

                {/* ================= MOBILE ITEM CARDS ================= */}
                <Box mt={2} sx={{ display: { xs: 'block', md: 'none' }, '@media print': { display: 'none !important' } }}>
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

                {/* ================= SUPPLY + SUMMARY ================= */}
                <Grid container mt={2}>
                    <Grid item xs={6}>

                    </Grid>

                    <Grid item xs={6}>
                        <Box border={`1px solid ${primaryColor}`}>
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
                                        <Grid key={i} container borderBottom={`1px solid ${primaryColor}`}>
                                            <Grid item xs={6} p={1} borderRight={`1px solid ${primaryColor}`} fontFamily={font}>
                                                {r[0]}
                                            </Grid>
                                            <Grid item xs={6} p={1} textAlign="right" fontFamily={font}>
                                                {formatCurrency(r[1])}
                                            </Grid>
                                        </Grid>
                                    )
                            )}

                            <Grid container fontWeight={700} fontFamily={font}>
                                <Grid item xs={6} p={1} borderRight={`1px solid ${primaryColor}`} color={headingColor}>
                                    Net Amount
                                </Grid>
                                <Grid item xs={6} p={1} textAlign="right" color={headingColor}>
                                    {formatCurrency(totals.net)}
                                </Grid>
                            </Grid>
                        </Box>

                        <Box textAlign="right" mt={3} fontFamily={font}>
                            <Typography fontWeight={600} fontSize={"14px"} color={headingColor}>Authorised Signatory</Typography>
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
                    </Grid>
                </Grid>

                <Grid item xs={12}>
                    {totalInWordsObj?.show && (
                        <Typography fontSize="13px" fontFamily={font} color={headingColor}>
                            <b>{totalInWordsObj.title || "Total (in words)"}:</b> {totalInWordsObj.value}
                        </Typography>
                    )}
                </Grid>

                {/* ================= PRODUCT INFORMATION ================= */}
                {catalogProductInfo && (
                    <Box mt={3}>
                        <Typography fontWeight={700} fontSize={"14px"} color={headingColor} fontFamily={font}>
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
                )}

                {/* ================= TERMS / NOTES ================= */}
                <Box mt={3}>
                    {[termsAndConditions, paymentTerms, notes].map(
                        (sec, i) =>
                            sec && (
                                <Box key={i} mb={1}>
                                    <Typography fontWeight={700} fontSize={"14px"} color={headingColor} fontFamily={font}>{sec.title}</Typography>
                                    {Array.isArray(sec.items)
                                        ? sec.items?.map((x, j) => (
                                            <Typography fontSize={"13px"} key={j} fontFamily={font}>• {x.text}</Typography>
                                        ))
                                        : <Typography fontSize={"13px"} fontFamily={font}>{sec.content}</Typography>}
                                </Box>
                            )
                    )}

                    {/* 🔗 Attachments Section */}
                    {attachment?.path && (
                        <Box p={1} mt={1}>
                            <Typography fontWeight={700} fontSize={"14px"} fontFamily={font} color={headingColor}>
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
                            <Typography fontWeight={700} fontSize={"14px"} fontFamily={font} color={headingColor}>
                                Additional Info
                            </Typography>
                            {additionalInfo.map((info, i) => (
                                <Typography fontSize="13px" key={i} fontFamily={font}>
                                    • {info.label}: {info.value}
                                </Typography>
                            ))}
                        </Box>
                    )}
                </Box>
            </Box>
        </>
    );
};

export default UserTemplate2;
