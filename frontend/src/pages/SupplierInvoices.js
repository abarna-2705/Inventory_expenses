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
    Tooltip,
    TextField,
    Collapse,
    Grid,
    Button,
    IconButton,
    Pagination,
    Select,
    MenuItem
} from '@mui/material';
import { authAPI } from '../services/api';
import VisibilityIcon from "@mui/icons-material/Visibility";
import DownloadIcon from "@mui/icons-material/Download";
import { useNavigate } from 'react-router-dom';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useDispatch, useSelector } from "react-redux";
import { fetchPoItems } from '../store/slices/supplierProductsSlice';
import { Search as SearchIcon, ChevronDown, ChevronUp, ExternalLink, Download } from 'lucide-react';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';

const SupplierInvoices = () => {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedItemId, setSelectedItemId] = useState("");
    const [expandedId, setExpandedId] = useState(null);
    const [showItemDropdown, setShowItemDropdown] = useState(false);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const { poItems } = useSelector((state) => state.supplierProduct);
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const dropdownRef = useRef(null);

    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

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
        const fetchInvoices = async () => {
            try {
                setLoading(true);
                const response = await authAPI.getSupplierInvoices();
                if (response.data.success) {
                    setInvoices(response.data.data.invoices);
                } else {
                    setError(response.data.message || 'Failed to fetch invoices');
                }
            } catch (err) {
                console.error('Error fetching supplier invoices:', err);
                setError(err.response?.data?.message || 'Error connecting to server. Please try again later.');
            } finally {
                setLoading(false);
            }
        };
        fetchInvoices();
    }, []);

    useEffect(() => {
        dispatch(fetchPoItems());
    }, [dispatch]);

    const filteredInvoices = invoices.filter((invoice) => {
        const poNumber = invoice.purchaseOrder?.poNumber?.toLowerCase() || "";
        const invNumber = invoice.invoiceNumber?.toLowerCase() || "";
        const itemNames = invoice.purchaseOrder?.items?.map((i) => i.itemDescription.toLowerCase()).join(" ") || "";
        const searchMatch = poNumber.includes(searchTerm.toLowerCase()) || invNumber.includes(searchTerm.toLowerCase()) || itemNames.includes(searchTerm.toLowerCase());
        const itemMatch = !selectedItemId || invoice.purchaseOrder?.items?.some((item) => String(item.id) === String(selectedItemId));
        return searchMatch && itemMatch;
    });

    const paginatedInvoices = React.useMemo(() => {
        return filteredInvoices.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [filteredInvoices, page, itemsPerPage]);

    useEffect(() => {
        setPage(1);
    }, [searchTerm, selectedItemId]);

    const getStatusStyle = (status) => {
        switch (status) {
            case 'APPROVED': return { color: '#10B981', bgColor: '#10B98115' };
            case 'PENDING': return { color: '#F59E0B', bgColor: '#F59E0B15' };
            case 'PROCESSED': return { color: '#0085db', bgColor: '#0085db15' };
            default: return { color: '#6B7280', bgColor: '#6B728015' };
        }
    };

    const formatCurrency = v => `₹ ${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const handleDownloadInvoice = async (invoiceRow) => {
        if (!invoiceRow?.id) return;
        try {
            const response = await authAPI.getSupplierInvoiceDetails(invoiceRow.id);
            if (response.data.success) {
                await generateInvoicePDF(response.data.data);
            }
        } catch (error) {
            console.error("Error downloading invoice:", error);
            setSnackbar({ open: true, message: 'Failed to download invoice', severity: 'error' });
        }
    };

    const parseJSON = (json) => {
        if (!json) return {};
        if (typeof json === 'object') return json;
        try {
            return JSON.parse(json);
        } catch (e) {
            return {};
        }
    };

    const normalizeFields = (fields) => {
        const parsed = parseJSON(fields);
        if (Array.isArray(parsed)) return parsed[0] || {};
        return parsed;
    };

    const generateInvoicePDF = async (invoiceData) => {
        const doc = new jsPDF("p", "mm", "a4");

        // --- Helper: Format Currency ---
        const fmt = v => `Rs. ${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

        // --- Data Preparation ---
        const items = (invoiceData.purchaseOrder?.items || []).map(item => ({
            ...item,
            dynamicFields: normalizeFields(item.dynamicFields)
        }));

        const totals = items.reduce((acc, item) => {
            acc.amount += Number(item.dynamicFields?.Amount || 0);
            acc.cgst += Number(item.dynamicFields?.CGST || 0);
            acc.sgst += Number(item.dynamicFields?.SGST || 0);
            acc.igst += Number(item.dynamicFields?.IGST || 0);
            acc.net += Number(item.totalAmount || 0);
            return acc;
        }, { amount: 0, cgst: 0, sgst: 0, igst: 0, net: 0 });

        // Identify non-zero taxes for dynamic columns
        const hasCGST = items.some(it => Number(it.dynamicFields?.CGST || 0) > 0);
        const hasSGST = items.some(it => Number(it.dynamicFields?.SGST || 0) > 0);
        const hasIGST = items.some(it => Number(it.dynamicFields?.IGST || 0) > 0);

        // --- PDF Header ---
        doc.setFontSize(18); // Reduced font size
        doc.setTextColor(0, 133, 219); // #0085db
        doc.setFont("helvetica", "bold");
        const supplierName = invoiceData.supplier?.name || "OFFICIAL INVOICE";
        doc.text(supplierName.toUpperCase(), 10, 15);

        // Invoice Label
        doc.setFontSize(24);
        doc.setTextColor(26, 51, 94); // #1A335E
        doc.setFont("helvetica", "bold");
        doc.text("INVOICE", 195, 18, { align: "right" });

        doc.setDrawColor(200);
        doc.line(10, 22, 200, 22);

        // --- Metadata Section ---
        doc.setFontSize(9);
        doc.setTextColor(50);

        // Left Column: Invoice Details
        doc.setFont("helvetica", "bold");
        doc.text("Invoice Details:", 10, 30);
        doc.setFont("helvetica", "normal");
        doc.text(`Invoice No: ${invoiceData.invoiceNumber}`, 10, 35);
        doc.text(`Invoice Date: ${new Date(invoiceData.invoiceDate).toLocaleDateString()}`, 10, 40);
        doc.text(`PO Number: ${invoiceData.purchaseOrder?.poNumber || "N/A"}`, 10, 45);

        // New: Invoice Description & File
        doc.text(`Description: ${invoiceData.invoiceDescription || "N/A"}`, 10, 50);
        doc.setTextColor(41, 128, 185); // blue color
        doc.textWithLink(
            `File Attachment: ${invoiceData.fileName || "N/A"}`,
            10,
            55,
            { url: `${API_BASE}/${invoiceData.filePath}` } // opens in new tab
        );
        doc.setTextColor(0);

        // Right Column: Status & Payment
        doc.setFont("helvetica", "bold");
        doc.text("Status Information:", 120, 30);
        doc.setFont("helvetica", "normal");
        doc.text(`Invoice Status: ${invoiceData.status}`, 120, 35);
        doc.text(`Payment Status: ${(invoiceData.payments?.[0]?.paymentStatus || "PENDING").toUpperCase()}`, 120, 40);
        doc.text(`Payment Amount: ${fmt(invoiceData.payments?.[0]?.amount || 0)}`, 120, 45);

        // --- Items Table ---
        const tableHead = ['S.No', 'Item Description', 'Qty', 'Price', 'Amount'];
        tableHead.push('GST %', 'Total');
        if (hasCGST) tableHead.push('CGST');
        if (hasSGST) tableHead.push('SGST');
        if (hasIGST) tableHead.push('IGST');


        const tableData = items.map((item, idx) => {
            const row = [
                idx + 1,
                item.itemDescription || "N/A",
                item.quantity,
                fmt(item.unitPrice),
                fmt(item.dynamicFields?.Amount)
            ];
            row.push(`${item.gstRate}%`, fmt(item.totalAmount));
            if (hasCGST) row.push(fmt(item.dynamicFields?.CGST));
            if (hasSGST) row.push(fmt(item.dynamicFields?.SGST));
            if (hasIGST) row.push(fmt(item.dynamicFields?.IGST));

            return row;
        });

        autoTable(doc, {
            startY: 65,
            head: [tableHead],
            body: tableData,
            theme: 'striped',
            headStyles: { fillColor: [0, 133, 219], textColor: 255, fontStyle: 'bold' },
            styles: { fontSize: 8, font: 'helvetica', cellPadding: 2 },
            columnStyles: {
                0: { cellWidth: 10 },
                2: { halign: 'center' }
            }
        });

        // --- Summary Section ---
        const finalY = doc.lastAutoTable.finalY + 10;
        const summaryX = 135;

        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");

        doc.text("Subtotal:", summaryX, finalY);
        doc.text(fmt(totals.amount), 200, finalY, { align: "right" });

        let currentY = finalY + 5;
        if (totals.cgst > 0) {
            doc.text("CGST:", summaryX, currentY);
            doc.text(fmt(totals.cgst), 200, currentY, { align: "right" });
            currentY += 5;
        }
        if (totals.sgst > 0) {
            doc.text("SGST:", summaryX, currentY);
            doc.text(fmt(totals.sgst), 200, currentY, { align: "right" });
            currentY += 5;
        }
        if (totals.igst > 0) {
            doc.text("IGST:", summaryX, currentY);
            doc.text(fmt(totals.igst), 200, currentY, { align: "right" });
            currentY += 5;
        }

        doc.setLineWidth(0.5);
        doc.line(summaryX, currentY, 200, currentY);
        currentY += 7;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.text("TOTAL AMOUNT:", summaryX, currentY);
        doc.text(fmt(totals.net), 200, currentY, { align: "right" });

        // --- Footer ---
        const pageHeight = doc.internal.pageSize.height;
        doc.setFontSize(8);
        doc.setFont("helvetica", "italic");
        doc.setTextColor(150);
        doc.text("This is an electronically generated document. No signature required.", 105, pageHeight - 15, { align: "center" });
        doc.text(`Downloaded on: ${new Date().toLocaleString()}`, 105, pageHeight - 10, { align: "center" });

        doc.save(`Invoice_${invoiceData.invoiceNumber}.pdf`);

    };

    if (loading) return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
            <CircularProgress sx={{ color: '#0085db' }} />
        </Box>
    );

    const currentItemLabel = poItems.find(item => String(item.id) === String(selectedItemId))?.itemDescription || 'All Items';

    return (
        <Box sx={{ p: 0, minHeight: '100vh', backgroundColor: 'transparent' }}>
            <SupplierPageHeader
                title="Supplier Invoices"
                subtitle="Manage and track your invoices and payment status"
                icon="/assets/Invoice-rafiki.svg"
            />

            {error && <Alert severity="error" sx={{ mb: 4, borderRadius: '12px' }}>{error}</Alert>}

            <Box className="mesh-surface" sx={{ p: { xs: 2.5, md: 3 }, borderRadius: '24px', backgroundColor: 'white', border: '1px solid #EFF2F7' }}>
                <Box sx={{ display: 'flex', gap: 2, mb: 4, alignItems: 'center' }}>
                    <TextField
                        placeholder="Search Invoice, PO, or Item"
                        variant="outlined"
                        size="small"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        sx={{
                            width: 320,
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
                    <div className="relative" ref={dropdownRef}>
                        <button
                            onClick={() => setShowItemDropdown(!showItemDropdown)}
                            className="flex items-center justify-between w-[240px] h-[42px] px-4 bg-[#F9FBFF] border border-[#E0E7FF] rounded-xl hover:border-[#0085db] focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 transition-all font-['Plus_Jakarta_Sans',sans-serif]"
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
                                {poItems.map((item) => (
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
                </Box>

                <TableContainer component={Paper} elevation={0} sx={{ backgroundColor: 'transparent', borderRadius: '16px', border: '1px solid #F0F5FF' }}>
                    <Table sx={{ minWidth: { xs: 300, md: 650 } }}>
                        <TableHead>
                            <TableRow sx={{ '& .MuiTableCell-head': { backgroundColor: '#0085db', color: 'white !important', fontWeight: 700 } }}>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>#</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>Invoice Date</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Invoice #</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'table-cell', md: 'none' } }}>Inv Date</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>PO Number</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>Items</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>PO Amount</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>Payment Status</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Status</TableCell>
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }} align="right">Actions</TableCell>
                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: 40 }}></TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filteredInvoices.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                                        <Typography variant="body1" color="text.secondary" fontWeight={500} sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>No invoices found</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedInvoices.map((invoice, index) => {
                                    const statusStyle = getStatusStyle(invoice.status);
                                    return (
                                        <React.Fragment key={invoice.id}>
                                            <TableRow hover sx={{ '&:hover': { backgroundColor: '#F9FBFF' } }}>
                                                <TableCell sx={{ fontWeight: 500, color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                    {(page - 1) * itemsPerPage + index + 1}
                                                </TableCell>
                                                <TableCell sx={{ fontWeight: 500, color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{new Date(invoice.invoiceDate).toLocaleDateString()}</TableCell>
                                                <TableCell sx={{ fontWeight: 600, color: '#0085db', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{invoice.invoiceNumber}</TableCell>
                                                <TableCell sx={{ fontWeight: 500, color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>{invoice.purchaseOrder?.poNumber || 'N/A'}</TableCell>
                                                <TableCell sx={{ maxWidth: 200, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>
                                                    <Typography variant="caption" sx={{ color: '#475569', fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                        {invoice.purchaseOrder?.items?.map(it => it.itemDescription).join(', ') || 'N/A'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell sx={{ fontWeight: 600, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(invoice.purchaseOrder?.items[0]?.totalAmount)}</TableCell>
                                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                    <Chip
                                                        label={invoice.payments?.[0]?.paymentStatus || 'pending'}
                                                        sx={{
                                                            backgroundColor: (invoice.payments?.[0]?.paymentStatus === 'completed' ? '#10B98115' : '#F59E0B15'),
                                                            color: (invoice.payments?.[0]?.paymentStatus === 'completed' ? '#10B981' : '#F59E0B'),
                                                            fontWeight: 700,
                                                            borderRadius: '8px',
                                                            fontSize: '0.75rem',
                                                            fontFamily: "'Plus Jakarta Sans', sans-serif"
                                                        }}
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <Chip
                                                        label={invoice.status}
                                                        sx={{
                                                            backgroundColor: statusStyle.bgColor,
                                                            color: statusStyle.color,
                                                            fontWeight: 700,
                                                            borderRadius: '8px',
                                                            fontSize: '0.75rem',
                                                            fontFamily: "'Plus Jakarta Sans', sans-serif"
                                                        }}
                                                    />
                                                </TableCell>
                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                        <Tooltip title="View Details">
                                                            <IconButton size="small" onClick={() => navigate(`/supplier_invoice_details/${invoice.id}`)} sx={{ color: '#64748B', '&:hover': { backgroundColor: '#F1F5F9' } }}>
                                                                <VisibilityIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                        <Tooltip title="Download PDF">
                                                            <IconButton size="small" onClick={() => handleDownloadInvoice(invoice)} sx={{ color: '#0085db', '&:hover': { borderColor: '#0085db', backgroundColor: '#EFF6FF' } }}>
                                                                <DownloadIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </Box>
                                                </TableCell>
                                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' } }}>
                                                    <IconButton size="small" onClick={() => setExpandedId(expandedId === invoice.id ? null : invoice.id)}>
                                                        {expandedId === invoice.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>

                                            <TableRow sx={{ display: { xs: expandedId === invoice.id ? 'table-row' : 'none', md: 'none' } }}>
                                                <TableCell colSpan={6} sx={{ p: 0, borderBottom: 'none' }}>
                                                    <Collapse in={expandedId === invoice.id} timeout="auto" unmountOnExit>
                                                        <Box sx={{ p: 2, backgroundColor: '#f9fbff' }}>
                                                            <Grid container spacing={2}>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>PO Number</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{invoice.purchaseOrder?.poNumber || 'N/A'}</Typography>
                                                                </Grid>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>PO Amount</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(invoice.purchaseOrder?.items[0]?.totalAmount)}</Typography>
                                                                </Grid>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Items</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                        {invoice.purchaseOrder?.items?.map(it => it.itemDescription).join(', ') || 'N/A'}
                                                                    </Typography>
                                                                </Grid>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Payment Status</Typography>
                                                                    <Chip
                                                                        label={invoice.payments?.[0]?.paymentStatus || 'pending'}
                                                                        size="small"
                                                                        sx={{
                                                                            backgroundColor: (invoice.payments?.[0]?.paymentStatus === 'completed' ? '#10B98115' : '#F59E0B15'),
                                                                            color: (invoice.payments?.[0]?.paymentStatus === 'completed' ? '#10B981' : '#F59E0B'),
                                                                            fontWeight: 700, borderRadius: '8px', fontSize: '0.65rem'
                                                                        }}
                                                                    />
                                                                </Grid>
                                                                <Grid item xs={12}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>Actions</Typography>
                                                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                                                        <Button
                                                                            size="small"
                                                                            variant="outlined"
                                                                            startIcon={<ExternalLink size={14} />}
                                                                            onClick={() => navigate(`/supplier_invoice_details/${invoice.id}`)}
                                                                            sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.75rem' }}
                                                                        >
                                                                            Details
                                                                        </Button>
                                                                        <Button
                                                                            size="small"
                                                                            variant="outlined"
                                                                            startIcon={<Download size={14} />}
                                                                            onClick={() => handleDownloadInvoice(invoice)}
                                                                            sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.75rem' }}
                                                                        >
                                                                            Download
                                                                        </Button>
                                                                    </Box>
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
                    border: '1px solid #EAEFF4',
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
                        count={Math.ceil(filteredInvoices.length / itemsPerPage)}
                        page={page}
                        onChange={(e, v) => setPage(v)}
                        color="primary"
                        shape="rounded"
                        sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                    />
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
export default SupplierInvoices;
