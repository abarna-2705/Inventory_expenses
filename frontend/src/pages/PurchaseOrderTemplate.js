import React, { useEffect, useState, useRef } from "react";
import { Box, Grid, Typography, Divider, Button, useTheme, useMediaQuery } from "@mui/material";
import { useSearchParams } from "react-router-dom";
import { useReactToPrint } from "react-to-print";
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from "../services/api";
import { useMemo } from "react";
import AssignmentReturnIcon from "@mui/icons-material/AssignmentReturn";
import LocalAtmIcon from "@mui/icons-material/LocalAtm";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";

const fs = "11px"; // global small font size

const PurchaseOrderTemplate = ({ poId: propPoId, theme: themeProp, font: fontProp, saveAction, extra } = {}) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const [pdfMode, setPdfMode] = useState(false);
    const em = isMobile && !pdfMode; // effectiveMobile
    const [searchParams] = useSearchParams();
    const poId = propPoId || searchParams.get("poId");
    // const serverRoot = api.defaults.baseURL
    //     ? api.defaults.baseURL.replace('/api', '')
    //     : `${window.location.protocol}//${window.location.hostname}:5000`;
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    const apiUrl = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    // Design Configuration State
    const [designConfig, setDesignConfig] = useState(null);

    // Theme colors: prioritize props (live preview), then design API, then defaults
    const primaryColor = themeProp?.primary || designConfig?.primaryColor || "#000000";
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

    if (!poData) {
        return <Typography>Loading Purchase Order...</Typography>;
    }

    const formatCurrency = (value) => {
        if (!value) return "₹0.00";
        return `₹${Number(value).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };


    const isSameState =
        poData?.orderedBy?.state === poData?.supplier?.state;

    const fixedWidth = 0.5 + 2.5 + 1 + 1 + 1; // 8
    const remainingWidth = 12 - fixedWidth;
    const dynamicXs = dynamicHeaders.length > 0 ? remainingWidth / dynamicHeaders.length : 1;

    const totals = poData.items.reduce(
        (acc, item) => {
            acc.amount += Number(item.amount) || 0;
            acc.discount += Number(item.discountAmount) || 0;
            acc.extra += Number(item.extraChargeAmount) || 0;
            acc.cgst += Number(item.cgstAmount) || 0;
            acc.sgst += Number(item.sgstAmount) || 0;
            acc.igst += Number(item.igstAmount) || 0;
            acc.taxDiscount += Number(item.taxDiscountAmount) || 0;
            acc.taxExtra += Number(item.taxExtraChargeAmount) || 0;
            acc.net += Number(item.totalAmount) || 0;
            return acc;
        },
        { amount: 0, discount: 0, extra: 0, cgst: 0, sgst: 0, igst: 0, taxDiscount: 0, taxExtra: 0, net: 0 }
    );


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

    const summaryRows = [
        ["Amount", totals.amount],
        ["Discount", totals.discount],
        ["Extra Charges", totals.extra],

        ...(isSameState
            ? [
                ["CGST", totals.cgst],
                ["SGST", totals.sgst]
            ]
            : [["IGST", totals.igst]]),

        ["Discount in Tax", totals.taxDiscount],
        ["Extra Charges with Tax", totals.taxExtra]
    ];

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
        const [pr, pg, pb] = rgb(primaryColor);
        const [sr, sg, sb] = rgb(secondaryColor);
        const [hr, hg, hb] = rgb(headingColor);

        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        const PW = 210, PH = 297, M = 8, W = PW - 2 * M, lh = 5, pad = 3;
        let y = M;

        const checkPage = (h) => {
            if (y + h > PH - M) { doc.addPage(); y = M; }
        };

        // ── OUTER PAGE BORDER ──────────────────────────────────────
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.4);
        doc.rect(M, M, W, PH - 2 * M);

        // ── HEADER BOX ─────────────────────────────────────────────
        const headerH = 26;
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.4);
        doc.rect(M, y, W, headerH);

        if (poData.orderedBy?.logoFile) {
            const logoData = await loadImg(`${apiUrl}/${poData.orderedBy.logoFile}`);
            if (logoData) doc.addImage(logoData, 'JPEG', M + 3, y + 3, 20, 20);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.setTextColor(hr, hg, hb);
        doc.text('Purchase Order', PW - M - pad, y + 16, { align: 'right' });
        y += headerH + 3;

        // ── 3 INFO BOXES (PO Info | Order By | Order To) ───────────
        const colW = W / 3;
        doc.setFontSize(8.5);
        const maxCW = colW - 2 * pad - 1;

        const c1Content = [
            { label: 'Order No:', value: poData.poNumber || '-' },
            { label: 'Order Date:', value: poData.orderDate || '-' },
            ...(dbAdvancedOptions?.hidePlaceOfSupply === false && poData.supplier ? [
                { label: 'Country of Supply:', value: poData.supplier.country || '-' },
                { label: 'Place of Supply:', value: poData.supplier.state || '-' },
            ] : [])
        ];
        const c2Content = [
            { bold: 'Order By', heading: true },
            { bold: poData.orderedBy?.businessName || '-' },
            { value: poData.orderedBy?.address || '-' },
            { value: `GSTIN: ${poData.orderedBy?.gstin || '-'}` },
            { value: `PAN: ${poData.orderedBy?.pan || '-'}` },
        ];
        const c3Content = [
            { bold: 'Order To', heading: true },
            { bold: poData.supplier?.name || '-' },
            { value: poData.supplier?.address || '-' },
            { value: `GSTIN: ${poData.supplier?.gstNumber || '-'}` },
            { value: `PAN: ${poData.supplier?.panNumber || '-'}` },
        ];

        const measureColH = (items) => {
            let h = pad;
            items.forEach(item => {
                const text = item.heading
                    ? item.bold
                    : (item.label
                        ? `${item.label} ${item.value}`
                        : (item.bold || item.value || ''));
                const lines = doc.splitTextToSize(text, maxCW);
                h += lines.length * lh + 0.5;
            });
            return h + pad;
        };

        const infoH = Math.max(
            measureColH(c1Content),
            measureColH(c2Content),
            measureColH(c3Content),
            26
        );

        checkPage(infoH + 4);
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.4);
        [0, 1, 2].forEach(i => doc.rect(M + i * colW, y, colW, infoH));

        const drawInfoCol = (items, x) => {
            let cy = y + pad + lh;
            items.forEach(item => {
                if (item.heading) {
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(8.5);
                    doc.setTextColor(hr, hg, hb);
                    doc.text(item.bold, x + pad, cy);
                    cy += lh;
                } else if (item.bold) {
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(8.5);
                    doc.setTextColor(0, 0, 0);
                    const w = doc.splitTextToSize(item.bold, maxCW);
                    doc.text(w, x + pad, cy);
                    cy += w.length * lh + 0.5;
                } else if (item.label) {
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(8.5);
                    doc.setTextColor(hr, hg, hb);
                    doc.text(item.label, x + pad, cy);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(0, 0, 0);
                    const labelW = doc.getTextWidth(item.label + ' ');
                    const valLines = doc.splitTextToSize(item.value, maxCW - labelW);
                    doc.text(valLines, x + pad + labelW, cy);
                    cy += valLines.length * lh + 0.5;
                } else {
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(8.5);
                    doc.setTextColor(0, 0, 0);
                    const w = doc.splitTextToSize(item.value || '', maxCW);
                    doc.text(w, x + pad, cy);
                    cy += w.length * lh + 0.5;
                }
            });
        };

        drawInfoCol(c1Content, M);
        drawInfoCol(c2Content, M + colW);
        drawInfoCol(c3Content, M + 2 * colW);
        y += infoH + 3;

        // ── ITEMS TABLE ────────────────────────────────────────────
        checkPage(20);
        const tHead = ['#', 'Particulars', 'Qty', 'Unit Price', 'GST%', ...dynamicHeaders];
        const tBody = poData.items.map((it, idx) => {
            const df = parseJSON(it.dynamicFields) || {};
            return [
                String(idx + 1),
                it.itemDescription || '-',
                String(it.quantity || '-'),
                `Rs. ${it.unitPrice}`,
                `${it.gstRate || 0}%`,
                ...dynamicHeaders.map(h => {
                    const v = df[h];
                    return typeof v === 'number' ? `Rs. ${v}` : (v || '-');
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
                lineColor: [pr, pg, pb],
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

        // Summarized Qty total row (matches UI: borderBottom on last row)
        if (extra?.advancedOptions?.showSummarizedQty === true) {
            const rowH = 7;
            checkPage(rowH);
            doc.setDrawColor(pr, pg, pb);
            doc.setLineWidth(0.3);
            doc.rect(M, y, W, rowH);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(0, 0, 0);
            doc.text('Total', M + pad, y + 5);
            doc.text(formatCurrency(totals.net), M + W - pad, y + 5, { align: 'right' });
            y += rowH;
        }

        y += 3;

        // ── TOTALS BOX (right half) — matches UI: plain rows + Net in headingColor ──
        const tX = M + W / 2;
        const tW = W / 2;
        const rowH = 7;

        const sumRows = [
            ['Amount', totals.amount],
            ['Discount', totals.discount],
            ['Extra Charges', totals.extra],
            ...(isSameState
                ? [['CGST', totals.cgst], ['SGST', totals.sgst]]
                : [['IGST', totals.igst]]),
            ['Discount in Tax', totals.taxDiscount],
            ['Extra Charges with Tax', totals.taxExtra],
        ].filter(r => r[1] > 0);

        // Measure total height of summary block
        const totalSummaryH = sumRows.length * rowH + rowH; // rows + net row
        checkPage(totalSummaryH);

        // Left half: empty bordered box (matches UI <Grid item xs={6}><Box border>)
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.3);
        doc.rect(M, y, W / 2, totalSummaryH);

        // Right half: summary rows
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.3);

        let ry = y;
        sumRows.forEach(([label, val]) => {
            // Full-width row border split into two cells
            doc.rect(tX, ry, tW / 2, rowH);
            doc.rect(tX + tW / 2, ry, tW / 2, rowH);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(0, 0, 0);
            doc.text(label, tX + pad, ry + 5);
            doc.text(`Rs. ${val}`, tX + tW - pad, ry + 5, { align: 'right' });
            ry += rowH;
        });

        // Net Amount row — matches UI: headingColor text, NO fill
        doc.rect(tX, ry, tW, rowH);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(hr, hg, hb); // headingColor, not white
        doc.text('Net Amount', tX + pad, ry + 5);
        doc.text(`Rs. ${totals.net}`, tX + tW - pad, ry + 5, { align: 'right' });
        ry += rowH;

        y = Math.max(ry, y + totalSummaryH) + 3;

        // ── TOTAL IN WORDS + SIGNATURE (side by side) ──────────────
        // Matches UI: Grid xs=6 | xs=6, both bordered
        checkPage(28);
        const sigRowY = y;
        const sigBoxW = W / 2;
        const sigBoxH = 28;

        // Left box: Total in Words
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.3);
        doc.rect(M, sigRowY, sigBoxW, sigBoxH);

        if (totalInWordsObj?.show) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(hr, hg, hb);
            doc.text(`${totalInWordsObj.title || 'Total (in words)'}:`, M + pad, sigRowY + 6);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(0, 0, 0);
            const wl = doc.splitTextToSize(totalInWordsObj.value || '', sigBoxW - 2 * pad);
            doc.text(wl, M + pad, sigRowY + 12);
        }

        // Right box: Authorised Signatory
        doc.setDrawColor(pr, pg, pb);
        doc.setLineWidth(0.3);
        doc.rect(M + sigBoxW, sigRowY, sigBoxW, sigBoxH);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(hr, hg, hb); // matches UI: color={headingColor}
        doc.text('Authorised Signatory', M + W - pad, sigRowY + 6, { align: 'right' });

        if (signature?.path) {
            const sigImg = await loadImg(`${apiUrl}/${signature.path.replace(/^\/?/, '')}`);
            if (sigImg) {
                // Bottom-right aligned, matches UI: justifyContent flex-end, alignItems flex-end
                doc.addImage(sigImg, 'JPEG', M + W - 34, sigRowY + sigBoxH - 18, 30, 14);
            }
        }

        y = sigRowY + sigBoxH + 3;

        // ── PRODUCT INFO (Return Policy / COD / Warranty) ──────────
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
                const rowH = 7;
                const secH = 8 + infoItems.length * rowH + pad;

                checkPage(secH);
                doc.setDrawColor(pr, pg, pb);
                doc.setLineWidth(0.3);
                doc.rect(M, y, W, secH);

                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9);
                doc.setTextColor(hr, hg, hb);
                doc.text('Product Information', M + pad, y + 6);

                let iy = y + 11;
                const iconX = M + pad + 1.5;
                const textX = M + pad + 7;

                infoItems.forEach(({ icon, text }) => {
                    doc.setDrawColor(hr, hg, hb);
                    doc.setFillColor(hr, hg, hb);

                    // simple vector icon per type
                    if (icon === 'return') {
                        // curved arrow approximated with an open circle + arrowhead
                        doc.setLineWidth(0.5);
                        doc.circle(iconX, iy - 2, 2, 'S');
                        doc.line(iconX + 1.4, iy - 3.2, iconX + 2.2, iy - 2.6);
                        doc.line(iconX + 1.4, iy - 3.2, iconX + 1.0, iy - 4.0);
                    } else if (icon === 'cod') {
                        // coin: filled circle with "₹"-like tick
                        doc.circle(iconX, iy - 2, 2, 'F');
                    } else if (icon === 'warranty') {
                        // shield shape
                        doc.triangle(iconX - 2, iy - 3.5, iconX + 2, iy - 3.5, iconX, iy - 0.3, 'F');
                        doc.rect(iconX - 2, iy - 3.5, 4, 2, 'F');
                    }

                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(8.5);
                    doc.setTextColor(0, 0, 0);
                    const lines = doc.splitTextToSize(text, W - pad * 2 - 7);
                    doc.text(lines, textX, iy);
                    iy += rowH;
                });

                y += secH + 2;
            }
        }

        // ── TERMS / PAYMENT TERMS / NOTES ─────────────────────────
        // Matches UI: bordered box, bold heading in headingColor, ol list with • bullets
        [
            { sec: termsAndConditions, defaultTitle: 'Terms & Conditions', type: 'list' },
            { sec: paymentTerms, defaultTitle: 'Payment Terms', type: 'list' },
            { sec: notes, defaultTitle: 'Additional Notes', type: 'plain' },
        ].forEach(({ sec, defaultTitle, type }) => {
            if (!sec) return;

            const items = type === 'list'
                ? (Array.isArray(sec.items) ? sec.items.map(i => i.text) : [])
                : (sec.content ? [String(sec.content).replace(/<\/?p>|<br\s*\/?>/gi, '')] : []);

            if (!items.length) return;

            // Measure height
            let secH = 8; // title
            items.filter(Boolean).forEach(txt => {
                const lines = doc.splitTextToSize(`• ${txt}`, W - pad * 2);
                secH += lines.length * lh + 1;
            });
            secH += pad;

            checkPage(secH);
            doc.setDrawColor(pr, pg, pb);
            doc.setLineWidth(0.3);
            doc.rect(M, y, W, secH);

            // Section title
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(hr, hg, hb);
            doc.text(sec.title || defaultTitle, M + pad, y + 6);
            let ty = y + 11;

            // Items
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(0, 0, 0);
            items.filter(Boolean).forEach(txt => {
                const lines = doc.splitTextToSize(`• ${txt}`, W - pad * 2);
                doc.text(lines, M + pad, ty);
                ty += lines.length * lh + 1;
            });

            y += secH + 2;
        });

        // ── ADDITIONAL INFO ────────────────────────────────────────
        if (Array.isArray(additionalInfo) && additionalInfo.length > 0) {
            let secH = 8;
            additionalInfo.forEach(info => {
                const lines = doc.splitTextToSize(`• ${info.label}${info.value ? `: ${info.value}` : ''}`, W - pad * 2);
                secH += lines.length * lh + 1;
            });
            secH += pad;

            checkPage(secH);
            doc.setDrawColor(pr, pg, pb);
            doc.setLineWidth(0.3);
            doc.rect(M, y, W, secH);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(hr, hg, hb);
            doc.text(additionalInfo[0]?.title || 'Additional Information', M + pad, y + 6);
            let ty = y + 11;

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(0, 0, 0);
            additionalInfo.forEach(info => {
                const label = `• `;
                const content = `${info.label}${info.value ? `: ${info.value}` : ''}`;
                // Bold label, normal value — matches UI: <strong>{item.label}</strong>
                doc.setFont('helvetica', 'bold');
                doc.text(label, M + pad, ty);
                const lw = doc.getTextWidth(label);
                doc.setFont('helvetica', 'normal');
                const lines = doc.splitTextToSize(content, W - pad * 2 - lw);
                doc.text(lines, M + pad + lw, ty);
                ty += lines.length * lh + 1;
            });

            y += secH + 2;
        }

        // ── ATTACHMENT ─────────────────────────────────────────────
        if (attachment?.path) {
            const secH = 16;
            checkPage(secH);
            doc.setDrawColor(pr, pg, pb);
            doc.setLineWidth(0.3);
            doc.rect(M, y, W, secH);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(hr, hg, hb);
            doc.text(attachment.title || 'Attachments', M + pad, y + 6);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(0, 0, 255); // blue link color matching UI
            const fileName = attachment.path.split('/').pop();
            doc.text(fileName, M + pad, y + 12);

            y += secH + 2;
        }

        doc.save(`Purchase_Order_${poData.poNumber}.pdf`);
    };

    const cell = {
        borderRight: `1px solid ${primaryColor}`,
        padding: em ? "2px" : "4px",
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
                    padding: em ? "6px" : "8px",
                    fontSize: em ? "9px" : fs,
                    bgcolor: "#fff",
                }}
            >
                {/* HEADER */}
                <Box sx={{ border: `1px solid ${primaryColor}`, p: "5px" }}>
                    <Grid container alignItems="center">
                        <Grid item xs={6}>
                            {poData.orderedBy?.logoFile && (
                                <img
                                    src={`${apiUrl}/${poData.orderedBy.logoFile}`}
                                    crossOrigin="anonymous"
                                    alt="logo"
                                    width={80}
                                    height={80}
                                />
                            )}
                        </Grid>
                        <Grid item xs={6} textAlign="right">
                            <Typography fontWeight={700} fontSize={em ? "16px" : "20px"} fontFamily={font} color={headingColor}>
                                Purchase Order
                            </Typography>
                        </Grid>
                    </Grid>
                </Box>

                {/* ORDER INFO + ADDRESSES (desktop + print) */}
                <Grid
                    container
                    mt={1}
                    spacing={1}
                    alignItems="stretch"
                    sx={{ display: { xs: 'none', sm: 'flex' }, '@media print': { display: 'flex !important' } }}
                >
                    {/* PO INFO */}
                    <Grid item xs={4}>
                        <Box sx={{ border: `1px solid ${primaryColor}`, p: 1, height: "100%" }}>
                            <Typography fontSize="13px" fontFamily={font}>
                                <b style={{ color: headingColor }}>Order No:</b> {poData?.poNumber || "-"}
                            </Typography>
                            <Typography fontSize="13px" fontFamily={font}>
                                <b style={{ color: headingColor }}>Order Date:</b> {poData?.orderDate || "-"}
                            </Typography>

                            {/* 🔥 Conditional Country and Place of Supply */}
                            {extra?.advancedOptions?.hidePlaceOfSupply === false && poData.supplier && (
                                <>
                                    <Typography fontSize="13px" fontFamily={font}>
                                        <b style={{ color: headingColor }}>Country of Supply:</b> {poData.supplier?.country || "-"}
                                    </Typography>
                                    <Typography fontSize="13px" fontFamily={font}>
                                        <b style={{ color: headingColor }}>Place of Supply:</b> {poData.supplier?.state || "-"}
                                    </Typography>
                                </>
                            )}

                        </Box>
                    </Grid>


                    {/* ORDER BY */}
                    <Grid item xs={4}>
                        <Box sx={{ border: `1px solid ${primaryColor}`, p: 1, height: "100%" }}>
                            <Typography fontWeight={700} fontFamily={font} color={headingColor}>Order By</Typography>
                            <Typography fontSize={"13px"} fontWeight={600} fontFamily={font}>{poData.orderedBy.businessName}</Typography>
                            <Typography fontSize={"13px"} fontFamily={font}>{poData.orderedBy.address}</Typography>
                            <Typography fontSize={"13px"} fontFamily={font}>GSTIN: {poData.orderedBy.gstin}</Typography>
                            <Typography fontSize={"13px"} fontFamily={font}>PAN: {poData.orderedBy.pan}</Typography>
                        </Box>
                    </Grid>

                    {/* ORDER TO */}
                    <Grid item xs={4}>
                        <Box sx={{ border: `1px solid ${primaryColor}`, p: 1, height: "100%" }}>
                            <Typography fontWeight={700} fontFamily={font} color={headingColor}>Order To</Typography>
                            <Typography fontSize={"13px"} fontWeight={600} fontFamily={font}>{poData.supplier.name}</Typography>
                            <Typography fontSize={"13px"} fontFamily={font}>{poData.supplier.address}</Typography>
                            <Typography fontSize={"13px"} fontFamily={font}>GSTIN: {poData.supplier.gstNumber}</Typography>
                            <Typography fontSize={"13px"} fontFamily={font}>PAN: {poData.supplier.panNumber}</Typography>
                        </Box>
                    </Grid>
                </Grid>

                {/* ORDER INFO + ADDRESSES (mobile screen only) */}
                <Box sx={{ display: { xs: 'block', sm: 'none' }, '@media print': { display: 'none !important' }, mt: 1 }}>
                    <Grid container spacing={1}>
                        <Grid item xs={isIphoneCompact ? 12 : 6}>
                            <Box sx={{ border: `1px solid ${primaryColor}`, p: 1, height: '100%' }}>
                                <Typography fontWeight={700} fontFamily={font} color={headingColor}>Order By</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>Business Name</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.orderedBy.businessName || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>Address</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.orderedBy.address || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>GSTIN</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.orderedBy.gstin || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>PAN</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.orderedBy.pan || '-'}</Typography>
                            </Box>
                        </Grid>

                        <Grid item xs={isIphoneCompact ? 12 : 6}>
                            <Box sx={{ border: `1px solid ${primaryColor}`, p: 1, height: '100%' }}>
                                <Typography fontWeight={700} fontFamily={font} color={headingColor}>Order To</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>Supplier Name</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.name || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>Address</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.address || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>GSTIN</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.gstNumber || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>PAN</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier.panNumber || '-'}</Typography>
                            </Box>
                        </Grid>
                    </Grid>

                    <Box sx={{ border: `1px solid ${primaryColor}`, p: 1, mt: 1 }}>
                        <Typography fontWeight={700} fontFamily={font} color={headingColor}>Release Details</Typography>
                        <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>Order No</Typography>
                        <Typography fontSize="12px" fontFamily={font}>{poData?.poNumber || '-'}</Typography>
                        <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>Order Date</Typography>
                        <Typography fontSize="12px" fontFamily={font}>{poData?.orderDate || '-'}</Typography>
                        {extra?.advancedOptions?.hidePlaceOfSupply === false && poData.supplier && (
                            <>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>Country of Supply</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier?.country || '-'}</Typography>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor} mt={0.5}>Place of Supply</Typography>
                                <Typography fontSize="12px" fontFamily={font}>{poData.supplier?.state || '-'}</Typography>
                            </>
                        )}
                    </Box>
                </Box>

                {/* TABLE (desktop + print) */}
                <Box mt={1} sx={{ display: { xs: 'none', sm: 'block' }, '@media print': { display: 'block !important' } }}>
                    {/* HEADER */}
                    <Grid container sx={{ borderTop: `1px solid ${primaryColor}`, borderBottom: `1px solid ${primaryColor}`, bgcolor: primaryColor }}>
                        <Grid item xs={0.5} sx={{ ...firstCell, color: secondaryColor }} fontWeight={600} fontFamily={font}>#</Grid>
                        <Grid item xs={2.5} sx={{ ...cell, color: secondaryColor }} fontWeight={600} fontFamily={font}>Particulars</Grid>
                        <Grid item xs={1} sx={{ ...cell, color: secondaryColor }} fontWeight={600} fontFamily={font}>
                            Qty
                        </Grid>
                        <Grid item xs={1} sx={{ ...cell, color: secondaryColor }} fontWeight={600} fontFamily={font}>
                            Unit Price
                        </Grid>
                        <Grid item xs={1} sx={{ ...cell, color: secondaryColor }} fontWeight={600} fontFamily={font}>
                            GST %
                        </Grid>
                        {dynamicHeaders.map((header, index) => (
                            <Grid
                                key={index}
                                item
                                xs={dynamicXs}
                                sx={{ ...cell, color: secondaryColor }}
                                fontWeight={600}
                                fontFamily={font}
                            >
                                {header}
                            </Grid>
                        ))}
                    </Grid>

                    {/* ROWS */}
                    {poData.items.map((it, i) => (
                        <React.Fragment key={i}>
                            {/* MAIN ITEM ROW */}
                            <Grid container sx={{ borderBottom: `1px solid ${primaryColor}` }}>

                                <Grid item xs={0.5} sx={firstCell} fontFamily={font}>
                                    {i + 1}
                                </Grid>

                                <Grid item xs={2.5} sx={cell} fontFamily={font}>
                                    {it.itemDescription}
                                </Grid>

                                <Grid item xs={1} sx={cell} fontFamily={font}>
                                    {it.quantity}
                                </Grid>

                                <Grid item xs={1} sx={cell} fontFamily={font}>
                                    {formatCurrency(it.unitPrice)}
                                </Grid>

                                <Grid item xs={1} sx={cell} fontFamily={font}>
                                    {it.gstRate}%
                                </Grid>

                                {dynamicHeaders.map((field, idx) => {
                                    const dynamicFields = parseJSON(it.dynamicFields);
                                    const val = dynamicFields?.[field];
                                    return (
                                        <Grid key={idx} item xs={dynamicXs} sx={cell} fontFamily={font}>
                                            {typeof val === "number"
                                                ? formatCurrency(val)
                                                : (val || "-")}
                                        </Grid>
                                    );
                                })}
                            </Grid>
                            <Grid
                                container
                                sx={{
                                    border: `1px solid ${primaryColor}`,
                                }}
                                alignItems="stretch"
                            >
                                {/* DESCRIPTION */}
                                {extra?.advancedOptions?.showFullWidthDesc === true &&
                                    it.remarks && (
                                        <Grid
                                            item
                                            xs={6}
                                            sx={{
                                                p: 2,
                                                borderRight: extra?.advancedOptions?.addOriginalImages
                                                    ? `1px solid ${primaryColor}`
                                                    : "none",
                                            }}
                                        >
                                            <Typography fontWeight={600} fontFamily={font} color={headingColor}>Description:</Typography>
                                            <Typography fontSize="13px" mt={1} fontFamily={font}>
                                                {it.remarks}
                                            </Typography>
                                        </Grid>
                                    )}

                                {/* Image URL */}
                                {extra?.advancedOptions?.addImageUrl === true &&
                                    it.imgUrl && (
                                        <Grid
                                            item
                                            xs={6}
                                            sx={{
                                                p: 2,
                                                borderRight: extra?.advancedOptions?.addImageUrl
                                                    ? `1px solid ${primaryColor}`
                                                    : "none",
                                            }}
                                        >
                                            <Typography fontWeight={600} fontFamily={font} color={headingColor}>Image URL:</Typography>
                                            <Typography fontSize="13px" mt={1} fontFamily={font}>
                                                <a href={it.imgUrl} target="_blank" rel="noopener noreferrer" style={{ color: "blue", textDecoration: "underline" }}>
                                                    View URL
                                                </a>

                                            </Typography>
                                        </Grid>
                                    )}

                                {/* IMAGE */}
                                {extra?.advancedOptions?.addOriginalImages === true &&
                                    it.purchaseImage && (
                                        <Grid
                                            item
                                            xs={
                                                extra?.advancedOptions?.showFullWidthDesc
                                                    ? 6
                                                    : 12
                                            }
                                            sx={{
                                                p: 2,
                                                textAlign:
                                                    extra?.advancedOptions?.showFullWidthDesc
                                                        ? "left"
                                                        : "center",
                                            }}
                                        >
                                            <Typography fontWeight={600} fontFamily={font} color={headingColor}>Item Image:</Typography>
                                            <Box mt={1}>
                                                <img
                                                    src={`${apiUrl}/${it.purchaseImage}`}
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
                                                            `${apiUrl}/${it.purchaseImage}`,
                                                            "_blank"
                                                        )
                                                    }
                                                />
                                            </Box>
                                        </Grid>
                                    )}
                            </Grid>


                        </React.Fragment>
                    ))}
                    <Grid container sx={{ borderBottom: `1px solid ${primaryColor}`, fontWeight: 700 }}>
                        {extra?.advancedOptions?.showSummarizedQty === true && (
                            <>
                                <Grid item xs={4.5} sx={firstCell} fontFamily={font}>Total</Grid>
                                {/* <Grid item xs={1} sx={cell}>{totals.qty}</Grid> */}
                                <Grid item xs={7.5} sx={cell} textAlign="right" fontFamily={font}>
                                    {formatCurrency(totals.net)}
                                </Grid>
                            </>
                        )}
                    </Grid>

                </Box>

                {/* TABLE (mobile screen only, no overlap) */}
                <Box mt={1} sx={{ display: { xs: 'block', sm: 'none' }, '@media print': { display: 'none !important' } }}>
                    {poData.items.map((it, i) => {
                        const dynamicFields = parseJSON(it.dynamicFields) || {};
                        return (
                            <Box key={i} sx={{ border: `1px solid ${primaryColor}`, p: 1, mb: 1 }}>
                                <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor}>#{i + 1} {it.itemDescription || '-'}</Typography>
                                <Grid container spacing={0.5} mt={0.5}>
                                    <Grid item xs={6}><Typography fontSize="11px" fontWeight={700} fontFamily={font}>Qty</Typography></Grid>
                                    <Grid item xs={6}><Typography fontSize="11px" fontFamily={font}>{it.quantity}</Typography></Grid>
                                    <Grid item xs={6}><Typography fontSize="11px" fontWeight={700} fontFamily={font}>Unit Price</Typography></Grid>
                                    <Grid item xs={6}><Typography fontSize="11px" fontFamily={font}>{formatCurrency(it.unitPrice)}</Typography></Grid>
                                    <Grid item xs={6}><Typography fontSize="11px" fontWeight={700} fontFamily={font}>GST %</Typography></Grid>
                                    <Grid item xs={6}><Typography fontSize="11px" fontFamily={font}>{it.gstRate}%</Typography></Grid>
                                    {dynamicHeaders.map((field) => (
                                        <React.Fragment key={field}>
                                            <Grid item xs={6}><Typography fontSize="11px" fontWeight={700} fontFamily={font}>{field}</Typography></Grid>
                                            <Grid item xs={6}>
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

                    {extra?.advancedOptions?.showSummarizedQty === true && (
                        <Box sx={{ border: `1px solid ${primaryColor}`, p: 1 }}>
                            <Typography fontSize="12px" fontWeight={700} fontFamily={font} color={headingColor}>Total</Typography>
                            <Typography fontSize="12px" fontFamily={font}>{formatCurrency(totals.net)}</Typography>
                        </Box>
                    )}
                </Box>

                {/* TOTALS + SIGNATURE */}
                <Grid container mt={1}>
                    {/* TOTAL IN WORDS */}
                    <Grid item xs={6}>
                        <Box sx={{ border: `1px solid ${primaryColor}`, height: "100%" }}>

                        </Box>
                    </Grid>

                    {/* TOTAL SUMMARY */}
                    <Grid item xs={6}>
                        <Box sx={{ border: `1px solid ${primaryColor}` }}>
                            {summaryRows.map(
                                (row, i) =>
                                    row[1] > 0 && (
                                        <Grid
                                            key={i}
                                            container
                                            justifyContent="space-between"
                                            sx={{
                                                p: "5px",
                                                borderBottom: `1px solid ${primaryColor}`
                                            }}
                                        >
                                            <Typography fontSize="12px" fontFamily={font}>
                                                {row[0]}
                                            </Typography>

                                            <Typography fontSize="12px" fontFamily={font}>
                                                {formatCurrency(row[1])}
                                            </Typography>
                                        </Grid>
                                    )
                            )}

                            {/* NET AMOUNT */}
                            <Grid
                                container
                                justifyContent="space-between"
                                sx={{ p: "5px" }}
                            >
                                <Typography fontWeight={700} fontSize="12px" fontFamily={font} color={headingColor}>
                                    Net Amount
                                </Typography>

                                <Typography fontWeight={700} fontSize="12px" fontFamily={font} color={headingColor}>
                                    {formatCurrency(totals.net)}
                                </Typography>
                            </Grid>
                        </Box>
                    </Grid>
                </Grid>

                {/* SIGNATURE */}
                <Grid container mt={1}>
                    {/* LEFT : TOTAL IN WORDS */}
                    <Grid item xs={6}>
                        <Box
                            sx={{
                                border: `1px solid ${primaryColor}`,
                                p: 1,
                                height: "100%"
                            }}
                        >
                            {totalInWordsObj?.show && (
                                <Typography fontSize="13px" fontFamily={font}>
                                    <b style={{ color: headingColor }}>{totalInWordsObj.title || "Total (in words)"}:</b> {totalInWordsObj.value}
                                </Typography>
                            )}
                        </Box>
                    </Grid>

                    {/* RIGHT : SIGNATURE */}
                    <Grid item xs={6}>
                        <Box
                            sx={{
                                border: `1px solid ${primaryColor}`,
                                p: 1,
                                height: "100%",
                                display: "flex",
                                justifyContent: "flex-end",
                                alignItems: "flex-end"
                            }}
                        >
                            <Box textAlign="right">
                                <Typography fontSize="13px" fontWeight={600} color={headingColor} fontFamily={font}>
                                    Authorised Signatory
                                </Typography>

                                {signature?.path && (
                                    <img
                                        src={`${apiUrl}/${String(signature.path).replace(/^\/+/, '')}`}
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



                {/* TERMS / PAYMENT / NOTES / INFO / ATTACHMENTS */}
                {/* TERMS / PAYMENT / NOTES / ADDITIONAL INFO / ATTACHMENTS */}
                {[
                    {
                        title: "Product Information",
                        data: catalogProductInfo,
                        type: "catalog"
                    },
                    {
                        title: termsAndConditions?.title || "Terms & Conditions",
                        data: termsAndConditions?.items,
                        type: "list"
                    },
                    {
                        title: paymentTerms?.title || "Payment Terms",
                        data: paymentTerms?.items,
                        type: "list"
                    },
                    {
                        title: notes?.title || "Additional Notes",
                        data: notes?.content,
                        type: "plain"
                    },
                    {
                        title: additionalInfo?.[0]?.title || "Additional Information",
                        data: additionalInfo,
                        type: "info"
                    },
                    {
                        title: attachment?.title || "Attachments",
                        data: attachment?.path,
                        type: "attachment"
                    }
                ].map(
                    (section, i) =>
                        section.data && (
                            <Box
                                key={i}
                                mt={1}
                                sx={{
                                    border: `1px solid ${primaryColor}`,
                                    p: "5px"
                                }}
                            >
                                {/* SECTION TITLE */}
                                <Typography fontWeight={700} fontSize={fs} mb={0.5} color={headingColor} fontFamily={font}>
                                    {section.title}
                                </Typography>

                                {/* PRODUCT INFO: RETURN POLICY / COD / WARRANTY */}
                                {/* PRODUCT INFO: RETURN POLICY / COD / WARRANTY (with icons) */}
                                {section.type === "catalog" && (
                                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
                                        {section.data.returnPolicy && (
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                <AssignmentReturnIcon sx={{ fontSize: 16, color: headingColor }} />
                                                <Typography fontSize={fs} fontFamily={font}>
                                                    Return Policy: {section.data.returnPolicyDays || 0} Day
                                                    {Number(section.data.returnPolicyDays) === 1 ? "" : "s"}
                                                </Typography>
                                            </Box>
                                        )}

                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                            <LocalAtmIcon sx={{ fontSize: 16, color: headingColor }} />
                                            <Typography fontSize={fs} fontFamily={font}>
                                                Cash on Delivery: {section.data.cashOnDelivery ? "Available" : "Not Available"}
                                            </Typography>
                                        </Box>

                                        {section.data.warranty && (
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                <VerifiedUserIcon sx={{ fontSize: 16, color: headingColor }} />
                                                <Typography fontSize={fs} fontFamily={font}>
                                                    Warranty: {section.data.warrantyValue} {section.data.warrantyUnit}
                                                    {Number(section.data.warrantyValue) === 1 ? "" : "S"}
                                                </Typography>
                                            </Box>
                                        )}
                                    </Box>
                                )}

                                {/* NUMBERED LIST (Terms, Payment) */}
                                {section.type === "list" && Array.isArray(section.data) && (
                                    <Box component="ol" sx={{ pl: 2, m: 0, fontSize: fs, fontFamily: font }}>
                                        {section.data.map((item, idx) => (
                                            <li key={idx} style={{ marginBottom: "3px" }}>
                                                • {item.text}
                                            </li>
                                        ))}
                                    </Box>
                                )}

                                {/* ADDITIONAL INFORMATION (Label : Value) */}
                                {section.type === "info" && Array.isArray(section.data) && (
                                    <Box component="ol" sx={{ pl: 2, m: 0, fontSize: fs, fontFamily: font }}>
                                        {section.data.map((item, idx) => (
                                            <li key={idx} style={{ marginBottom: "3px" }}>
                                                <strong>{item.label}</strong>
                                                {item.value ? ` : ${item.value}` : ""}
                                            </li>
                                        ))}
                                    </Box>
                                )}

                                {/* PLAIN TEXT (Notes, Attachments) */}
                                {section.type === "plain" && (
                                    <Typography
                                        fontSize={fs}
                                        sx={{ whiteSpace: "pre-line" }}
                                        fontFamily={font}
                                    >
                                        {String(section.data)
                                            .replace(/<\/?p>|<br\s*\/?>/gi, "")
                                        }
                                    </Typography>
                                )}

                                {section.type === "attachment" && section.data && (
                                    <Typography fontSize={fs} fontFamily={font}>
                                        <a
                                            href={`${apiUrl}${section.data}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{
                                                textDecoration: "underline",
                                                color: "#000"
                                            }}
                                        >
                                            {section.data.split("/").pop()}
                                        </a>
                                    </Typography>
                                )}
                            </Box>
                        )
                )}


            </Box >
        </>
    );
};

export default PurchaseOrderTemplate;
