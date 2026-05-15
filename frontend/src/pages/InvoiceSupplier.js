import React, { useEffect, useState, useCallback } from "react";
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
    useTheme
} from '@mui/material';
import {
    Download as DownloadIcon,
    Delete as DeleteIcon,
    Visibility as ViewIcon,
    Close as CloseIcon,
    CloudUpload as UploadIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api, { procurementAPI } from '../services/api';
import logo from '../assets/images/Ninja_media_logo.png';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useDispatch, useSelector } from 'react-redux';
import { fetchPoItems } from '../store/slices/invoiceSlice';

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
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedItemId, setSelectedItemId] = useState("");
    const [expandedId, setExpandedId] = useState(null);
    const items = selectedInvoice?.purchaseOrder?.items || [];
    const dispatch = useDispatch();
    const { poItems } = useSelector((state) => state.invoice);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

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

    const paginatedInvoices = filteredInvoices.slice((page - 1) * itemsPerPage, page * itemsPerPage);

    useEffect(() => {
        setPage(1);
    }, [searchTerm, selectedItemId]);


    const handleDeleteInvoice = async (invoiceId) => {
        if (window.confirm('Are you sure you want to delete this invoice?')) {
            try {
                await procurementAPI.deleteInvoice(invoiceId);
                setInvoices((prevInvoices) =>
                    prevInvoices.filter((inv) => inv.id !== invoiceId)
                );
            } catch (err) {
                setError(err.message || 'Failed to delete invoice');
            }
        }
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
        setSelectedInvoice(invoice);
        setViewDialogOpen(true);
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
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

        const items = invoice.purchaseOrder?.items || [];
        const supplier = invoice.supplier || {};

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
        doc.text(supplier.name || "Supplier Name", margin, y);

        doc.setFontSize(10);
        doc.setFont(undefined, "normal");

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
        doc.text(invoice.purchaseOrder?.poNumber || "N/A", leftX, y + 5);

        y += 12;

        doc.setFont(undefined, "bold");
        doc.text("Description", leftX, y);

        doc.setFont(undefined, "normal");
        doc.text(invoice.invoiceDescription || "N/A", leftX, y + 5);

        // RIGHT COLUMN

        let rightY = y - 36;

        doc.setFont(undefined, "bold");
        doc.text("Invoice Status", rightX, rightY);

        doc.setFont(undefined, "normal");
        doc.text(invoice.status || "N/A", rightX, rightY + 5);

        rightY += 12;

        doc.setFont(undefined, "bold");
        doc.text("Payment Amount", rightX, rightY);

        doc.setFont(undefined, "normal");
        doc.text(
            invoice.payments?.[0]?.amount
                ? `Rs. ${invoice.payments[0].amount}`
                : "N/A",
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
        // ITEMS TABLE
        // =========================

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


    return (
        <>
            <Box sx={{ pb: 4, px: 4, pt: 3 }}>
                {/* Header */}
                <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <img 
                        src="/assets/Invoice-rafiki.svg" 
                        alt="Invoice" 
                        style={{ width: '150px', height: '150px', objectFit: 'contain' }} 
                    />
                    <Box>
                        <Typography variant="h4" sx={{ 
                            fontWeight: 800, 
                            color: '#1A335E', 
                            mb: 0.5, 
                            textTransform: 'uppercase',
                            letterSpacing: '0.02em',
                            fontFamily: "'Plus Jakarta Sans', sans-serif"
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
                    </Grid>
                </div>
                {/* Invoices Table */}
                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #F0F5FF', borderRadius: '16px', overflow: 'hidden' }}>
                    <Table sx={{ minWidth: { xs: 300, md: 800 } }}>
                        <TableHead sx={{
                            background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                            '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important', py: 2 }
                        }}>
                            <TableRow>
                                <TableCell sx={{ width: { xs: '30px', md: '50px' } }}>#</TableCell>
                                <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Inv Number</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Supplier</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>PO Number</TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Payment Amount</TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Status</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }} align="right">Actions</TableCell>
                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: '40px' }}></TableCell>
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
                                                <TableCell sx={{ fontSize: '0.75rem' }}>{(page - 1) * itemsPerPage + index + 1}</TableCell>
                                                <TableCell sx={{ fontWeight: 600, color: '#1e40af', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{invoice.invoiceNumber}</TableCell>
                                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{invoice.supplier?.name || 'N/A'}</TableCell>
                                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{invoice.purchaseOrder?.poNumber || 'N/A'}</TableCell>
                                                <TableCell sx={{ fontWeight: 700, color: '#10b981', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                    {invoice.payments?.[0]?.amount || 'N/A'}
                                                </TableCell>
                                                <TableCell sx={{ fontWeight: 700, color: '#1e40af', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                    <Chip
                                                        label={invoice.payments?.[0]?.paymentStatus || "PENDING"}
                                                        color={getStatusColor(invoice.payments?.[0]?.paymentStatus)}
                                                        size="small"
                                                        sx={{ borderRadius: '6px', fontWeight: 600, fontSize: '0.65rem' }}
                                                    />
                                                </TableCell>
                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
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
                                                <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                                                    <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : invoice.id)}>
                                                        {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={8}>
                                                    <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                        <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: { xs: 'block', md: 'none' } }}>
                                                            <Grid container spacing={2}>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Supplier</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{invoice.supplier?.name || 'N/A'}</Typography>
                                                                </Grid>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>PO Number</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{invoice.purchaseOrder?.poNumber || 'N/A'}</Typography>
                                                                </Grid>
                                                                <Grid item xs={12}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Status</Typography>
                                                                    <Chip
                                                                        label={invoice.payments?.[0]?.paymentStatus || "PENDING"}
                                                                        color={getStatusColor(invoice.payments?.[0]?.paymentStatus)}
                                                                        size="small"
                                                                        sx={{ borderRadius: '6px', fontWeight: 600, fontSize: '0.65rem', ml: 1 }}
                                                                    />
                                                                </Grid>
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
                        count={Math.ceil(filteredInvoices.length / itemsPerPage)}
                        page={page}
                        onChange={(e, v) => setPage(v)}
                        color="primary"
                        shape="rounded"
                        sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                    />
                </Box>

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
                                    <Box
                                        component="img"
                                        src={`${API_BASE}/${selectedInvoice.supplier?.profile_image}`}
                                        alt="Logo"
                                        sx={{
                                            position: "absolute",
                                            top: 24,
                                            right: 24,
                                            height: 60,
                                        }}
                                    />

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
                                                    {new Date(selectedInvoice.invoiceDate).toLocaleDateString()}
                                                </Typography>
                                            </Box>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    PO Number
                                                </Typography>
                                                <Typography>
                                                    {selectedInvoice.purchaseOrder?.poNumber || "N/A"}
                                                </Typography>
                                            </Box>

                                            <Box mb={1}>
                                                <Typography variant="caption" color="text.secondary">
                                                    Supplier Name
                                                </Typography>
                                                <Typography>
                                                    {selectedInvoice.supplier?.name || "N/A"}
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
                                                    Payment Amount
                                                </Typography>
                                                <Typography
                                                    fontWeight="bold"
                                                >
                                                    {selectedInvoice.payments?.[0]?.amount || "N/A"}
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

                                    <Typography variant="h6" fontWeight="bold" sx={{ mb: 2 }}>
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
            </Box>
        </>
    )
}

export default InvoiceSupplier;
