import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Checkbox,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    FormControl,
    Grid,
    IconButton,
    InputLabel,
    LinearProgress,
    List,
    ListItem,
    ListItemText,
    MenuItem,
    Paper,
    Select,
    Snackbar,
    Stack,
    Step,
    StepLabel,
    Stepper,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tabs,
    TextField,
    Typography,
    Tooltip,
    Avatar,
    Autocomplete,
    Collapse,
    Pagination,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {
    Add as AddIcon,
    Delete as DeleteIcon,
    Send as SendIcon,
    CheckCircle as ApproveIcon,
    Cancel as RejectIcon,
    Mic as MicIcon,
    StopCircle as StopIcon,
    GraphicEq as VoiceNoteIcon,
    PlayArrow as PlayIcon,
    Download as DownloadIcon,
    Visibility as ViewIcon,
    Refresh as RefreshIcon,
    Description as DescriptionIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
} from '@mui/icons-material';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import api from '../services/api';
import {
    fetchPurchaseOrders,
    approvePurchaseOrder,
    rejectPurchaseOrder,
    updatePurchaseOrderStatus,
    createProductsToReceived
} from '../store/slices/procurementSlice';
import NinjaLogo from '../assets/images/Ninja_media_logo.png';
import POanalytics from './POanalytics';

