import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
    Box,
    Typography,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    CircularProgress,
    Alert,
    Snackbar,
    Chip,
    Button,
    TextField,
    Tooltip,
    Collapse,
    Grid,
    Stack,
    Card,
    CardContent,
    Pagination,
    Select,
    MenuItem,
    useMediaQuery
} from '@mui/material';
import { authAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import IconButton from "@mui/material/IconButton";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DownloadIcon from "@mui/icons-material/Download";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { amountInWords } from "../utils/amountInWords";
import logo from "../assets/images/Ninja_media_logo.png";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Search as SearchIcon, ChevronDown } from 'lucide-react';
import { KeyboardArrowDown, KeyboardArrowUp } from '@mui/icons-material';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, PieChart, Pie, Cell, Legend } from 'recharts';

const SupplierDeliveredProducts = () => {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedItemId, setSelectedItemId] = useState('');
    const [showPendingOnly, setShowPendingOnly] = useState(false);
    const [expandedId, setExpandedId] = useState(null);
    const [showItemDropdown, setShowItemDropdown] = useState(false);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const navigate = useNavigate();
    const dropdownRef = useRef(null);
    const isNarrowTablet = useMediaQuery('(min-width:900px) and (max-width:950px)');
    const isIphoneCompact = useMediaQuery('(max-width:311px)');

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowItemDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const fetchProducts = async () => {
            try {
                setLoading(true);
                const response = await authAPI.getSupplierProducts();
                if (response.data.success) {
                    setProducts(response.data.data.products || []);
                } else {
                    setError(response.data.message || 'Failed to fetch products');
                }
            } catch (err) {
                console.error('Error fetching supplier products:', err);
                setError(err.response?.data?.message || 'Error connecting to server. Please try again later.');
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, []);

    const poItemOptions = useMemo(() => {
        const itemMap = new Map();
        (products || []).forEach((product) => {
            (product.purchaseOrder?.items || []).forEach((item) => {
                if (item?.id && item?.itemDescription) {
                    itemMap.set(String(item.id), item.itemDescription.trim());
                }
            });
        });
        return Array.from(itemMap.entries()).map(([id, itemDescription]) => ({ id, itemDescription }));
    }, [products]);

    const handleDownloadProduct = async (productRow) => {
        if (!productRow?.id) return;
        try {
            const response = await authAPI.getSupplierProductDetails(productRow.id);
            if (response.data.success) {
                await generateProductPDF(response.data.data);
            }
        } catch (error) {
            console.error("Error downloading product:", error);
            setSnackbar({ open: true, message: 'Failed to download product', severity: 'error' });
        }
    };

    const getStatusStyle = (status) => {
        switch (status) {
            case 'DELIVERED': return { color: '#10B981', bgColor: '#10B98115' };
            case 'PENDING': return { color: '#F59E0B', bgColor: '#F59E0B15' };
            case 'REJECTED': return { color: '#EF4444', bgColor: '#EF444415' };
            default: return { color: '#6B7280', bgColor: '#6B728015' };
        }
    };

    const filteredProducts = products.filter(product => {
        const searchLower = searchTerm.toLowerCase();
        const matchesSearch = searchTerm ? (
            (product.prdNumber || '').toLowerCase().includes(searchLower) ||
            (product.purchaseOrder?.poNumber || '').toLowerCase().includes(searchLower) ||
            (product.purchaseRequest?.prNumber || '').toLowerCase().includes(searchLower) ||
            (product.purchaseOrder?.items[0]?.itemDescription || '').toLowerCase().includes(searchLower)
        ) : true;

        const matchesSelectedItem = selectedItemId ? String(product.po_item_id) === String(selectedItemId) : true;
        const matchesPendingToggle = showPendingOnly ? product.status === 'PENDING' : product.status === 'DELIVERED';
        return matchesSearch && matchesSelectedItem && matchesPendingToggle;
    });

    const paginatedProducts = React.useMemo(() => {
        return filteredProducts.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [filteredProducts, page, itemsPerPage]);

    useEffect(() => {
        setPage(1);
    }, [searchTerm, selectedItemId, showPendingOnly]);

    // ── Analytics computations (must be before early return) ─────────────────
    const monthlyDeliveredTrend = useMemo(() => {
        const bucket = {};
        products.forEach((p) => {
            if (p.status !== 'DELIVERED') return;
            const raw = p.delivered_at;
            if (!raw) return;
            const d = new Date(raw);
            if (isNaN(d.getTime())) return;
            const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
            const sortKey = d.getFullYear() * 12 + d.getMonth();
            if (!bucket[key]) bucket[key] = { month: key, sortKey, count: 0, amount: 0 };
            bucket[key].count += 1;
            bucket[key].amount += Number(p.purchaseOrder?.items?.[0]?.totalAmount || 0);
        });
        return Object.values(bucket).sort((a, b) => a.sortKey - b.sortKey);
    }, [products]);

    const statusPieData = useMemo(() => {
        const counts = { DELIVERED: 0, PENDING: 0, REJECTED: 0 };
        products.forEach((p) => {
            if (counts[p.status] !== undefined) counts[p.status] += 1;
            else counts[p.status] = 1;
        });
        return Object.entries(counts)
            .filter(([, v]) => v > 0)
            .map(([name, value]) => ({ name, value }));
    }, [products]);

    if (loading) return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
            <CircularProgress sx={{ color: '#0085db' }} />
        </Box>
    );

    const formatCurrency = (amount) => {
        return "₹ " + Number(amount || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    const parseJSON = (val) => {
        if (!val) return null;
        if (typeof val === 'object') return val;
        try { return JSON.parse(val); } catch { return null; }
    };

    const formatDateTime = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const baseUrl = process.env.REACT_APP_API_URL?.replace('/api', '') || 'https://api.inventory.indianrailwayads.com';

    const stripHtml = (html) => {
        if (!html || typeof html !== 'string') return html;
        return html.replace(/<[^>]*>?/gm, '').replace(/&nbsp;/g, ' ').replace(/\s\s+/g, ' ').trim();
    };

    const getImageBase64 = (url) => {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                resolve(canvas.toDataURL('image/png'));
            };
            img.onerror = (err) => reject(err);
            img.src = url;
        });
    };

    const generateProductPDF = async (productData) => {
        if (!productData) return;

        // PDF Specific formatters
        const pdfFormatCurrency = (amt) => "Rs. " + Number(amt || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

        try {
            const doc = new jsPDF("p", "mm", "a4");
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 15;
            let y = margin;

            // --- 1. Header & Logo ---
            doc.setFontSize(22);
            doc.setFont(undefined, "bold");
            doc.setTextColor(0, 133, 219); // #0085db
            doc.text("Product Details", margin, y + 8);

            try {
                const logoStr = await getImageBase64(logo);
                doc.addImage(logoStr, 'PNG', pageWidth - margin - 25, margin, 20, 20);
            } catch (err) {
                console.error("Logo fetch failed:", err);
            }

            y += 20;
            doc.setFontSize(10);
            doc.setFont(undefined, "normal");
            doc.setTextColor(100);
            doc.text("Ninja Media Inventory Management System", margin, y);
            y += 5;
            doc.setDrawColor(200);
            doc.line(margin, y, pageWidth - margin, y);
            y += 10;

            // --- 2. Order Metadata ---
            const colWidth = (pageWidth - 2 * margin) / 3;
            doc.setFontSize(9);
            doc.setTextColor(0);

            let yCol = y;
            doc.setFont(undefined, "bold");
            doc.text("Order Info", margin, yCol);
            doc.setFont(undefined, "normal");
            yCol += 5;
            doc.text(`PR Number: ${productData.purchaseRequest?.prNumber || "N/A"}`, margin, yCol);
            yCol += 5;
            doc.text(`PO Number: ${productData.purchaseOrder?.poNumber || "N/A"}`, margin, yCol);
            yCol += 5;
            doc.text(`Ordered Date: ${productData.purchaseOrder?.orderDate || "N/A"}`, margin, yCol);
            yCol += 5;
            doc.text(`Delivered Date: ${formatDateTime(productData.delivered_at)}`, margin, yCol);

            yCol = y;
            doc.setFont(undefined, "bold");
            doc.text("Order By", margin + colWidth, yCol);
            doc.setFont(undefined, "normal");
            yCol += 5;
            const orderBy = productData.purchaseOrder?.orderedBy || {};
            doc.text(orderBy.businessName || "N/A", margin + colWidth, yCol);
            yCol += 5;
            const addrBy = `${orderBy.address || ""}, ${orderBy.city || ""}, ${orderBy.state || ""}`.trim().replace(/^,|,$/g, "");
            const addrByLines = doc.splitTextToSize(addrBy || "N/A", colWidth - 5);
            doc.text(addrByLines, margin + colWidth, yCol);
            yCol += addrByLines.length * 4;
            doc.text(`GST: ${orderBy.gstin || "N/A"}`, margin + colWidth, yCol);

            yCol = y;
            doc.setFont(undefined, "bold");
            doc.text("Order To (Supplier)", margin + 2 * colWidth, yCol);
            doc.setFont(undefined, "normal");
            yCol += 5;
            const supplier = productData.purchaseOrder?.supplier || {};
            doc.text(supplier.name || "N/A", margin + 2 * colWidth, yCol);
            yCol += 5;
            const addrSupp = `${supplier.address || ""}, ${supplier.city || ""}, ${supplier.state || ""}`.trim().replace(/^,|,$/g, "");
            const addrSuppLines = doc.splitTextToSize(addrSupp || "N/A", colWidth - 5);
            doc.text(addrSuppLines, margin + 2 * colWidth, yCol);
            yCol += addrSuppLines.length * 4;
            doc.text(`GST: ${supplier.gstNumber || "N/A"}`, margin + 2 * colWidth, yCol);

            y = Math.max(yCol, y + 35) + 10;

            // --- 3. Quote Details ---
            const quoteDocument = parseJSON(productData.purchaseRequest?.quoteDocument);
            const quotes = quoteDocument?.quotes || [];
            if (quotes.length > 0) {
                doc.setFont(undefined, "bold");
                doc.setFontSize(10);
                doc.text("Quote Details", margin, y);
                y += 5;

                const quoteHead = ["#", "Supplier Name", "Quote Price", "Approved Price", "Status"];
                const quoteRows = quotes.map(q => [
                    q.quoteNumber,
                    q.supplierName || "-",
                    pdfFormatCurrency(q.price),
                    q.ceoApprovedPrice ? pdfFormatCurrency(q.ceoApprovedPrice) : (q.approverApprovedPrice ? pdfFormatCurrency(q.approverApprovedPrice) : "-"),
                    q.status === 'CEO_APPROVED' ? "Selected" : "Not Selected"
                ]);

                autoTable(doc, {
                    startY: y,
                    head: [quoteHead],
                    body: quoteRows,
                    theme: 'grid',
                    headStyles: { fillColor: [0, 133, 219], textColor: 255 },
                    styles: { fontSize: 8, cellPadding: 2 },
                    margin: { left: margin, right: margin },
                    didDrawPage: (data) => { y = data.cursor.y; }
                });
                y += 10;
            }

            // --- 4. Items Table ---
            const items = (productData.purchaseOrder?.items || []).map(it => ({
                ...it,
                dynamicFields: parseJSON(it.dynamicFields) || {}
            }));

            const showIGST = items.some(it => it.dynamicFields?.IGST || Number(it.igstAmount) > 0);
            const showCGSTSGST = items.some(it => it.dynamicFields?.CGST || it.dynamicFields?.SGST || Number(it.cgstAmount) > 0);

            doc.setFont(undefined, "bold");
            doc.setFontSize(10);
            doc.text("Purchase Ordered Items", margin, y);
            y += 5;

            const tableHead = ["Item Description", "Quantity", "Unit Price", "GST%"];
            if (showCGSTSGST) tableHead.push("CGST", "SGST");
            else if (showIGST) tableHead.push("IGST");
            tableHead.push("Total");

            const tableRows = items.map(it => {
                const receivedQty = (productData.po_item_id === it.id && productData.status === "DELIVERED") ? Number(productData.received_qty || 0) : 0;
                const pendingQty = Math.max(it.quantity - receivedQty, 0);

                const row = [
                    it.itemDescription || "N/A",
                    {
                        content: `Qty: ${it.quantity}\nReceived: ${receivedQty}\nPending: ${pendingQty}`,
                        styles: { fontSize: 7 }
                    },
                    pdfFormatCurrency(it.unitPrice),
                    `${it.gstRate || 0}%`
                ];

                if (showCGSTSGST) {
                    row.push(pdfFormatCurrency(it.dynamicFields?.CGST || it.cgstAmount));
                    row.push(pdfFormatCurrency(it.dynamicFields?.SGST || it.sgstAmount));
                } else if (showIGST) {
                    row.push(pdfFormatCurrency(it.dynamicFields?.IGST || it.igstAmount));
                }

                row.push(pdfFormatCurrency(it.totalAmount || 0));
                return row;
            });

            autoTable(doc, {
                startY: y,
                head: [tableHead],
                body: tableRows,
                theme: 'grid',
                headStyles: { fillColor: [0, 133, 219], textColor: 255 },
                styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
                margin: { left: margin, right: margin },
                didDrawPage: (data) => { y = data.cursor.y; }
            });

            y += 10;
            if (y > pageHeight - 80) { doc.addPage(); y = margin; }

            // --- 5. Totals Summary ---
            const totals = items.reduce((acc, it) => {
                acc.subtotal += (it.amount || (it.quantity * it.unitPrice) || 0);
                acc.discount += Number(it.discountAmount || 0);
                acc.extra += Number(it.extraChargeAmount || 0);
                acc.cgst += Number(it.dynamicFields?.CGST || it.cgstAmount || 0);
                acc.sgst += Number(it.dynamicFields?.SGST || it.sgstAmount || 0);
                acc.igst += Number(it.dynamicFields?.IGST || it.igstAmount || 0);
                acc.net += Number(it.totalAmount || 0);
                return acc;
            }, { subtotal: 0, discount: 0, extra: 0, cgst: 0, sgst: 0, igst: 0, net: 0 });

            const summaryRows = [
                ["Subtotal", pdfFormatCurrency(totals.subtotal)],
                ...(totals.discount > 0 ? [["Total Discount", "-" + pdfFormatCurrency(totals.discount)]] : []),
                ...(totals.extra > 0 ? [["Extra Charges", "+" + pdfFormatCurrency(totals.extra)]] : []),
                ...(totals.cgst > 0 ? [["CGST", pdfFormatCurrency(totals.cgst)], ["SGST", pdfFormatCurrency(totals.sgst)]] : []),
                ...(totals.igst > 0 ? [["IGST", pdfFormatCurrency(totals.igst)]] : []),
                [{ content: 'NET AMOUNT', styles: { fontStyle: 'bold', textColor: [0, 133, 219] } }, { content: pdfFormatCurrency(totals.net), styles: { fontStyle: 'bold', textColor: [0, 133, 219] } }]
            ];

            autoTable(doc, {
                startY: y,
                body: summaryRows,
                theme: 'plain',
                styles: { fontSize: 9, cellPadding: 1 },
                columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 40, halign: 'right' } },
                margin: { left: pageWidth - margin - 80 },
                didDrawPage: (data) => { y = data.cursor.y; }
            });

            // Amount in words
            let totalInWords = "";
            const totalInWordsObj = parseJSON(productData.purchaseOrder?.totalInWords);
            if (totalInWordsObj?.show && totalInWordsObj.value) {
                totalInWords = totalInWordsObj.value;
            } else {
                totalInWords = amountInWords(Math.round(totals.net));
            }

            doc.setFontSize(9);
            doc.setFont(undefined, "bold");
            doc.text("Amount in Words:", margin, y - summaryRows.length * 5);
            doc.setFont(undefined, "normal");
            const wordsLines = doc.splitTextToSize(totalInWords, (pageWidth - margin * 2) / 2);
            doc.text(wordsLines, margin, y - summaryRows.length * 5 + 5);

            y = Math.max(y, y + 10);

            // --- 6. Extra Sections ---
            const extra = productData.purchaseOrder?.extra || {};
            const catalogProductInfo = parseJSON(extra.catalogProductInfo);

            if (catalogProductInfo) {
                if (y > pageHeight - 50) { doc.addPage(); y = margin; }
                y += 8;
                doc.setFont(undefined, "bold");
                doc.setFontSize(10);
                doc.setTextColor(0, 133, 219);
                doc.text("Product Information", margin, y);
                doc.setTextColor(0);
                y += 6;

                const orderDate = productData.purchaseOrder?.orderDate;
                const expectedDeliveryDate = (() => {
                    if (!catalogProductInfo.expectedDeliveryDays || !orderDate) return null;
                    const d = new Date(orderDate);
                    d.setDate(d.getDate() + Number(catalogProductInfo.expectedDeliveryDays));
                    return d;
                })();
                const fmtDDMMYYYY = (d) => d ? d.toLocaleDateString('en-GB').replace(/\//g, '-') : null;

                const infoRows = [];
                if (catalogProductInfo.productName) infoRows.push(["Product Name", catalogProductInfo.productName]);
                if (catalogProductInfo.supplierName) infoRows.push(["Supplier Name", catalogProductInfo.supplierName]);
                if (catalogProductInfo.expectedDeliveryDays != null) {
                    const deliveryText = expectedDeliveryDate
                        ? `${catalogProductInfo.expectedDeliveryDays} day(s) (by ${fmtDDMMYYYY(expectedDeliveryDate)})`
                        : `${catalogProductInfo.expectedDeliveryDays} day(s)`;
                    infoRows.push(["Expected Delivery", deliveryText]);
                }
                infoRows.push(["Warranty", catalogProductInfo.warranty
                    ? `${catalogProductInfo.warrantyValue || ''} ${(catalogProductInfo.warrantyUnit || '').toLowerCase()}${catalogProductInfo.warrantyValue > 1 ? 's' : ''}`.trim()
                    : "Not Applicable"]);
                infoRows.push(["Return Policy", catalogProductInfo.returnPolicy
                    ? `${catalogProductInfo.returnPolicyDays || 0} day(s)`
                    : "Not Applicable"]);
                infoRows.push(["Cash on Delivery", catalogProductInfo.cashOnDelivery ? "Available" : "Not Available"]);

                autoTable(doc, {
                    startY: y,
                    body: infoRows,
                    theme: 'plain',
                    styles: { fontSize: 9, cellPadding: 1.2 },
                    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 45 }, 1: { cellWidth: pageWidth - 2 * margin - 45 } },
                    margin: { left: margin, right: margin },
                    didDrawPage: (data) => { y = data.cursor.y; }
                });
                y += 8;
            }
            const sections = [
                { data: parseJSON(extra.termsAndConditions), title: "Terms and Conditions" },
                { data: parseJSON(extra.paymentTerms), title: "Payment Terms" },
                { data: parseJSON(extra.notes), title: "Notes" }
            ];

            sections.forEach(sec => {
                const s = sec.data;
                if (!s) return;
                const hasItems = Array.isArray(s.items) && s.items.length > 0;
                const hasContent = s.content;

                if (hasItems || hasContent) {
                    if (y > pageHeight - 40) { doc.addPage(); y = margin; }
                    y += 8;
                    doc.setFont(undefined, "bold");
                    doc.text(s.title || sec.title, margin, y);
                    y += 5;
                    doc.setFont(undefined, "normal");
                    if (hasItems) {
                        s.items.forEach(it => {
                            const lines = doc.splitTextToSize(`• ${stripHtml(it.text)}`, pageWidth - 2 * margin);
                            doc.text(lines, margin, y);
                            y += lines.length * 4.5;
                        });
                    }
                    if (hasContent) {
                        const lines = doc.splitTextToSize(stripHtml(s.content), pageWidth - 2 * margin);
                        doc.text(lines, margin, y);
                        y += lines.length * 4.5;
                    }
                }
            });

            // Attachment Link
            const attachment = parseJSON(extra.attachment);
            if (attachment?.path) {
                if (y > pageHeight - 20) { doc.addPage(); y = margin; }
                y += 8;
                doc.setFont(undefined, "bold");
                doc.text(attachment.title || "Attachments", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                doc.setTextColor(0, 133, 219);
                doc.text("• View Attachment", margin, y);
                doc.link(margin, y - 4, 30, 6, { url: `${baseUrl}/${attachment.path.replace(/^\/?/, "")}` });
                doc.setTextColor(0);
            }

            // Additional Info
            const additionalInfo = parseJSON(extra.additionalInfo);
            if (Array.isArray(additionalInfo) && additionalInfo.length > 0) {
                if (y > pageHeight - 30) { doc.addPage(); y = margin; }
                y += 8;
                doc.setFont(undefined, "bold");
                doc.text("Additional Information", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                additionalInfo.forEach(info => {
                    const line = `• ${stripHtml(info.label)}: ${stripHtml(info.value)}`;
                    const lines = doc.splitTextToSize(line, pageWidth - 2 * margin);
                    doc.text(lines, margin, y);
                    y += lines.length * 5;
                });
            }

            // --- 7. Signature & Footer ---
            const signature = parseJSON(extra.signature);
            const sigY = pageHeight - 40;
            if (y > sigY - 10) { doc.addPage(); y = margin; }

            doc.setFontSize(10);
            doc.setFont(undefined, "bold");
            doc.text("Authorised Signatory", pageWidth - margin - 40, sigY, { align: "center" });

            if (signature?.path) {
                try {
                    const sigUrl = `${baseUrl}/${signature.path.replace(/^\/?/, "")}`;
                    const sigStr = await getImageBase64(sigUrl);
                    doc.addImage(sigStr, 'PNG', pageWidth - margin - 50, sigY + 2, 40, 15);
                } catch (err) {
                    console.error("Signature fetch failed:", err);
                    doc.text("_______________________", pageWidth - margin - 40, sigY + 15, { align: "center" });
                }
            } else {
                doc.text("_______________________", pageWidth - margin - 40, sigY + 15, { align: "center" });
            }

            const fileName = `DeliveredProduct_${productData.prdNumber || productData.id}.pdf`;
            doc.save(fileName);
        } catch (err) {
            console.error("Error generating PDF:", err);
            setSnackbar({ open: true, message: 'Failed to generate PDF', severity: 'error' });
        }
    };

    const currentItemLabel = poItemOptions.find(item => String(item.id) === String(selectedItemId))?.itemDescription || 'All Items';

    return (
        <Box sx={{ p: 0, minHeight: '100vh', backgroundColor: 'transparent' }}>
            <SupplierPageHeader
                title="Delivered Products"
                subtitle="View history and details of products already delivered"
                icon="/assets/products.svg"
            />

            {error && <Alert severity="error" sx={{ mb: 4, borderRadius: '12px' }}>{error}</Alert>}

            <Box className="mesh-surface" sx={{ p: { xs: 2.5, md: 3 }, borderRadius: '24px', backgroundColor: 'white', border: '1px solid #EFF2F7' }}>
                {/* Search and Filters */}
                <Box sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    gap: 2,
                    mb: 4,
                    alignItems: { xs: 'stretch', sm: 'center' }
                }}>
                    <TextField
                        placeholder="Search Product, PO, or PR"
                        variant="outlined"
                        size="small"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        sx={{
                            width: { xs: '100%', sm: 320 },
                            '& .MuiOutlinedInput-root': {
                                border_radius: '12px',
                                height: '42px',
                                backgroundColor: '#F9FBFF',
                                '& fieldset': { borderColor: '#E0E7FF' },
                                '&:hover fieldset': { borderColor: '#0085db' },
                                '&.Mui-focused fieldset': { borderColor: '#0085db' }
                            }
                        }}
                        InputProps={{
                            startAdornment: <SearchIcon size={18} color="#94A3B8" className="mr-2" />
                        }}
                    />

                    {/* Custom Tailwind Dropdown */}
                    <div className="relative w-full sm:w-[240px]" ref={dropdownRef}>
                        <button
                            onClick={() => setShowItemDropdown(!showItemDropdown)}
                            className="flex items-center justify-between w-full h-[42px] px-4 bg-[#F9FBFF] border border-[#E0E7FF] rounded-xl hover:border-[#0085db] focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                        >
                            <span className="text-sm font-medium text-gray-700 truncate mr-2">
                                {currentItemLabel}
                            </span>
                            <ChevronDown size={18} className={`text-gray-400 shrink-0 transition-transform ${showItemDropdown ? 'rotate-180' : ''}`} />
                        </button>

                        {showItemDropdown && (
                            <div className="absolute left-0 mt-2 w-full max-h-[300px] overflow-y-auto bg-white rounded-xl shadow-[0_10px_25px_rgba(0,0,0,0.1)] border border-gray-100 py-2 z-[50]">
                                <div
                                    onClick={() => {
                                        setSelectedItemId('');
                                        setShowItemDropdown(false);
                                    }}
                                    className={`px-4 py-2.5 text-sm font-medium cursor-pointer transition-colors font-['Plus_Jakarta_Sans',sans-serif]
                                        ${selectedItemId === ''
                                            ? 'bg-[#F2F6FA] text-[#0085db]'
                                            : 'text-gray-600 hover:bg-[#F9FBFF] hover:text-[#0085db]'}`}
                                >
                                    All Items
                                </div>
                                {poItemOptions.map((item) => (
                                    <div
                                        key={item.id}
                                        onClick={() => {
                                            setSelectedItemId(item.id);
                                            setShowItemDropdown(false);
                                        }}
                                        className={`px-4 py-2.5 text-sm font-medium cursor-pointer transition-colors font-['Plus_Jakarta_Sans',sans-serif]
                                            ${String(selectedItemId) === String(item.id)
                                                ? 'bg-[#F2F6FA] text-[#0085db]'
                                                : 'text-gray-600 hover:bg-[#F9FBFF] hover:text-[#0085db]'}`}
                                    >
                                        {item.itemDescription}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <Box
                        onClick={() => setShowPendingOnly((prev) => !prev)}
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: { xs: 'center', sm: 'flex-start' },
                            gap: 1,
                            cursor: 'pointer',
                            userSelect: 'none',
                            border: `1.5px solid ${showPendingOnly ? '#f59e0b' : '#e2e8f0'}`,
                            borderRadius: 2,
                            px: 1.5,
                            py: 1,
                            width: { xs: '100%', sm: 'auto' },
                            bgcolor: showPendingOnly ? '#f59e0b10' : '#f8fafc',
                            transition: 'all 0.15s'
                        }}
                    >
                        <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: showPendingOnly ? '#f59e0b' : '#cbd5e1', transition: 'background 0.15s' }} />
                        <Typography variant="caption" sx={{ fontWeight: 600, color: showPendingOnly ? '#b45309' : '#64748b' }}>
                            Pending Products
                        </Typography>
                    </Box>
                </Box>

                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                    <Table sx={{ minWidth: isNarrowTablet ? 0 : { xs: 300, md: 800 } }}>
                        <TableHead>
                            <TableRow>
                                {/* # — always */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>#</TableCell>

                                {/* Product ID — always */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Product ID</TableCell>

                                {/* PO Number — hidden on narrow tablet & mobile, visible on md+ */}
                                <TableCell sx={{
                                    bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important',
                                    py: 2.5, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none',
                                    display: isNarrowTablet ? 'table-cell' : { xs: 'none', md: 'table-cell' }
                                }}>PO Number</TableCell>

                                {/* PR Number — hidden on narrow tablet & mobile, visible on md+ */}
                                <TableCell sx={{
                                    bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important',
                                    py: 2.5, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none',
                                    display: isNarrowTablet ? 'table-cell' : { xs: 'none', md: 'table-cell' }
                                }}>PR Number</TableCell>

                                {/* Amount — always */}
                                {!isIphoneCompact && (
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Amount</TableCell>
                                )}

                                {/* Status — always */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Status</TableCell>

                                {/* Actions — hidden on narrow tablet, visible on md+ */}
                                <TableCell align="right" sx={{
                                    bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important',
                                    py: 2.5, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none', pr: 3,
                                    display: isNarrowTablet ? 'none' : { xs: 'none', md: 'table-cell' }
                                }}>Actions</TableCell>

                                {/* Expand toggle — mobile & narrow tablet */}
                                <TableCell sx={{
                                    bgcolor: '#0085db !important', color: 'white !important', py: 2.5, borderBottom: 'none', width: 40,
                                    display: isNarrowTablet ? 'table-cell' : { xs: 'table-cell', md: 'none' }
                                }} />
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {filteredProducts.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                                        <Typography variant="body1" color="text.secondary" fontWeight={500}>No delivered products found</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedProducts.map((product, index) => {
                                    const isExpanded = expandedId === product.id;
                                    const style = getStatusStyle(product.status);
                                    return (
                                        <React.Fragment key={product.id}>
                                            <TableRow hover sx={{ '&:hover': { backgroundColor: '#F9FBFF' } }}>

                                                {/* # — always */}
                                                <TableCell sx={{ fontSize: '0.75rem' }}>{(page - 1) * itemsPerPage + index + 1}</TableCell>

                                                {/* Product ID — always */}
                                                <TableCell sx={{ fontWeight: 600, color: '#1e40af', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                    {product.prdNumber}
                                                </TableCell>

                                                {/* PO Number — narrow tablet + md+ */}
                                                <TableCell sx={{ display: isNarrowTablet ? 'table-cell' : { xs: 'none', md: 'table-cell' } }}>
                                                    {product.purchaseOrder?.poNumber || 'N/A'}
                                                </TableCell>

                                                {/* PR Number — narrow tablet + md+ */}
                                                <TableCell sx={{ display: isNarrowTablet ? 'table-cell' : { xs: 'none', md: 'table-cell' } }}>
                                                    {product.purchaseRequest?.prNumber || 'N/A'}
                                                </TableCell>

                                                {/* Amount — always */}
                                                {!isIphoneCompact && (
                                                    <TableCell sx={{ fontSize: { xs: '12px', md: '0.85rem' }, fontWeight: '500 !important', color: '#475569 !important', borderBottom: 'none', py: 2, px: { xs: 1, md: 2 } }}>
                                                        {formatCurrency(product.purchaseOrder?.items?.[0]?.totalAmount)}
                                                    </TableCell>
                                                )}

                                                {/* Status — always */}
                                                <TableCell sx={{ borderBottom: 'none', py: 2 }}>
                                                    <Chip
                                                        label={product.status} size="small"
                                                        sx={{ backgroundColor: style.bgColor, color: style.color, fontWeight: 700, borderRadius: '8px', fontSize: '0.65rem' }}
                                                    />
                                                </TableCell>

                                                {/* Actions — hidden on narrow tablet, visible on md+ */}
                                                <TableCell align="right" sx={{ display: isNarrowTablet ? 'none' : { xs: 'none', md: 'table-cell' } }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                        <Tooltip title="View Details">
                                                            <IconButton size="small" onClick={() => navigate(`/supplier_product_details/${product.id}`)}>
                                                                <VisibilityIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                        <Tooltip title="Download PDF">
                                                            <IconButton size="small" color="primary" onClick={() => handleDownloadProduct(product)}>
                                                                <DownloadIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </Box>
                                                </TableCell>

                                                {/* Expand toggle — mobile & narrow tablet */}
                                                <TableCell align="center" sx={{ display: isNarrowTablet ? 'table-cell' : { xs: 'table-cell', md: 'none' }, px: 1 }}>
                                                    <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : product.id)}>
                                                        {isExpanded ? <KeyboardArrowUp size={18} /> : <KeyboardArrowDown size={18} />}
                                                    </IconButton>
                                                </TableCell>

                                            </TableRow>

                                            {/* Expanded row */}
                                            <TableRow>
                                                <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={8}>
                                                    <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                        <Box sx={{
                                                            p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0',
                                                            display: isNarrowTablet ? 'block' : { xs: 'block', md: 'none' }
                                                        }}>
                                                            <Grid container spacing={2}>

                                                                {isIphoneCompact && (
                                                                    <Grid item xs={6}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Amount</Typography>
                                                                        <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1A335E' }}>{formatCurrency(product.purchaseOrder?.items?.[0]?.totalAmount)}</Typography>
                                                                    </Grid>
                                                                )}

                                                                {/* PO Number — mobile only (narrow tablet shows in main row) */}
                                                                {!isNarrowTablet && (
                                                                    <Grid item xs={6}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>PO Number</Typography>
                                                                        <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{product.purchaseOrder?.poNumber || 'N/A'}</Typography>
                                                                    </Grid>
                                                                )}

                                                                {/* Amount — mobile only */}
                                                                {!isNarrowTablet && (
                                                                    <Grid item xs={6}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Amount</Typography>
                                                                        <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#10b981' }}>{formatCurrency(product.purchaseOrder?.items?.[0]?.totalAmount)}</Typography>
                                                                    </Grid>
                                                                )}

                                                                {/* Received Date — both mobile & narrow tablet */}
                                                                <Grid item xs={12} sm={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Received Date</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{new Date(product.delivered_at).toLocaleDateString()}</Typography>
                                                                </Grid>

                                                                {/* Actions — both mobile & narrow tablet */}
                                                                <Grid item xs={12}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                                    <Stack direction="row" spacing={1}>
                                                                        <Button size="small" variant="outlined" sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }} onClick={() => navigate(`/supplier_product_details/${product.id}`)} startIcon={<VisibilityIcon sx={{ fontSize: 14 }} />}>Details</Button>
                                                                        <Button size="small" variant="outlined" color="primary" sx={{ textTransform: 'none' }} startIcon={<DownloadIcon sx={{ fontSize: 14 }} />} onClick={() => handleDownloadProduct(product)}>PDF</Button>
                                                                    </Stack>
                                                                </Grid>

                                                            </Grid>
                                                        </Box>
                                                    </Collapse>
                                                </TableCell>
                                            </TableRow>

                                        </React.Fragment>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                <Box sx={{
                    p: 2,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    bgcolor: 'white',
                    border: '1px solid #E2E8F0',
                    borderTop: 'none',
                    borderRadius: '0 0 16px 16px'
                }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 600 }}>Rows per page:</Typography>
                        <Select
                            value={itemsPerPage}
                            onChange={(e) => { setItemsPerPage(e.target.value); setPage(1); }}
                            variant="outlined"
                            size="small"
                            sx={{ borderRadius: '8px', minWidth: '70px', fontWeight: 600 }}
                        >
                            {[5, 10, 50, 100].map(val => <MenuItem key={val} value={val}>{val}</MenuItem>)}
                        </Select>
                    </Box>
                    <Pagination
                        count={Math.ceil(filteredProducts.length / itemsPerPage)}
                        page={page}
                        onChange={(e, v) => setPage(v)}
                        color="primary"
                        shape="rounded"
                        sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                    />
                </Box>
            </Box>
            {/* ── Analytics Row ──────────────────────────────────────────────── */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3, mt: 4 }}>

                {/* Left – Month-wise Delivered bar chart */}
                <Box sx={{ bgcolor: 'white', border: '1px solid #E2E8F0', borderRadius: '24px', p: { xs: 3, md: 4 }, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
                        <Box>
                            <Typography sx={{ fontWeight: 800, fontSize: '15px', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Month-wise Deliveries</Typography>
                            <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#64748B', mt: 0.5 }}>Fully received products per month with amount</Typography>
                        </Box>
                        <Box sx={{ bgcolor: '#EBF9F1', color: '#10B981', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', px: 2, py: 0.6, borderRadius: '20px', border: '1px solid #a7f3d0', whiteSpace: 'nowrap' }}>
                            {products.filter(p => p.status === 'DELIVERED').length} Delivered
                        </Box>
                    </Box>
                    {monthlyDeliveredTrend.length === 0 ? (
                        <Box sx={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontWeight: 700, fontSize: '13px' }}>No delivery data available</Box>
                    ) : (
                        <ResponsiveContainer width="100%" height={260}>
                            <BarChart data={monthlyDeliveredTrend} margin={{ top: 6, right: 6, left: -20, bottom: 6 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
                                <YAxis allowDecimals={false} yAxisId="left" orientation="left" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
                                <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} tickFormatter={(v) => v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(0)}K` : `₹${v}`} />
                                <ReTooltip formatter={(value, name) => name === 'count' ? [`${value}`, 'Products'] : [`₹${Number(value).toLocaleString('en-IN')}`, 'Amount']} />
                                <Bar yAxisId="left" dataKey="count" name="count" fill="#10B981" radius={[8, 8, 0, 0]} maxBarSize={48} />
                                <Bar yAxisId="right" dataKey="amount" name="amount" fill="#0085db" radius={[8, 8, 0, 0]} maxBarSize={48} />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                    <Box sx={{ display: 'flex', gap: 3, mt: 2, flexWrap: 'wrap' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: '#10B981' }} /><Typography sx={{ fontSize: '11px', fontWeight: 700, color: '#64748B' }}>Count (left axis)</Typography></Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: '#0085db' }} /><Typography sx={{ fontSize: '11px', fontWeight: 700, color: '#64748B' }}>Amount (right axis)</Typography></Box>
                    </Box>
                </Box>

                {/* Right – Status distribution pie chart */}
                <Box sx={{ bgcolor: 'white', border: '1px solid #E2E8F0', borderRadius: '24px', p: { xs: 3, md: 4 }, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
                        <Box>
                            <Typography sx={{ fontWeight: 800, fontSize: '15px', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Delivery Status Breakdown</Typography>
                            <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#64748B', mt: 0.5 }}>Overall product fulfillment distribution</Typography>
                        </Box>
                        <Box sx={{ bgcolor: '#EBF3FF', color: '#0085db', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', px: 2, py: 0.6, borderRadius: '20px', border: '1px solid #c7deff', whiteSpace: 'nowrap' }}>
                            {products.length} Total
                        </Box>
                    </Box>
                    {statusPieData.length === 0 ? (
                        <Box sx={{ height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontWeight: 700, fontSize: '13px' }}>No data available</Box>
                    ) : (
                        <>
                            <ResponsiveContainer width="100%" height={220}>
                                <PieChart>
                                    <Pie data={statusPieData} cx="50%" cy="50%" innerRadius={60} outerRadius={95} paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                                        {statusPieData.map((entry) => {
                                            const PIE_COLORS = { DELIVERED: '#10B981', PENDING: '#F59E0B', REJECTED: '#EF4444' };
                                            return <Cell key={entry.name} fill={PIE_COLORS[entry.name] || '#6B7280'} />;
                                        })}
                                    </Pie>
                                    <ReTooltip formatter={(value, name) => [`${value} products`, name]} />
                                </PieChart>
                            </ResponsiveContainer>
                            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 3, mt: 1, flexWrap: 'wrap' }}>
                                {statusPieData.map((entry) => {
                                    const PIE_COLORS = { DELIVERED: '#10B981', PENDING: '#F59E0B', REJECTED: '#EF4444' };
                                    const color = PIE_COLORS[entry.name] || '#6B7280';
                                    return (
                                        <Box key={entry.name} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <Box sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: color }} />
                                            <Typography sx={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>{entry.name} <span style={{ color }}>{entry.value}</span></Typography>
                                        </Box>
                                    );
                                })}
                            </Box>
                        </>
                    )}
                </Box>
            </Box>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                    severity={snackbar.severity}
                    sx={{ width: '100%', backgroundColor: snackbar.severity === 'success' ? '#10B981' : '#EF4444', color: 'white' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default SupplierDeliveredProducts;


