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
    Tooltip,
    TextField,
    Collapse,
    Grid,
    Button,
    IconButton,
    Pagination,
    Select,
    MenuItem,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    FormHelperText,
    LinearProgress
} from '@mui/material';
import { authAPI } from '../services/api';
import VisibilityIcon from "@mui/icons-material/Visibility";
import EditIcon from "@mui/icons-material/Edit";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import DownloadIcon from "@mui/icons-material/Download";
import { useNavigate } from 'react-router-dom';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useDispatch, useSelector } from "react-redux";
import { fetchPoItems } from '../store/slices/supplierProductsSlice';
import { Search as SearchIcon, ChevronDown, ChevronUp, ExternalLink, Download } from 'lucide-react';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, PieChart, Pie, Cell, Legend } from 'recharts';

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

    // Edit invoice state
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editingInvoice, setEditingInvoice] = useState(null);
    const [editForm, setEditForm] = useState({ invoiceNumber: '', invoiceDate: '', invoiceDescription: '' });
    const [editFile, setEditFile] = useState(null);
    const [editLoading, setEditLoading] = useState(false);
    const editFileRef = useRef(null);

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

    const handleOpenEdit = (invoice) => {
        setEditingInvoice(invoice);
        setEditForm({
            invoiceNumber: invoice.invoiceNumber || '',
            invoiceDate: invoice.invoiceDate ? new Date(invoice.invoiceDate).toISOString().split('T')[0] : '',
            invoiceDescription: invoice.invoiceDescription || ''
        });
        setEditFile(null);
        setEditModalOpen(true);
    };

    const handleUpdateInvoice = async () => {
        if (!editForm.invoiceNumber || !editForm.invoiceDate) {
            setSnackbar({ open: true, message: 'Invoice number and date are required', severity: 'error' });
            return;
        }
        setEditLoading(true);
        try {
            const formData = new FormData();
            formData.append('invoiceNumber', editForm.invoiceNumber);
            formData.append('invoiceDate', editForm.invoiceDate);
            formData.append('invoiceDescription', editForm.invoiceDescription);
            if (editFile) formData.append('file', editFile);

            await authAPI.updateSupplierInvoice(editingInvoice.id, formData);

            // Refresh the invoices list
            setInvoices(prev => prev.map(inv =>
                inv.id === editingInvoice.id
                    ? {
                        ...inv,
                        invoiceNumber: editForm.invoiceNumber,
                        invoiceDate: editForm.invoiceDate,
                        invoiceDescription: editForm.invoiceDescription,
                        ...(editFile ? { fileName: editFile.name } : {})
                    }
                    : inv
            ));
            setEditModalOpen(false);
            setSnackbar({ open: true, message: 'Invoice updated successfully!', severity: 'success' });
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update invoice';
            setSnackbar({ open: true, message: msg, severity: 'error' });
        } finally {
            setEditLoading(false);
        }
    };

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

    const monthlyInvoiceTrend = useMemo(() => {
        const buckets = {};
        invoices.forEach((invoice) => {
            const rawDate = invoice.invoiceDate || invoice.created_at;
            if (!rawDate) return;
            const d = new Date(rawDate);
            if (isNaN(d.getTime())) return;

            const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
            const sortKey = d.getFullYear() * 12 + d.getMonth();
            if (!buckets[key]) {
                buckets[key] = { month: key, sortKey, count: 0, amount: 0, poCount: 0 };
            }

            buckets[key].count += 1;
            buckets[key].amount += Number(invoice.purchaseOrder?.items?.[0]?.totalAmount || 0);
            if (invoice.purchaseOrder?.poNumber) buckets[key].poCount += 1;
        });

        return Object.values(buckets).sort((a, b) => a.sortKey - b.sortKey);
    }, [invoices]);

    const pendingPaymentInvoices = useMemo(() => {
        return invoices
            .filter((invoice) => {
                const paymentStatus = String(invoice.payments?.[0]?.paymentStatus || 'pending').toLowerCase();
                return paymentStatus !== 'completed';
            })
            .sort((a, b) => new Date(b.invoiceDate || b.created_at) - new Date(a.invoiceDate || a.created_at));
    }, [invoices]);

    const pendingPaymentAmount = useMemo(() => {
        return pendingPaymentInvoices.reduce((sum, invoice) => {
            return sum + Number(invoice.payments?.[0]?.amount || invoice.purchaseOrder?.items?.[0]?.totalAmount || 0);
        }, 0);
    }, [pendingPaymentInvoices]);

    const paymentDistributionData = useMemo(() => {
        let completed = 0;
        let pending = 0;

        invoices.forEach((invoice) => {
            const paymentStatus = String(invoice.payments?.[0]?.paymentStatus || 'pending').toLowerCase();
            if (paymentStatus === 'completed') {
                completed += 1;
            } else {
                pending += 1;
            }
        });

        return [
            { name: 'Pending', value: pending },
            { name: 'Completed', value: completed }
        ];
    }, [invoices]);

    const pendingStatusBreakdown = useMemo(() => {
        const buckets = {};
        pendingPaymentInvoices.forEach((invoice) => {
            const status = String(invoice.payments?.[0]?.paymentStatus || 'pending').toLowerCase();
            const key = status.charAt(0).toUpperCase() + status.slice(1);
            buckets[key] = (buckets[key] || 0) + 1;
        });
        return Object.entries(buckets).map(([name, value]) => ({ name, value }));
    }, [pendingPaymentInvoices]);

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
                <Box sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    gap: 2,
                    mb: 4,
                    alignItems: { xs: 'stretch', sm: 'center' }
                }}>
                    <TextField
                        placeholder="Search Invoice, PO, or Item"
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

                                {/* Invoice Date - hidden on xs, shown on md+ */}
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>Invoice Date</TableCell>

                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Invoice #</TableCell>

                                {/* Inv Date - shown only on xs */}
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'table-cell', md: 'none' } }}>Inv Date</TableCell>

                                {/* PO Number - hidden on xs, shown on md+ */}
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>PO Number</TableCell>

                                {/* Items - hidden on xs and md-lg range, shown on lg+ */}
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', lg: 'table-cell' } }}>Items</TableCell>

                                {/* PO Amount - hidden on xs, shown on md+ */}
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>PO Amount</TableCell>

                                {/* Payment Status - hidden on xs, shown on md+ */}
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>Payment Status</TableCell>

                                {/* Status - hidden on xs and md-lg range, shown on lg+ */}
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', lg: 'table-cell' } }}>Status</TableCell>

                                {/* Actions - hidden on xs and md-lg range, shown on lg+ */}
                                <TableCell sx={{ fontWeight: 700, py: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', lg: 'table-cell' } }} align="right">Actions</TableCell>

                                {/* Expand toggle - shown on md-lg range only */}
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell', lg: 'none' }, width: 40 }}></TableCell>

                                {/* Mobile expand toggle - shown on xs only */}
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

                                                {/* Invoice Date - md+ */}
                                                <TableCell sx={{ fontWeight: 500, color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' }, display: { xs: 'none', md: 'table-cell' } }}>
                                                    {new Date(invoice.invoiceDate).toLocaleDateString()}
                                                </TableCell>

                                                <TableCell sx={{ fontWeight: 600, color: '#0085db', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                    {invoice.invoiceNumber}
                                                </TableCell>

                                                {/* Inv Date - xs only */}
                                                <TableCell sx={{ fontWeight: 500, color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' }, display: { xs: 'table-cell', md: 'none' } }}>
                                                    {new Date(invoice.invoiceDate).toLocaleDateString()}
                                                </TableCell>

                                                {/* PO Number - md+ */}
                                                <TableCell sx={{ fontWeight: 500, color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>
                                                    {invoice.purchaseOrder?.poNumber || 'N/A'}
                                                </TableCell>

                                                {/* Items - lg+ only */}
                                                <TableCell sx={{ maxWidth: 200, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Typography variant="caption" sx={{ color: '#475569', fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                        {invoice.purchaseOrder?.items?.map(it => it.itemDescription).join(', ') || 'N/A'}
                                                    </Typography>
                                                </TableCell>

                                                {/* PO Amount - md+ */}
                                                <TableCell sx={{ fontWeight: 600, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'table-cell' } }}>
                                                    {formatCurrency(invoice.purchaseOrder?.items[0]?.totalAmount)}
                                                </TableCell>

                                                {/* Payment Status - md+ */}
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

                                                {/* Status - lg+ only */}
                                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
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

                                                {/* Actions - lg+ only */}
                                                <TableCell align="right" sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                        <Tooltip title="View Details">
                                                            <IconButton size="small" onClick={() => navigate(`/supplier_invoice_details/${invoice.id}`)} sx={{ color: '#64748B', '&:hover': { backgroundColor: '#F1F5F9' } }}>
                                                                <VisibilityIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                        {invoice.status !== 'PROCESSED' && (
                                                            <Tooltip title="Edit Invoice">
                                                                <IconButton size="small" onClick={() => handleOpenEdit(invoice)} sx={{ color: '#7C3AED', '&:hover': { backgroundColor: '#F5F3FF' } }}>
                                                                    <EditIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                        )}
                                                        <Tooltip title="Download PDF">
                                                            <IconButton size="small" onClick={() => handleDownloadInvoice(invoice)} sx={{ color: '#0085db', '&:hover': { borderColor: '#0085db', backgroundColor: '#EFF6FF' } }}>
                                                                <DownloadIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </Box>
                                                </TableCell>

                                                {/* Tablet expand toggle (md-lg) */}
                                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell', lg: 'none' } }}>
                                                    <IconButton size="small" onClick={() => setExpandedId(expandedId === invoice.id ? null : invoice.id)}>
                                                        {expandedId === invoice.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                    </IconButton>
                                                </TableCell>

                                                {/* Mobile expand toggle (xs) */}
                                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' } }}>
                                                    <IconButton size="small" onClick={() => setExpandedId(expandedId === invoice.id ? null : invoice.id)}>
                                                        {expandedId === invoice.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>

                                            {/* ── TABLET EXPAND ROW (md–lg) ── */}
                                            <TableRow sx={{ display: { xs: 'none', md: expandedId === invoice.id ? 'table-row' : 'none', lg: 'none' } }}>
                                                <TableCell colSpan={8} sx={{ p: 0, borderBottom: 'none' }}>
                                                    <Collapse in={expandedId === invoice.id} timeout="auto" unmountOnExit>
                                                        <Box sx={{ p: 2, backgroundColor: '#f9fbff' }}>
                                                            <Grid container spacing={2}>
                                                                <Grid item xs={4}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Items</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                        {invoice.purchaseOrder?.items?.map(it => it.itemDescription).join(', ') || 'N/A'}
                                                                    </Typography>
                                                                </Grid>
                                                                <Grid item xs={4}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Status</Typography>
                                                                    <Chip
                                                                        label={invoice.status}
                                                                        size="small"
                                                                        sx={{
                                                                            backgroundColor: statusStyle.bgColor,
                                                                            color: statusStyle.color,
                                                                            fontWeight: 700,
                                                                            borderRadius: '8px',
                                                                            fontSize: '0.65rem',
                                                                            fontFamily: "'Plus Jakarta Sans', sans-serif"
                                                                        }}
                                                                    />
                                                                </Grid>
                                                                <Grid item xs={4}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>Actions</Typography>
                                                                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                                                        <Button
                                                                            size="small"
                                                                            variant="outlined"
                                                                            startIcon={<ExternalLink size={14} />}
                                                                            onClick={() => navigate(`/supplier_invoice_details/${invoice.id}`)}
                                                                            sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.75rem' }}
                                                                        >
                                                                            Details
                                                                        </Button>
                                                                        {invoice.status !== 'PROCESSED' && (
                                                                            <Button
                                                                                size="small"
                                                                                variant="outlined"
                                                                                startIcon={<EditIcon sx={{ fontSize: 14 }} />}
                                                                                onClick={() => handleOpenEdit(invoice)}
                                                                                sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.75rem', color: '#7C3AED', borderColor: '#7C3AED', '&:hover': { backgroundColor: '#F5F3FF', borderColor: '#7C3AED' } }}
                                                                            >
                                                                                Edit
                                                                            </Button>
                                                                        )}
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

                                            {/* ── MOBILE EXPAND ROW (xs) ── */}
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
                                                                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                                                        <Button
                                                                            size="small"
                                                                            variant="outlined"
                                                                            startIcon={<ExternalLink size={14} />}
                                                                            onClick={() => navigate(`/supplier_invoice_details/${invoice.id}`)}
                                                                            sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.75rem' }}
                                                                        >
                                                                            Details
                                                                        </Button>
                                                                        {invoice.status !== 'PROCESSED' && (
                                                                            <Button
                                                                                size="small"
                                                                                variant="outlined"
                                                                                startIcon={<EditIcon sx={{ fontSize: 14 }} />}
                                                                                onClick={() => handleOpenEdit(invoice)}
                                                                                sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.75rem', color: '#7C3AED', borderColor: '#7C3AED', '&:hover': { backgroundColor: '#F5F3FF', borderColor: '#7C3AED' } }}
                                                                            >
                                                                                Edit
                                                                            </Button>
                                                                        )}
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

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3, mt: 4 }}>
                    <Box sx={{ bgcolor: 'white', border: '1px solid #E2E8F0', borderRadius: '24px', p: { xs: 3, md: 4 }, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
                            <Box>
                                <Typography sx={{ fontWeight: 800, fontSize: '15px', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    Month-wise Invoice Creation
                                </Typography>
                                <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#64748B', mt: 0.5 }}>
                                    Invoices created with PO-linked amount
                                </Typography>
                            </Box>
                            <Box sx={{ bgcolor: '#EBF3FF', color: '#0085db', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', px: 2, py: 0.6, borderRadius: '20px', border: '1px solid #c7deff', whiteSpace: 'nowrap' }}>
                                Total {invoices.length}
                            </Box>
                        </Box>

                        {monthlyInvoiceTrend.length === 0 ? (
                            <Box sx={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontWeight: 700, fontSize: '13px' }}>
                                No invoice data available
                            </Box>
                        ) : (
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart data={monthlyInvoiceTrend} margin={{ top: 6, right: 6, left: -20, bottom: 6 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                                    <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
                                    <YAxis allowDecimals={false} yAxisId="left" orientation="left" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
                                    <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} tickFormatter={(v) => v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(0)}K` : `₹${v}`} />
                                    <ReTooltip formatter={(value, name) => name === 'count' ? [`${value}`, 'Invoice Count'] : [`₹${Number(value).toLocaleString('en-IN')}`, 'PO Amount']} />
                                    <Bar yAxisId="left" dataKey="count" name="count" fill="#0085db" radius={[8, 8, 0, 0]} maxBarSize={48} />
                                    <Bar yAxisId="right" dataKey="amount" name="amount" fill="#10B981" radius={[8, 8, 0, 0]} maxBarSize={48} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </Box>

                    <Box sx={{ bgcolor: 'white', border: '1px solid #E2E8F0', borderRadius: '24px', p: { xs: 3, md: 4 }, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
                            <Box>
                                <Typography sx={{ fontWeight: 800, fontSize: '15px', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    Pending Payments
                                </Typography>
                                <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#64748B', mt: 0.5 }}>
                                    Invoices awaiting payment completion
                                </Typography>
                            </Box>
                            <Box sx={{ bgcolor: '#FFF4E5', color: '#F59E0B', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', px: 2, py: 0.6, borderRadius: '20px', border: '1px solid #fed99a', whiteSpace: 'nowrap' }}>
                                {pendingPaymentInvoices.length} Pending
                            </Box>
                        </Box>

                        <Box sx={{ mb: 2.5, p: 2, border: '1px solid #E2E8F0', borderRadius: '12px', bgcolor: '#F8FAFC' }}>
                            <Typography sx={{ fontSize: '12px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>
                                Pending Payment Amount
                            </Typography>
                            <Typography sx={{ fontSize: '22px', color: '#1E293B', fontWeight: 800, mt: 0.5 }}>
                                ₹{pendingPaymentAmount.toLocaleString('en-IN')}
                            </Typography>
                        </Box>

                        {invoices.length === 0 ? (
                            <Box sx={{ height: 210, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontWeight: 700, fontSize: '13px' }}>
                                No invoice data available
                            </Box>
                        ) : (
                            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5 }}>
                                <Box sx={{ height: 220 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={paymentDistributionData}
                                                dataKey="value"
                                                nameKey="name"
                                                innerRadius={42}
                                                outerRadius={72}
                                                paddingAngle={3}
                                                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                                labelLine={false}
                                            >
                                                {paymentDistributionData.map((entry) => (
                                                    <Cell key={entry.name} fill={entry.name === 'Pending' ? '#F59E0B' : '#10B981'} />
                                                ))}
                                            </Pie>
                                            <ReTooltip formatter={(value) => [`${value} invoices`, 'Count']} />
                                            <Legend verticalAlign="bottom" height={24} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </Box>

                                <Box sx={{ height: 220 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={pendingStatusBreakdown.length ? pendingStatusBreakdown : [{ name: 'Pending', value: 0 }]}
                                                dataKey="value"
                                                nameKey="name"
                                                innerRadius={42}
                                                outerRadius={72}
                                                paddingAngle={3}
                                                label={({ name, value }) => `${name} ${value}`}
                                                labelLine={false}
                                            >
                                                {(pendingStatusBreakdown.length ? pendingStatusBreakdown : [{ name: 'Pending', value: 0 }]).map((entry, idx) => {
                                                    const colors = ['#F59E0B', '#F97316', '#FB7185', '#38BDF8', '#A78BFA'];
                                                    return <Cell key={`${entry.name}-${idx}`} fill={colors[idx % colors.length]} />;
                                                })}
                                            </Pie>
                                            <ReTooltip formatter={(value) => [`${value} invoices`, 'Count']} />
                                            <Legend verticalAlign="bottom" height={24} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </Box>
                            </Box>
                        )}
                    </Box>
                </Box>
            </Box>

            {/* ── Edit Invoice Dialog ─────────────────────────────────────── */}
            <Dialog
                open={editModalOpen}
                onClose={() => !editLoading && setEditModalOpen(false)}
                fullWidth
                maxWidth="sm"
                PaperProps={{
                    sx: {
                        borderRadius: '20px',
                        overflow: 'hidden',
                        boxShadow: '0 25px 60px rgba(0,0,0,0.15)',
                    }
                }}
            >
                {/* Colored header bar */}
                <Box sx={{ background: 'linear-gradient(135deg, #6D28D9 0%, #7C3AED 50%, #8B5CF6 100%)', px: 3, pt: 3, pb: 2.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box sx={{ width: 36, height: 36, borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <EditIcon sx={{ color: 'white', fontSize: 20 }} />
                        </Box>
                        <Box>
                            <Typography sx={{ fontWeight: 800, fontSize: '17px', color: 'white', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Edit Invoice
                            </Typography>
                            <Typography sx={{ fontSize: '12px', color: 'rgba(255,255,255,0.75)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                {editingInvoice?.invoiceNumber}
                            </Typography>
                        </Box>
                    </Box>
                </Box>

                {editLoading && <LinearProgress sx={{ height: 3, '& .MuiLinearProgress-bar': { backgroundColor: '#7C3AED' } }} />}

                <DialogContent sx={{ px: 3, py: 3, backgroundColor: '#FAFBFF' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>

                        {/* Invoice Number */}
                        <Box>
                            <Typography sx={{ fontSize: '12px', fontWeight: 700, color: '#374151', mb: 0.8, textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Invoice Number *
                            </Typography>
                            <TextField
                                fullWidth
                                size="small"
                                placeholder="e.g. INV-2024-001"
                                value={editForm.invoiceNumber}
                                onChange={e => setEditForm(f => ({ ...f, invoiceNumber: e.target.value }))}
                                disabled={true}
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        borderRadius: '12px',
                                        backgroundColor: 'white',
                                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        '& fieldset': { borderColor: '#E0E7FF' },
                                        '&:hover fieldset': { borderColor: '#7C3AED' },
                                        '&.Mui-focused fieldset': { borderColor: '#7C3AED' }
                                    }
                                }}
                            />
                        </Box>

                        {/* Invoice Date */}
                        <Box>
                            <Typography sx={{ fontSize: '12px', fontWeight: 700, color: '#374151', mb: 0.8, textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Invoice Date *
                            </Typography>
                            <TextField
                                fullWidth
                                size="small"
                                type="date"
                                value={editForm.invoiceDate}
                                onChange={e => setEditForm(f => ({ ...f, invoiceDate: e.target.value }))}
                                disabled={editLoading}
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        borderRadius: '12px',
                                        backgroundColor: 'white',
                                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        '& fieldset': { borderColor: '#E0E7FF' },
                                        '&:hover fieldset': { borderColor: '#7C3AED' },
                                        '&.Mui-focused fieldset': { borderColor: '#7C3AED' }
                                    }
                                }}
                                InputLabelProps={{ shrink: true }}
                            />
                        </Box>

                        {/* Description */}
                        <Box>
                            <Typography sx={{ fontSize: '12px', fontWeight: 700, color: '#374151', mb: 0.8, textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Description
                            </Typography>
                            <TextField
                                fullWidth
                                size="small"
                                multiline
                                rows={3}
                                placeholder="Enter invoice description (optional)"
                                value={editForm.invoiceDescription}
                                onChange={e => setEditForm(f => ({ ...f, invoiceDescription: e.target.value }))}
                                disabled={editLoading}
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        borderRadius: '12px',
                                        backgroundColor: 'white',
                                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        '& fieldset': { borderColor: '#E0E7FF' },
                                        '&:hover fieldset': { borderColor: '#7C3AED' },
                                        '&.Mui-focused fieldset': { borderColor: '#7C3AED' }
                                    }
                                }}
                            />
                        </Box>

                        {/* File Attachment */}
                        <Box>
                            <Typography sx={{ fontSize: '12px', fontWeight: 700, color: '#374151', mb: 0.8, textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Replace Attachment
                            </Typography>
                            <input
                                ref={editFileRef}
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                style={{ display: 'none' }}
                                onChange={e => setEditFile(e.target.files[0] || null)}
                            />
                            <Box
                                onClick={() => !editLoading && editFileRef.current?.click()}
                                sx={{
                                    border: '2px dashed',
                                    borderColor: editFile ? '#7C3AED' : '#C7D2FE',
                                    borderRadius: '12px',
                                    p: 2,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1.5,
                                    cursor: editLoading ? 'not-allowed' : 'pointer',
                                    backgroundColor: editFile ? '#F5F3FF' : '#F8F9FF',
                                    transition: 'all 0.2s',
                                    '&:hover': { borderColor: '#7C3AED', backgroundColor: '#F5F3FF' }
                                }}
                            >
                                <AttachFileIcon sx={{ color: editFile ? '#7C3AED' : '#94A3B8', fontSize: 22 }} />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    {editFile ? (
                                        <>
                                            <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#7C3AED', fontFamily: "'Plus Jakarta Sans', sans-serif", overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {editFile.name}
                                            </Typography>
                                            <Typography sx={{ fontSize: '11px', color: '#7C3AED99', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {(editFile.size / 1024).toFixed(1)} KB — Click to change
                                            </Typography>
                                        </>
                                    ) : (
                                        <>
                                            <Typography sx={{ fontSize: '13px', fontWeight: 600, color: '#64748B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                Click to upload a new file
                                            </Typography>
                                            {editingInvoice?.fileName && (
                                                <Typography sx={{ fontSize: '11px', color: '#94A3B8', fontFamily: "'Plus Jakarta Sans', sans-serif", overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    Current: {editingInvoice.fileName}
                                                </Typography>
                                            )}
                                        </>
                                    )}
                                </Box>
                                {editFile && (
                                    <Box
                                        component="span"
                                        onClick={e => { e.stopPropagation(); setEditFile(null); if (editFileRef.current) editFileRef.current.value = ''; }}
                                        sx={{ fontSize: '11px', color: '#EF4444', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: "'Plus Jakarta Sans', sans-serif", '&:hover': { textDecoration: 'underline' } }}
                                    >
                                        Remove
                                    </Box>
                                )}
                            </Box>
                            <FormHelperText sx={{ px: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>PDF, JPG, PNG — max 10 MB. Leave empty to keep current file.</FormHelperText>
                        </Box>
                    </Box>
                </DialogContent>

                <DialogActions sx={{ px: 3, pb: 3, pt: 1, gap: 1.5, backgroundColor: '#FAFBFF' }}>
                    <Button
                        onClick={() => setEditModalOpen(false)}
                        disabled={editLoading}
                        sx={{
                            flex: 1,
                            borderRadius: '12px',
                            textTransform: 'none',
                            fontWeight: 700,
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            fontSize: '14px',
                            py: 1.2,
                            color: '#64748B',
                            border: '1px solid #E2E8F0',
                            '&:hover': { backgroundColor: '#F1F5F9' }
                        }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleUpdateInvoice}
                        disabled={editLoading}
                        variant="contained"
                        sx={{
                            flex: 2,
                            borderRadius: '12px',
                            textTransform: 'none',
                            fontWeight: 700,
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            fontSize: '14px',
                            py: 1.2,
                            background: 'linear-gradient(135deg, #6D28D9, #7C3AED)',
                            boxShadow: '0 4px 12px rgba(124,58,237,0.35)',
                            '&:hover': { background: 'linear-gradient(135deg, #5B21B6, #6D28D9)', boxShadow: '0 6px 16px rgba(124,58,237,0.45)' },
                            '&.Mui-disabled': { background: '#C4B5FD', color: 'white' }
                        }}
                    >
                        {editLoading ? 'Saving…' : 'Save Changes'}
                    </Button>
                </DialogActions>
            </Dialog>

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