const PurchaseOrderApproval = () => {
    const theme = useTheme();
    const isUltraCompact = useMediaQuery('(max-width:400px)');

    const [selectedOrders, setSelectedOrders] = useState(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [approveDialogOpen, setApproveDialogOpen] = useState(false);
    const [actionError, setActionError] = useState('');
    const [actionLoading, setActionLoading] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [expandedPoId, setExpandedPoId] = useState(null);
    const [expandedDialogItemIndex, setExpandedDialogItemIndex] = useState(null);

    const [openReceive, setOpenReceive] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [productImage, setProductImage] = useState(null);
    const [receiveItems, setReceiveItems] = useState([]);
    const [receiveSelectedPR, setReceiveSelectedPR] = useState(null);
    const [availablePRs, setAvailablePRs] = useState([]);
    const [prsLoading, setPrsLoading] = useState(false);
    const [expandedReceiveItemIndex, setExpandedReceiveItemIndex] = useState(null);


    const [previewImage, setPreviewImage] = useState(null);

    const apiUrl = process.env.REACT_APP_API_URL || 'https://api.inventory.indianrailwayads.com';

    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success'
    });
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const handleCloseSnackbar = (event, reason) => {
        if (reason === 'clickaway') return;
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const formatDialogDate = (value) => {
        if (!value) return 'N/A';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return 'N/A';

        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();

        return `${day}-${month}-${year}`;
    };

    const dispatch = useDispatch();
    const { purchaseOrders, loading, error } = useSelector((state) => state.procurement);
    const { user } = useSelector((state) => state.auth);


    const approvedOrders = (purchaseOrders || []).filter(
        (order) => ['APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(order.status)
    );

    const paginatedOrders = useMemo(() => {
        return approvedOrders.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [approvedOrders, page, itemsPerPage]);

    const refreshData = useCallback(() => {
        dispatch(fetchPurchaseOrders());
    }, [dispatch]);

    useEffect(() => {
        if (selectedOrder?.items) {
            const products = selectedOrder.products || [];
            const items = selectedOrder.items.map((item) => {
                const alreadyReceived = products
                    .filter(p => p.po_item_id === item.id)
                    .reduce((sum, p) => sum + (Number(p.received_qty) || 0), 0);
                const remaining = Math.max(0, (Number(item.quantity) || 0) - alreadyReceived);
                return {
                    ...item,
                    alreadyReceived,
                    remaining,
                    receivedQty: remaining > 0 ? String(remaining) : "0",
                    image: null,
                    preview: null
                };
            });
            setReceiveItems(items);
        }
    }, [selectedOrder]);

    let allUploadedQuotes = [];
    if (selectedOrders?.purchaseRequest?.quoteDocument) {
        try {
            allUploadedQuotes = typeof selectedOrders.purchaseRequest.quoteDocument === "string"
                ? JSON.parse(selectedOrders.purchaseRequest.quoteDocument).quotes || []
                : selectedOrders.purchaseRequest.quoteDocument.quotes || [];
        } catch (err) {
            console.error("Invalid quoteDocument JSON", err);
        }
    }

    const openReceiveDialog = async (request) => {
        setSelectedOrder(request);
        setExpandedReceiveItemIndex(null);
        // Auto-set PR from PO's linked purchaseRequest
        const linkedPR = request.purchaseRequest
            ? { id: request.purchaseRequest.id, label: request.purchaseRequest.prNumber || request.purchaseRequest.pr_number }
            : null;
        setReceiveSelectedPR(linkedPR);
        // Load all PRs for manual selection
        setPrsLoading(true);
        try {
            const res = await api.get('/procurement/purchase-requests?limit=200');
            const prs = res.data?.data?.purchaseRequests || res.data?.purchaseRequests || [];
            setAvailablePRs(prs.map(pr => ({ id: pr.id, label: pr.prNumber || pr.pr_number })));
        } catch (e) {
            setAvailablePRs([]);
        } finally {
            setPrsLoading(false);
        }
        setOpenReceive(true);
    };

    const handleCloseApprove = () => {
        setApproveDialogOpen(false);
        setSelectedOrders(null);
        setActionError('');
    };

    const handleCloseReject = () => {
        setRejectDialogOpen(false);
        setSelectedOrders(null);
        setRejectionReason('');
        setActionError('');
    };

    const handleCloseDetails = () => {
        setDetailsOpen(false);
        setSelectedOrders(null);
        setExpandedDialogItemIndex(null);
    };

    const handleReject = async () => {
        if (!selectedOrders || !rejectionReason.trim()) {
            setActionError('Rejection reason is required');
            return;
        }

        if (rejectionReason.trim().length < 10) {
            setActionError('Rejection reason must be at least 10 characters');
            return;
        }

        setActionLoading(true);
        setActionError('');

        try {
            await dispatch(
                rejectPurchaseOrder({
                    id: selectedOrders.id,
                    rejectionReason: rejectionReason.trim(),
                })
            ).unwrap();
            handleCloseReject();
            dispatch(fetchPurchaseOrders());
        } catch (err) {
            setActionError(err.message || 'Failed to reject purchase request');
        } finally {
            setActionLoading(false);
        }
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

    const handleDownloadPDF = async () => {
        if (!selectedOrders) return;

        try {
            const doc = new jsPDF("p", "mm", "a4");
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 15;
            let yPosition = margin;

            doc.setFontSize(18);
            doc.setTextColor(41, 128, 185);
            doc.setFont(undefined, "bold");
            doc.text("Purchase Order Report", margin, yPosition);
            yPosition += 10;

            doc.setFontSize(11);
            doc.setTextColor(100, 100, 100);
            doc.setFont(undefined, "normal");
            doc.text("Ninja Media Procurement System", margin, yPosition);
            yPosition += 8;

            doc.setDrawColor(41, 128, 185);
            doc.line(margin, yPosition, pageWidth - margin, yPosition);
            yPosition += 10;

            // Details
            doc.setFontSize(10);
            doc.setTextColor(0);
            doc.setFont(undefined, "bold");
            doc.text("Order Information", margin, yPosition);
            yPosition += 6;
            doc.setFont(undefined, "normal");
            doc.text(`PO Number: ${selectedOrders.poNumber || "N/A"}`, margin, yPosition);
            doc.text(`PR Number: ${selectedOrders.purchaseRequest?.prNumber || "N/A"}`, margin + 80, yPosition);
            yPosition += 6;
            doc.text(`Supplier: ${selectedOrders.supplier?.name || "N/A"}`, margin, yPosition);
            doc.text(`Order Date: ${selectedOrders.orderDate || "N/A"}`, margin + 80, yPosition);
            yPosition += 10;

            // Standardized Quote Details Table
            if (allUploadedQuotes.length > 0) {
                doc.setFont(undefined, "bold");
                doc.setFontSize(12);
                doc.text("Quote Details", margin, yPosition);
                yPosition += 6;

                const quoteRows = allUploadedQuotes.map((q, idx) => {
                    const anyQuoteCeoApproved = allUploadedQuotes.some(quote => quote.ceoApprovedBy);
                    const thisQuoteSelectedByCeo = !!q.ceoApprovedBy;
                    const thisQuoteRejectedByCeo = anyQuoteCeoApproved && !thisQuoteSelectedByCeo;

                    const managerStatus = thisQuoteRejectedByCeo ? 'REJECTED'
                        : (q.managerApprovedBy || q.approverApprovedBy) ? 'APPROVED'
                            : (q.status === 'REJECTED' ? 'REJECTED' : 'PENDING');

                    const managerReasons = [q.approverApprovalReason, q.managerApprovalReason].filter(Boolean).join(", ");

                    const accountsStatus = thisQuoteRejectedByCeo ? 'REJECTED'
                        : q.accountsApprovedBy ? 'APPROVED'
                            : (q.status === 'REJECTED' ? 'REJECTED' : 'PENDING');

                    const ceoStatus = thisQuoteSelectedByCeo ? 'APPROVED' : thisQuoteRejectedByCeo ? 'REJECTED' : 'PENDING';

                    return [
                        q.quoteNumber || `Q${idx + 1}`,
                        q.supplierName || "-",
                        `Rs. ${q.price || 0}`,
                        managerStatus,
                        managerReasons || "-",
                        accountsStatus,
                        q.accountsApprovalReason || "-",
                        ceoStatus
                    ];
                });

                autoTable(doc, {
                    startY: yPosition,
                    head: [["Quote No", "Supplier", "Price", "Mngr Stat", "Mngr Reason", "Acc Stat", "Acc Reason", "CEO Stat"]],
                    body: quoteRows,
                    theme: "grid",
                    styles: { fontSize: 7, cellPadding: 1.5 },
                    headStyles: { fillColor: [41, 128, 185] },
                    margin: { left: margin, right: margin }
                });

                yPosition = doc.lastAutoTable.finalY + 10;
            }

            // Items Table
            doc.setFont(undefined, "bold");
            doc.setFontSize(12);
            doc.text("Items", margin, yPosition);
            yPosition += 6;

            const itemRows = (selectedOrders.items || []).map((item, idx) => [
                idx + 1,
                item.itemDescription,
                item.quantity,
                formatCurrency(item.unitPrice),
                `${item.gstRate}%`,
                formatCurrency(item.totalAmount)
            ]);

            autoTable(doc, {
                startY: yPosition,
                head: [["S.No", "Description", "Qty", "Unit Price", "GST", "Total"]],
                body: itemRows,
                headStyles: { fillColor: [41, 128, 185] },
                margin: { left: margin, right: margin }
            });

            doc.save(`PO_${selectedOrders.poNumber}.pdf`);
        } catch (err) {
            console.error("PDF Fail:", err);
        }
    };

    const handleApprove = async () => {
        if (!selectedOrders) return;

        setActionLoading(true);
        setActionError('');

        try {
            await dispatch(approvePurchaseOrder(selectedOrders.id)).unwrap();
            handleCloseApprove();
            dispatch(fetchPurchaseOrders());
        } catch (err) {
            setActionError(err.message || 'Failed to approve purchase request');
        } finally {
            setActionLoading(false);
        }
    };

    const handleViewDetails = (request) => {
        setSelectedOrders(request);
        setExpandedDialogItemIndex(null);
        setDetailsOpen(true);
    };

    const isFullyReceived = (request) => {
        if (request.status === 'RECEIVED') return true;

        const items = request.items || [];
        const products = request.products || [];

        if (items.length === 0) return false;

        return items.every(item => {
            const receivedQty = products
                .filter(p => p.po_item_id === item.id)
                .reduce((sum, p) => sum + Number(p.received_qty), 0);
            return receivedQty >= item.quantity;
        });
    };

    const handleOrderPDF = (purchaseOrder) => {
        if (!purchaseOrder.pdfPath) {
            setSnackbar({
                open: true,
                message: 'PDF not available for this Purchase Order',
                severity: 'warning'
            });
            return;
        }

        // Open in a new tab
        const pdfUrl = `${apiUrl}${purchaseOrder.pdfPath}`;
        window.open(pdfUrl, '_blank');
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
        }).format(amount || 0);
    };

    const handleOpenApprove = (request) => {
        setSelectedOrders(request);
        setApproveDialogOpen(true);
        setActionError('');
    };

    const handleOpenReject = (request) => {
        setSelectedOrders(request);
        setRejectDialogOpen(true);
        setRejectionReason('');
        setActionError('');
    };

    const getTaxValues = (item = {}) => {
        const hasIGST = (item.igst || 0) > 0;

        return {
            cgst: hasIGST ? 0 : item.cgst || 0,
            sgst: hasIGST ? 0 : item.sgst || 0,
            igst: hasIGST ? item.igst || 0 : 0,
        };
    };

    const items = selectedOrders?.items || [];

    const showIGST = items.some(
        (item) => Number(item?.dynamicFields?.IGST || 0) > 0
    );

    const showCGSTSGST = !showIGST;

    const showDiscountWithTax = items.some(
        item => (item.taxDiscountAmount || 0) > 0
    );

    const showDiscountWithoutTax = items.some(
        item => (item.discountAmount || 0) > 0
    );

    const showExtraWithTax = items.some(
        item => (item.taxExtraChargeAmount || 0) > 0
    );

    const showExtraWithoutTax = items.some(
        item => (item.extraChargeAmount || 0) > 0
    );

    const discountColSpan =
        (showDiscountWithTax ? 1 : 0) +
        (showDiscountWithoutTax ? 1 : 0);

    const extraChargeColSpan =
        (showExtraWithTax ? 1 : 0) +
        (showExtraWithoutTax ? 1 : 0);

    const navigate = useNavigate();

    const handlePreviewPO = async (poId) => {
        try {
            // 1. Fetch design configuration for this specific PO
            const response = await api.get(`/po-design/${poId}`);
            const design = response.data?.data;

            // 2. Determine template path and navigate
            if (design && design.selectedTemplate) {
                const template = design.selectedTemplate;

                if (template === 'style1') {
                    navigate(`/user-template1?poId=${poId}`);
                } else if (template === 'style2') {
                    navigate(`/user-template2?poId=${poId}`);
                } else if (template === 'custom') {
                    navigate(`/user-defined-template/${poId}`);
                } else {
                    // Default or 'default' string
                    navigate(`/purchase-order-template?poId=${poId}`);
                }
            } else {
                // Fallback to default if no design exists
                navigate(`/purchase-order-template?poId=${poId}`);
            }
        } catch (error) {
            console.error("Failed to fetch PO design:", error);
            // On error, still navigate to default template
            navigate(`/purchase-order-template?poId=${poId}`);
        }
    };

    const handleRejectPO = async (id) => {

        try {
            const reason = window.prompt('Provide a rejection reason (minimum 10 characters).');

            if (!reason || reason.trim().length < 10) {
                const msg = 'Rejection reason must be at least 10 characters.';
                setActionError(msg);
                setSnackbar({
                    open: true,
                    message: msg,
                    severity: 'error'
                });
                return;
            }

            const response = await dispatch(
                rejectPurchaseOrder({
                    id,
                    reason: { remark: reason.trim() }
                })
            ).unwrap();

            const msg = response?.message || 'Purchase order rejected successfully';
            setSnackbar({
                open: true,
                message: msg,
                severity: 'success'
            });
        } catch (error) {
            console.error("Failed to reject PO:", error);
        }
    };

    const handleDeliveredProduct = async () => {
        if (!selectedOrder || !productImage) return;

        const formData = new FormData();
        formData.append("pr_id", selectedOrder.purchaseRequest.id);
        formData.append("po_id", selectedOrder.id);
        formData.append("product_image", productImage);
        formData.append("status", "DELIVERED");

        try {
            await dispatch(createProductsToReceived(formData)).unwrap();

            setOpenReceive(false);
            setProductImage(null);
            setSelectedOrder(null);

        } catch (error) {
            console.error("Failed to deliver product:", error);
        }
    };


    const getApprovalLevelName = (level, approver) => {
        const role = approver?.role?.toUpperCase();
        if (role === 'CEO') return 'CEO';
        if (role === 'MANAGER') {
            const dept = approver?.department || '';
            if (/accounts|finance/i.test(dept)) return 'Finance';
            return 'Manager';
        }
        if (level === 1) return 'Manager';
        if (level === 2) return 'CEO';
        if (level === 3) return 'Finance';
        return `Step ${level}`;
    };

    const getPriorityColor = (priority) => {
        const colors = {
            LOW: 'info',
            MEDIUM: 'warning',
            HIGH: 'error',
            URGENT: 'error',
        };
        return colors[priority?.toUpperCase()] || 'default';
    };

    const handleQtyChange = (index, value) => {
        const updated = [...receiveItems];
        updated[index].receivedQty = value;
        setReceiveItems(updated);
    };

    const handleImageUpload = (index, file) => {
        const updated = [...receiveItems];

        updated[index].image = file;
        updated[index].preview = URL.createObjectURL(file);

        setReceiveItems(updated);
    };

    const handleConfirmReceive = async () => {

        const formData = new FormData();

        formData.append("po_id", selectedOrder.id);
        if (receiveSelectedPR?.id) {
            formData.append("pr_id", receiveSelectedPR.id);
        }

        const items = [];

        receiveItems.forEach((item, index) => {

            items.push({
                po_item_id: item.id,
                received_qty: item.receivedQty
            });

            if (item.image) {
                formData.append(`image_${index}`, item.image);
            }

        });

        formData.append("items", JSON.stringify(items));

        try {

            await dispatch(createProductsToReceived(formData)).unwrap();

            setOpenReceive(false);
            setExpandedReceiveItemIndex(null);
            dispatch(fetchPurchaseOrders());

            setSnackbar({
                open: true,
                message: "Products received successfully",
                severity: 'success'
            });

        } catch (error) {

            console.error("Receive Error:", error);

            const message =
                error?.message ||
                error?.data?.message ||
                "Failed to receive products";

            setSnackbar({
                open: true,
                message: message,
                severity: 'error'
            });

        }

    };


    return (
        <>
            <Box>
                {error && (
                    <Alert severity="error" sx={{ mb: 3 }}>
                        {error}
                    </Alert>
                )}

                <Paper elevation={1} sx={{ p: { xs: 1, md: 3 }, mb: 3 }}>
                    <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                        <Table sx={{ minWidth: { xs: 300, lg: 800 } }} aria-label="approved purchase orders table">
                            <TableHead>
                                <TableRow>
                                    {/* S.No — always */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, px: { xs: 1, md: 2 }, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>S.No</TableCell>

                                    {/* PR Number — tablet+ */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', sm: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>PR Number</TableCell>

                                    {/* PO No & Dept — always */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, px: { xs: 1, md: 2 }, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>PO No & Dept</TableCell>

                                    {/* Order Date — desktop only */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>Order Date</TableCell>

                                    {/* Supplier — tablet+ */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', sm: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>Supplier</TableCell>

                                    {/* Ordered By — desktop only */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>Ordered By</TableCell>

                                    {/* Items — desktop only */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none' }}>Items</TableCell>

                                    {/* Amount — always */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Amount</TableCell>

                                    {/* Actions — desktop only */}
                                    <TableCell align="center" sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>

                                    {/* Expand toggle — mobile & tablet (hidden on lg+) */}
                                    <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', py: 2.5, display: { xs: 'table-cell', lg: 'none' }, borderBottom: 'none', width: 40 }} />
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {paginatedOrders.map((request, index) => {
                                    const isExpanded = expandedPoId === request.id;
                                    return (
                                        <React.Fragment key={request.id}>
                                            <TableRow hover sx={{ '&:hover': { bgcolor: 'rgba(0,0,0,0.02)' } }}>

                                                {/* S.No — always */}
                                                <TableCell sx={{ width: { xs: '30px', md: 'auto' }, fontWeight: 600, px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                    {(page - 1) * itemsPerPage + index + 1}
                                                </TableCell>

                                                {/* PR Number — tablet+ */}
                                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                    <Typography variant="body2">{request.purchaseRequest?.prNumber || request.purchaseRequest?.pr_number || 'N/A'}</Typography>
                                                </TableCell>

                                                {/* PO No & Dept — always */}
                                                <TableCell sx={{ px: { xs: 1, md: 2 } }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 800, color: '#1e293b', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{request.poNumber || `PO-${request.id}`}</Typography>
                                                    <Typography variant="caption" sx={{ color: '#64748b', fontSize: { xs: '0.65rem', md: '0.75rem' } }}>{request.department || 'Procurement'}</Typography>
                                                </TableCell>

                                                {/* Order Date — desktop only */}
                                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Typography variant="body2">{new Date(request.orderDate).toLocaleDateString()}</Typography>
                                                </TableCell>

                                                {/* Supplier — tablet+ */}
                                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{request.supplier?.name || 'N/A'}</Typography>
                                                </TableCell>

                                                {/* Ordered By — desktop only */}
                                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                        <Avatar sx={{ width: 24, height: 24, fontSize: '0.75rem', bgcolor: 'primary.main' }}>
                                                            {(request.orderedBy?.businessName || 'O').charAt(0)}
                                                        </Avatar>
                                                        <Typography variant="body2">{request.orderedBy?.businessName || 'N/A'}</Typography>
                                                    </Box>
                                                </TableCell>

                                                {/* Items — desktop only */}
                                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#0085db' }}>{request.items?.length || 0}</Typography>
                                                </TableCell>

                                                {/* Amount — always */}
                                                <TableCell>
                                                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#10b981', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                        {formatCurrency(request.items?.[0]?.totalAmount)}
                                                    </Typography>
                                                </TableCell>

                                                {/* Actions — desktop only */}
                                                <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5 }}>
                                                        <Tooltip title="View Details"><IconButton size="small" onClick={() => handleViewDetails(request)}><ViewIcon fontSize="small" /></IconButton></Tooltip>
                                                        <Tooltip title="View PDF"><IconButton size="small" sx={{ color: '#E53935' }} onClick={() => handlePreviewPO(request.id)}><PictureAsPdfIcon fontSize="small" /></IconButton></Tooltip>
                                                        {['ADMIN', 'CEO'].includes(user?.role) && !isFullyReceived(request) && (
                                                            <Tooltip title="Mark as Received"><IconButton size="small" color="success" onClick={() => openReceiveDialog(request)}><ApproveIcon fontSize="small" /></IconButton></Tooltip>
                                                        )}
                                                    </Box>
                                                </TableCell>

                                                {/* Expand toggle — mobile & tablet */}
                                                <TableCell align="center" sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 1 }}>
                                                    <IconButton size="small" onClick={() => setExpandedPoId(isExpanded ? null : request.id)}>
                                                        {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                                    </IconButton>
                                                </TableCell>

                                            </TableRow>

                                            {/* Expanded row — mobile & tablet */}
                                            <TableRow>
                                                <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={11}>
                                                    <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                        <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: { xs: 'block', lg: 'none' } }}>
                                                            <Grid container spacing={2}>

                                                                {/* PR Number — mobile only (tablet already shows in main row) */}
                                                                <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>PR Number</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{request.purchaseRequest?.prNumber || request.purchaseRequest?.pr_number || 'N/A'}</Typography>
                                                                </Grid>

                                                                {/* Order Date — both mobile & tablet */}
                                                                <Grid item xs={6} sm={4}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Order Date</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{new Date(request.orderDate).toLocaleDateString()}</Typography>
                                                                </Grid>

                                                                {/* Supplier — mobile only (tablet already shows in main row) */}
                                                                <Grid item xs={12} sx={{ display: { sm: 'none' } }}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Supplier</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1e40af' }}>{request.supplier?.name || 'N/A'}</Typography>
                                                                </Grid>

                                                                {/* Ordered By — both mobile & tablet */}
                                                                <Grid item xs={12} sm={4}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Ordered By</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{request.orderedBy?.businessName || 'N/A'}</Typography>
                                                                </Grid>

                                                                {/* Items — both mobile & tablet */}
                                                                <Grid item xs={6} sm={4}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Items</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#0085db' }}>{request.items?.length || 0}</Typography>
                                                                </Grid>

                                                                {/* Actions */}
                                                                <Grid item xs={12}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                                    <Stack direction="row" spacing={1} flexWrap="wrap">
                                                                        <Button size="small" variant="outlined" sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }} onClick={() => handleViewDetails(request)} startIcon={<ViewIcon sx={{ fontSize: 14 }} />}>View</Button>
                                                                        <Button size="small" variant="outlined" sx={{ textTransform: 'none', color: '#E53935', borderColor: '#E53935' }} onClick={() => handlePreviewPO(request.id)} startIcon={<PictureAsPdfIcon sx={{ fontSize: 14 }} />}>PDF</Button>
                                                                        {['ADMIN', 'CEO'].includes(user?.role) && !isFullyReceived(request) && (
                                                                            <Button size="small" variant="contained" color="success" onClick={() => openReceiveDialog(request)} startIcon={<ApproveIcon sx={{ fontSize: 14 }} />} sx={{ textTransform: 'none', bgcolor: '#10b981' }}>Receive</Button>
                                                                        )}
                                                                    </Stack>
                                                                </Grid>

                                                            </Grid>
                                                        </Box>
                                                    </Collapse>
                                                </TableCell>
                                            </TableRow>

                                        </React.Fragment>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                   
                    <Box sx={{
                        p: 2,
                        display: 'flex',
                        flexDirection: { xs: isUltraCompact ? 'column' : 'row', sm: 'row' },
                        gap: isUltraCompact ? 2 : 0,
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        bgcolor: 'white',
                        border: '1px solid #E2E8F0',
                        borderTop: 'none',
                        borderRadius: '0 0 16px 16px'
                    }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="body2" color="textSecondary">Rows per page:</Typography>
                            <Select
                                value={itemsPerPage}
                                onChange={(e) => { setItemsPerPage(e.target.value); setPage(1); }}
                                variant="outlined"
                                size="small"
                                sx={{ borderRadius: '8px', minWidth: '70px' }}
                            >
                                {[5, 10, 50, 100].map(val => <MenuItem key={val} value={val}>{val}</MenuItem>)}
                            </Select>
                        </Box>
                        <Pagination
                            count={Math.ceil(approvedOrders.length / itemsPerPage)}
                            page={page}
                            onChange={(e, v) => setPage(v)}
                            color="primary"
                            shape="rounded"
                            sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                        />
                    </Box>
                </Paper>
                <POanalytics />

                {/* Details Dialog */}
                <Dialog open={detailsOpen} onClose={handleCloseDetails} maxWidth="md" fullWidth>
                    <DialogTitle>
                        Purchase Orders Details - {selectedOrders?.poNumber || `PR-${selectedOrders?.id}`}
                    </DialogTitle>
                    <DialogContent dividers sx={{ position: "relative" }}>
                        {selectedOrders && (
                            <>
                                {/* 🔥 Ninja Logo - Top Right */}
                                <Box
                                    component="img"
                                    src={NinjaLogo}
                                    alt="Ninja Logo"
                                    sx={{
                                        position: "absolute",
                                        top: 16,
                                        right: 24,
                                        height: 80,
                                        objectFit: "contain"
                                    }}
                                />
                                <Box>
                                    <Grid container spacing={2}>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Purchase Request ID:</strong>
                                            </Typography>
                                            <Typography variant="body1">{selectedOrders.purchaseRequest?.prNumber || selectedOrders.purchaseRequest?.pr_number}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Ordered Date:</strong>
                                            </Typography>
                                            <Typography variant="body1">{formatDialogDate(selectedOrders.orderDate)}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Order By:</strong>
                                            </Typography>
                                            <Typography variant="body1">{selectedOrders.orderedBy?.business_name}</Typography>
                                            <Typography variant="body1">{selectedOrders.orderedBy?.address}</Typography>
                                            <Typography variant="body1">GST:{selectedOrders.orderedBy?.gstin}</Typography>
                                            <Typography variant="body1">PAN:{selectedOrders.orderedBy?.pan}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Order To:</strong>
                                            </Typography>
                                            <Typography variant="body1">{selectedOrders.supplier?.name}</Typography>
                                            <Typography variant="body1">{selectedOrders.supplier?.address}</Typography>
                                            <Typography variant="body1">GST:{selectedOrders.supplier?.gstNumber}</Typography>
                                            <Typography variant="body1">PAN:{selectedOrders.supplier?.panNumber}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Requested By:</strong>
                                            </Typography>
                                            <Typography variant="body1">
                                                {selectedOrders.requester
                                                    ? `${selectedOrders.requester.firstName} ${selectedOrders.requester.lastName}`
                                                    : 'Unknown'}
                                            </Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Expected Delivery Date:</strong>
                                            </Typography>
                                            <Typography variant="body1">{formatDateTime(selectedOrders.expectedDeliveryDate)}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary" >
                                                <strong>Total Amount:</strong>
                                            </Typography>
                                            <Typography variant="h6" color="primary">
                                                {formatCurrency(selectedOrders.items?.[0]?.totalAmount)}
                                            </Typography>
                                        </Grid>
                                    </Grid>

                                    <Divider sx={{ my: 2 }} />

                                    <Typography variant="h6" gutterBottom m={2}>
                                        Items
                                    </Typography>
                                    <TableContainer>
                                        <Table size="small">
                                            <TableHead sx={{
                                                background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                                                '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                                            }}>
                                                <TableRow>
                                                    <TableCell rowSpan={2}>Description</TableCell>
                                                    <TableCell rowSpan={2} align="right">Quantity</TableCell>
                                                    <TableCell rowSpan={2} align="right">Unit Price</TableCell>
                                                    <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>GST%</TableCell>

                                                    {showCGSTSGST && (
                                                        <>
                                                            <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>CGST</TableCell>
                                                            <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>SGST</TableCell>
                                                        </>
                                                    )}

                                                    {showIGST && (
                                                        <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>IGST</TableCell>
                                                    )}

                                                    {discountColSpan > 0 && (
                                                        <TableCell align="center" colSpan={discountColSpan} sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                            Discount
                                                        </TableCell>
                                                    )}

                                                    {extraChargeColSpan > 0 && (
                                                        <TableCell align="center" colSpan={extraChargeColSpan} sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                            Extra Charges
                                                        </TableCell>
                                                    )}

                                                    <TableCell rowSpan={2} align="right">
                                                        Total Amount
                                                    </TableCell>
                                                    <TableCell rowSpan={2} align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, width: 36 }} />
                                                </TableRow>
                                                <TableRow>
                                                    {showDiscountWithTax && (
                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>With Tax</TableCell>
                                                    )}
                                                    {showDiscountWithoutTax && (
                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Without Tax</TableCell>
                                                    )}

                                                    {showExtraWithTax && (
                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>With Tax</TableCell>
                                                    )}
                                                    {showExtraWithoutTax && (
                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Without Tax</TableCell>
                                                    )}
                                                </TableRow>

                                            </TableHead>


                                            <TableBody>
                                                {items.map((item, idx) => {
                                                    const isExpanded = expandedDialogItemIndex === idx;
                                                    return (
                                                        <React.Fragment key={idx}>
                                                            <TableRow>
                                                                <TableCell>{item.itemDescription}</TableCell>
                                                                <TableCell align="right">{item.quantity}</TableCell>
                                                                <TableCell align="right">{formatCurrency(item.unitPrice)}</TableCell>
                                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{item.gstRate}%</TableCell>

                                                                {showCGSTSGST && (
                                                                    <>
                                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(item.cgstAmount || 0)}</TableCell>
                                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(item.sgstAmount || 0)}</TableCell>
                                                                    </>
                                                                )}

                                                                {showIGST && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(item.igstAmount || 0)}</TableCell>
                                                                )}

                                                                {showDiscountWithTax && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(item.taxDiscountAmount || 0)}</TableCell>
                                                                )}
                                                                {showDiscountWithoutTax && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(item.discountAmount || 0)}</TableCell>
                                                                )}

                                                                {showExtraWithTax && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(item.taxExtraChargeAmount || 0)}</TableCell>
                                                                )}
                                                                {showExtraWithoutTax && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(item.extraChargeAmount || 0)}</TableCell>
                                                                )}

                                                                <TableCell align="right">{formatCurrency(item.totalAmount)}</TableCell>
                                                                <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 0.5 }}>
                                                                    <IconButton size="small" onClick={() => setExpandedDialogItemIndex(isExpanded ? null : idx)}>
                                                                        {isExpanded ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                                                                    </IconButton>
                                                                </TableCell>
                                                            </TableRow>

                                                            <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                                <TableCell colSpan={5} sx={{ p: 0 }}>
                                                                    <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                                        <Box sx={{ p: 2 }}>
                                                                            <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                                GST / Charges:
                                                                            </Typography>
                                                                            <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                                                                                GST: {item.gstRate || 0}%
                                                                                {showCGSTSGST ? ` | CGST: ${formatCurrency(item.cgstAmount || 0)} | SGST: ${formatCurrency(item.sgstAmount || 0)}` : ''}
                                                                                {showIGST ? ` | IGST: ${formatCurrency(item.igstAmount || 0)}` : ''}
                                                                            </Typography>
                                                                            {(showDiscountWithTax || showDiscountWithoutTax || showExtraWithTax || showExtraWithoutTax) && (
                                                                                <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                                                                                    {showDiscountWithTax ? `Discount (With Tax): ${formatCurrency(item.taxDiscountAmount || 0)} ` : ''}
                                                                                    {showDiscountWithoutTax ? `Discount (Without Tax): ${formatCurrency(item.discountAmount || 0)} ` : ''}
                                                                                    {showExtraWithTax ? `Extra (With Tax): ${formatCurrency(item.taxExtraChargeAmount || 0)} ` : ''}
                                                                                    {showExtraWithoutTax ? `Extra (Without Tax): ${formatCurrency(item.extraChargeAmount || 0)}` : ''}
                                                                                </Typography>
                                                                            )}

                                                                            {item.remarks && (
                                                                                <Box sx={{ mb: 2 }}>
                                                                                    <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                                        Item Remarks:
                                                                                    </Typography>
                                                                                    <Typography variant="body2" color="textSecondary">{item.remarks}</Typography>
                                                                                </Box>
                                                                            )}

                                                                            {item.purchaseImage && (
                                                                                <Box sx={{ mb: 2 }}>
                                                                                    <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                                        Purchase Image:
                                                                                    </Typography>
                                                                                    <img
                                                                                        src={apiUrl + '/' + item.purchaseImage}
                                                                                        alt={item.itemDescription}
                                                                                        style={{
                                                                                            maxWidth: '100px',
                                                                                            maxHeight: '100px',
                                                                                            borderRadius: '4px',
                                                                                            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                                                                            cursor: 'pointer'
                                                                                        }}
                                                                                        onClick={() => window.open(apiUrl + '/' + item.purchaseImage, '_blank')}
                                                                                    />
                                                                                </Box>
                                                                            )}

                                                                            {item.imgUrl && (
                                                                                <Box sx={{ mb: 2 }}>
                                                                                    <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                                        Image URL:
                                                                                    </Typography>
                                                                                    <a href={item.imgUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'blue', textDecoration: 'underline' }}>
                                                                                        View Image
                                                                                    </a>
                                                                                </Box>
                                                                            )}
                                                                        </Box>
                                                                    </Collapse>
                                                                </TableCell>
                                                            </TableRow>
                                                        </React.Fragment>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                    <Divider sx={{ my: 2 }} />

                                    <Typography variant="h6" gutterBottom>
                                        Approval Workflow
                                    </Typography>
                                    <List>
                                        {[...(selectedOrders.approvals || [])]
                                            .sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0))
                                            .map((approval, idx) => (
                                                <ListItem key={idx}>
                                                    <ListItemText
                                                        primary={`Level ${idx + 1} - ${approval.approver?.firstName} ${approval.approver?.lastName}`}
                                                        secondary={`Status: ${approval.status} ${approval.decidedAt ? `- ${formatDateTime(approval.decidedAt)}` : ''}`}
                                                    />
                                                    <Chip
                                                        label={approval.status}
                                                        color={
                                                            approval.status === 'APPROVED'
                                                                ? 'success'
                                                                : approval.status === 'REJECTED'
                                                                    ? 'error'
                                                                    : 'warning'
                                                        }
                                                        size="small"
                                                    />
                                                </ListItem>
                                            ))}
                                    </List>

                                    <Divider sx={{ my: 2 }} />

                                    {selectedOrders?.signature && (
                                        <Box
                                            sx={{
                                                display: "flex",
                                                justifyContent: "flex-end",
                                                mt: 4
                                            }}
                                        >
                                            <Box sx={{ textAlign: "center" }}>
                                                <Box mb={1}>
                                                    <img
                                                        src={selectedOrders.signature}
                                                        alt="Authorised Signature"
                                                        style={{
                                                            height: "60px",
                                                            objectFit: "contain"
                                                        }}
                                                    />
                                                </Box>

                                                <Typography>Authorise Signature</Typography>
                                            </Box>
                                        </Box>
                                    )}
                                </Box>
                            </>
                        )}
                    </DialogContent>
                    <DialogActions>
                        <Button
                            variant="contained"
                            color="primary"
                            startIcon={<PictureAsPdfIcon />}
                            onClick={handleDownloadPDF}
                            sx={{ mr: 'auto', ml: 2, textTransform: 'none' }}
                        >
                            Download Report
                        </Button>
                        <Button onClick={handleCloseDetails}>Close</Button>
                    </DialogActions>
                </Dialog>

                {/* Approve Dialog */}
                <Dialog open={approveDialogOpen} onClose={handleCloseApprove} maxWidth="sm" fullWidth>
                    <DialogTitle>Approve Purchase Orders</DialogTitle>
                    <DialogContent>
                        {actionError && (
                            <Alert severity="error" sx={{ mb: 2 }}>
                                {actionError}
                            </Alert>
                        )}
                        <Typography>
                            Are you sure you want to approve purchase order{' '}
                            <strong>{selectedOrders?.prNumber || `PR-${selectedOrders?.id}`}</strong>?
                        </Typography>
                        <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
                            Total Amount: {formatCurrency(selectedOrders?.totalAmount || 0)}
                        </Typography>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={handleCloseApprove} disabled={actionLoading}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleApprove}
                            variant="contained"
                            color="success"
                            startIcon={<ApproveIcon />}
                            disabled={actionLoading}
                        >
                            {actionLoading ? 'Approving...' : 'Approve'}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* Reject Dialog */}
                <Dialog open={rejectDialogOpen} onClose={handleCloseReject} maxWidth="sm" fullWidth>
                    <DialogTitle>Reject Purchase Request</DialogTitle>
                    <DialogContent>
                        {actionError && (
                            <Alert severity="error" sx={{ mb: 2 }}>
                                {actionError}
                            </Alert>
                        )}
                        <Typography gutterBottom>
                            Please provide a reason for rejecting purchase order{' '}
                            <strong>{selectedOrders?.prNumber || `PR-${selectedOrders?.id}`}</strong>:
                        </Typography>
                        <TextField
                            fullWidth
                            multiline
                            rows={4}
                            label="Rejection Reason"
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            helperText="Minimum 10 characters required"
                            sx={{ mt: 2 }}
                            autoFocus
                        />
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={handleCloseReject} disabled={actionLoading}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleReject}
                            variant="contained"
                            color="error"
                            startIcon={<RejectIcon />}
                            disabled={actionLoading || rejectionReason.trim().length < 10}
                        >
                            {actionLoading ? 'Rejecting...' : 'Reject'}
                        </Button>
                    </DialogActions>
                </Dialog>
            </Box>

            <Dialog open={openReceive} onClose={() => { setOpenReceive(false); setExpandedReceiveItemIndex(null); }} maxWidth="md" fullWidth>

                <DialogTitle>Receive Product</DialogTitle>

                <DialogContent>

                    <Grid container spacing={2} mt={2}>
                        <Grid item xs={6}>
                            <Autocomplete
                                fullWidth
                                options={availablePRs}
                                loading={prsLoading}
                                value={receiveSelectedPR}
                                onChange={(_, val) => setReceiveSelectedPR(val)}
                                getOptionLabel={(opt) => opt.label || ''}
                                isOptionEqualToValue={(opt, val) => opt.id === val?.id}
                                renderInput={(params) => (
                                    <TextField {...params} label="PR ID" size="small" />
                                )}
                            />
                        </Grid>

                        <Grid item xs={6}>
                            <TextField
                                fullWidth
                                label="PO ID"
                                value={selectedOrder?.poNumber || ""}
                            />
                        </Grid>
                    </Grid>

                    <Typography variant="subtitle1" sx={{ mt: 3 }}>
                        Ordered Items
                    </Typography>

                    <TableContainer component={Paper} sx={{ mt: 1 }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>Description</TableCell>
                                    <TableCell align="center">Ordered</TableCell>
                                    <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Already Received</TableCell>
                                    <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Remaining</TableCell>
                                    <TableCell align="center">Receive Qty</TableCell>
                                    <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Upload Image</TableCell>
                                    <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Preview</TableCell>
                                    <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, width: 36 }} />
                                </TableRow>
                            </TableHead>

                            <TableBody>

                                {receiveItems.map((item, index) => {
                                    const fullyReceived = item.remaining === 0;
                                    const isExpanded = expandedReceiveItemIndex === index;
                                    return (
                                        <React.Fragment key={index}>
                                            <TableRow sx={fullyReceived ? { bgcolor: '#f0fdf4' } : {}}>

                                                <TableCell>
                                                    {item.itemDescription}
                                                    {fullyReceived && (
                                                        <Chip label="Fully Received" size="small" sx={{ ml: 1, bgcolor: '#dcfce7', color: '#166534', fontWeight: 700, fontSize: '0.6rem' }} />
                                                    )}
                                                </TableCell>

                                                <TableCell align="center">
                                                    {item.quantity}
                                                </TableCell>

                                                <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: item.alreadyReceived > 0 ? '#0369a1' : '#94a3b8' }}>
                                                    {item.alreadyReceived}
                                                </TableCell>

                                                <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: fullyReceived ? '#166534' : '#dc2626' }}>
                                                    {item.remaining}
                                                </TableCell>

                                                <TableCell align="center">
                                                    <TextField
                                                        type="number"
                                                        size="small"
                                                        disabled={fullyReceived}
                                                        inputProps={{ min: 0, max: item.remaining }}
                                                        value={item.receivedQty}
                                                        onChange={(e) => {
                                                            const val = Math.min(Number(e.target.value), item.remaining);
                                                            handleQtyChange(index, String(val));
                                                        }}
                                                        sx={fullyReceived ? { '& .MuiInputBase-input': { color: '#94a3b8' } } : {}}
                                                    />
                                                </TableCell>

                                                <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>

                                                    <Button
                                                        variant="outlined"
                                                        component="label"
                                                    >
                                                        Upload

                                                        <input
                                                            type="file"
                                                            hidden
                                                            accept="image/*"
                                                            onChange={(e) =>
                                                                handleImageUpload(index, e.target.files[0])
                                                            }
                                                        />

                                                    </Button>

                                                </TableCell>

                                                <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>

                                                    {item.preview && (
                                                        <img
                                                            src={item.preview}
                                                            alt="preview"
                                                            style={{
                                                                width: 60,
                                                                height: 60,
                                                                objectFit: "cover",
                                                                borderRadius: 5
                                                            }}
                                                        />
                                                    )}

                                                </TableCell>

                                                <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 0.5 }}>
                                                    <IconButton size="small" onClick={() => setExpandedReceiveItemIndex(isExpanded ? null : index)}>
                                                        {isExpanded ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                                                    </IconButton>
                                                </TableCell>

                                            </TableRow>

                                            <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                <TableCell colSpan={8} sx={{ p: 0, borderBottom: '1px solid #e2e8f0' }}>
                                                    <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                        <Box sx={{ p: 2, bgcolor: '#f8fafc' }}>
                                                            <Grid container spacing={1.5}>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Already Received</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700, color: item.alreadyReceived > 0 ? '#0369a1' : '#94a3b8' }}>{item.alreadyReceived}</Typography>
                                                                </Grid>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Remaining</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700, color: fullyReceived ? '#166534' : '#dc2626' }}>{item.remaining}</Typography>
                                                                </Grid>
                                                                <Grid item xs={12}>
                                                                    <Button variant="outlined" component="label" size="small" sx={{ textTransform: 'none' }}>
                                                                        Upload Image
                                                                        <input
                                                                            type="file"
                                                                            hidden
                                                                            accept="image/*"
                                                                            onChange={(e) => handleImageUpload(index, e.target.files[0])}
                                                                        />
                                                                    </Button>
                                                                </Grid>
                                                                {item.preview && (
                                                                    <Grid item xs={12}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.5 }}>Preview</Typography>
                                                                        <img
                                                                            src={item.preview}
                                                                            alt="preview"
                                                                            style={{
                                                                                width: 72,
                                                                                height: 72,
                                                                                objectFit: "cover",
                                                                                borderRadius: 6
                                                                            }}
                                                                        />
                                                                    </Grid>
                                                                )}
                                                            </Grid>
                                                        </Box>
                                                    </Collapse>
                                                </TableCell>
                                            </TableRow>
                                        </React.Fragment>
                                    );
                                })}

                            </TableBody>

                        </Table>
                    </TableContainer>

                </DialogContent>

                <DialogActions>

                    <Button onClick={() => { setOpenReceive(false); setExpandedReceiveItemIndex(null); }}>
                        Cancel
                    </Button>

                    <Button
                        variant="contained"
                        color="success"
                        onClick={handleConfirmReceive}
                        disabled={receiveItems.every(item => item.remaining === 0)}
                    >
                        Confirm Receive
                    </Button>

                </DialogActions>

            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>
    );
};

export default PurchaseOrderApproval;
