import React, { useEffect, useState, useRef } from 'react';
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
    Grid,
    Stack,
    Pagination,
    Select,
    MenuItem, Collapse,
    useMediaQuery,
    Dialog,
} from '@mui/material';
import { authAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import IconButton from "@mui/material/IconButton";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DownloadIcon from "@mui/icons-material/Download";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import { EditIcon, Search as SearchIcon, ChevronDown, Calendar as CalendarIcon, X as CloseIcon } from 'lucide-react';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { amountInWords } from "../utils/amountInWords";
import logo from "../assets/images/Ninja_media_logo.png";
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';
import { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Cell } from 'recharts';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const DateRangePickerButton = ({ label, value, onChange, widthClass = 'w-full sm:w-[240px]' }) => {
    const [open, setOpen] = useState(false);
    const [viewDate, setViewDate] = useState(value?.start || new Date());
    const [tempStart, setTempStart] = useState(value?.start || null);
    const [tempEnd, setTempEnd] = useState(value?.end || null);

    const handleOpen = () => {
        setTempStart(value?.start || null);
        setTempEnd(value?.end || null);
        setViewDate(value?.start || new Date());
        setOpen(true);
    };
    const handleClose = () => setOpen(false);

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const buildGrid = () => {
        const firstDay = new Date(year, month, 1).getDay();
        const totalDays = new Date(year, month + 1, 0).getDate();
        const prevTotal = new Date(year, month, 0).getDate();
        const cells = [];
        for (let i = firstDay - 1; i >= 0; i--) cells.push({ day: prevTotal - i, current: false, date: new Date(year, month - 1, prevTotal - i) });
        for (let d = 1; d <= totalDays; d++) cells.push({ day: d, current: true, date: new Date(year, month, d) });
        let nextDay = 1;
        while (cells.length % 7 !== 0) cells.push({ day: nextDay, current: false, date: new Date(year, month + 1, nextDay++) });
        return cells;
    };
    const cells = buildGrid();

    const isSameDay = (a, b) => a && b && a.toDateString() === b.toDateString();
    const isInRange = (d) => tempStart && tempEnd && d > tempStart && d < tempEnd;

    const handleDayClick = (date) => {
        if (!tempStart || (tempStart && tempEnd)) { setTempStart(date); setTempEnd(null); }
        else if (date < tempStart) { setTempStart(date); setTempEnd(null); }
        else setTempEnd(date);
    };

    const handleReset = () => { setTempStart(null); setTempEnd(null); onChange({ start: null, end: null }); handleClose(); };
    const handleDone = () => { onChange({ start: tempStart, end: tempEnd || tempStart }); handleClose(); };

    const fmt = (d) => d ? d.toLocaleDateString('en-GB') : '';
    const displayText = value?.start && value?.end ? `${fmt(value.start)} – ${fmt(value.end)}` : label;

    return (
        <div className={`relative ${widthClass}`}>
            <button
                onClick={handleOpen}
                className="flex items-center justify-between w-full h-[42px] px-4 bg-[#F9FBFF] border border-[#E0E7FF] rounded-xl hover:border-[#0085db] focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 transition-all"
            >
                <span className="flex items-center gap-2 text-sm font-medium text-gray-700 font-['Plus_Jakarta_Sans',sans-serif] truncate mr-2">
                    <CalendarIcon size={16} className="text-[#0085db] flex-shrink-0" />
                    {displayText}
                </span>
                {value?.start ? (
                    <CloseIcon
                        size={16}
                        className="text-gray-400 hover:text-gray-600 flex-shrink-0"
                        onClick={(e) => { e.stopPropagation(); onChange({ start: null, end: null }); }}
                    />
                ) : (
                    <ChevronDown size={18} className="text-gray-400 flex-shrink-0" />
                )}
            </button>

            <Dialog open={open} onClose={handleClose} PaperProps={{ sx: { borderRadius: 3, p: 2, width: 340 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                    <IconButton size="small" onClick={() => setViewDate(new Date(year, month - 1, 1))}>‹</IconButton>
                    <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{viewDate.toLocaleString('en-US', { month: 'long' })} {year}</Typography>
                    <IconButton size="small" onClick={() => setViewDate(new Date(year, month + 1, 1))}>›</IconButton>
                </Box>
                <Grid container columns={7} sx={{ mb: 0.5 }}>
                    {DAY_LABELS.map(d => (
                        <Grid item xs={1} key={d}><Typography sx={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textAlign: 'center' }}>{d}</Typography></Grid>
                    ))}
                </Grid>
                <Grid container columns={7}>
                    {cells.map((c, idx) => {
                        const isStart = isSameDay(c.date, tempStart);
                        const isEnd = isSameDay(c.date, tempEnd);
                        const inRange = isInRange(c.date);
                        return (
                            <Grid item xs={1} key={idx} sx={{ py: 0.3 }}>
                                <Box onClick={() => c.current && handleDayClick(c.date)}
                                    sx={{
                                        width: 30, height: 30, mx: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        borderRadius: (isStart || isEnd) ? '50%' : (inRange ? 0 : '50%'),
                                        bgcolor: (isStart || isEnd) ? '#0085db' : (inRange ? '#e0f0ff' : 'transparent'),
                                        color: (isStart || isEnd) ? '#fff' : (c.current ? '#1e293b' : '#cbd5e1'),
                                        fontWeight: (isStart || isEnd) ? 800 : 600, fontSize: 13,
                                        cursor: c.current ? 'pointer' : 'default',
                                    }}>
                                    {c.day}
                                </Box>
                            </Grid>
                        );
                    })}
                </Grid>
                <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
                    <Button fullWidth variant="outlined" onClick={handleReset} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Reset</Button>
                    <Button fullWidth variant="contained" onClick={handleDone} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, bgcolor: '#0085db' }}>Done</Button>
                </Stack>
            </Dialog>
        </div>
    );
};

const SupplierOrderedProducts = () => {
    const [purchaseOrders, setPurchaseOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [selectedItemName, setSelectedItemName] = useState('');
    const [showStatusDropdown, setShowStatusDropdown] = useState(false);
    const [showItemDropdown, setShowItemDropdown] = useState(false);
    const [expandedPoId, setExpandedPoId] = useState(null);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const navigate = useNavigate();
    const dropdownRef = useRef(null);
    const itemDropdownRef = useRef(null);
    const isIphoneCompact = useMediaQuery('(max-width:314px)');
    const [orderDateRange, setOrderDateRange] = useState({ start: null, end: null });

    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowStatusDropdown(false);
            }
            if (itemDropdownRef.current && !itemDropdownRef.current.contains(event.target)) {
                setShowItemDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const fetchPurchaseOrders = async () => {
            try {
                setLoading(true);
                const response = await authAPI.getSupplierPurchaseOrders();
                if (response.data.success) {
                    setPurchaseOrders(response.data.data.purchaseOrders);
                } else {
                    setError(response.data.message || 'Failed to fetch purchase orders');
                }
            } catch (err) {
                console.error('Error fetching supplier POs:', err);
                setError(err.response?.data?.message || 'Error connecting to server. Please try again later.');
            } finally {
                setLoading(false);
            }
        };

        fetchPurchaseOrders();
    }, []);

    const itemOptions = useMemo(() => {
        return Array.from(
            new Set(
                (purchaseOrders || [])
                    .flatMap((order) => order.items || [])
                    .map((item) => (item.itemDescription || '').trim())
                    .filter(Boolean)
            )
        ).sort((a, b) => a.localeCompare(b));
    }, [purchaseOrders]);

    const filteredOrders = purchaseOrders.filter((order) => {
        const q = searchTerm.toLowerCase();
        const matchesSearch =
            (order.poNumber || '').toLowerCase().includes(q) ||
            (order.prNumber || '').toLowerCase().includes(q) ||
            (order.items || []).some((item) => (item.itemDescription || '').toLowerCase().includes(q));

        const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter;
        const matchesItem = !selectedItemName || (order.items || []).some(
            (item) => (item.itemDescription || '').toLowerCase() === selectedItemName.toLowerCase()
        );

        let matchesDate = true;
        if (orderDateRange.start && orderDateRange.end) {
            const raw = order.poDate || order.orderDate || order.created_at;
            const d = raw ? new Date(raw) : null;
            matchesDate = !!d && !isNaN(d.getTime()) && d >= orderDateRange.start && d <= orderDateRange.end;
        }

        return matchesSearch && matchesStatus && matchesItem && matchesDate;
    });

    const paginatedOrders = React.useMemo(() => {
        return filteredOrders.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [filteredOrders, page, itemsPerPage]);

    useEffect(() => {
        setPage(1);
    }, [searchTerm, statusFilter, selectedItemName, orderDateRange]);

    // ── Analytics computations ──────────────────────────────────────────────────
    const monthlyPOTrend = useMemo(() => {
        const bucket = {};
        purchaseOrders.forEach((order) => {
            const raw = order.poDate || order.orderDate || order.created_at;
            if (!raw) return;
            const d = new Date(raw);
            if (isNaN(d.getTime())) return;
            const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
            const sortKey = d.getFullYear() * 12 + d.getMonth();
            if (!bucket[key]) bucket[key] = { month: key, sortKey, count: 0, amount: 0 };
            bucket[key].count += 1;
            const net = Number(order.netAmount) || (order.items || []).reduce((s, it) => s + Number(it.totalAmount || 0), 0);
            bucket[key].amount += net;
        });
        return Object.values(bucket).sort((a, b) => a.sortKey - b.sortKey);
    }, [purchaseOrders]);

    const pendingPOs = useMemo(() => {
        return purchaseOrders
            .filter((o) => ['PENDING', 'APPROVED'].includes(o.status))
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }, [purchaseOrders]);

    const getStatusStyle = (status) => {
        switch (status) {
            case 'APPROVED': return { color: '#22C55E', bgColor: '#22C55E15' };
            case 'PENDING': return { color: '#F59E0B', bgColor: '#F59E0B15' };
            case 'RECEIVED': return { color: '#10B981', bgColor: '#10B98115' };
            case 'PARTIALLY_RECEIVED': return { color: '#3B82F6', bgColor: '#3B82F615' };
            case 'CANCELLED': return { color: '#EF4444', bgColor: '#EF444415' };
            default: return { color: '#6B7280', bgColor: '#6B728015' };
        }
    };

    if (loading) {
        return (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
                <CircularProgress />
            </Box>
        );
    }

    const formatCurrency = (amount) => {
        return "Rs. " + Number(amount || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    const parseJSON = (val) => {
        if (!val) return null;
        if (typeof val === 'object') return val;
        try { return JSON.parse(val); } catch { return null; }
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

    const generatePOPDF = async (po) => {
        if (!po) return;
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
            doc.text("Purchase Order", margin, y + 8);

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
            doc.text(`PO Number: ${po.poNumber || "N/A"}`, margin, yCol);
            yCol += 5;
            doc.text(`PR Number: ${po.purchaseRequest?.prNumber || po.prNumber || "N/A"}`, margin, yCol);
            yCol += 5;
            const orderDate = po.orderDate || po.poDate || po.created_at;
            doc.text(`Order Date: ${orderDate ? new Date(orderDate).toLocaleDateString('en-IN') : "N/A"}`, margin, yCol);
            yCol += 5;
            doc.text(`Expected Delivery: ${po.expectedDeliveryDate || "N/A"}`, margin, yCol);
            yCol += 5;
            doc.setFont(undefined, "bold");
            doc.text(`Status: ${po.status || "N/A"}`, margin, yCol);

            yCol = y;
            doc.setFont(undefined, "bold");
            doc.text("Order By", margin + colWidth, yCol);
            doc.setFont(undefined, "normal");
            yCol += 5;
            const orderBy = po.orderedBy || {};
            doc.text(orderBy.businessName || "N/A", margin + colWidth, yCol);
            yCol += 5;
            const addressBy = `${orderBy.address || ""}, ${orderBy.city || ""}, ${orderBy.state || ""}`.trim().replace(/^,|,$/g, "");
            const addressByLines = doc.splitTextToSize(addressBy || "N/A", colWidth - 5);
            doc.text(addressByLines, margin + colWidth, yCol);
            yCol += addressByLines.length * 4;
            doc.text(`GST: ${orderBy.gstin || "N/A"}`, margin + colWidth, yCol);

            yCol = y;
            doc.setFont(undefined, "bold");
            doc.text("Order To (Supplier)", margin + 2 * colWidth, yCol);
            doc.setFont(undefined, "normal");
            yCol += 5;
            const supplier = po.supplier || {};
            doc.text(supplier.name || "N/A", margin + 2 * colWidth, yCol);
            yCol += 5;
            const addressTo = `${supplier.address || ""}, ${supplier.city || ""}, ${supplier.state || ""}`.trim().replace(/^,|,$/g, "");
            const addressToLines = doc.splitTextToSize(addressTo || "N/A", colWidth - 5);
            doc.text(addressToLines, margin + 2 * colWidth, yCol);
            yCol += addressToLines.length * 4;
            doc.text(`GST: ${supplier.gstNumber || "N/A"}`, margin + 2 * colWidth, yCol);

            y = Math.max(yCol, y + 35) + 5;

            // --- 3. Items Table ---
            const items = (po.items || []).map(item => ({
                ...item,
                dynamicFields: parseJSON(item.dynamicFields) || {}
            }));

            const isSameState = po.orderedBy?.state?.toLowerCase() === po.supplier?.state?.toLowerCase();
            const hasCGST = items.some(it => Number(it.dynamicFields?.CGST || it.cgstAmount || 0) > 0);
            const hasIGST = items.some(it => Number(it.dynamicFields?.IGST || it.igstAmount || 0) > 0);
            const hasDiscount = items.some(it => Number(it.discountAmount || 0) > 0);
            const hasExtra = items.some(it => Number(it.extraChargeAmount || 0) > 0);

            const tableHead = ["S.No", "Item Description", "Qty", "Unit Price", "GST%"];
            if (isSameState || hasCGST) {
                tableHead.push("CGST", "SGST");
            } else if (hasIGST) {
                tableHead.push("IGST");
            }
            if (hasDiscount) tableHead.push("Discount");
            if (hasExtra) tableHead.push("Extra");
            tableHead.push("Total");

            const tableRows = items.map((item, index) => {
                const row = [
                    index + 1,
                    item.itemDescription || "N/A",
                    item.quantity || 0,
                    formatCurrency(item.unitPrice),
                    `${item.gstRate || 0}%`,
                ];

                if (isSameState || hasCGST) {
                    row.push(formatCurrency(item.dynamicFields?.CGST || item.cgstAmount));
                    row.push(formatCurrency(item.dynamicFields?.SGST || item.sgstAmount));
                } else if (hasIGST) {
                    row.push(formatCurrency(item.dynamicFields?.IGST || item.igstAmount));
                }

                if (hasDiscount) row.push(formatCurrency(item.discountAmount));
                if (hasExtra) row.push(formatCurrency(item.extraChargeAmount));

                row.push(formatCurrency(item.totalAmount || 0));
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

            // --- 4. Totals Summary ---
            const totals = items.reduce((acc, item) => {
                acc.amount += (item.amount || (item.quantity * item.unitPrice) || 0);
                acc.discount += Number(item.discountAmount || 0);
                acc.extra += Number(item.extraChargeAmount || 0);
                acc.cgst += Number(item.dynamicFields?.CGST || item.cgstAmount || 0);
                acc.sgst += Number(item.dynamicFields?.SGST || item.sgstAmount || 0);
                acc.igst += Number(item.dynamicFields?.IGST || item.igstAmount || 0);
                acc.net += Number(item.totalAmount || 0);
                return acc;
            }, { amount: 0, discount: 0, extra: 0, cgst: 0, sgst: 0, igst: 0, net: 0 });

            const summaryRows = [
                ["Subtotal", formatCurrency(totals.amount)],
                ...(totals.discount > 0 ? [["Discount", formatCurrency(totals.discount)]] : []),
                ...(totals.extra > 0 ? [["Extra Charges", formatCurrency(totals.extra)]] : []),
                ...(isSameState || totals.cgst > 0 ? [["CGST", formatCurrency(totals.cgst)], ["SGST", formatCurrency(totals.sgst)]] : []),
                ...(totals.igst > 0 ? [["IGST", formatCurrency(totals.igst)]] : []),
                [{ content: 'NET AMOUNT', styles: { fontStyle: 'bold', textColor: [0, 133, 219] } }, { content: formatCurrency(totals.net), styles: { fontStyle: 'bold', textColor: [0, 133, 219] } }]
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

            // --- 5. Total in Words ---
            let totalInWords = "";
            const totalInWordsObj = parseJSON(po.totalInWords);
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

            // --- 6. Rejection Details ---
            if (po.status === 'REJECTED' && po.approvals?.[0]) {
                const rej = po.approvals[0];
                y += 5;
                if (y > pageHeight - 30) { doc.addPage(); y = margin; }
                doc.setFont(undefined, "bold");
                doc.setTextColor(239, 68, 68); // Soft red
                doc.text("Rejection Details:", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                doc.setTextColor(0);
                doc.text(`Rejected By: ${rej.rejecter?.firstName} ${rej.rejecter?.lastName} (${rej.rejecter?.role})`, margin, y);
                y += 5;
                doc.text(`Reason: ${rej.remark || "No reason provided"}`, margin, y);
                y += 10;
            }

            // --- 7. Extra Sections ---
            const extra = po.extra || {};
            const termsAndConditions = parseJSON(extra.termsAndConditions);
            const paymentTerms = parseJSON(extra.paymentTerms);
            const notes = parseJSON(extra.notes);
            const attachment = parseJSON(extra.attachment);
            const additionalInfo = parseJSON(extra.additionalInfo);
            const signature = parseJSON(extra.signature);
            const catalogProductInfo = parseJSON(extra.catalogProductInfo);

            // --- 7a. Product Information (from supplier catalog) ---
            if (catalogProductInfo) {
                if (y > pageHeight - 50) { doc.addPage(); y = margin; }
                y += 5;
                doc.setFont(undefined, "bold");
                doc.setFontSize(10);
                doc.setTextColor(0, 133, 219);
                doc.text("Product Information", margin, y);
                doc.setTextColor(0);
                y += 6;

                const poOrderDate = po.orderDate || po.poDate || po.created_at;
                const expectedDeliveryDate = (() => {
                    if (!catalogProductInfo.expectedDeliveryDays || !poOrderDate) return null;
                    const d = new Date(poOrderDate);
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
                { data: termsAndConditions, title: "Terms and Conditions" },
                { data: paymentTerms, title: "Payment Terms" },
                { data: notes, title: "Notes" }
            ];

            sections.forEach(sec => {
                const s = sec.data;
                if (!s) return;
                const hasItems = Array.isArray(s.items) && s.items.length > 0;
                const hasContent = s.content;

                if (hasItems || hasContent) {
                    if (y > pageHeight - 40) { doc.addPage(); y = margin; }
                    y += 5;
                    doc.setFont(undefined, "bold");
                    doc.text(s.title || sec.title, margin, y);
                    y += 5;
                    doc.setFont(undefined, "normal");
                    if (hasItems) {
                        s.items.forEach(item => {
                            const lines = doc.splitTextToSize(`• ${item.text}`, pageWidth - 2 * margin);
                            doc.text(lines, margin, y);
                            y += lines.length * 4.5;
                        });
                    }
                    if (hasContent) {
                        const lines = doc.splitTextToSize(s.content, pageWidth - 2 * margin);
                        doc.text(lines, margin, y);
                        y += lines.length * 4.5;
                    }
                }
            });

            // Attachment Link
            if (attachment?.path) {
                if (y > pageHeight - 20) { doc.addPage(); y = margin; }
                y += 5;
                doc.setFont(undefined, "bold");
                doc.text(attachment.title || "Attachments", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                doc.setTextColor(0, 133, 219);
                doc.text(`• View: ${API_BASE}/${attachment.path.replace(/^\/?/, "")}`, margin, y);
                doc.setTextColor(0);
            }

            // Additional Info
            if (Array.isArray(additionalInfo) && additionalInfo.length > 0) {
                if (y > pageHeight - 30) { doc.addPage(); y = margin; }
                y += 5;
                doc.setFont(undefined, "bold");
                doc.text("Additional Information", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                additionalInfo.forEach(info => {
                    doc.text(`• ${info.label}: ${info.value}`, margin, y);
                    y += 5;
                });
            }

            // --- 8. Signature & Footer ---
            const sigY = pageHeight - 40;
            if (y > sigY - 10) { doc.addPage(); y = margin; }

            doc.setFontSize(10);
            doc.setFont(undefined, "bold");
            doc.text("Authorised Signatory", pageWidth - margin - 40, sigY, { align: "center" });

            if (signature?.path) {
                try {
                    const sigUrl = `${API_BASE}/${signature.path.replace(/^\/?/, "")}`;
                    const sigStr = await getImageBase64(sigUrl);
                    doc.addImage(sigStr, 'PNG', pageWidth - margin - 50, sigY + 2, 40, 15);
                } catch (err) {
                    console.error("Signature fetch failed:", err);
                    doc.text("_______________________", pageWidth - margin - 40, sigY + 15, { align: "center" });
                }
            } else {
                doc.text("_______________________", pageWidth - margin - 40, sigY + 15, { align: "center" });
            }

            const pageCount = doc.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(150);
                doc.text(`Page ${i} of ${pageCount} - Generated by Ninja Media System`, pageWidth / 2, pageHeight - 10, { align: "center" });
            }

            const fileName = `PO_${po.poNumber || po.id}.pdf`;
            doc.save(fileName);
        } catch (err) {
            console.error("Error generating PO PDF:", err);
            setSnackbar({ open: true, message: 'Failed to generate PDF', severity: 'error' });
        }
    };

    const statusOptions = [
        { label: 'All Status', value: 'ALL' },
        { label: 'Pending', value: 'PENDING' },
        { label: 'Approved', value: 'APPROVED' },
        { label: 'Received', value: 'RECEIVED' },
        { label: 'Partially Received', value: 'PARTIALLY_RECEIVED' },
        { label: 'Cancelled', value: 'CANCELLED' }
    ];

    const currentStatusLabel = statusOptions.find(opt => opt.value === statusFilter)?.label || 'All Status';
    const currentItemLabel = selectedItemName || 'All Items';

    const handleDownloadPO = async (poRow) => {
        if (!poRow?.id) return;

        try {
            const response = await authAPI.getSupplierPurchaseOrderDetails(poRow.id);
            if (!response.data.success) {
                setSnackbar({ open: true, message: 'Failed to fetch PO details', severity: 'error' });
                return;
            }
            const purchaseOrder = response.data.data;
            await generatePOPDF(purchaseOrder);
        } catch (error) {
            console.error("Error downloading PO:", error);
            setSnackbar({ open: true, message: 'Failed to download Purchase Order', severity: 'error' });
        }
    };

    return (
        <>
            <Box sx={{ p: 0, minHeight: '100vh', backgroundColor: 'transparent' }}>
                <SupplierPageHeader
                    title="Purchase Orders"
                    subtitle="Review and track your purchase orders and their fulfillment status"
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
                            placeholder="Search PO, PR, or Item"
                            variant="outlined"
                            size="small"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            sx={{
                                width: { xs: '100%', sm: 320 },
                                '& .MuiOutlinedInput-root': {
                                    borderRadius: '12px',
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
                        <div className="relative w-full sm:w-[200px]" ref={dropdownRef}>
                            <button
                                onClick={() => setShowStatusDropdown(!showStatusDropdown)}
                                className="flex items-center justify-between w-full h-[42px] px-4 bg-[#F9FBFF] border border-[#E0E7FF] rounded-xl hover:border-[#0085db] focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 transition-all"
                            >
                                <span className="text-sm font-medium text-gray-700 font-['Plus_Jakarta_Sans',sans-serif]">
                                    {currentStatusLabel}
                                </span>
                                <ChevronDown size={18} className={`text-gray-400 transition-transform ${showStatusDropdown ? 'rotate-180' : ''}`} />
                            </button>

                            {showStatusDropdown && (
                                <div className="absolute left-0 mt-2 w-full bg-white rounded-xl shadow-[0_10px_25px_rgba(0,0,0,0.1)] border border-gray-100 py-2 z-[50]">
                                    {statusOptions.map((option) => (
                                        <div
                                            key={option.value}
                                            onClick={() => {
                                                setStatusFilter(option.value);
                                                setShowStatusDropdown(false);
                                            }}
                                            className={`px-4 py-2.5 text-sm font-medium cursor-pointer transition-colors font-['Plus_Jakarta_Sans',sans-serif]
                                            ${statusFilter === option.value
                                                    ? 'bg-[#F2F6FA] text-[#0085db]'
                                                    : 'text-gray-600 hover:bg-[#F9FBFF] hover:text-[#0085db]'}`}
                                        >
                                            {option.label}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="relative w-full sm:w-[240px]" ref={itemDropdownRef}>
                            <button
                                onClick={() => setShowItemDropdown(!showItemDropdown)}
                                className="flex items-center justify-between w-full h-[42px] px-4 bg-[#F9FBFF] border border-[#E0E7FF] rounded-xl hover:border-[#0085db] focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 transition-all"
                            >
                                <span className="text-sm font-medium text-gray-700 font-['Plus_Jakarta_Sans',sans-serif] truncate mr-2">
                                    {currentItemLabel}
                                </span>
                                <ChevronDown size={18} className={`text-gray-400 transition-transform ${showItemDropdown ? 'rotate-180' : ''}`} />
                            </button>

                            {showItemDropdown && (
                                <div className="absolute left-0 mt-2 w-full max-h-[300px] overflow-y-auto bg-white rounded-xl shadow-[0_10px_25px_rgba(0,0,0,0.1)] border border-gray-100 py-2 z-[50]">
                                    <div
                                        onClick={() => {
                                            setSelectedItemName('');
                                            setShowItemDropdown(false);
                                        }}
                                        className={`px-4 py-2.5 text-sm font-medium cursor-pointer transition-colors font-['Plus_Jakarta_Sans',sans-serif]
                                            ${selectedItemName === ''
                                                ? 'bg-[#F2F6FA] text-[#0085db]'
                                                : 'text-gray-600 hover:bg-[#F9FBFF] hover:text-[#0085db]'}`}
                                    >
                                        All Items
                                    </div>
                                    {itemOptions.map((itemName) => (
                                        <div
                                            key={itemName}
                                            onClick={() => {
                                                setSelectedItemName(itemName);
                                                setShowItemDropdown(false);
                                            }}
                                            className={`px-4 py-2.5 text-sm font-medium cursor-pointer transition-colors font-['Plus_Jakarta_Sans',sans-serif]
                                                ${selectedItemName === itemName
                                                    ? 'bg-[#F2F6FA] text-[#0085db]'
                                                    : 'text-gray-600 hover:bg-[#F9FBFF] hover:text-[#0085db]'}`}
                                        >
                                            {itemName}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <DateRangePickerButton
                            label="Order Date"
                            value={orderDateRange}
                            onChange={setOrderDateRange}
                        />
                    </Box>

                    <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                        <Table sx={{ minWidth: { lg: 800 } }}>  {/* ← lg only */}
                            <TableHead>
                                <TableRow>
                                    {/* # — always */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>#</TableCell>

                                    {/* PO Number — always */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>PO Number</TableCell>

                                    {/* PR Number — tablet+ */}
                                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>PR Number</TableCell>

                                    {/* Order Date — tablet+ */}
                                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Order Date</TableCell>

                                    {/* Item Name — tablet+ */}
                                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Item Name</TableCell>

                                    {/* Amount — always */}
                                    {!isIphoneCompact && (
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Amount</TableCell>
                                    )}
                                    {/* Status — always */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Status</TableCell>

                                    {/* Actions — desktop only */}
                                    <TableCell align="right" sx={{ display: { xs: 'none', lg: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>

                                    {/* Expand toggle — mobile & tablet */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', py: 2.5, display: { xs: 'table-cell', lg: 'none' }, borderBottom: 'none', width: 40 }} />
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {filteredOrders.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                                            <Typography variant="body1" color="text.secondary" fontWeight={500}>No purchase orders found</Typography>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    paginatedOrders.map((order, index) => {
                                        const style = getStatusStyle(order.status);
                                        const isExpanded = expandedPoId === order.id;

                                        const totalAmount = (() => {
                                            const net = Number(order.netAmount);
                                            if (net > 0) return `₹${net.toLocaleString('en-IN')}`;
                                            const itemsTotal = order.items?.reduce((sum, it) => sum + Number(it.totalAmount || 0), 0) || 0;
                                            if (itemsTotal > 0) return `₹${itemsTotal.toLocaleString('en-IN')}`;
                                            const dynTotal = order.items?.reduce((sum, it) => {
                                                const df = typeof it.dynamicFields === 'string' ? JSON.parse(it.dynamicFields) : (it.dynamicFields || {});
                                                return sum + Number(df["Total Amount "] || df["Total Amount"] || df["Amount"] || 0);
                                            }, 0) || 0;
                                            return `₹${dynTotal.toLocaleString('en-IN')}`;
                                        })();

                                        return (
                                            <React.Fragment key={order.id}>
                                                <TableRow hover sx={{ '&:hover': { backgroundColor: '#F9FBFF' } }}>

                                                    {/* # — always */}
                                                    <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                        {(page - 1) * itemsPerPage + index + 1}
                                                    </TableCell>

                                                    {/* PO Number — always */}
                                                    <TableCell sx={{ fontWeight: 600, color: '#0085db', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                        {order.poNumber}
                                                    </TableCell>

                                                    {/* PR Number — tablet+ */}
                                                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                        {order.prNumber || order.purchaseRequest?.prNumber || 'N/A'}
                                                    </TableCell>

                                                    {/* Order Date — tablet+ */}
                                                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                        {new Date(order.poDate || order.orderDate || order.created_at).toLocaleDateString()}
                                                    </TableCell>

                                                    {/* Item Name — tablet+ */}
                                                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, maxWidth: 200 }}>
                                                        {order.items?.map(it => it.itemDescription).join(', ') || 'N/A'}
                                                    </TableCell>

                                                    {/* Amount — always */}
                                                    {!isIphoneCompact && (
                                                        <TableCell sx={{ fontWeight: 700, color: '#1A335E', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                            {totalAmount}
                                                        </TableCell>
                                                    )}

                                                    {/* Status — always */}
                                                    <TableCell>
                                                        <Chip
                                                            label={order.status.replace('_', ' ')}
                                                            sx={{
                                                                backgroundColor: style.bgColor, color: style.color,
                                                                fontWeight: 700, borderRadius: '8px',
                                                                fontSize: '0.75rem', textTransform: 'uppercase'
                                                            }}
                                                        />
                                                    </TableCell>

                                                    {/* Actions — desktop only */}
                                                    <TableCell align="right" sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                            <Tooltip title="View Details">
                                                                <IconButton size="small" onClick={() => navigate(`/supplier_po_details/${order.id}`)}>
                                                                    <VisibilityIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                            <Tooltip title="Download PO">
                                                                <IconButton size="small" onClick={() => handleDownloadPO(order)}>
                                                                    <DownloadIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </Box>
                                                    </TableCell>

                                                    {/* Expand toggle — mobile & tablet */}
                                                    <TableCell align="center" sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 1 }}>
                                                        <IconButton size="small" onClick={() => setExpandedPoId(isExpanded ? null : order.id)}>
                                                            {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                                        </IconButton>
                                                    </TableCell>

                                                </TableRow>

                                                {/* Expanded row — mobile & tablet */}
                                                <TableRow>
                                                    <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={9}>
                                                        <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                            <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: { xs: 'block', lg: 'none' } }}>
                                                                <Grid container spacing={2}>

                                                                    {/* PR Number — mobile only */}
                                                                    <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>PR Number</Typography>
                                                                        <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{order.prNumber || order.purchaseRequest?.prNumber || 'N/A'}</Typography>
                                                                    </Grid>

                                                                    {isIphoneCompact && (
                                                                        <Grid item xs={6}>
                                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Amount</Typography>
                                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1A335E' }}>{totalAmount}</Typography>
                                                                        </Grid>
                                                                    )}

                                                                    {/* Order Date — mobile only */}
                                                                    <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Order Date</Typography>
                                                                        <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{new Date(order.poDate || order.orderDate || order.created_at).toLocaleDateString()}</Typography>
                                                                    </Grid>

                                                                    {/* Item Name — mobile only */}
                                                                    <Grid item xs={12} sx={{ display: { sm: 'none' } }}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Items</Typography>
                                                                        <Typography sx={{ fontSize: '13px', color: '#1e293b' }}>{order.items?.map(it => it.itemDescription).join(', ') || 'N/A'}</Typography>
                                                                    </Grid>

                                                                    {/* Actions — both mobile & tablet */}
                                                                    <Grid item xs={12}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                                        <Stack direction="row" spacing={1}>
                                                                            <Button size="small" variant="outlined" sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }} onClick={() => navigate(`/supplier_po_details/${order.id}`)} startIcon={<VisibilityIcon sx={{ fontSize: 14 }} />}>Details</Button>
                                                                            <Button size="small" variant="outlined" sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }} startIcon={<DownloadIcon sx={{ fontSize: 14 }} />} onClick={() => handleDownloadPO(order)}>Download PO</Button>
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
                            count={Math.ceil(filteredOrders.length / itemsPerPage)}
                            page={page}
                            onChange={(e, v) => setPage(v)}
                            color="primary"
                            shape="rounded"
                            sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                        />
                    </Box>
                </Box>
                {/* ── Analytics Row ──────────────────────────────────────── */}
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3, mt: 4 }}>

                    {/* Left – Month-wise PO chart */}
                    <Box sx={{ bgcolor: 'white', border: '1px solid #E2E8F0', borderRadius: '24px', p: { xs: 3, md: 4 }, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
                            <Box>
                                <Typography sx={{ fontWeight: 800, fontSize: '15px', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Month-wise PO Trend</Typography>
                                <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#64748B', mt: 0.5 }}>Orders placed per month with total amount</Typography>
                            </Box>
                            <Box sx={{ bgcolor: '#EBF3FF', color: '#0085db', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', px: 2, py: 0.6, borderRadius: '20px', border: '1px solid #c7deff', whiteSpace: 'nowrap' }}>
                                Total {purchaseOrders.length}
                            </Box>
                        </Box>
                        {monthlyPOTrend.length === 0 ? (
                            <Box sx={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontWeight: 700, fontSize: '13px' }}>No order data available</Box>
                        ) : (
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart data={monthlyPOTrend} margin={{ top: 6, right: 6, left: -20, bottom: 6 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                                    <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
                                    <YAxis allowDecimals={false} yAxisId="left" orientation="left" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
                                    <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} tickFormatter={(v) => v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(0)}K` : `₹${v}`} />
                                    <ReTooltip formatter={(value, name) => name === 'count' ? [`${value}`, 'PO Count'] : [`₹${Number(value).toLocaleString('en-IN')}`, 'Amount']} />
                                    <Bar yAxisId="left" dataKey="count" name="count" fill="#0085db" radius={[8, 8, 0, 0]} maxBarSize={48} />
                                    <Bar yAxisId="right" dataKey="amount" name="amount" fill="#00BAE2" radius={[8, 8, 0, 0]} maxBarSize={48} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                        <Box sx={{ display: 'flex', gap: 3, mt: 2, flexWrap: 'wrap' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: '#0085db' }} /><Typography sx={{ fontSize: '11px', fontWeight: 700, color: '#64748B' }}>PO Count (left axis)</Typography></Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: '#00BAE2' }} /><Typography sx={{ fontSize: '11px', fontWeight: 700, color: '#64748B' }}>Amount (right axis)</Typography></Box>
                        </Box>
                    </Box>

                    {/* Right – Pending POs */}
                    <Box sx={{ bgcolor: 'white', border: '1px solid #E2E8F0', borderRadius: '24px', p: { xs: 3, md: 4 }, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
                            <Box>
                                <Typography sx={{ fontWeight: 800, fontSize: '15px', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Pending to be Ordered</Typography>
                                <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#64748B', mt: 0.5 }}>POs awaiting dispatch from supplier</Typography>
                            </Box>
                            <Box sx={{ bgcolor: '#FFF4E5', color: '#F59E0B', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', px: 2, py: 0.6, borderRadius: '20px', border: '1px solid #fed99a', whiteSpace: 'nowrap' }}>
                                {pendingPOs.length} Pending
                            </Box>
                        </Box>
                        {pendingPOs.length === 0 ? (
                            <Box sx={{ height: 260, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5 }}>
                                <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: '#EBF9F1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Typography sx={{ fontSize: '24px' }}>✓</Typography>
                                </Box>
                                <Typography sx={{ color: '#10B981', fontWeight: 700, fontSize: '13px' }}>All orders are on track</Typography>
                                <Typography sx={{ color: '#94A3B8', fontSize: '12px', fontWeight: 600 }}>No pending POs at the moment</Typography>
                            </Box>
                        ) : (
                            <Box sx={{ overflowY: 'auto', maxHeight: 310, pr: 0.5 }}>
                                {pendingPOs.map((order, i) => {
                                    const net = Number(order.netAmount) || (order.items || []).reduce((s, it) => s + Number(it.totalAmount || 0), 0);
                                    const supplierName = order.supplier?.name || order.supplierName || 'Unknown Supplier';
                                    const dateRaw = order.poDate || order.orderDate || order.created_at;
                                    const dateLabel = dateRaw ? new Date(dateRaw).toLocaleDateString('en-IN') : 'N/A';
                                    return (
                                        <Box
                                            key={order.id}
                                            onClick={() => navigate(`/supplier_po_details/${order.id}`)}
                                            sx={{
                                                display: 'flex', alignItems: 'center', gap: 2,
                                                p: 2, mb: 1.5, borderRadius: '14px',
                                                bgcolor: '#F8FAFC', border: '1px solid #E2E8F0',
                                                cursor: 'pointer',
                                                transition: 'all 0.18s',
                                                '&:hover': { bgcolor: '#EBF3FF', borderColor: '#0085db', transform: 'translateY(-1px)', boxShadow: '0 4px 12px rgba(0,133,219,0.1)' }
                                            }}
                                        >
                                            <Box sx={{ width: 40, height: 40, borderRadius: '12px', bgcolor: order.status === 'APPROVED' ? '#EBF9F1' : '#FFF4E5', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <Typography sx={{ fontSize: '16px' }}>{order.status === 'APPROVED' ? '✅' : '⏳'}</Typography>
                                            </Box>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                                                    <Typography sx={{ fontWeight: 800, fontSize: '13px', color: '#0085db', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{order.poNumber || `PO #${order.id}`}</Typography>
                                                    <Chip label={order.status.replace('_', ' ')} size="small" sx={{ height: 20, fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', bgcolor: order.status === 'APPROVED' ? '#EBF9F1' : '#FFF4E5', color: order.status === 'APPROVED' ? '#10B981' : '#F59E0B', border: 'none', flexShrink: 0 }} />
                                                </Box>
                                                <Typography sx={{ fontSize: '12px', color: '#475569', fontWeight: 600, mt: 0.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{supplierName}</Typography>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>{dateLabel}</Typography>
                                                    <Typography sx={{ fontSize: '12px', fontWeight: 800, color: '#1E293B' }}>{net > 0 ? `₹${net.toLocaleString('en-IN')}` : '—'}</Typography>
                                                </Box>
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Box>
                        )}
                    </Box>
                </Box>

                <Snackbar
                    open={snackbar.open}
                    autoHideDuration={6000}
                    onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                    anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                >
                    <Alert
                        onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                        severity={snackbar.severity}
                        sx={{ width: '100%', backgroundColor: snackbar.severity === 'success' ? '#d4edda' : '#f8d7da', color: snackbar.severity === 'success' ? '#155724' : '#721c24' }}
                    >
                        {snackbar.message}
                    </Alert>
                </Snackbar>
            </Box>
        </>

    );

};

export default SupplierOrderedProducts;
