import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
    Box,
    Paper,
    Typography,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    CircularProgress,
    Alert,
    Avatar,
    IconButton,
    Tooltip,
    Link,
    Chip,
    Grid,
    Divider, Select, MenuItem, InputLabel, FormControl, TextField,
    Collapse,
    Stack,
    Pagination,
    useMediaQuery,
    useTheme, Menu
} from '@mui/material';
import {
    Download as DownloadIcon,
    Delete as DeleteIcon,
    Visibility as ViewIcon,
    Close as CloseIcon,
    CloudUpload as UploadIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
    Sort as SortIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api, { procurementAPI } from '../services/api';
import logo from '../assets/images/Ninja_media_logo.png';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useDispatch, useSelector } from 'react-redux';
import { fetchPoItems } from '../store/slices/invoiceSlice';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip as ReTooltip,
    XAxis,
    YAxis,
} from 'recharts';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CHART_COLORS = ['#1E96FF', '#14B8A6', '#F59E0B', '#8B5CF6', '#EF4444', '#0EA5E9', '#22C55E', '#F97316'];

const InvoiceSupplier = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
    const navigate = useNavigate();
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [viewDialogOpen, setViewDialogOpen] = useState(false);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [supplierLogoError, setSupplierLogoError] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedItemId, setSelectedItemId] = useState("");
    const [expandedId, setExpandedId] = useState(null);
    const items = selectedInvoice?.purchaseOrder?.items || [];
    const dispatch = useDispatch();
    const { poItems } = useSelector((state) => state.invoice);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const isUltraCompact = useMediaQuery('(max-width:400px)and (min-width:302px)');
    const isIphoneCompact = useMediaQuery('(max-width:301px)');
    const [deleteInvoiceDialogOpen, setDeleteInvoiceDialogOpen] = useState(false);
    const [invoiceToDelete, setInvoiceToDelete] = useState(null);

    const [sortAnchorEl, setSortAnchorEl] = useState(null);
    const [sortBy, setSortBy] = useState('date');
    const [sortOrder, setSortOrder] = useState('desc');

    const handleSortMenuOpen = (e) => setSortAnchorEl(e.currentTarget);
    const handleSortMenuClose = () => setSortAnchorEl(null);
    const handleSortSelect = (field) => { setSortBy(field); setPage(1); handleSortMenuClose(); };
    const handleOrderSelect = (order) => { setSortOrder(order); setPage(1); handleSortMenuClose(); };

    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [expandedPoModalIndex, setExpandedPoModalIndex] = useState(null);
    const dropdownRef = React.useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        fetchInvoices();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        dispatch(fetchPoItems());
    }, [dispatch]);

    const fetchInvoices = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await procurementAPI.getSupInvoices();

            // ✅ Correctly extract invoices array
            const invoiceList =
                response.data?.data?.invoices ?? [];

            setInvoices(Array.isArray(invoiceList) ? invoiceList : []);
        } catch (err) {
            setError(err.message || 'Failed to fetch invoices');
            console.error('Error fetching invoices:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    const filteredInvoices = invoices.filter((invoice) => {

        const poNumber = invoice.purchaseOrder?.poNumber?.toLowerCase() || "";
        const invNumber = invoice.invoiceNumber?.toLowerCase() || "";
        const supName = invoice.supplier?.name?.toLowerCase() || "";

        const itemNames =
            invoice.purchaseOrder?.items
                ?.map((i) => i.itemDescription.toLowerCase())
                .join(" ") || "";

        const searchMatch =
            poNumber.includes(searchTerm.toLowerCase()) ||
            invNumber.includes(searchTerm.toLowerCase()) ||
            supName.includes(searchTerm.toLowerCase()) ||
            itemNames.includes(searchTerm.toLowerCase());

        const itemMatch =
            !selectedItemId ||
            invoice.purchaseOrder?.items?.some(
                (item) => item.id === Number(selectedItemId)
            );

        return searchMatch && itemMatch;
    });
    const getInvoiceAmount = useCallback((invoice) => {
        const paymentAmount = Number(invoice?.payments?.[0]?.amount);
        if (Number.isFinite(paymentAmount) && paymentAmount > 0) {
            return paymentAmount;
        }

        const itemTotal = (invoice?.purchaseOrder?.items || []).reduce((sum, item) => sum + getItemTotal(item), 0);
        return Number.isFinite(itemTotal) ? itemTotal : 0;
    }, []);


    const sortedInvoices = useMemo(() => {
        const arr = [...filteredInvoices];
        arr.sort((a, b) => {
            let valA, valB;
            switch (sortBy) {
                case 'amount':
                    valA = getInvoiceAmount(a);
                    valB = getInvoiceAmount(b);
                    return sortOrder === 'asc' ? valA - valB : valB - valA;
                case 'invoiceNumber':
                    valA = (a.invoiceNumber || '').toLowerCase();
                    valB = (b.invoiceNumber || '').toLowerCase();
                    return sortOrder === 'asc'
                        ? valA.localeCompare(valB)
                        : valB.localeCompare(valA);
                case 'supplier':
                    valA = (a.supplier?.name || a.supplierName || '').toLowerCase();
                    valB = (b.supplier?.name || b.supplierName || '').toLowerCase();
                    return sortOrder === 'asc'
                        ? valA.localeCompare(valB)
                        : valB.localeCompare(valA);
                case 'status':
                    valA = (a.payments?.[0]?.paymentStatus || 'PENDING').toLowerCase();
                    valB = (b.payments?.[0]?.paymentStatus || 'PENDING').toLowerCase();
                    return sortOrder === 'asc'
                        ? valA.localeCompare(valB)
                        : valB.localeCompare(valA);
                case 'date':
                default:
                    valA = new Date(a.invoiceDate || a.createdAt || a.created_at || 0).getTime();
                    valB = new Date(b.invoiceDate || b.createdAt || b.created_at || 0).getTime();
                    return sortOrder === 'asc' ? valA - valB : valB - valA;
            }
        });
        return arr;
    }, [filteredInvoices, sortBy, sortOrder, getInvoiceAmount]);

    const paginatedInvoices = sortedInvoices.slice((page - 1) * itemsPerPage, page * itemsPerPage);


    const invoiceAnalytics = useMemo(() => {
        const monthlySeed = MONTH_NAMES.map((month, index) => ({
            month,
            monthIndex: index,
            amount: 0,
            count: 0,
        }));

        const supplierMap = new Map();

        filteredInvoices.forEach((invoice) => {
            const dateValue = invoice?.invoiceDate || invoice?.createdAt || invoice?.created_at;
            const invoiceDate = dateValue ? new Date(dateValue) : null;
            const amount = getInvoiceAmount(invoice);

            if (invoiceDate && !Number.isNaN(invoiceDate.getTime())) {
                const monthIndex = invoiceDate.getMonth();
                monthlySeed[monthIndex].count += 1;
                monthlySeed[monthIndex].amount += amount;
            }

            const supplierName = invoice?.supplier?.name || 'Unknown Supplier';
            const existing = supplierMap.get(supplierName) || {
                name: supplierName,
                count: 0,
                amount: 0,
                poNumbers: new Set(),
            };

            existing.count += 1;
            existing.amount += amount;

            if (invoice?.purchaseOrder?.poNumber) {
                existing.poNumbers.add(invoice.purchaseOrder.poNumber);
            }

            supplierMap.set(supplierName, existing);
        });

        const supplierWise = Array.from(supplierMap.values())
            .map((entry) => ({
                name: entry.name,
                count: entry.count,
                amount: entry.amount,
                poSummary: Array.from(entry.poNumbers).slice(0, 3).join(', '),
                poCount: entry.poNumbers.size,
            }))
            .sort((left, right) => right.count - left.count || right.amount - left.amount)
            .slice(0, 6);

        return {
            monthly: monthlySeed,
            supplierWise,
            totalAmount: filteredInvoices.reduce((sum, invoice) => sum + getInvoiceAmount(invoice), 0),
            totalCount: filteredInvoices.length,
        };
    }, [filteredInvoices, getInvoiceAmount]);

    useEffect(() => {
        setPage(1);
    }, [searchTerm, selectedItemId, sortBy, sortOrder]);


    const handleDeleteInvoice = (invoiceId) => {
        const invoice = invoices.find((inv) => inv.id === invoiceId);
        setInvoiceToDelete(invoice || { id: invoiceId });
        setDeleteInvoiceDialogOpen(true);
    };

    const handleConfirmDeleteInvoice = async () => {
        if (!invoiceToDelete) return;
        try {
            await procurementAPI.deleteInvoice(invoiceToDelete.id);
            setInvoices((prevInvoices) =>
                prevInvoices.filter((inv) => inv.id !== invoiceToDelete.id)
            );
        } catch (err) {
            setError(err.message || 'Failed to delete invoice');
        } finally {
            setDeleteInvoiceDialogOpen(false);
            setInvoiceToDelete(null);
        }
    };

    const handleCancelDeleteInvoice = () => {
        setDeleteInvoiceDialogOpen(false);
        setInvoiceToDelete(null);
    };

    const getPaymentStatusColor = (status) => {
        switch (status?.toLowerCase()) {
            case 'completed': return 'success.main';
            case 'pending': return 'warning.main';
            case 'processing': return 'info.main';
            case 'failed':
            case 'cancelled': return 'error.main';
            default: return 'text.secondary';
        }
    };

    const getStatusColor = (status) => {
        const colors = {
            completed: 'success',
            pending: 'warning',
            processing: 'info',
            failed: 'error',
            refunded: 'secondary',
            cancelled: 'default'
        };
        return colors[status] || 'default';
    };

    const handleViewInvoice = (invoice) => {
        setSupplierLogoError(false);
        setSelectedInvoice(invoice);
        setViewDialogOpen(true);
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) return 'N/A';

        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();

        return `${day}-${month}-${year}`;
    };

    const formatFileSize = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    };

    const parseInvoiceDescription = (description) => {
        try {
            if (typeof description === 'string') {
                return JSON.parse(description);
            }
            return description;
        } catch {
            return {};
        }
    };

    const handleItemChange = (event) => {
        setSelectedItemId(event.target.value);
    };

    const getDynamicFieldValue = (item, keys = []) => {
        // ✅ Parse dynamicFields if it's a string
        let fields = item?.dynamicFields || {};
        if (typeof fields === 'string') {
            try { fields = JSON.parse(fields); } catch { fields = {}; }
        }

        const normalized = Object.entries(fields).reduce((acc, [k, v]) => {
            acc[String(k).trim().toLowerCase()] = v; // ✅ trim() handles "Total Amount " trailing space
            return acc;
        }, {});

        for (const key of keys) {
            const value = normalized[String(key).trim().toLowerCase()];
            if (value !== undefined && value !== null && value !== '') return value;
        }
        return undefined;
    };

    const getDynamicNumber = (item, keys = [], fallback = 0) => {
        const raw = getDynamicFieldValue(item, keys);
        const num = Number(raw);
        return Number.isFinite(num) ? num : fallback;
    };

    const getItemAmount = (item) => getDynamicNumber(item, ['Amount', 'amount', 'taxableAmount', 'lineAmount']);
    const getItemIGST = (item) => getDynamicNumber(item, ['IGST', 'igst', 'igstAmount']);
    const getItemCGST = (item) => getDynamicNumber(item, ['CGST', 'cgst', 'cgstAmount']);
    const getItemSGST = (item) => getDynamicNumber(item, ['SGST', 'sgst', 'sgstAmount']);
    const getItemTotal = (item) => {
        const dynamicTotal = getDynamicNumber(item, [
            'Total Amount', 'Total Amount ', 'total amount', // ✅ covers trailing space variant
            'Total', 'total', 'totalAmount', 'netAmount'
        ]);
        return dynamicTotal || Number(item.totalAmount || 0);
    };

    const hasIGST = items.some(item => getDynamicFieldValue(item, ['IGST', 'igst', 'igstAmount']) !== undefined);
    const hasCGST = items.some(item => getDynamicFieldValue(item, ['CGST', 'cgst', 'cgstAmount']) !== undefined);
    const hasSGST = items.some(item => getDynamicFieldValue(item, ['SGST', 'sgst', 'sgstAmount']) !== undefined);

    const formatCurrency = v =>
        `₹${Number(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2
        })}`;

    const totals = items.reduce(
        (acc, item) => {
            acc.amount += getItemAmount(item);
            acc.discount += getDynamicNumber(item, ['discountAmount', 'discount']) || 0;
            acc.extra += getDynamicNumber(item, ['extraChargeAmount', 'extra']) || 0;

            acc.cgst += getItemCGST(item);
            acc.sgst += getItemSGST(item);
            acc.igst += getItemIGST(item);

            acc.discountAmount += item.discountAmount || 0;
            acc.extraChargeAmount += item.extraChargeAmount || 0;

            acc.taxDiscount += item.dynamicFields?.taxDiscountAmount || 0;
            acc.taxExtra += item.dynamicFields?.taxExtraChargeAmount || 0;

            acc.net += getItemTotal(item);

            return acc;
        },
        {
            amount: 0,
            discount: 0,
            extra: 0,
            cgst: 0,
            sgst: 0,
            igst: 0,
            discountAmount: 0,
            extraChargeAmount: 0,
            taxDiscount: 0,
            taxExtra: 0,
            net: 0
        }
    );

    const summaryRows = [
        ["Amount", totals.amount],
        ["Discount", totals.discount],
        ["Extra Charges", totals.extra],
        ["CGST", totals.cgst],
        ["SGST", totals.sgst],
        ["IGST", totals.igst],
        ["Discount in Tax", totals.taxDiscount],
        ["Discount without Tax", totals.discountAmount],
        ["Extra Charges with Tax", totals.taxExtra],
        ["Extra Charges without Tax", totals.extraChargeAmount]
    ];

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

    const handleDownloadInvoice = async (invoice) => {

        const hasPO = !!invoice.poId;
        const items = invoice.purchaseOrder?.items || [];
        const supplier = invoice.supplier || {};
        const supplierDisplayName = supplier.name || invoice.supplierName || "Supplier Name";

        const tableRows = items.map((item) => [
            item.itemDescription,
            item.quantity,
            `Rs. ${item.unitPrice}`,
            `Rs. ${getItemAmount(item)}`,
            `${item.gstRate}%`,
            getItemIGST(item) || "",
            getItemCGST(item) || "",
            getItemSGST(item) || "",
            `Rs. ${getItemTotal(item)}`,
        ]);

        const totals = items.reduce(
            (acc, item) => {
                acc.amount += getItemAmount(item);
                acc.discount += item.discountAmount || 0;
                acc.extra += item.extraChargeAmount || 0;

                acc.cgst += getItemCGST(item);
                acc.sgst += getItemSGST(item);
                acc.igst += getItemIGST(item);

                acc.taxDiscount += item.taxDiscountAmount || 0;
                acc.taxExtra += item.taxExtraChargeAmount || 0;

                acc.net += getItemTotal(item);

                return acc;
            },
            {
                amount: 0,
                discount: 0,
                extra: 0,
                cgst: 0,
                sgst: 0,
                igst: 0,
                taxDiscount: 0,
                taxExtra: 0,
                net: 0
            }
        );

        const summaryRows = [
            ["Amount", totals.amount],
            ["Discount", totals.discount],
            ["Extra Charges", totals.extra],
            ["CGST", totals.cgst],
            ["SGST", totals.sgst],
            ["IGST", totals.igst],
            ["Tax Discount", totals.taxDiscount],
            ["Tax Extra Charges", totals.taxExtra]
        ];

        const formatCurrency = (v) =>
            `Rs. ${Number(v || 0).toLocaleString("en-IN", {
                minimumFractionDigits: 2
            })}`;

        const doc = new jsPDF("p", "mm", "a4");
        const pageWidth = doc.internal.pageSize.getWidth();

        const margin = 20;
        let y = 20;

        // =========================
        // SUPPLIER HEADER
        // =========================

        doc.setFontSize(14);
        doc.setFont(undefined, "bold");
        doc.text(supplierDisplayName, margin, y);

        doc.setFontSize(10);
        doc.setFont(undefined, "normal");

        if (hasPO) {
            y += 6;
            doc.text(`${supplier.address || ""}`, margin, y);

            y += 5;
            doc.text(`${supplier.city || ""}, ${supplier.state || ""}`, margin, y);

            y += 5;
            doc.text(`GST: ${supplier.gstNumber || "N/A"}`, margin, y);

            y += 5;
            doc.text(`PAN: ${supplier.panNumber || "N/A"}`, margin, y);

            // Supplier Logo
            if (supplier.profile_image) {

                const logoBase64 = await getImageBase64(
                    `${API_BASE}/${supplier.profile_image}`
                );

                doc.addImage(
                    logoBase64,
                    "PNG",
                    pageWidth - 50,
                    15,
                    30,
                    30
                );
            }
        } else {
            y += 6;
            doc.text("No PO — Manual Invoice Entry", margin, y);
        }

        y += 15;

        doc.setDrawColor(200);
        doc.line(margin, y, pageWidth - margin, y);

        y += 10;

        // =========================
        // INVOICE DETAILS
        // =========================

        doc.setFontSize(16);
        doc.setFont(undefined, "bold");
        doc.text("Invoice Details", margin, y);

        y += 10;

        doc.setFontSize(10);

        const leftX = margin;
        const rightX = pageWidth / 2 + 10;

        // LEFT COLUMN
        doc.setFont(undefined, "bold");
        doc.text("Invoice Number", leftX, y);

        doc.setFont(undefined, "normal");
        doc.text(invoice.invoiceNumber || "N/A", leftX, y + 5);

        y += 12;

        doc.setFont(undefined, "bold");
        doc.text("Invoice Date", leftX, y);

        doc.setFont(undefined, "normal");
        doc.text(
            invoice.invoiceDate
                ? new Date(invoice.invoiceDate).toLocaleDateString()
                : "N/A",
            leftX,
            y + 5
        );

        y += 12;

        doc.setFont(undefined, "bold");
        doc.text("PO Number", leftX, y);

        doc.setFont(undefined, "normal");
        doc.text(hasPO ? (invoice.purchaseOrder?.poNumber || "N/A") : "Has no PO", leftX, y + 5);

        y += 12;

        doc.setFont(undefined, "bold");
        doc.text("Supplier Name", leftX, y);

        doc.setFont(undefined, "normal");
        doc.text(supplierDisplayName, leftX, y + 5);

        y += 12;

        doc.setFont(undefined, "bold");
        doc.text("Description", leftX, y);

        doc.setFont(undefined, "normal");
        doc.text(invoice.invoiceDescription || "N/A", leftX, y + 5);

        // RIGHT COLUMN

        let rightY = y - 48;

        doc.setFont(undefined, "bold");
        doc.text("Invoice Status", rightX, rightY);

        doc.setFont(undefined, "normal");
        doc.text(invoice.status || "N/A", rightX, rightY + 5);

        rightY += 12;

        doc.setFont(undefined, "bold");
        doc.text("Invoice Amount", rightX, rightY);

        doc.setFont(undefined, "normal");
        doc.text(
            !hasPO
                ? (invoice.invoiceAmount ? `Rs. ${invoice.invoiceAmount}` : "N/A")
                : (invoice.payments?.[0]?.amount ? `Rs. ${invoice.payments[0].amount}` : "N/A"),
            rightX,
            rightY + 5
        );

        rightY += 12;

        doc.setFont(undefined, "bold");
        doc.text("Payment Status", rightX, rightY);

        doc.setFont(undefined, "normal");
        doc.text(
            (invoice.payments?.[0]?.paymentStatus || "PENDING").toUpperCase(),
            rightX,
            rightY + 5
        );

        y += 20;

        // =========================
        // ITEMS TABLE (only when a PO is linked)
        // =========================

        if (hasPO) {
            const tableColumns = [
                "Item",
                "Qty",
                "Unit Price",
                "Amount",
                "GST",
                "IGST",
                "CGST",
                "SGST",
                "Total",
            ];

            autoTable(doc, {
                startY: y,
                head: [tableColumns],
                body: tableRows,
                theme: "grid",
                styles: {
                    fontSize: 9
                }
            });

            y = doc.lastAutoTable.finalY + 10;

            // =========================
            // SUMMARY
            // =========================

            summaryRows.forEach((row) => {

                if (row[1] > 0) {

                    doc.text(row[0], pageWidth - 70, y);

                    doc.text(
                        formatCurrency(row[1]),
                        pageWidth - 20,
                        y,
                        { align: "right" }
                    );

                    y += 6;
                }

            });

            doc.setFont(undefined, "bold");

            doc.text("Net Amount", pageWidth - 70, y + 4);

            doc.text(
                formatCurrency(totals.net),
                pageWidth - 20,
                y + 4,
                { align: "right" }
            );

            y += 14;
        } else {
            // No PO — just show the invoice amount as the final total
            doc.setDrawColor(200);
            doc.line(margin, y, pageWidth - margin, y);
            y += 10;

            doc.setFont(undefined, "bold");
            doc.text("Invoice Amount", pageWidth - 70, y);

            doc.text(
                formatCurrency(invoice.invoiceAmount || 0),
                pageWidth - 20,
                y,
                { align: "right" }
            );

            y += 14;
        }

        // =========================
        // FOOTER
        // =========================

        const pageHeight = doc.internal.pageSize.getHeight();

        doc.setFontSize(8);
        doc.setTextColor(150);

        doc.text(
            "Generated by Ninja Media Inventory System",
            pageWidth / 2,
            pageHeight - 10,
            { align: "center" }
        );

        doc.save(`Invoice_${invoice.invoiceNumber}.pdf`);
    };

    const AnalyticsTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;

        return (
            <Box sx={{ bgcolor: '#0F172A', color: 'white', px: 1.5, py: 1.25, borderRadius: '12px', boxShadow: '0 12px 30px rgba(15,23,42,0.24)' }}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#CBD5E1', mb: 0.5 }}>{label}</Typography>
                {payload.map((entry) => (
                    <Typography key={entry.dataKey} sx={{ fontSize: '0.85rem', fontWeight: 700 }}>
                        {entry.name}: {entry.dataKey === 'amount' ? `₹${Number(entry.value || 0).toLocaleString('en-IN')}` : entry.value}
                    </Typography>
                ))}
            </Box>
        );
    };

    const SupplierTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;

        const row = payload[0]?.payload;
        return (
            <Box sx={{ bgcolor: '#0F172A', color: 'white', px: 1.5, py: 1.25, borderRadius: '12px', maxWidth: 260, boxShadow: '0 12px 30px rgba(15,23,42,0.24)' }}>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 800, mb: 0.5 }}>{label}</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700 }}>Invoices: {row?.count || 0}</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700 }}>Amount: ₹{Number(row?.amount || 0).toLocaleString('en-IN')}</Typography>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#CBD5E1', mt: 0.5 }}>
                    PO: {row?.poSummary || 'N/A'}
                </Typography>
            </Box>
        );
    };


    return (
        <>
            <Box sx={{ pb: 4, px: 4, pt: 3 }}>
                {/* Header */}
                <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <img
                        src="/assets/Invoice-rafiki.svg"
                        alt="Invoice"
                        style={{
                            objectFit: 'contain',
                            width: isUltraCompact ? '100px' : isIphoneCompact ? '70px' : '150px',
                            height: isUltraCompact ? '100px' : isIphoneCompact ? '70px' : '150px'
                        }}
                    />
                    <Box>
                        <Typography variant="h4" sx={{
                            fontWeight: 800,
                            color: '#1A335E',
                            mb: 0.5,
                            textTransform: 'uppercase',
                            letterSpacing: '0.02em',
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            fontSize: isUltraCompact ? '25px' : isIphoneCompact ? '22px' : '30px',
                        }}>
                            View Invoice
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#64748B', fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            Manage and view all uploaded invoices
                        </Typography>
                    </Box>
                </Box>

                <div className="bg-white p-6 mb-6 rounded-[24px] border border-[#E2E8F0] shadow-sm">
                    <Grid container spacing={3} alignItems="center">
                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                variant="outlined"
                                placeholder="Search by INV No, PO No, or Item"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        borderRadius: '12px',
                                        bgcolor: '#F8FAFC',
                                        '& fieldset': { borderColor: '#E2E8F0' },
                                        '&:hover fieldset': { borderColor: '#CBD5E1' },
                                        '&.Mui-focused fieldset': { borderColor: '#0085db' },
                                    }
                                }}
                                InputProps={{
                                    startAdornment: (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[#64748B] mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                    ),
                                }}
                            />
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <div className="relative" ref={dropdownRef}>
                                <button
                                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                    className="w-full flex items-center justify-between px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm font-semibold text-[#1A335E] hover:border-[#CBD5E1] transition-all"
                                >
                                    <span className="truncate">
                                        {selectedItemId ? poItems.find(i => i.id === Number(selectedItemId))?.itemDescription || "Item Selected" : "Filter by Item"}
                                    </span>
                                    <svg xmlns="http://www.w3.org/2000/svg" className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>

                                {isDropdownOpen && (
                                    <div className="absolute top-[calc(100%+4px)] left-0 right-0 bg-white border border-[#E2E8F0] rounded-xl shadow-xl z-[100] max-h-[300px] overflow-y-auto">
                                        <div className="py-2">
                                            <button
                                                onClick={() => {
                                                    setSelectedItemId("");
                                                    setIsDropdownOpen(false);
                                                }}
                                                className="w-full text-left px-4 py-2 text-sm font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0085db] transition-colors"
                                            >
                                                All Items
                                            </button>
                                            {poItems.map((item) => (
                                                <button
                                                    key={item.id}
                                                    onClick={() => {
                                                        setSelectedItemId(item.id.toString());
                                                        setIsDropdownOpen(false);
                                                    }}
                                                    className={`w-full text-left px-4 py-3 text-sm font-semibold transition-colors
                                                        ${selectedItemId === item.id.toString()
                                                            ? 'bg-[#E0F2FE] text-[#0085db]'
                                                            : 'text-[#1A335E] hover:bg-[#F8FAFC] hover:text-[#0085db]'
                                                        }`}
                                                >
                                                    <div className="flex flex-col">
                                                        <span>{item.itemDescription}</span>
                                                        <span className="text-[10px] text-[#64748B] font-normal uppercase tracking-tight mt-0.5">
                                                            PO #{item.purchaseOrder?.poNumber || 'N/A'}
                                                        </span>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Grid>
                        <Grid item xs={12} md={2}>
                            <Button
                                fullWidth
                                variant="outlined"
                                onClick={handleSortMenuOpen}
                                startIcon={<SortIcon fontSize="small" />}
                                sx={{
                                    height: '48px',
                                    borderColor: '#E2E8F0',
                                    color: '#1A335E',
                                    bgcolor: '#F8FAFC',
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    borderRadius: '12px',
                                    '&:hover': { borderColor: '#CBD5E1' }
                                }}
                            >
                                Sort
                            </Button>

                            <Menu anchorEl={sortAnchorEl} open={Boolean(sortAnchorEl)} onClose={handleSortMenuClose}>
                                <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
                                    Sort By
                                </Typography>
                                {[
                                    { key: 'date', label: 'Invoice Date' },
                                    { key: 'amount', label: 'Amount' },
                                    { key: 'invoiceNumber', label: 'Invoice Number' },
                                    { key: 'supplier', label: 'Supplier' },
                                    { key: 'status', label: 'Status' },
                                ].map((opt) => (
                                    <MenuItem key={opt.key} onClick={() => handleSortSelect(opt.key)}>
                                        {sortBy === opt.key ? '✓ ' : ''}{opt.label}
                                    </MenuItem>
                                ))}
                                <Divider />
                                {[
                                    { key: 'asc', label: 'Ascending' },
                                    { key: 'desc', label: 'Descending' },
                                ].map((opt) => (
                                    <MenuItem key={opt.key} onClick={() => handleOrderSelect(opt.key)}>
                                        {sortOrder === opt.key ? '✓ ' : ''}{opt.label}
                                    </MenuItem>
                                ))}
                            </Menu>
                        </Grid>
                    </Grid>
                </div>
                {/* Invoices Table */}
                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #F0F5FF', borderRadius: '16px', overflow: 'hidden' }}>
                    <Table sx={{ minWidth: { lg: 800 } }}>  {/* ← lg only */}
                        <TableHead sx={{
                            background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                            '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important', py: 2 }
                        }}>
                            <TableRow>
                                <TableCell sx={{ width: { xs: '30px', md: '50px' } }}>#</TableCell>
                                <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Inv Number</TableCell>

                                {/* Supplier — tablet+ */}
                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>Supplier</TableCell>

                                {/* PO Number — tablet+ */}
                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>PO Number</TableCell>

                                <TableCell sx={{
                                    fontWeight: 800,
                                    display: isIphoneCompact ? 'none' : 'table-cell'
                                }}>
                                    Payment Amount
                                </TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Status</TableCell>

                                {/* Actions — desktop only */}
                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }} align="right">Actions</TableCell>

                                {/* Expand toggle — mobile & tablet */}
                                <TableCell sx={{ display: { xs: 'table-cell', lg: 'none' }, width: '40px' }} />
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {filteredInvoices.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                                        <Typography variant="body1" color="text.secondary" fontWeight={500}>No invoices found</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedInvoices.map((invoice, index) => {
                                    const isExpanded = expandedId === invoice.id;
                                    return (
                                        <React.Fragment key={invoice.id}>
                                            <TableRow hover sx={{ '&:hover': { backgroundColor: '#F9FBFF' } }}>

                                                {/* # — always */}
                                                <TableCell sx={{ fontSize: '0.75rem' }}>{(page - 1) * itemsPerPage + index + 1}</TableCell>

                                                {/* Inv Number — always */}
                                                <TableCell sx={{ fontWeight: 600, color: '#1e40af', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                    {invoice.invoiceNumber}
                                                </TableCell>

                                                {/* Supplier — tablet+ */}
                                                <TableCell>
                                                    <Typography variant="body2" sx={{ color: '#444' }}>
                                                        {invoice?.supplier?.name || invoice?.supplierName || invoice?.description?.supplierName || 'N/A'}
                                                    </Typography>
                                                </TableCell>

                                                {/* PO Number — tablet+ */}
                                                <TableCell>
                                                    {invoice.poId ? (
                                                        <Typography variant="body2" sx={{ color: '#444' }}>
                                                            {invoice.purchaseOrder?.poNumber || 'N/A'}
                                                        </Typography>
                                                    ) : (
                                                        <Chip
                                                            label="No PO Bill"
                                                            size="small"
                                                            sx={{ borderRadius: '6px', fontWeight: 600, fontSize: '0.7rem', bgcolor: '#FEF3C7', color: '#92400E' }}
                                                        />
                                                    )}
                                                </TableCell>

                                                {/* Payment Amount — always */}
                                                <TableCell>
                                                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#1A335E' }}>
                                                        {!invoice.poId
                                                            ? (invoice.invoiceAmount ? `Rs. ${invoice.invoiceAmount}` : 'N/A')
                                                            : (invoice.payments?.[0]?.amount ? `Rs. ${invoice.payments[0].amount}` : 'N/A')}
                                                    </Typography>
                                                </TableCell>

                                                {/* Status — always */}
                                                <TableCell>
                                                    <Chip
                                                        label={invoice.payments?.[0]?.paymentStatus || "PENDING"}
                                                        color={getStatusColor(invoice.payments?.[0]?.paymentStatus)}
                                                        size="small"
                                                        sx={{ borderRadius: '6px', fontWeight: 600, fontSize: '0.65rem' }}
                                                    />
                                                </TableCell>

                                                {/* Actions — desktop only */}
                                                <TableCell align="right" sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                        <Tooltip title="View Details">
                                                            <IconButton size="small" onClick={() => handleViewInvoice(invoice)}>
                                                                <ViewIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                        <Tooltip title="Download">
                                                            <IconButton size="small" onClick={() => handleDownloadInvoice(invoice)}>
                                                                <DownloadIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                        <Tooltip title="Delete">
                                                            <IconButton size="small" color="error" onClick={() => handleDeleteInvoice(invoice.id)}>
                                                                <DeleteIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </Box>
                                                </TableCell>

                                                {/* Expand toggle — mobile & tablet */}
                                                <TableCell align="center" sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 1 }}>
                                                    <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : invoice.id)}>
                                                        {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                                    </IconButton>
                                                </TableCell>

                                            </TableRow>

                                            {/* Expanded row — mobile & tablet */}
                                            <TableRow>
                                                <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={8}>
                                                    <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                        <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: { xs: 'block', lg: 'none' } }}>
                                                            <Grid container spacing={2}>
                                                                {isIphoneCompact && (
                                                                    <Grid item xs={6}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Payment Amount</Typography>
                                                                        <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#10b981' }}>
                                                                            {invoice.payments?.[0]?.amount || 'N/A'}
                                                                        </Typography>
                                                                    </Grid>
                                                                )}

                                                                {/* Supplier — mobile only (tablet shows in main row) */}
                                                                <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Supplier</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{invoice.supplier?.name || 'N/A'}</Typography>
                                                                </Grid>

                                                                {/* PO Number — mobile only (tablet shows in main row) */}
                                                                <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>PO Number</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{invoice.purchaseOrder?.poNumber || 'N/A'}</Typography>
                                                                </Grid>

                                                                {/* Actions — both mobile & tablet */}
                                                                <Grid item xs={12}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                                    <Stack direction="row" spacing={1}>
                                                                        <Button size="small" variant="contained" onClick={() => handleViewInvoice(invoice)} startIcon={<ViewIcon fontSize="small" />}>Details</Button>
                                                                        <Button size="small" variant="outlined" startIcon={<DownloadIcon fontSize="small" />} onClick={() => handleDownloadInvoice(invoice)}>PDF</Button>
                                                                        <Button size="small" variant="outlined" color="error" startIcon={<DeleteIcon fontSize="small" />} onClick={() => handleDeleteInvoice(invoice.id)}>Delete</Button>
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
                    border: '1px solid #F0F5FF',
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
                            sx={{ borderRadius: '8px', minWidth: '70px', fontWeight: 600, bgcolor: '#F8FAFC' }}
                        >
                            {[5, 10, 50, 100].map(val => <MenuItem key={val} value={val}>{val}</MenuItem>)}
                        </Select>
                    </Box>
                    <Pagination
                        count={Math.ceil(sortedInvoices.length / itemsPerPage)}
                        page={page}
                        onChange={(e, v) => setPage(v)}
                        color="primary"
                        shape="rounded"
                        sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                    />
                </Box>

                <Grid container spacing={3} sx={{ mt: 0.5, mb: 3 }}>
                    <Grid item xs={12} md={6}>
                        <Paper
                            elevation={0}
                            sx={{
                                border: '1px solid #E2E8F0',
                                borderRadius: '20px',
                                p: 3,
                                boxShadow: '0 10px 30px rgba(15,23,42,0.05)',
                                height: '100%'
                            }}
                        >
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, mb: 2.5 }}>
                                <Box>
                                    <Typography sx={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                        Month Wise Invoices
                                    </Typography>
                                    <Typography sx={{ fontSize: '1.6rem', color: '#0F172A', fontWeight: 800, mt: 0.5 }}>
                                        {invoiceAnalytics.totalCount}
                                    </Typography>
                                </Box>
                                <Chip
                                    label={`₹${invoiceAnalytics.totalAmount.toLocaleString('en-IN')}`}
                                    sx={{ bgcolor: '#DBEAFE', color: '#1D4ED8', fontWeight: 800 }}
                                />
                            </Box>

                            <Box sx={{ height: 290 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={invoiceAnalytics.monthly} margin={{ top: 10, right: 0, left: -22, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                                        <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                                        <YAxis
                                            tickFormatter={(value) => `₹${Number(value || 0) >= 1000 ? `${Math.round(Number(value) / 1000)}k` : Number(value || 0)}`}
                                            tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 700 }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <ReTooltip content={<AnalyticsTooltip />} />
                                        <Bar dataKey="amount" name="Amount" fill="#1E96FF" radius={[10, 10, 0, 0]} maxBarSize={26} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </Box>
                        </Paper>
                    </Grid>

                    <Grid item xs={12} md={6}>
                        <Paper
                            elevation={0}
                            sx={{
                                border: '1px solid #E2E8F0',
                                borderRadius: '20px',
                                p: 3,
                                boxShadow: '0 10px 30px rgba(15,23,42,0.05)',
                                height: '100%'
                            }}
                        >
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, mb: 2.5 }}>
                                <Box>
                                    <Typography sx={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                        Supplier Wise Invoices
                                    </Typography>
                                    <Typography sx={{ fontSize: '1.6rem', color: '#0F172A', fontWeight: 800, mt: 0.5 }}>
                                        {invoiceAnalytics.supplierWise.length}
                                    </Typography>
                                </Box>
                                <Chip
                                    label="Includes PO"
                                    sx={{ bgcolor: '#ECFDF5', color: '#047857', fontWeight: 800 }}
                                />
                            </Box>

                            {invoiceAnalytics.supplierWise.length === 0 ? (
                                <Box sx={{ height: 290, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Typography sx={{ color: '#94A3B8', fontWeight: 700 }}>No invoice analytics available.</Typography>
                                </Box>
                            ) : (
                                <>
                                    <Box sx={{ height: 220 }}>
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <ReTooltip content={<SupplierTooltip />} />
                                                <Pie
                                                    data={invoiceAnalytics.supplierWise}
                                                    dataKey="count"
                                                    nameKey="name"
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={55}
                                                    outerRadius={90}
                                                    paddingAngle={2}
                                                >
                                                    {invoiceAnalytics.supplierWise.map((entry, index) => (
                                                        <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                                    ))}
                                                </Pie>
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </Box>

                                    <Box sx={{ mt: 2, display: 'grid', gap: 1.2 }}>
                                        {invoiceAnalytics.supplierWise.slice(0, 4).map((entry, index) => (
                                            <Box key={entry.name} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25, p: 1.25, bgcolor: '#F8FAFC', borderRadius: '12px' }}>
                                                <Box sx={{ width: 10, height: 10, mt: 0.75, borderRadius: '999px', bgcolor: CHART_COLORS[index % CHART_COLORS.length], flexShrink: 0 }} />
                                                <Box sx={{ minWidth: 0 }}>
                                                    <Typography sx={{ fontSize: '0.86rem', fontWeight: 800, color: '#0F172A' }}>
                                                        {entry.name} • {entry.count} invoice{entry.count > 1 ? 's' : ''}
                                                    </Typography>
                                                    <Typography sx={{ fontSize: '0.76rem', color: '#64748B', fontWeight: 600 }}>
                                                        PO: {entry.poSummary || 'N/A'}{entry.poCount > 3 ? ` +${entry.poCount - 3} more` : ''}
                                                    </Typography>
                                                </Box>
                                            </Box>
                                        ))}
                                    </Box>
                                </>
                            )}
                        </Paper>
                    </Grid>
                </Grid>

                {/* View Invoice Details Dialog */}
                <Dialog open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} maxWidth="md" fullWidth>

                    <DialogContent sx={{ pt: 3 }}>
                        {selectedInvoice && (
                            <Box sx={{ minHeight: '100vh' }}>

                                <Paper
                                    sx={{
                                        borderRadius: 3,
                                        position: 'relative',
                                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                        maxWidth: 900,
                                        width: '100%',
                                        mx: 'auto'
                                    }}
                                >

                                    {/* Exit Button */}
                                    <IconButton
                                        onClick={() => setViewDialogOpen(false)}
                                        sx={{
                                            position: 'absolute',
                                            right: 16,
                                            top: 16,
                                            color: '#64748B',
                                            zIndex: 10,
                                            '&:hover': { color: '#1A335E', bgcolor: '#F1F5F9' }
                                        }}
                                    >
                                        <CloseIcon />
                                    </IconButton>

                                    {/* Logo */}
                                    {selectedInvoice.supplier?.profile_image && !supplierLogoError ? (
                                        <Box
                                            component="img"
                                            src={`${API_BASE}/${selectedInvoice.supplier?.profile_image}`}
                                            alt="Logo"
                                            onError={() => setSupplierLogoError(true)}
                                            sx={{
                                                position: "absolute",
                                                top: 24,
                                                right: 24,
                                                height: 60,
                                                width: 60,
                                                objectFit: 'contain'
                                            }}
                                        />
                                    ) : (
                                        <Avatar
                                            sx={{
                                                position: 'absolute',
                                                top: 24,
                                                right: 24,
                                                width: 60,
                                                height: 60,
                                                bgcolor: '#DBEAFE',
                                                color: '#1D4ED8',
                                                fontWeight: 800,
                                                fontSize: '1.5rem'
                                            }}
                                        >
                                            {(selectedInvoice.supplier?.name || 'S').trim().charAt(0).toUpperCase()}
                                        </Avatar>
                                    )}

                                    <Typography
                                        variant="h4"
                                        fontWeight="bold"
                                        gutterBottom
                                        sx={{ mb: 4 }}
                                    >
                                        Invoice Details
                                    </Typography>


                                    <Grid container spacing={4}>

                                        {/* LEFT SIDE */}
                                        <Grid item xs={12} md={6}>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    Invoice Number
                                                </Typography>
                                                <Typography variant="h6" color="primary">
                                                    {selectedInvoice.invoiceNumber}
                                                </Typography>
                                            </Box>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    Invoice Date
                                                </Typography>
                                                <Typography>
                                                    {formatDate(selectedInvoice.invoiceDate)}
                                                </Typography>
                                            </Box>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    PO Number
                                                </Typography>
                                                <Typography style={{ fontWeight: 600, color: '#1A335E', fontFamily: 'italic' }}>
                                                    {selectedInvoice.purchaseOrder?.poNumber || "Has no PO"}
                                                </Typography>
                                            </Box>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    Supplier Name
                                                </Typography>
                                                <Typography>
                                                    {selectedInvoice.supplier?.name || selectedInvoice.supplierName || "N/A"}
                                                </Typography>
                                            </Box>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    Invoice Description
                                                </Typography>
                                                <Typography>
                                                    {selectedInvoice.invoiceDescription || "N/A"}
                                                </Typography>
                                            </Box>

                                        </Grid>


                                        {/* RIGHT SIDE */}
                                        <Grid item xs={12} md={6}>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    Invoice Status
                                                </Typography>
                                                <Typography
                                                    fontWeight="bold"
                                                    color={selectedInvoice.status === "APPROVED" ? "success.main" : "warning.main"}
                                                >
                                                    {selectedInvoice.status}
                                                </Typography>
                                            </Box>
                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    {selectedInvoice.invoiceAmount ? `Invoice Amount:` : 'Payment Amount'}
                                                </Typography>
                                                <Typography
                                                    fontWeight="bold"
                                                >
                                                    {selectedInvoice.payments?.[0]?.amount || selectedInvoice.invoiceAmount || "N/A"}
                                                </Typography>
                                            </Box>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    Payment Status
                                                </Typography>
                                                <Typography
                                                    fontWeight="bold"
                                                    color={getPaymentStatusColor(selectedInvoice.payments?.[0]?.paymentStatus || "pending")}
                                                >
                                                    {(selectedInvoice.payments?.[0]?.paymentStatus || "pending").toUpperCase()}
                                                </Typography>
                                            </Box>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    Invoice File
                                                </Typography>

                                                <Box mb={1}>
                                                    {selectedInvoice.fileName ? (
                                                        <Button
                                                            variant="contained"
                                                            startIcon={<ViewIcon />}
                                                            onClick={() =>
                                                                window.open(
                                                                    `${API_BASE}/uploads/invoices/${selectedInvoice.fileName}`,
                                                                    "_blank"
                                                                )
                                                            }
                                                        >
                                                            View Attachment
                                                        </Button>
                                                    ) : (
                                                        <Typography>No File Available</Typography>
                                                    )}
                                                </Box>



                                            </Box>

                                        </Grid>

                                    </Grid>


                                    <Divider sx={{ my: 4 }} />


                                    {/* ITEMS TABLE */}
                                    {selectedInvoice.poId ? (
                                        <Box sx={{ bgcolor: '#F8FAFC', p: 2.5, borderRadius: '16px', mt: 2 }}>
                                            <Typography variant="overline" sx={{ color: '#64748B', fontWeight: 700, letterSpacing: '0.1em' }}>
                                                Purchase Order Items
                                            </Typography>

                                            <TableContainer component={Paper} sx={{ overflowX: { xs: 'hidden', md: 'auto' } }}>
                                                <Table size={isMobile ? 'small' : 'medium'}>
                                                    <TableHead>
                                                        <TableRow>
                                                            <TableCell><b>Item Name</b></TableCell>
                                                            <TableCell><b>Quantity</b></TableCell>
                                                            <TableCell><b>Unit Price</b></TableCell>
                                                            <TableCell><b>Amount</b></TableCell>
                                                            <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: 34 }} />
                                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}><b>GST</b></TableCell>
                                                            {hasIGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}><b>IGST</b></TableCell>}
                                                            {hasCGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}><b>CGST</b></TableCell>}
                                                            {hasSGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}><b>SGST</b></TableCell>}
                                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}><b>Total Amount</b></TableCell>
                                                        </TableRow>
                                                    </TableHead>

                                                    <TableBody>

                                                        {items.length > 0 ? (

                                                            items.map((item, index) => (
                                                                <React.Fragment key={item.id || index}>
                                                                    <TableRow>
                                                                        <TableCell>{item.itemDescription}</TableCell>
                                                                        <TableCell>{item.quantity}</TableCell>
                                                                        <TableCell>₹ {item.unitPrice}</TableCell>
                                                                        <TableCell>{formatCurrency(getDynamicNumber(item, ['Amount', 'amount']))}</TableCell>
                                                                        <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, px: 0.5 }}>
                                                                            <IconButton size="small" onClick={() => setExpandedPoModalIndex(expandedPoModalIndex === index ? null : index)}>
                                                                                {expandedPoModalIndex === index ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                                                                            </IconButton>
                                                                        </TableCell>
                                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{item.gstRate}%</TableCell>
                                                                        {hasIGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency((item))}</TableCell>}
                                                                        {hasCGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(getItemCGST(item))}</TableCell>}
                                                                        {hasSGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(getItemSGST(item))}</TableCell>}
                                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(getItemTotal(item))}</TableCell>
                                                                    </TableRow>
                                                                    <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                                        <TableCell colSpan={10} sx={{ py: 0 }}>
                                                                            <Collapse in={expandedPoModalIndex === index} timeout="auto" unmountOnExit>
                                                                                <Box sx={{ p: 1.25, mb: 1, border: '1px solid #e2e8f0', borderRadius: '8px', bgcolor: '#f8fafc' }}>
                                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>GST</Typography><Typography variant="caption">{item.gstRate}%</Typography></Box>
                                                                                    {hasIGST && <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>IGST</Typography><Typography variant="caption">{formatCurrency(getItemIGST(item))}</Typography></Box>}
                                                                                    {hasCGST && <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>CGST</Typography><Typography variant="caption">{formatCurrency(getItemCGST(item))}</Typography></Box>}
                                                                                    {hasSGST && <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>SGST</Typography><Typography variant="caption">{formatCurrency(getItemSGST(item))}</Typography></Box>}
                                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>Total Amount</Typography><Typography variant="caption" sx={{ fontWeight: 700 }}>{formatCurrency(getItemTotal(item))}</Typography></Box>
                                                                                </Box>
                                                                            </Collapse>
                                                                        </TableCell>
                                                                    </TableRow>
                                                                </React.Fragment>
                                                            ))

                                                        ) : (

                                                            <TableRow>
                                                                <TableCell colSpan={4} align="center">
                                                                    No items available
                                                                </TableCell>
                                                            </TableRow>

                                                        )}

                                                    </TableBody>

                                                </Table>

                                            </TableContainer>

                                            <Grid container spacing={2}>
                                                {/* LEFT SIDE */}
                                                <Grid item xs={12} md={6}>

                                                </Grid>

                                                {/* RIGHT SIDE (Summary Rows) */}
                                                <Grid item xs={12} md={6}>
                                                    <Box
                                                        sx={{
                                                            p: 1,
                                                            display: "flex",
                                                            flexDirection: "column",
                                                            width: "100%",
                                                        }}
                                                    >
                                                        {summaryRows.map(
                                                            (row, i) =>
                                                                row[1] > 0 && (
                                                                    <Grid
                                                                        key={i}
                                                                        container
                                                                        justifyContent="space-between"
                                                                        sx={{
                                                                            p: "5px 0",
                                                                        }}
                                                                    >
                                                                        <Typography fontSize="12px">{row[0]}</Typography>
                                                                        <Typography fontSize="12px">{formatCurrency(row[1])}</Typography>
                                                                    </Grid>
                                                                )
                                                        )}

                                                        {/* NET AMOUNT */}
                                                        <Grid container justifyContent="space-between" sx={{ p: "5px 0" }}>
                                                            <Typography fontWeight={700} fontSize="12px">
                                                                Net Amount
                                                            </Typography>
                                                            <Typography fontWeight={700} fontSize="12px">
                                                                {formatCurrency(totals.net)}
                                                            </Typography>
                                                        </Grid>
                                                    </Box>
                                                </Grid>
                                            </Grid>

                                            <Divider sx={{ my: 4 }} />
                                        </Box>
                                    ) : (
                                        <Box sx={{ bgcolor: '#FEF3C7', p: 2.5, borderRadius: '16px', mt: 2 }}>
                                            <Typography variant="overline" sx={{ color: '#92400E', fontWeight: 700, letterSpacing: '0.1em' }}>
                                                No PO — Manual Invoice
                                            </Typography>
                                            <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                                <Box>
                                                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>Invoice Amount</Typography>
                                                    <Typography variant="body1" sx={{ color: '#10b981', fontWeight: 800 }}>
                                                        {selectedInvoice.invoiceAmount
                                                            ? `Rs. ${Number(selectedInvoice.invoiceAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                                                            : 'N/A'}
                                                    </Typography>
                                                </Box>
                                                <Box>
                                                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>Invoice Description</Typography>
                                                    <Typography variant="body2" sx={{ color: '#1A335E' }}>
                                                        {selectedInvoice.invoiceDescription || 'N/A'}
                                                    </Typography>
                                                </Box>
                                            </Box>
                                        </Box>
                                    )}

                                </Paper>

                            </Box>
                        )}
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        <Button
                            onClick={() => selectedInvoice && handleDownloadInvoice(selectedInvoice)}
                            variant="contained"
                            startIcon={<DownloadIcon />}
                        >
                            Download
                        </Button>
                        <Button onClick={() => setViewDialogOpen(false)}>Close</Button>
                    </DialogActions>
                </Dialog>

                <Dialog
                    open={deleteInvoiceDialogOpen}
                    onClose={handleCancelDeleteInvoice}
                    maxWidth="xs"
                    fullWidth
                >
                    <DialogTitle sx={{ fontWeight: 700 }}>Delete Invoice</DialogTitle>
                    <DialogContent>
                        <Typography>
                            Delete invoice <strong>"{invoiceToDelete?.invoiceNumber || 'this invoice'}"</strong>? This action cannot be undone.
                        </Typography>
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        <Button onClick={handleCancelDeleteInvoice}>Cancel</Button>
                        <Button variant="contained" color="error" onClick={handleConfirmDeleteInvoice}>
                            Delete
                        </Button>
                    </DialogActions>
                </Dialog>

            </Box>
        </>
    )
}

export default InvoiceSupplier;
