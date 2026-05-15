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
    Chip,
    Button,
    TextField,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Tooltip,
    Snackbar,
    Avatar,
    Stack,
    Collapse,
    Grid,
} from '@mui/material';
import { authAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import IconButton from "@mui/material/IconButton";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { amountInWords } from "../utils/amountInWords";
import logo from "../assets/images/Ninja_media_logo.png";
import { EditIcon, Search as SearchIcon, ChevronDown } from 'lucide-react';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';
import { useSelector } from 'react-redux';

const SupplierPurchaseRequest = () => {
    const user = useSelector((state) => state.supplierAuth.supplier);
    const [purchaseRequest, setPurchaseRequest] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [showStatusDropdown, setShowStatusDropdown] = useState(false);
    const [selectedPR, setSelectedPR] = useState(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [quoteInputs, setQuoteInputs] = useState({});
    const [quoteFiles, setQuoteFiles] = useState({});
    const [expandedPrId, setExpandedPrId] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const navigate = useNavigate();
    const dropdownRef = useRef(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowStatusDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);
    const fetchPurchaseRequest = async () => {
        try {
            setLoading(true);
            const response = await authAPI.getSupplierPurchaseRequest();
            if (response.data.success) {
                setPurchaseRequest(response.data.data.purchaseRequests || []);
            } else {
                setError(response.data.message || 'Failed to fetch purchase request');
            }
        } catch (err) {
            console.error('Error fetching supplier POs:', err);
            setError(err.response?.data?.message || 'Error connecting to server. Please try again later.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPurchaseRequest();
    }, []);

    const filteredPR = purchaseRequest.filter((pr) => {
        const matchesSearch =
            pr.prNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (pr.items || []).some(item =>
                item.itemDescription?.toLowerCase().includes(searchTerm.toLowerCase())
            );

        const matchesStatus =
            statusFilter === 'ALL' || pr.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    const getStatusStyle = (status) => {
        switch (status) {
            case 'APPROVED': return { color: '#22C55E', bgColor: '#22C55E15' };
            case 'PENDING': return { color: '#F59E0B', bgColor: '#F59E0B15' };
            case 'SUBMITTED': return { color: '#3B82F6', bgColor: '#3B82F615' };
            case 'QUOTE_PENDING': return { color: '#8B5CF6', bgColor: '#8B5CF615' };
            case 'QUOTE_SUBMITTED': return { color: '#EC4891', bgColor: '#EC489115' };
            case 'QUOTE_APPROVED': return { color: '#059669', bgColor: '#05966915' };
            case 'RECEIVED': return { color: '#10B981', bgColor: '#10B98115' };
            case 'PARTIALLY_RECEIVED': return { color: '#6366F1', bgColor: '#6366F115' };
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

    const baseUrl = process.env.REACT_APP_API_URL?.replace('/api', '') || 'https://api.inventory.indianrailwayads.com';

    const generatePOPDF = async (po) => {
        if (!po) return;
        try {
            const doc = new jsPDF("p", "mm", "a4");
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 15;
            let y = margin;

            doc.setFontSize(22);
            doc.setFont(undefined, "bold");
            doc.text("Purchase Order", margin, y + 8);

            try {
                const logoStr = await getImageBase64(logo);
                const img = new Image();
                img.src = logoStr;
                await new Promise((resolve) => { img.onload = resolve; });
                const imgWidth = img.width;
                const imgHeight = img.height;
                const aspectRatio = imgWidth / imgHeight;
                const desiredWidth = 20;
                const calculatedHeight = desiredWidth / aspectRatio;
                doc.addImage(logoStr, 'PNG', pageWidth - margin - desiredWidth, margin, desiredWidth, calculatedHeight);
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
            doc.text(`PR Number: ${po.purchaseRequest?.prNumber || "N/A"}`, margin, yCol);
            yCol += 5;
            const orderDate = po.orderDate ? new Date(po.orderDate).toLocaleDateString() : "N/A";
            doc.text(`Order Date: ${orderDate}`, margin, yCol);

            yCol = y;
            doc.setFont(undefined, "bold");
            doc.text("Order By", margin + colWidth, yCol);
            doc.setFont(undefined, "normal");
            yCol += 5;
            const orderBy = po.orderedBy || {};
            doc.text(orderBy.businessName || "N/A", margin + colWidth, yCol);
            yCol += 5;
            const addressLines = (orderBy.address || "").split(',').slice(0, 2).join(', ');
            doc.text(addressLines || "N/A", margin + colWidth, yCol);
            yCol += 5;
            doc.text(`GST: ${orderBy.gstin || "N/A"}`, margin + colWidth, yCol);

            yCol = y;
            doc.setFont(undefined, "bold");
            doc.text("Order To (Supplier)", margin + 2 * colWidth, yCol);
            doc.setFont(undefined, "normal");
            yCol += 5;
            const supplier = po.supplier || {};
            doc.text(supplier.name || "N/A", margin + 2 * colWidth, yCol);
            yCol += 5;
            const suppAddress = (supplier.address || "").split(',').slice(0, 2).join(', ');
            doc.text(suppAddress || "N/A", margin + 2 * colWidth, yCol);
            yCol += 5;
            doc.text(`GST: ${supplier.gstNumber || "N/A"}`, margin + 2 * colWidth, yCol);

            y = Math.max(yCol, y + 25) + 10;

            const items = po.items || [];

            // Get dynamic field keys from the first item
            const dynamicFieldKeys = items?.[0]?.dynamicFields ? Object.keys(items[0].dynamicFields) : [];

            const tableHead = ["S.No", "Item Description", "Qty", "Unit Price", "Amount", "GST"];
            // Add dynamic fields to head
            dynamicFieldKeys.forEach(field => tableHead.push(field));
            tableHead.push("Total");

            const tableRows = [];

            items.forEach((item, index) => {
                const row = [
                    index + 1,
                    item.itemDescription || "N/A",
                    item.quantity || 0,
                    formatCurrency(item.unitPrice),
                    formatCurrency((item.quantity || 0) * (item.unitPrice || 0)),
                    `${item.gstRate || 0}%`,
                ];

                // Add dynamic fields to row
                dynamicFieldKeys.forEach(field => {
                    const val = item.dynamicFields?.[field];
                    row.push(typeof val === "number" ? formatCurrency(val) : (val || "-"));
                });

                row.push(formatCurrency(item.totalAmount || 0));
                tableRows.push(row);
            });

            autoTable(doc, {
                startY: y,
                head: [tableHead],
                body: tableRows,
                theme: 'grid',
                headStyles: { fillColor: [41, 128, 185], textColor: 255 },
                styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
                margin: { left: margin, right: margin },
                didDrawPage: (data) => { y = data.cursor.y; }
            });

            y += 10;
            if (y > pageHeight - 100) { doc.addPage(); y = margin; }

            // Calculate Totals
            const totals = items.reduce((acc, item) => {
                acc.amount += (item.quantity || 0) * (item.unitPrice || 0);
                acc.discount += Number(item.discountAmount || 0);
                acc.extra += Number(item.extraChargeAmount || 0);
                acc.cgst += Number(item.cgstAmount || 0);
                acc.sgst += Number(item.sgstAmount || 0);
                acc.igst += Number(item.igstAmount || 0);
                acc.taxDiscount += Number(item.taxDiscountAmount || 0);
                acc.taxExtra += Number(item.taxExtraChargeAmount || 0);
                acc.net += Number(item.totalAmount || 0);
                return acc;
            }, { amount: 0, discount: 0, extra: 0, cgst: 0, sgst: 0, igst: 0, taxDiscount: 0, taxExtra: 0, net: 0 });

            const isSameState = po.orderedBy?.state?.toLowerCase() === po.supplier?.state?.toLowerCase();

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
            ].filter(row => row[1] > 0);

            // Add Summary Table
            autoTable(doc, {
                startY: y,
                body: [
                    ...summaryRows.map(row => [row[0], formatCurrency(row[1])]),
                    [{ content: 'Net Amount', styles: { fontStyle: 'bold' } }, { content: formatCurrency(totals.net), styles: { fontStyle: 'bold' } }]
                ],
                theme: 'grid',
                styles: { fontSize: 9, cellPadding: 2 },
                columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 40, halign: 'right' } },
                margin: { left: pageWidth - margin - 80 },
                didDrawPage: (data) => { y = data.cursor.y; }
            });

            const summaryY = y;

            // Add Total in Words (on the left of the summary table)
            const wordsY = summaryY - (summaryRows.length + 1) * 7; // approximate start position
            doc.setFontSize(10);
            doc.setFont(undefined, "bold");
            const totalInWordsLabel = "Total (in words):";
            const totalInWordsValue = amountInWords(Math.round(totals.net));

            doc.text(totalInWordsLabel, margin, summaryY - 10);
            doc.setFont(undefined, "normal");
            doc.setFontSize(9);
            const wordsLines = doc.splitTextToSize(totalInWordsValue, (pageWidth - margin * 2) / 2);
            doc.text(wordsLines, margin, summaryY - 5);

            y = Math.max(summaryY, y) + 15;

            // Extra Sections
            const extra = po.extra || {};
            const sections = [
                { data: extra.termsAndConditions, title: "Terms and Conditions" },
                { data: extra.paymentTerms, title: "Payment Terms" },
                { data: extra.notes, title: "Notes" }
            ];

            sections.forEach(sec => {
                if (!sec.data) return;
                const hasItems = Array.isArray(sec.data.items) && sec.data.items.length > 0;
                const hasContent = sec.data.content;

                if (hasItems || hasContent) {
                    if (y > pageHeight - 30) { doc.addPage(); y = margin; }
                    doc.setFontSize(10);
                    doc.setFont(undefined, "bold");
                    doc.text(sec.title || sec.data.title, margin, y);
                    y += 5;
                    doc.setFont(undefined, "normal");
                    doc.setFontSize(9);

                    if (hasItems) {
                        sec.data.items.forEach(item => {
                            const lines = doc.splitTextToSize(`• ${item.text}`, pageWidth - 2 * margin);
                            doc.text(lines, margin, y);
                            y += lines.length * 4.5;
                        });
                    }
                    if (hasContent) {
                        const lines = doc.splitTextToSize(sec.data.content, pageWidth - 2 * margin);
                        doc.text(lines, margin, y);
                        y += lines.length * 4.5;
                    }
                    y += 5;
                }
            });

            // Attachment
            if (extra.attachment?.path) {
                if (y > pageHeight - 20) { doc.addPage(); y = margin; }
                doc.setFontSize(10);
                doc.setFont(undefined, "bold");
                doc.text(extra.attachment.title || "Attachments", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                doc.setFontSize(9);
                doc.setTextColor(41, 128, 185);
                doc.text(`• View Attachment: ${baseUrl}/${extra.attachment.path.replace(/^\/?/, "")}`, margin, y);
                doc.setTextColor(0);
                y += 10;
            }

            // Additional Info
            if (Array.isArray(extra.additionalInfo) && extra.additionalInfo.length > 0) {
                if (y > pageHeight - 20) { doc.addPage(); y = margin; }
                doc.setFontSize(10);
                doc.setFont(undefined, "bold");
                doc.text("Additional Info", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                doc.setFontSize(9);
                extra.additionalInfo.forEach(info => {
                    doc.text(`• ${info.label}: ${info.value}`, margin, y);
                    y += 5;
                });
                y += 5;
            }

            // Signature
            if (extra.signature?.path) {
                const sigY = Math.max(y, pageHeight - 40);
                if (sigY > pageHeight - 30) { doc.addPage(); y = margin; }

                doc.setFontSize(10);
                doc.setFont(undefined, "bold");
                doc.text("Authorised Signatory", pageWidth - margin - 40, sigY - 25, { align: "center" });

                try {
                    const sigUrl = `${baseUrl}/${extra.signature.path.replace(/^\/?/, "")}`;
                    const sigStr = await getImageBase64(sigUrl);
                    doc.addImage(sigStr, 'PNG', pageWidth - margin - 45, sigY - 20, 35, 15);
                } catch (err) {
                    console.error("Signature fetch failed:", err);
                    doc.text("_______________________", pageWidth - margin - 40, sigY - 10, { align: "center" });
                }
            } else {
                const sigY = pageHeight - 20;
                doc.setFontSize(10);
                doc.setFont(undefined, "bold");
                doc.text("Authorised Signatory", pageWidth - margin - 40, sigY - 5, { align: "center" });
                doc.text("_______________________", pageWidth - margin - 40, sigY, { align: "center" });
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
            alert("Failed to generate PDF");
        }
    };

    const statusOptions = [
        { label: 'All Status', value: 'ALL' },
        { label: 'Submitted', value: 'SUBMITTED' },
        { label: 'Quote Pending', value: 'QUOTE_PENDING' },
        { label: 'Quote Submitted', value: 'QUOTE_SUBMITTED' },
        { label: 'Quote Approved', value: 'QUOTE_APPROVED' },
        { label: 'Pending', value: 'PENDING' },
        { label: 'Approved', value: 'APPROVED' },
        { label: 'Received', value: 'RECEIVED' },
        { label: 'Partially Received', value: 'PARTIALLY_RECEIVED' },
        { label: 'Cancelled', value: 'CANCELLED' }
    ];

    const currentStatusLabel = statusOptions.find(opt => opt.value === statusFilter)?.label || 'All Status';

    const handleDownloadPR = async (prRow) => {
        if (!prRow?.id) return;

        try {
            const response = await authAPI.getSupplierPurchaseRequestDetails(prRow.id);
            if (!response.data.success) {
                alert("Failed to fetch PR details");
                return;
            }
            const purchaseRequest = response.data.data;
            await generatePOPDF(purchaseRequest);
        } catch (error) {
            console.error("Error downloading PR:", error);
            alert("Failed to download Purchase Request");
        }
    };

    const handleQuoteChange = (itemId, field, value) => {
        setQuoteInputs(prev => ({
            ...prev,
            [itemId]: {
                ...prev[itemId],
                [field]: Number(value)
            }
        }));
    };

    const handleFileChange = (itemId, file) => {
        setQuoteFiles(prev => ({
            ...prev,
            [itemId]: file
        }));
    };

    const handleMyPriceQuotes = () => {
        setDialogOpen(true);
    }

    const handleCloseMyPriceQuotes = () => {
        setDialogOpen(false);
    }

    const handleSubmitQuotes = async () => {
        try {
            const formData = new FormData();

            const payload = selectedPR.items.map(item => {
                const input = quoteInputs[item.id] || {};

                const price = input.price || 0;
                const gst = input.gst || 0;
                const total = price + (price * gst / 100);

                return {
                    pr_id: selectedPR.id,
                    pr_items_id: item.id,
                    price_amount: price,
                    gst: gst,
                    total_amount: total,
                    remarks: input.description || ''
                };
            });

            // append JSON
            formData.append('quotes', JSON.stringify(payload));

            // append files (same order as items)
            selectedPR.items.forEach(item => {
                if (quoteFiles[item.id]) {
                    formData.append('documents', quoteFiles[item.id]);
                } else {
                    formData.append('documents', null);
                }
            });

            await authAPI.submitSupplierQuotes(formData);

            setSnackbar({ open: true, message: "Quotes submitted successfully", severity: 'success' });
            setDialogOpen(false);
            fetchPurchaseRequest();
        } catch (err) {
            console.error(err);
            setSnackbar({ open: true, message: "Failed to submit quotes", severity: 'error' });
        }
    };
    
    const handleCloseSnackbar = (event, reason) => {
        if (reason === 'clickaway') return;
        setSnackbar({ ...snackbar, open: false });
    };

    return (
        <>
            <Box sx={{ p: 0, minHeight: '100vh', backgroundColor: 'transparent' }}>
                <SupplierPageHeader
                    title="Purchase Requests"
                    subtitle="Review and track your purchase requests and their fulfillment status"
                    icon="/assets/products.svg"
                />

                {error && <Alert severity="error" sx={{ mb: 4, borderRadius: '12px' }}>{error}</Alert>}

                <Box className="mesh-surface" sx={{ p: { xs: 2.5, md: 3 }, borderRadius: '24px', backgroundColor: 'white', border: '1px solid #EFF2F7' }}>
                    {/* Search and Filters */}
                    <Box sx={{ display: 'flex', gap: 2, mb: 4, alignItems: 'center' }}>
                        <TextField
                            placeholder="Search PO, PR, or Item"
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
                                onClick={() => setShowStatusDropdown(!showStatusDropdown)}
                                className="flex items-center justify-between w-[200px] h-[42px] px-4 bg-[#F9FBFF] border border-[#E0E7FF] rounded-xl hover:border-[#0085db] focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 transition-all"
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
                    </Box>

                    <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                            <Table sx={{ minWidth: { xs: 300, md: 800 } }}>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>#</TableCell>
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', md: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>PO Number</TableCell>
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>PR Number</TableCell>
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', md: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>Created By</TableCell>
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', md: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>Requested At</TableCell>
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', md: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>Item Name</TableCell>
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Amount</TableCell>
                                        <TableCell align="right" sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', md: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>
                                        <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', py: 2.5, display: { xs: 'table-cell', md: 'none' }, borderBottom: 'none', width: 40 }}></TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {filteredPR.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                                                <Typography variant="body1" color="text.secondary" fontWeight={500}>No purchase orders found</Typography>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredPR.map((pr, index) => {
                                            const isExpanded = expandedPrId === pr.id;
                                            return (
                                                <React.Fragment key={pr.id}>
                                                    <TableRow hover>
                                                        <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{index + 1}</TableCell>
                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 600, color: '#0085db' }}>
                                                            {pr.poNumber || 'N/A'}
                                                        </TableCell>
                                                        <TableCell sx={{ fontWeight: 600, color: '#1e293b', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                            {pr.prNumber}
                                                        </TableCell>
                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                            {pr.requestedByName || 'N/A'}
                                                        </TableCell>
                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                            {new Date(pr.created_at).toLocaleDateString()}
                                                        </TableCell>
                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                            {pr.items?.map(it => it.itemDescription).join(', ') || 'N/A'}
                                                        </TableCell>
                                                        <TableCell sx={{ fontWeight: 700, color: '#10b981', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                            ₹{Number(pr.totalAmount || 0).toLocaleString('en-IN')}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                                <Tooltip title="View Details">
                                                                    <IconButton size="small" onClick={() => navigate(`/supplier_pr_details/${pr.id}`)}>
                                                                        <VisibilityIcon fontSize="small" />
                                                                    </IconButton>
                                                                </Tooltip>
                                                                <Button 
                                                                    size="small"
                                                                    variant="outlined" 
                                                                    sx={{ color: "#0085db", fontWeight: 700, borderColor: "#0085db" }}
                                                                    onClick={() => {
                                                                        setSelectedPR(pr);
                                                                        setDialogOpen(true);
                                                                    }}
                                                                >
                                                                    My Quotes
                                                                </Button>
                                                            </Box>
                                                        </TableCell>
                                                        <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                                                            <IconButton size="small" onClick={() => setExpandedPrId(isExpanded ? null : pr.id)}>
                                                                {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                                            </IconButton>
                                                        </TableCell>
                                                    </TableRow>
                                                    <TableRow>
                                                        <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={9}>
                                                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                                <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: { xs: 'block', md: 'none' } }}>
                                                                    <Grid container spacing={2}>
                                                                        <Grid item xs={6}>
                                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>PO Number</Typography>
                                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{pr.poNumber || 'N/A'}</Typography>
                                                                        </Grid>
                                                                        <Grid item xs={6}>
                                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Requested At</Typography>
                                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{new Date(pr.created_at).toLocaleDateString()}</Typography>
                                                                        </Grid>
                                                                        <Grid item xs={12}>
                                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Created By</Typography>
                                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{pr.requestedByName || 'N/A'}</Typography>
                                                                        </Grid>
                                                                        <Grid item xs={12}>
                                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Item Name</Typography>
                                                                            <Typography sx={{ fontSize: '13px', color: '#1e293b' }}>{pr.items?.map(it => it.itemDescription).join(', ') || 'N/A'}</Typography>
                                                                        </Grid>
                                                                        <Grid item xs={12}>
                                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                                            <Stack direction="row" spacing={1}>
                                                                                <Button size="small" variant="outlined" sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }} onClick={() => navigate(`/supplier_pr_details/${pr.id}`)} startIcon={<VisibilityIcon sx={{ fontSize: 14 }} />}>Details</Button>
                                                                                <Button 
                                                                                    size="small" 
                                                                                    variant="outlined"
                                                                                    sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }}
                                                                                    onClick={() => {
                                                                                        setSelectedPR(pr);
                                                                                        setDialogOpen(true);
                                                                                    }}
                                                                                >
                                                                                    My Quotes
                                                                                </Button>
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
                </Box>
            </Box >
            <Dialog open={dialogOpen} onClose={handleCloseMyPriceQuotes} maxWidth="md" fullWidth>
                <DialogTitle sx={{ bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', py: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="h6" sx={{ fontWeight: 800, color: '#1e293b' }}>
                            My Price Quotes for Items
                        </Typography>
                        <IconButton onClick={() => setDialogOpen(false)} size="small">
                            <CloseIcon />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent>
                    {selectedPR && (
                        <Box>

                            <Typography sx={{ fontWeight: 700, mb: 2 }}>
                                PR Number: {selectedPR.prNumber}
                            </Typography>

                            {selectedPR.items?.map((item) => {
                                const input = quoteInputs[item.id] || {};

                                const price = input.price || 0;
                                const gst = input.gst || 0;
                                const total = price + (price * gst / 100);

                                return (
                                    <Box key={item.id} sx={{ border: '1px solid #e2e8f0', p: 2, mb: 2, borderRadius: 2 }}>
                                        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                                            <Typography><b>Item:</b> {item.itemDescription}</Typography>
                                            <Typography><b>Qty:</b> {item.quantity}</Typography>
                                            <Typography><b>Unit Price:</b> ₹{item.unitPrice}</Typography>
                                            <Typography><b>GST:</b> {item.gstRate}%</Typography>

                                        </Box>

                                        {/* Images */}
                                        {item.purchaseImage && (
                                            <img src={`${baseUrl}/${item.purchaseImage}`} style={{ width: 100 }} />
                                        )}

                                        {/* Inputs */}
                                        <Box sx={{ mt: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>

                                            <TextField
                                                label="My Price"
                                                type="number"
                                                size="small"
                                                onChange={(e) => handleQuoteChange(item.id, 'price', e.target.value)}
                                            />

                                            <TextField
                                                label="GST %"
                                                type="number"
                                                size="small"
                                                onChange={(e) => handleQuoteChange(item.id, 'gst', e.target.value)}
                                            />

                                            <TextField
                                                label="Total"
                                                value={total}
                                                size="small"
                                                inputProps={{ readOnly: true }}
                                            />

                                            <TextField
                                                label="Valid Until"
                                                type="date"
                                                size="small"
                                                InputLabelProps={{ shrink: true }}
                                                onChange={(e) => handleQuoteChange(item.id, 'validUntil', e.target.value)}
                                            />

                                            <TextField
                                                label="Description"
                                                size="small"
                                                fullWidth
                                                onChange={(e) => handleQuoteChange(item.id, 'description', e.target.value)}
                                            />

                                            <input
                                                type="file"
                                                onChange={(e) => handleFileChange(item.id, e.target.files[0])}
                                            />

                                        </Box>
                                    </Box>
                                );
                            })}
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button variant="contained" onClick={handleSubmitQuotes}>
                        Submit Quotes
                    </Button>
                    <Button onClick={handleCloseMyPriceQuotes}>Close</Button>
                </DialogActions>
            </Dialog>

            <Snackbar 
                open={snackbar.open} 
                autoHideDuration={4000} 
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            >
                <Alert 
                    onClose={handleCloseSnackbar} 
                    severity={snackbar.severity} 
                    variant="filled"
                    sx={{ 
                        width: '100%', 
                        fontWeight: 600,
                        borderRadius: '12px',
                        boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                        '& .MuiAlert-icon': { fontSize: '1.5rem' }
                    }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>

    );

};

export default SupplierPurchaseRequest;
