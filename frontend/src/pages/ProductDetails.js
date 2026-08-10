import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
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
    Collapse,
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
    Pagination,
    Popover,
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
    Search as SearchIcon,
    DateRange as DateRangeIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
} from '@mui/icons-material';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import {
    ShoppingBag,
    TrendingUp,
    TrendingDown,
    CheckCircle as CheckCircleLucide,
    Clock,
    FileText as FileTextLucide,
    RefreshCw,
    Package as PackageIcon,
    X,
    ArrowRight as ArrowRightLucide
} from 'lucide-react';
import {
    BarChart,
    Bar,
    CartesianGrid,
    Cell,
    PieChart,
    Pie,
    ResponsiveContainer,
    Tooltip as RechartsTooltip,
    XAxis,
    YAxis,
    Legend,
} from 'recharts';
import api, { supplierAPI } from '../services/api';
import { DateRange } from 'react-date-range';
import 'react-date-range/dist/styles.css';
import 'react-date-range/dist/theme/default.css';
import AssignmentReturnIcon from '@mui/icons-material/AssignmentReturn';
import LocalAtmIcon from '@mui/icons-material/LocalAtm';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';

import {
    fetchPurchaseOrders,
    approvePurchaseOrder,
    rejectPurchaseOrder,
    updatePurchaseOrderStatus,
    createProductsToReceived,
    fetchProducts
} from '../store/slices/procurementSlice';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { amountInWords } from "../utils/amountInWords";
import logo from "../assets/images/Ninja_media_logo.png";

const StatCard = ({ title, value, icon, cornerPatternColor = '#ffae1f' }) => {
    return (
        <Card
            elevation={0}
            sx={{
                position: 'relative',
                overflow: 'hidden',
                borderRadius: '20px',
                background: '#ffffff',
                border: '1px solid #ebf1f6',
                height: '100%',
                transition: 'transform 0.2s ease-in-out',
                '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: '0 12px 24px rgba(0,0,0,0.05)'
                }
            }}
        >
            <Box
                sx={{
                    position: 'absolute',
                    top: -20,
                    right: -20,
                    width: 100,
                    height: 100,
                    borderRadius: '50%',
                    background: `${cornerPatternColor}15`,
                    zIndex: 0
                }}
            />
            <CardContent sx={{ position: 'relative', zIndex: 1, p: 3 }}>
                <Stack direction="row" spacing={2} alignItems="center" mb={2}>
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 48,
                            height: 48,
                            borderRadius: '12px',
                            backgroundColor: `${cornerPatternColor}15`,
                            color: cornerPatternColor
                        }}
                    >
                        {icon}
                    </Box>
                    <Typography
                        variant="subtitle2"
                        sx={{
                            color: '#5A6A85',
                            fontWeight: 600,
                            fontFamily: "'Plus Jakarta Sans', sans-serif"
                        }}
                    >
                        {title}
                    </Typography>
                </Stack>
                <Typography
                    variant="h4"
                    sx={{
                        fontWeight: 800,
                        color: '#2A3547',
                        fontFamily: "'Plus Jakarta Sans', sans-serif"
                    }}
                >
                    {value}
                </Typography>
            </CardContent>
        </Card>
    );
};

const ProductDetails = () => {
    const theme = useTheme();
    const isUltraCompact = useMediaQuery('(max-width:400px)');

    const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const PIE_COLORS = ['#10B981', '#F59E0B'];
    const SUPPLIER_COLORS = ['#6979F8', '#0EA5E9', '#16A34A', '#F59E0B', '#EF4444', '#8B5CF6', '#14B8A6', '#F97316'];


    const [selectedProducts, setSelectedProducts] = useState(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [expandedQuoteRows, setExpandedQuoteRows] = useState({});
    const [expandedPOItemRows, setExpandedPOItemRows] = useState({});
    const [approveDialogOpen, setApproveDialogOpen] = useState(false);
    const [actionError, setActionError] = useState('');
    const [actionLoading, setActionLoading] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [expandedId, setExpandedId] = useState(null);
    const [rejectPoDialogOpen, setRejectPoDialogOpen] = useState(false);
    const [poIdToReject, setPoIdToReject] = useState(null);

    const [openReceive, setOpenReceive] = useState(false);
    // const [selectedOrder, setSelectedOrder] = useState(null);
    const [productImage, setProductImage] = useState(null);

    const [previewImage, setPreviewImage] = useState(null);
    const [filterTab, setFilterTab] = useState('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [itemNameFilter, setItemNameFilter] = useState('');
    const [supplierFilter, setSupplierFilter] = useState('');
    const [fromDateFilter, setFromDateFilter] = useState(null);
    const [toDateFilter, setToDateFilter] = useState(null);
    const [dateRangeAnchorEl, setDateRangeAnchorEl] = useState(null);
    const [poItemOptions, setPoItemOptions] = useState([]);
    const [supplierOptions, setSupplierOptions] = useState([]);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const [sortAnchorEl, setSortAnchorEl] = useState(null);
    const [sortBy, setSortBy] = useState('date');
    const [sortOrder, setSortOrder] = useState('desc');

    const handleSortMenuOpen = (e) => setSortAnchorEl(e.currentTarget);
    const handleSortMenuClose = () => setSortAnchorEl(null);
    const handleSortSelect = (field) => { setSortBy(field); handleSortMenuClose(); };
    const handleOrderSelect = (order) => { setSortOrder(order); handleSortMenuClose(); };

    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success'
    });

    const handleCloseSnackbar = (event, reason) => {
        if (reason === 'clickaway') return;
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const dispatch = useDispatch();
    const { loading, error, products } = useSelector((state) => state.procurement);
    const { user } = useSelector((state) => state.auth);


    const receivedProducts = (products || []).filter(
        (product) => product.status === "DELIVERED"
    );

    // ─── Role-based access control filtering ───────────────────────────────────
    // CEO, ADMIN, Finance dept (any role) → see ALL products
    // Other dept MANAGER → their own + their dept's staff products + products they approved
    // Other dept STAFF   → only products they personally created (requester)
    const visibleProducts = useMemo(() => {
        if (!user) return [];

        const role = user.role;         // 'CEO' | 'ADMIN' | 'MANAGER' | 'STAFF'
        const dept = (user.department || '').toLowerCase();
        const uid = user.id;

        // Full access: CEO, ADMIN, Finance department (any role)
        const isFullAccess =
            role === 'CEO' ||
            role === 'ADMIN' ||
            dept === 'finance';

        if (isFullAccess) return receivedProducts;

        return receivedProducts.filter((product) => {
            const requester = product?.purchaseRequest?.requester;
            const requesterDept = (requester?.department || '').toLowerCase();
            const requesterId = requester?.id;

            if (role === 'MANAGER') {
                // 1. They are the requester themselves
                if (requesterId === uid) return true;

                // 2. Requester is in the same department (dept staff product)
                if (requesterDept && dept && requesterDept === dept) return true;

                // 3. Manager appears in PO or PR approvals for this product
                const prApprovals = product?.purchaseRequest?.approvals || [];
                const poApprovals = product?.purchaseOrder?.approvals || [];
                const allApprovals = [...prApprovals, ...poApprovals];
                const hasPermission = allApprovals.some(
                    (approval) => approval?.approver?.id === uid
                );
                if (hasPermission) return true;

                return false;
            }

            // STAFF: see only products they personally created
            return requesterId === uid;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [receivedProducts, user]);
    // ──────────────────────────────────────────────────────────────────────────


    useEffect(() => {
        dispatch((fetchPurchaseOrders()));
    }, [dispatch]);

    useEffect(() => {
        dispatch((fetchProducts()));
    }, [dispatch]);

    useEffect(() => {
        const fetchFilterOptions = async () => {
            try {
                const [poItemsRes, suppliersRes] = await Promise.all([
                    supplierAPI.getAllPoItems(),
                    supplierAPI.getSuppliers({ active: true, limit: 500 })
                ]);

                const poItemsRaw = poItemsRes?.data?.data || poItemsRes?.data || [];
                const poItemsList = Array.isArray(poItemsRaw) ? poItemsRaw : [];
                const itemNames = Array.from(
                    new Set(
                        poItemsList
                            .map((item) => (
                                item?.itemDescription ||
                                item?.name ||
                                item?.item_name ||
                                item?.productName ||
                                ''
                            ).trim())
                            .filter(Boolean)
                    )
                ).sort((a, b) => a.localeCompare(b));

                const suppliersRaw = suppliersRes?.data?.data?.suppliers || suppliersRes?.data?.suppliers || suppliersRes?.data || [];
                const suppliersList = Array.isArray(suppliersRaw) ? suppliersRaw : [];
                const supplierNames = Array.from(
                    new Set(
                        suppliersList
                            .map((supplier) => (supplier?.name || '').trim())
                            .filter(Boolean)
                    )
                ).sort((a, b) => a.localeCompare(b));

                setPoItemOptions(itemNames);
                setSupplierOptions(supplierNames);
            } catch (err) {
                console.error('Failed to fetch ProductDetails filter options', err);
            }
        };

        fetchFilterOptions();
    }, []);

    const refreshData = useCallback(() => {
        dispatch(fetchPurchaseOrders());
    }, [dispatch]);

    const openReceiveDialog = (request) => {
        setSelectedProducts(request);
        setOpenReceive(true);
    };

    const handleCloseApprove = () => {
        setApproveDialogOpen(false);
        setSelectedProducts(null);
        setActionError('');
    };

    const handleCloseReject = () => {
        setRejectDialogOpen(false);
        setSelectedProducts(null);
        setRejectionReason('');
        setActionError('');
    };

    const handleCloseDetails = () => {
        setDetailsOpen(false);
        setSelectedProducts(null);
    };

    const handleReject = async () => {
        if (!selectedProducts || !rejectionReason.trim()) {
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
                    id: selectedProducts.id,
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

    const handleApprove = async () => {
        if (!selectedProducts) return;

        setActionLoading(true);
        setActionError('');

        try {
            await dispatch(approvePurchaseOrder(selectedProducts.id)).unwrap();
            handleCloseApprove();
            dispatch(fetchPurchaseOrders());
        } catch (err) {
            setActionError(err.message || 'Failed to approve purchase request');
        } finally {
            setActionLoading(false);
        }
    };

    const handleViewDetails = (request) => {
        setSelectedProducts(request);
        setDetailsOpen(true);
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
        const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
        const pdfUrl = `${API_BASE}${purchaseOrder.pdfPath}`;
        window.open(pdfUrl, '_blank');
    };

    const formatCurrency = (amount) => {
        return "Rs. " + Number(amount || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    const handleOpenApprove = (request) => {
        setSelectedProducts(request);
        setApproveDialogOpen(true);
        setActionError('');
    };

    const handleOpenReject = (request) => {
        setSelectedProducts(request);
        setRejectDialogOpen(true);
        setRejectionReason('');
        setActionError('');
    };

    const toTaxNumber = (value) => {
        const parsed = Number(value ?? 0);
        return Number.isFinite(parsed) ? parsed : 0;
    };

    const getItemTaxMeta = (item = {}) => {
        const cgst = toTaxNumber(item.cgstAmount ?? item.cgst ?? item.dynamicFields?.CGST ?? 0);
        const sgst = toTaxNumber(item.sgstAmount ?? item.sgst ?? item.dynamicFields?.SGST ?? 0);
        const igst = toTaxNumber(item.igstAmount ?? item.igst ?? item.dynamicFields?.IGST ?? 0);
        const hasIGST = igst > 0 && cgst === 0 && sgst === 0;

        return { cgst, sgst, igst, hasIGST };
    };

    const items = selectedProducts?.purchaseOrder?.items || [];

    const showIGST = items.some((item) => getItemTaxMeta(item).hasIGST);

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

    // const formatCurrency = (amount) => {
    //     if (!amount && amount !== 0) return "-";
    //     return `₹${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    // };

    // // Helper: Format date
    // const formatDateTime = (date) => {
    //     if (!date) return "-";
    //     const d = new Date(date);
    //     if (isNaN(d)) return "-";
    //     return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    // };

    // Generate Product PDF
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

    const generateProductPDF = async (product) => {
        if (!product) return;

        try {
            const doc = new jsPDF("p", "mm", "a4");
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 15;
            let y = margin;

            // --- Header Section ---
            doc.setFontSize(22);
            doc.setFont(undefined, "bold");
            doc.text("Product Details", margin, y + 8);

            // Logo on Right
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

                doc.addImage(
                    logoStr, 'PNG',
                    pageWidth - margin - desiredWidth,
                    margin,
                    desiredWidth,
                    calculatedHeight
                );
            } catch (err) {
                console.error("Logo fetch failed:", err);
            }

            y += 20;

            // Sub-head
            doc.setFontSize(10);
            doc.setFont(undefined, "normal");
            doc.setTextColor(100);
            doc.text("Ninja Media", margin, y);
            y += 5;

            // Divider
            doc.setDrawColor(200);
            doc.line(margin, y, pageWidth - margin, y);
            y += 10;

            // --- 3 Column Summary Row ---
            const colWidth = (pageWidth - 2 * margin) / 3;
            const lineHeight = 4.5;
            const contentWidth = colWidth - 3;

            doc.setFontSize(9);
            doc.setTextColor(0);

            const drawInfoColumn = (title, lines, startX, startY) => {
                let yCursor = startY;
                doc.setFont(undefined, "bold");
                doc.text(title, startX, yCursor);
                yCursor += lineHeight;

                doc.setFont(undefined, "normal");
                (lines || []).forEach((line) => {
                    const wrapped = doc.splitTextToSize(String(line || "N/A"), contentWidth);
                    doc.text(wrapped, startX, yCursor);
                    yCursor += wrapped.length * lineHeight;
                });

                return yCursor;
            };

            const orderDate = product.purchaseOrder?.orderDate
                ? new Date(product.purchaseOrder.orderDate).toLocaleDateString()
                : "N/A";
            const orderBy = product.purchaseOrder?.orderedBy || {};
            const supplier = product.purchaseOrder?.supplier || {};

            const orderInfoEndY = drawInfoColumn(
                "Order Info",
                [
                    `PR Number: ${product.purchaseRequest?.prNumber || "N/A"}`,
                    `PO Number: ${product.purchaseOrder?.poNumber || "N/A"}`,
                    `Order Date: ${orderDate}`
                ],
                margin,
                y
            );

            const orderByEndY = drawInfoColumn(
                "Order By",
                [
                    orderBy.businessName || "N/A",
                    orderBy.address || "N/A",
                    `GST: ${orderBy.gstin || "N/A"}`,
                    `PAN: ${orderBy.pan || "N/A"}`
                ],
                margin + colWidth,
                y
            );

            const supplierEndY = drawInfoColumn(
                "Order To (Supplier)",
                [
                    supplier.name || "N/A",
                    supplier.address || "N/A",
                    `GST: ${supplier.gstNumber || "N/A"}`,
                    `PAN: ${supplier.panNumber || "N/A"}`
                ],
                margin + 2 * colWidth,
                y
            );

            y = Math.max(orderInfoEndY, orderByEndY, supplierEndY) + 6;

            // ===============================
            // PURCHASE REQUEST APPROVAL WORKFLOW
            // ===============================

            if (y > pageHeight - 60) {
                doc.addPage();
                y = margin;
            }

            doc.setFontSize(14);
            doc.setFont(undefined, "bold");
            doc.setTextColor(41, 128, 185);
            doc.text("Purchase Request Approval Workflow", margin, y);
            y += 8;

            doc.setFontSize(8);
            doc.setFont(undefined, "normal");
            doc.setTextColor(0);

            // ------------------------------
            // PR Info Table (NEW - before quote details)
            // ------------------------------
            const prInfo = product.purchaseRequest || {};
            const prItems = prInfo.items || [];

            autoTable(doc, {
                startY: y,
                head: [["PR Number", "Department", "Priority", "Item Name", "Qty", "Required Date", "Created By"]],
                body: prItems.length > 0
                    ? prItems.map((item, idx) => [
                        idx === 0 ? (prInfo.prNumber || "N/A") : "",           // show PR number only on first row
                        idx === 0 ? (prInfo.department || "N/A") : "",
                        idx === 0 ? (prInfo.priority || "N/A") : "",
                        item.itemDescription || "N/A",
                        item.quantity || "N/A",
                        idx === 0 ? (prInfo.requiredDate
                            ? new Date(prInfo.requiredDate).toLocaleDateString()
                            : "N/A") : "",
                        idx === 0 ? (prInfo.requester
                            ? `${prInfo.requester.firstName} ${prInfo.requester.lastName}`
                            : "N/A") : ""
                    ])
                    : [[
                        prInfo.prNumber || "N/A",
                        prInfo.department || "N/A",
                        prInfo.priority || "N/A",
                        "N/A",
                        "N/A",
                        prInfo.requiredDate
                            ? new Date(prInfo.requiredDate).toLocaleDateString()
                            : "N/A",
                        prInfo.requester
                            ? `${prInfo.requester.firstName} ${prInfo.requester.lastName}`
                            : "N/A"
                    ]],
                theme: "grid",
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: [41, 128, 185], textColor: 255 },
                margin: { left: margin, right: margin }
            });

            y = doc.lastAutoTable.finalY + 8;

            // ------------------------------
            // QUOTE DETAILS TABLE
            // ------------------------------
            const quoteDocument = product.purchaseRequest?.quoteDocument;
            const quoteData = quoteDocument
                ? (typeof quoteDocument === "string"
                    ? JSON.parse(quoteDocument)
                    : quoteDocument)
                : null;
            const quotes = quoteData?.quotes || [];

            if (quotes.length > 0) {
                if (y > pageHeight - 40) {
                    doc.addPage();
                    y = margin;
                }

                doc.setFontSize(12);
                doc.setFont(undefined, "bold");
                doc.setTextColor(0);
                doc.text("Quote Details", margin, y);
                y += 6;

                const quoteRows = quotes.map(q => {
                    const managerStatus = q.managerApprovedBy ? 'APPROVED'
                        : q.approverApprovedBy ? 'APPROVED'
                            : (q.status === 'REJECTED' ? 'REJECTED' : 'PENDING');

                    const managerReasons = [
                        q.approverApprovalReason,
                        q.managerApprovalReason
                    ].filter(Boolean).join(", ");

                    const accountsStatus = q.accountsApprovedBy ? 'APPROVED'
                        : (q.status === 'REJECTED' ? 'REJECTED' : 'PENDING');

                    const ceoStatus = q.ceoApprovedBy
                        ? "CEO Approved"
                        : (q.status === 'REJECTED' ? "Rejected" : "Pending");

                    return [
                        q.quoteNumber || "-",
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
                    startY: y,
                    head: [[
                        "Quote No", "Supplier", "Price",
                        "Manager Status", "Manager Reason",
                        "Accounts Status", "Accounts Reason",
                        "CEO Approval"
                    ]],
                    body: quoteRows,
                    theme: "grid",
                    styles: { fontSize: 7, cellPadding: 1.5, overflow: 'linebreak' },
                    headStyles: { fillColor: [41, 128, 185], textColor: 255 },
                    columnStyles: {
                        0: { cellWidth: 10 },
                        1: { cellWidth: 25 },
                        2: { cellWidth: 25 },
                        3: { cellWidth: 20 },
                        4: { cellWidth: 35 },
                        5: { cellWidth: 20 },
                        6: { cellWidth: 35 },
                    },
                    margin: { left: margin, right: margin }
                });

                y = doc.lastAutoTable.finalY + 10;
            }

            // ------------------------------
            // PR APPROVAL LIST
            // ------------------------------
            const prApprovals = [...(product.purchaseRequest?.approvals || [])]
                .sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0));

            const printApprovalList = (approvals) => {
                approvals.forEach(a => {
                    if (y > pageHeight - 25) {
                        doc.addPage();
                        y = margin;
                    }

                    const roleName = getRoleDisplayName(a);

                    doc.setFont(undefined, "bold");
                    doc.setFontSize(10);
                    doc.text(
                        `${roleName} - ${a.approver?.firstName || ''} ${a.approver?.lastName || ''}`,
                        margin,
                        y
                    );
                    y += 6;

                    doc.setFont(undefined, "normal");
                    doc.setFontSize(10);
                    const statusText =
                        `Status: ${a.status}` +
                        (a.decidedAt
                            ? ` - ${new Date(a.decidedAt).toLocaleString()}`
                            : '');
                    doc.text(statusText, margin + 8, y);
                    y += 10;
                });
            };

            if (prApprovals.length > 0) {
                printApprovalList(prApprovals);
            }

            // ===============================
            // ITEMS TABLE (after PR workflow)
            // ===============================

            if (y > pageHeight - 60) {
                doc.addPage();
                y = margin;
            }

            doc.setFontSize(14);
            doc.setFont(undefined, "bold");
            doc.setTextColor(41, 128, 185);
            doc.text("Order Items", margin, y);
            y += 8;
            doc.setTextColor(0);

            const items = product.purchaseOrder?.items || [];
            const pdfShowIGST = items.some((item) => getItemTaxMeta(item).hasIGST);
            const pdfColumnCount = pdfShowIGST ? 8 : 9;
            const tableRows = [];
            const imageMap = new Map();

            for (let index = 0; index < items.length; index++) {
                const item = items[index];

                // Main Row
                const taxMeta = getItemTaxMeta(item);
                const baseCells = [
                    index + 1,
                    item.itemDescription || "N/A",
                    item.quantity || 0,
                    formatCurrency(item.unitPrice),
                    formatCurrency((item.quantity || 0) * (item.unitPrice || 0)),
                    `${item.gstRate || 0}%`,
                ];

                if (pdfShowIGST) {
                    baseCells.push(formatCurrency(taxMeta.igst || 0));
                } else {
                    baseCells.push(formatCurrency(taxMeta.cgst || 0));
                    baseCells.push(formatCurrency(taxMeta.sgst || 0));
                }

                baseCells.push(formatCurrency(item.totalAmount || 0));
                tableRows.push(baseCells);

                // Remark Row
                if (item.remarks) {
                    tableRows.push([
                        {
                            content: `Remark: ${item.remarks}`,
                            colSpan: pdfColumnCount,
                            styles: { fontStyle: 'italic', textColor: [100, 100, 100], fontSize: 8 }
                        }
                    ]);
                }

                // Image Row
                if (item.purchaseImage) {
                    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
                    const imgUrl = `${API_BASE}/${item.purchaseImage.replace(/^\/?/, "")}`;
                    try {
                        const imgBase64 = await getImageBase64(imgUrl);
                        const imgRowIndex = tableRows.length;
                        tableRows.push([
                            { content: 'Item Image', colSpan: pdfColumnCount, styles: { minCellHeight: 25 } }
                        ]);
                        imageMap.set(imgRowIndex, imgBase64);
                    } catch (err) {
                        console.error("Failed to load item image:", err);
                    }
                }
            }

            autoTable(doc, {
                startY: y,
                head: [pdfShowIGST
                    ? ["S.No", "Item Name", "Qty", "Price", "Amount", "GST", "IGST", "Total"]
                    : ["S.No", "Item Name", "Qty", "Price", "Amount", "GST", "CGST", "SGST", "Total"]
                ],
                body: tableRows,
                theme: 'grid',
                headStyles: { fillColor: [41, 128, 185], textColor: 255 },
                styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
                columnStyles: {
                    0: { cellWidth: 10 },
                    2: { cellWidth: 12 },
                    3: { cellWidth: 18 },
                    4: { cellWidth: 18 },
                    5: { cellWidth: 12 },
                },
                margin: { left: margin, right: margin },
                didDrawCell: (data) => {
                    if (imageMap.has(data.row.index) && data.column.index === 0) {
                        const imgBase64 = imageMap.get(data.row.index);
                        const posX = data.cell.x + 2;
                        const posY = data.cell.y + 2;
                        doc.addImage(imgBase64, 'PNG', posX, posY, 20, 20);
                    }
                },
                didDrawPage: (data) => {
                    y = data.cursor.y;
                }
            });

            y = doc.lastAutoTable.finalY + 10;

            // --- Totals Section ---
            if (y > pageHeight - 60) {
                doc.addPage();
                y = margin;
            }

            const totalAmount = product.purchaseOrder?.items?.reduce(
                (sum, it) => sum + Number(it.totalAmount || 0), 0) || 0;
            const subTotal = product.purchaseOrder?.items?.reduce(
                (sum, it) => sum + (Number(it.quantity || 0) * Number(it.unitPrice || 0)), 0) || 0;
            const discount = product.purchaseOrder?.items?.reduce(
                (sum, it) => sum + Number(it.discountAmount || 0), 0) || 0;
            const extraCharges = product.purchaseOrder?.items?.reduce(
                (sum, it) => sum + Number(it.extraChargeAmount || 0), 0) || 0;

            // Left: Amount in Words
            doc.setFontSize(10);
            doc.setFont(undefined, "bold");
            doc.setTextColor(0);
            doc.text("Total Amount in Words:", margin, y);
            doc.setFont(undefined, "normal");
            const words = amountInWords(totalAmount);
            const splitWords = doc.splitTextToSize(words, colWidth * 1.5);
            doc.text(splitWords, margin, y + 5);

            // Right: Breakdown
            const startXRight = margin + 1.8 * colWidth;
            let currentY = y;

            const breakdown = [
                ["Subtotal", formatCurrency(subTotal)],
                ["Discount", formatCurrency(discount)],
                ["Extra Charges", formatCurrency(extraCharges)],
                ["Grand Total", formatCurrency(totalAmount)]
            ];

            breakdown.forEach(([label, val], idx) => {
                if (idx === breakdown.length - 1) doc.setFont(undefined, "bold");
                doc.text(label, startXRight, currentY);
                doc.text(val, pageWidth - margin, currentY, { align: "right" });
                currentY += 5;
            });

            y = Math.max(y + 25, currentY + 10);

            // ===============================
            // PURCHASE ORDER APPROVAL WORKFLOW
            // ===============================

            if (y > pageHeight - 60) {
                doc.addPage();
                y = margin;
            }

            doc.setFontSize(14);
            doc.setFont(undefined, "bold");
            doc.setTextColor(41, 128, 185);
            doc.text("Purchase Order Approval Workflow", margin, y);
            y += 8;

            doc.setFontSize(10);
            doc.setFont(undefined, "normal");
            doc.setTextColor(0);

            // Created By (PO)
            doc.setFont(undefined, "bold");
            doc.text("Created By:", margin, y);
            doc.setFont(undefined, "normal");
            const poRequester = product.purchaseOrder?.requester;
            doc.text(
                poRequester
                    ? `${poRequester.firstName} ${poRequester.lastName}`
                    : "Unknown",
                margin + 25,
                y
            );
            y += 10;

            // PO Approvals
            const poApprovals = [...(product.purchaseOrder?.approvals || [])]
                .sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0));

            if (
                poRequester?.department === "Accounts" &&
                poApprovals.length === 0
            ) {
                doc.setTextColor(41, 128, 185);
                doc.setFont(undefined, "bold");
                doc.text(
                    "No Approval – Directly Approved by Accounts Manager",
                    margin, y
                );
                doc.setFont(undefined, "normal");
                doc.setTextColor(0);
                y += 8;
            } else {
                poApprovals.forEach(a => {
                    if (y > pageHeight - 20) {
                        doc.addPage();
                        y = margin;
                    }

                    const levelName = getRoleDisplayName(a);

                    doc.setFont(undefined, "bold");
                    doc.text(
                        `${levelName} - ${a.approver?.firstName || ''} ${a.approver?.lastName || ''}`,
                        margin, y
                    );
                    doc.setFont(undefined, "normal");

                    const statusText =
                        `Status: ${a.status}` +
                        (a.decidedAt
                            ? ` - ${new Date(a.decidedAt).toLocaleString()}`
                            : '');
                    y += 4;
                    doc.text(statusText, margin + 5, y);
                    y += 8;
                });
            }

            y += 5;

            // --- Terms / Payment / Notes ---
            const extra = product.purchaseOrder?.extra || {};
            const extraParsed = typeof extra === 'string' ? JSON.parse(extra) : extra;

            const termsAndConditions = typeof extraParsed?.termsAndConditions === 'string'
                ? JSON.parse(extraParsed.termsAndConditions) : extraParsed?.termsAndConditions;
            const paymentTerms = typeof extraParsed?.paymentTerms === 'string'
                ? JSON.parse(extraParsed.paymentTerms) : extraParsed?.paymentTerms;
            const notes = typeof extraParsed?.notes === 'string'
                ? JSON.parse(extraParsed.notes) : extraParsed?.notes;
            const attachment = typeof extraParsed?.attachment === 'string'
                ? JSON.parse(extraParsed.attachment) : extraParsed?.attachment;
            const additionalInfo = typeof extraParsed?.additionalInfo === 'string'
                ? JSON.parse(extraParsed.additionalInfo) : extraParsed?.additionalInfo;
            const signature = typeof extraParsed?.signature === 'string'
                ? JSON.parse(extraParsed.signature) : extraParsed?.signature;

            const sections = [
                { title: "Terms & Conditions", data: termsAndConditions?.items },
                { title: "Payment Details", data: paymentTerms?.items || paymentTerms?.content },
                { title: "Additional Notes", data: notes?.content || notes?.items }
            ];

            sections.forEach(sec => {
                if (sec.data) {
                    if (y > pageHeight - 30) {
                        doc.addPage();
                        y = margin;
                    }
                    doc.setFont(undefined, "bold");
                    doc.setFontSize(10);
                    doc.setTextColor(0);
                    doc.text(sec.title, margin, y);
                    y += 5;
                    doc.setFont(undefined, "normal");
                    if (Array.isArray(sec.data)) {
                        sec.data.forEach(item => {
                            const txt = typeof item === 'string'
                                ? item
                                : (item.text || item.content || "");
                            if (txt) {
                                const split = doc.splitTextToSize(`• ${txt}`, pageWidth - 2 * margin);
                                doc.text(split, margin + 2, y);
                                y += (split.length * 4) + 1;
                            }
                        });
                    } else {
                        const split = doc.splitTextToSize(String(sec.data), pageWidth - 2 * margin);
                        doc.text(split, margin + 2, y);
                        y += (split.length * 4) + 5;
                    }
                    y += 2;
                }
            });

            // Attachment
            if (attachment?.path) {
                if (y > pageHeight - 30) { doc.addPage(); y = margin; }
                doc.setFont(undefined, "bold");
                doc.setFontSize(10);
                doc.text(attachment.title || "Attachment", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                doc.setTextColor(41, 128, 185);
                const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
                doc.text(
                    `Link: ${API_BASE}/${attachment.path.replace(/^\/?/, "")}`,
                    margin + 2, y
                );
                doc.setTextColor(0);
                y += 8;
            }

            // Additional Info
            if (Array.isArray(additionalInfo) && additionalInfo.length > 0) {
                if (y > pageHeight - 30) { doc.addPage(); y = margin; }
                doc.setFont(undefined, "bold");
                doc.setFontSize(10);
                doc.text("Additional Info", margin, y);
                y += 5;
                doc.setFont(undefined, "normal");
                additionalInfo.forEach(info => {
                    doc.text(`${info.label}: ${info.value}`, margin + 2, y);
                    y += 4;
                });
            }

            // --- Authorised Signature ---
            const sigPath = product.signature || signature?.path;
            if (sigPath) {
                if (y > pageHeight - 40) { doc.addPage(); y = margin; }

                try {
                    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
                    const fullSigPath = sigPath.startsWith('http')
                        ? sigPath
                        : `${API_BASE}/${sigPath.replace(/^\/?/, "")}`;

                    const sigBase64 = await getImageBase64(fullSigPath);
                    const sigWidth = 35;
                    const sigHeight = 12;
                    const sigX = pageWidth - margin - sigWidth;
                    const sigY = y;

                    doc.addImage(sigBase64, 'PNG', sigX, sigY, sigWidth, sigHeight);
                    y += sigHeight + 4;

                    doc.setFont(undefined, "bold");
                    doc.setFontSize(10);
                    doc.text("Authorised Signatory", sigX + sigWidth / 2, y, { align: "center" });
                    y += 10;
                } catch (err) {
                    console.error("Signature failed:", err);
                }
            }

            // --- Footer (Page Numbers) ---
            const pageCount = doc.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(150);
                doc.text(
                    `Page ${i} of ${pageCount} - Generated by Ninja Media System`,
                    pageWidth / 2,
                    pageHeight - 10,
                    { align: "center" }
                );
            }

            // Open in new tab
            const pdfUrl = doc.output("bloburl");
            window.open(pdfUrl, "_blank");

        } catch (err) {
            console.error("Error generating Product PDF:", err);
            alert("Failed to generate PDF");
        }
    };


    const handleRejectPO = (id) => {
        setPoIdToReject(id);
        setRejectPoDialogOpen(true);
    };

    const handleConfirmRejectPO = async () => {
        if (!poIdToReject) return;
        try {
            await dispatch(updatePurchaseOrderStatus({
                id: poIdToReject,
                status: "REJECTED"
            }));
        } catch (error) {
            console.error("Failed to reject PO:", error);
        } finally {
            setRejectPoDialogOpen(false);
            setPoIdToReject(null);
        }
    };

    const handleDeliveredProduct = async () => {
        if (!selectedProducts || !productImage) return;

        const formData = new FormData();
        formData.append("pr_id", selectedProducts.purchaseRequest?.id);
        formData.append("po_id", selectedProducts.purchaseOrder?.id);
        formData.append("product_image", productImage);
        formData.append("status", "DELIVERED");

        try {
            await dispatch(createProductsToReceived(formData)).unwrap();

            // Refresh data to update UI automatically
            dispatch(fetchProducts());
            dispatch(fetchPurchaseOrders());

            setOpenReceive(false);
            setProductImage(null);
            setSelectedProducts(null);

        } catch (error) {
            console.error("Failed to deliver product:", error);
        }
    };


    const getApprovalLevelName = (level) => {
        const levels = {
            1: 'Manager',
            2: 'CEO',
            3: 'Finance Manager',
        };
        return levels[level] || 'Approver';
    };

    const getRoleDisplayName = (approval) => {
        const role = approval?.approver?.role;
        const roleMap = {
            'ADMIN': 'Admin',
            'MANAGER': 'Manager',
            'CEO': 'CEO',
            'finance': 'Finance Manager',
            'Finance Manager': 'Finance Manager',
        };
        if (role && roleMap[role]) return roleMap[role];
        return getApprovalLevelName(approval?.approvalLevel);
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

    const quoteDocument = selectedProducts?.purchaseRequest?.quoteDocument;
    const quoteData = quoteDocument
        ? (typeof quoteDocument === 'string' ? JSON.parse(quoteDocument) : quoteDocument)
        : null;

    const quotes = quoteData?.quotes || [];
    const poList = useMemo(() => {
        const uniquePOs = Object.values(
            (visibleProducts || []).reduce((acc, product) => {
                const poId = product.po_id;
                if (!acc[poId]) acc[poId] = product;
                return acc;
            }, {})
        );

        return uniquePOs.map(product => {
            const po = product.purchaseOrder;
            const items = po?.items || [];

            const getReceivedQty = (itemId) => {
                const records = visibleProducts.filter(
                    (p) => p.po_item_id === itemId && p.po_id === po?.id
                );
                return records.reduce((sum, r) => sum + Number(r.received_qty), 0);
            };

            const totalQty = items.reduce((sum, it) => sum + (it.quantity || 0), 0);
            const totalReceived = items.reduce((sum, it) => sum + getReceivedQty(it.id), 0);
            const isComplete = totalReceived >= totalQty && totalQty > 0;

            return { ...product, isComplete };
        });
    }, [visibleProducts]);

    const counts = useMemo(() => ({
        ALL: poList.length,
        DELIVERED: poList.filter(p => p.isComplete).length,
        PENDING: poList.filter(p => !p.isComplete).length,
    }), [poList]);

    const formatDateLabel = (dateValue) => {
        if (!dateValue) return '';
        const d = new Date(dateValue);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString('en-US');
    };

    const dateRangeLabel = useMemo(() => {
        const fromLabel = formatDateLabel(fromDateFilter);
        const toLabel = formatDateLabel(toDateFilter);
        if (fromLabel && toLabel) return `${fromLabel} - ${toLabel}`;
        if (fromLabel) return `${fromLabel} - Select end date`;
        if (toLabel) return `Select start date - ${toLabel}`;
        return '';
    }, [fromDateFilter, toDateFilter]);

    const selectedDateRange = useMemo(() => ({
        startDate: fromDateFilter || new Date(),
        endDate: toDateFilter || fromDateFilter || new Date(),
        key: 'selection'
    }), [fromDateFilter, toDateFilter]);

    const isDateRangeOpen = Boolean(dateRangeAnchorEl);

    const poItemOptionsFromData = useMemo(() => {
        return Array.from(
            new Set(
                poList
                    .flatMap((product) => product?.purchaseOrder?.items || [])
                    .map((item) => (item?.itemDescription || item?.name || '').trim())
                    .filter(Boolean)
            )
        ).sort((a, b) => a.localeCompare(b));
    }, [poList]);

    const availablePoItemOptions = poItemOptions.length ? poItemOptions : poItemOptionsFromData;

    const groupedProducts = poList.filter(p => {
        // Tab Filtering
        let tabMatch = true;
        if (filterTab === 'DELIVERED') tabMatch = p.isComplete;
        else if (filterTab === 'PENDING') tabMatch = !p.isComplete;

        if (!tabMatch) return false;

        const po = p.purchaseOrder;
        const items = po?.items || [];
        const supplierName = po?.supplier?.name || po?.vendor?.name || p.vendorName || '';
        const dateSource = p.delivered_at || po?.actualDeliveryDate || po?.updatedAt || po?.createdAt;

        if (itemNameFilter) {
            const itemFilterMatch = items.some((item) => {
                const itemName = (item?.itemDescription || item?.name || '').toLowerCase();
                return itemName === itemNameFilter.toLowerCase();
            });
            if (!itemFilterMatch) return false;
        }

        if (supplierFilter) {
            if ((supplierName || '').toLowerCase() !== supplierFilter.toLowerCase()) return false;
        }

        if (fromDateFilter || toDateFilter) {
            const parsedDate = dateSource ? new Date(dateSource) : null;
            if (!parsedDate || Number.isNaN(parsedDate.getTime())) return false;

            const rowDateOnly = new Date(parsedDate);
            rowDateOnly.setHours(0, 0, 0, 0);

            if (fromDateFilter) {
                const fromDateOnly = new Date(fromDateFilter);
                fromDateOnly.setHours(0, 0, 0, 0);
                if (rowDateOnly < fromDateOnly) return false;
            }

            if (toDateFilter) {
                const toDateOnly = new Date(toDateFilter);
                toDateOnly.setHours(0, 0, 0, 0);
                if (rowDateOnly > toDateOnly) return false;
            }
        }

        // Search Filtering
        if (!searchQuery) return true;

        const q = searchQuery.toLowerCase();

        // Match PO Number
        if (po?.poNumber?.toLowerCase().includes(q)) return true;

        // Match PR Number
        if (p.purchaseRequest?.prNumber?.toLowerCase().includes(q)) return true;

        // Match Supplier Name
        if (po?.supplier?.name?.toLowerCase().includes(q)) return true;
        if (po?.vendor?.name?.toLowerCase().includes(q)) return true;
        if (p.vendorName?.toLowerCase().includes(q)) return true;

        // Match Product/Item names inside items
        const itemMatch = po?.items?.some(item =>
            item.itemDescription?.toLowerCase().includes(q) ||
            item.name?.toLowerCase().includes(q)
        );

        return itemMatch;
    });

    const sortedProducts = useMemo(() => {
        const arr = [...groupedProducts];
        arr.sort((a, b) => {
            const po_a = a.purchaseOrder;
            const po_b = b.purchaseOrder;
            let valA, valB;
            switch (sortBy) {
                case 'amount':
                    valA = (po_a?.items || []).reduce((s, it) => s + (it.totalAmount || 0), 0);
                    valB = (po_b?.items || []).reduce((s, it) => s + (it.totalAmount || 0), 0);
                    return sortOrder === 'asc' ? valA - valB : valB - valA;
                case 'supplier':
                    valA = po_a?.supplier?.name || po_a?.vendor?.name || a.vendorName || '';
                    valB = po_b?.supplier?.name || po_b?.vendor?.name || b.vendorName || '';
                    return sortOrder === 'asc'
                        ? valA.localeCompare(valB)
                        : valB.localeCompare(valA);
                case 'status':
                    valA = a.isComplete ? 1 : 0;
                    valB = b.isComplete ? 1 : 0;
                    return sortOrder === 'asc' ? valA - valB : valB - valA;
                case 'poNumber':
                    valA = po_a?.poNumber || '';
                    valB = po_b?.poNumber || '';
                    return sortOrder === 'asc'
                        ? valA.localeCompare(valB)
                        : valB.localeCompare(valA);
                case 'date':
                default:
                    valA = new Date(a.delivered_at || po_a?.actualDeliveryDate || po_a?.updatedAt || po_a?.createdAt || 0).getTime();
                    valB = new Date(b.delivered_at || po_b?.actualDeliveryDate || po_b?.updatedAt || po_b?.createdAt || 0).getTime();
                    return sortOrder === 'asc' ? valA - valB : valB - valA;
            }
        });
        return arr;
    }, [groupedProducts, sortBy, sortOrder]);

    const paginatedProducts = useMemo(() => {
        return sortedProducts.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [sortedProducts, page, itemsPerPage]);

    useEffect(() => {
        setPage(1);
    }, [filterTab, searchQuery, itemNameFilter, supplierFilter, fromDateFilter, toDateFilter, sortBy, sortOrder]);

    const totalValueValue = visibleProducts.reduce((sum, p) => {
        const item = p.purchaseOrder?.items?.find(it => it.id === p.po_item_id);
        const qty = Number(p.received_qty) || 0;
        const price = Number(item?.unitPrice) || 0;
        return sum + (qty * price);
    }, 0);

    const analytics = useMemo(() => {
        const monthlyDeliveredQty = MONTH_LABELS.map((month) => ({ month, deliveredQty: 0 }));
        const supplierMap = new Map();

        let deliveredItemLines = 0;
        let remainingItemLines = 0;
        let totalPendingQty = 0;

        poList.forEach((product) => {
            const po = product.purchaseOrder;
            const items = po?.items || [];
            const supplierName = po?.supplier?.name || po?.vendor?.name || product.vendorName || 'Unknown Supplier';

            let poDeliveredQty = 0;
            let poPendingQty = 0;

            items.forEach((item) => {
                const orderedQty = Number(item.quantity) || 0;
                const itemDeliveries = visibleProducts.filter(
                    (p) => p.po_item_id === item.id && p.po_id === po?.id
                );
                const receivedQtyRaw = itemDeliveries.reduce((sum, r) => sum + (Number(r.received_qty) || 0), 0);
                const receivedQty = Math.min(receivedQtyRaw, orderedQty);
                const pendingQty = Math.max(orderedQty - receivedQty, 0);

                poDeliveredQty += receivedQty;
                poPendingQty += pendingQty;

                if (orderedQty > 0 && receivedQty >= orderedQty) deliveredItemLines += 1;
                else remainingItemLines += 1;

                totalPendingQty += pendingQty;
            });

            const monthSource = product.delivered_at || po?.actualDeliveryDate || po?.updatedAt || po?.createdAt;
            const dt = monthSource ? new Date(monthSource) : null;
            const monthIndex = dt && !Number.isNaN(dt.getTime()) ? dt.getMonth() : -1;
            if (monthIndex >= 0 && monthIndex < 12) {
                monthlyDeliveredQty[monthIndex].deliveredQty += poDeliveredQty;
            }

            if (!supplierMap.has(supplierName)) {
                supplierMap.set(supplierName, {
                    supplier: supplierName,
                    deliveredQty: 0,
                    pendingQty: 0,
                    deliveredPOs: 0,
                    pendingPOs: 0,
                });
            }

            const supplierStats = supplierMap.get(supplierName);
            supplierStats.deliveredQty += poDeliveredQty;
            supplierStats.pendingQty += poPendingQty;
            if (product.isComplete) supplierStats.deliveredPOs += 1;
            else supplierStats.pendingPOs += 1;
        });

        const supplierWiseQty = Array.from(supplierMap.values()).sort(
            (a, b) => (b.deliveredQty + b.pendingQty) - (a.deliveredQty + a.pendingQty)
        );

        return {
            monthlyDeliveredQty,
            completionPie: [
                { name: 'Fully Delivered Items', value: deliveredItemLines },
                { name: 'Remaining Items', value: remainingItemLines },
            ],
            supplierWiseQty,
            deliveredItemLines,
            remainingItemLines,
            totalPendingQty,
        };
    }, [poList, receivedProducts, MONTH_LABELS]);



    return (
        <>
            <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>

                {/* Header Section */}
                <Box sx={{
                    display: 'flex',
                    flexDirection: { xs: isUltraCompact ? 'row' : 'row', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 2,
                    gap: isUltraCompact ? 2 : 0
                }}>
                    <Box sx={{
                        display: 'flex',
                        flexDirection: isUltraCompact ? 'row' : 'row',
                        alignItems: 'center',
                        gap: isUltraCompact ? 1.5 : 3,
                        pb: isUltraCompact ? 2 : 4,
                        backgroundColor: 'transparent',
                        textAlign: isUltraCompact ? 'center' : 'left'
                    }}>
                        <Box
                            component="img"
                            src="/assets/products.svg"
                            sx={{
                                width: isUltraCompact ? 80 : 120,
                                height: isUltraCompact ? 80 : 120,
                                filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.1))',
                                p: 0,
                                backgroundColor: 'transparent',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                objectFit: 'contain'
                            }}
                        />
                        <Box>
                            <Typography variant="h4" sx={{
                                fontWeight: 800,
                                color: '#1e293b',
                                letterSpacing: '-0.02em',
                                mb: 0.5,
                                fontFamily: "'IBM Plex Sans Condensed', sans-serif",
                                fontSize: isUltraCompact ? '1.5rem' : undefined
                            }}>
                                Products
                            </Typography>
                            <Typography variant="body1" sx={{
                                color: '#64748b',
                                fontWeight: 500,
                                fontSize: isUltraCompact ? '0.75rem' : undefined
                            }}>
                                Monitor and manage delivered inventory and product arrivals
                            </Typography>
                        </Box>
                    </Box>
                    <Stack direction="row" spacing={2.5}>
                        <Tooltip title="Refresh Data">
                            <IconButton
                                onClick={refreshData}
                                disabled={loading}
                                sx={{
                                    bgcolor: 'white',
                                    border: '1px solid #EAEFF4',
                                    borderRadius: '12px',
                                    p: 1.5,
                                    color: '#5D87FF',
                                    boxShadow: '0 4px 12px rgba(42, 53, 71, 0.05)',
                                    '&:hover': { bgcolor: '#F0F4FF', transform: 'rotate(180deg)', transition: 'all 0.5s ease' }
                                }}
                            >
                                <RefreshCw size={20} />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                </Box>

                {error && (
                    <Alert severity="error" sx={{ mb: 3, borderRadius: '16px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                        {error}
                    </Alert>
                )}


                {/* Status Row */}
                <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                    <Box sx={{
                        display: 'flex',
                        bgcolor: 'white',
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        overflow: 'hidden',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                    }}>
                        {['ALL', 'DELIVERED', 'PENDING'].map((tab, idx, arr) => {
                            const active = filterTab === tab;
                            const label = tab === 'ALL' ? 'All' : (tab === 'DELIVERED' ? 'Delivered' : 'Pending');
                            return (
                                <Box
                                    key={tab}
                                    onClick={() => setFilterTab(tab)}
                                    sx={{
                                        px: isUltraCompact ? '18px' : '24px',
                                        py: 1.2,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1.5,
                                        bgcolor: active ? '#0085db' : 'white',
                                        color: active ? 'white' : '#475569',
                                        fontWeight: 700,
                                        fontSize: '13px',
                                        borderRight: idx === arr.length - 1 ? 0 : '1px solid #E2E8F0',
                                        transition: 'all 0.2s ease',
                                        '&:hover': {
                                            bgcolor: active ? '#0085db' : '#F8FAFC'
                                        }
                                    }}
                                >
                                    {label}
                                    <Box sx={{
                                        bgcolor: active ? 'rgba(255,255,255,0.2)' : '#F1F5F9',
                                        color: active ? 'white' : '#64748b',
                                        px: 1,
                                        minWidth: '20px',
                                        height: '20px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderRadius: '10px',
                                        fontSize: '10px',
                                        fontWeight: 800
                                    }}>
                                        {counts[tab]}
                                    </Box>
                                </Box>
                            );
                        })}
                    </Box>
                </Box>

                {/* Filter Row */}
                <Box sx={{
                    mb: 4,
                    display: 'flex',
                    justifyContent: 'flex-start',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1.5
                }}>

                    {/* All Items */}
                    <Select
                        size="small"
                        displayEmpty
                        value={itemNameFilter}
                        onChange={(e) => setItemNameFilter(e.target.value)}
                        sx={{
                            width: { xs: '100%', sm: 'calc(50% - 6px)', md: '220px', lg: '260px' },
                            bgcolor: 'white',
                            borderRadius: '10px',
                            fontSize: isUltraCompact ? '0.75rem' : undefined
                        }}
                        MenuProps={{
                            PaperProps: {
                                sx: {
                                    '& .MuiMenuItem-root': {
                                        fontSize: isUltraCompact ? '0.75rem' : undefined
                                    }
                                }
                            }
                        }}
                    >
                        <MenuItem value="" sx={{ fontSize: isUltraCompact ? '0.75rem' : undefined }}>All Items</MenuItem>
                        {availablePoItemOptions.map((name) => (
                            <MenuItem key={name} value={name} sx={{ fontSize: isUltraCompact ? '0.75rem' : undefined }}>{name}</MenuItem>
                        ))}
                    </Select>

                    {/* All Suppliers */}
                    <Select
                        size="small"
                        displayEmpty
                        value={supplierFilter}
                        onChange={(e) => setSupplierFilter(e.target.value)}
                        sx={{
                            width: { xs: '100%', sm: 'calc(50% - 6px)', md: '220px', lg: '260px' },
                            bgcolor: 'white',
                            borderRadius: '10px',
                            fontSize: isUltraCompact ? '0.75rem' : undefined
                        }}
                        MenuProps={{
                            PaperProps: {
                                sx: {
                                    '& .MuiMenuItem-root': {
                                        fontSize: isUltraCompact ? '0.75rem' : undefined
                                    }
                                }
                            }
                        }}
                    >
                        <MenuItem value="" sx={{ fontSize: isUltraCompact ? '0.75rem' : undefined }}>All Suppliers</MenuItem>
                        {supplierOptions.map((name) => (
                            <MenuItem key={name} value={name} sx={{ fontSize: isUltraCompact ? '0.75rem' : undefined }}>{name}</MenuItem>
                        ))}
                    </Select>

                    {/* Date Range */}
                    <TextField
                        size="small"
                        label="Date Range"
                        placeholder="Select date range"
                        value={dateRangeLabel}
                        onClick={(e) => setDateRangeAnchorEl(e.currentTarget)}
                        InputProps={{
                            readOnly: true,
                            startAdornment: <DateRangeIcon sx={{ color: '#94A3B8', mr: 1, fontSize: '20px' }} />,
                        }}
                        sx={{
                            width: { xs: '100%', sm: 'calc(50% - 6px)', md: '220px', lg: '260px' },
                            bgcolor: 'white',
                            '& .MuiOutlinedInput-root': { borderRadius: '10px', cursor: 'pointer' },
                            '& .MuiInputBase-input': { cursor: 'pointer' }
                        }}
                    />

                    {/* Search */}
                    <TextField
                        placeholder="Search by PO, vendor or product..."
                        variant="outlined"
                        size="small"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        sx={{
                            width: { xs: '100%', sm: 'calc(50% - 6px)', md: '220px', lg: '300px' },
                            bgcolor: 'white',
                            '& .MuiOutlinedInput-root': {
                                borderRadius: '10px',
                                '& fieldset': { borderColor: '#E2E8F0' },
                                '&:hover fieldset': { borderColor: '#CBD5E1' },
                                '&.Mui-focused fieldset': { borderColor: '#0085db' }
                            }
                        }}
                        InputProps={{
                            startAdornment: (
                                <SearchIcon sx={{ color: '#94A3B8', mr: 1, fontSize: '20px' }} />
                            )
                        }}
                    />

                    <Button
                        variant="outlined"
                        size="small"
                        onClick={handleSortMenuOpen}
                        sx={{
                            height: '40px',
                            borderColor: '#E2E8F0',
                            color: '#374151',
                            bgcolor: 'white',
                            textTransform: 'none',
                            fontWeight: 700,
                            borderRadius: '10px',
                            fontSize: isUltraCompact ? '0.75rem' : undefined
                        }}
                    >
                        Sort
                    </Button>

                    <Popover
                        open={Boolean(sortAnchorEl)}
                        anchorEl={sortAnchorEl}
                        onClose={handleSortMenuClose}
                        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                    >
                        <Box sx={{ minWidth: 200, py: 1 }}>
                            <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
                                Sort By
                            </Typography>
                            {[
                                { key: 'date', label: 'Delivered Date' },
                                { key: 'amount', label: 'Amount' },
                                { key: 'supplier', label: 'Supplier' },
                                { key: 'poNumber', label: 'PO Number' },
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
                        </Box>
                    </Popover>

                </Box>

                <Popover
                    open={isDateRangeOpen}
                    anchorEl={dateRangeAnchorEl}
                    onClose={() => setDateRangeAnchorEl(null)}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                    PaperProps={{ sx: { borderRadius: '14px', overflow: 'hidden' } }}
                >
                    <Box sx={{ p: 1 }}>
                        <DateRange
                            onChange={(ranges) => {
                                const selection = ranges.selection;
                                setFromDateFilter(selection.startDate || null);
                                setToDateFilter(selection.endDate || null);
                            }}
                            moveRangeOnFirstSelection={false}
                            ranges={[selectedDateRange]}
                            showDateDisplay={false}
                            direction="horizontal"
                            months={1}
                            editableDateInputs={false}
                            rangeColors={['#4f46e5']}
                            staticRanges={[]}
                            inputRanges={[]}
                        />

                        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ px: 1.5, pb: 1.5 }}>
                            <Button
                                variant="outlined"
                                size="small"
                                onClick={() => {
                                    setFromDateFilter(null);
                                    setToDateFilter(null);
                                }}
                            >
                                Reset
                            </Button>
                            <Button
                                variant="contained"
                                size="small"
                                onClick={() => setDateRangeAnchorEl(null)}
                            >
                                Done
                            </Button>
                        </Stack>
                    </Box>
                </Popover>


                <Box sx={{ mt: 2 }}>
                    {receivedProducts.length === 0 ? (
                        <Box sx={{ textAlign: 'center', py: 8, bgcolor: 'white', borderRadius: '24px', border: '1px dashed #CDD7E1' }}>
                            <PackageIcon size={64} style={{ opacity: 0.2, marginBottom: '16px' }} />
                            <Typography variant="h6" color="textSecondary">No delivered products found</Typography>
                        </Box>
                    ) : (
                        <>
                            <Paper elevation={0} sx={{ borderRadius: '12px', border: '1px solid #E5E7EB', overflow: 'hidden' }}>
                                <TableContainer>
                                    <Table sx={{ minWidth: { lg: 800 } }}>  {/* ← lg only */}
                                        <TableHead>
                                            <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                                                {/* # — always */}
                                                <TableCell sx={{ fontWeight: 700, color: '#374151', fontSize: { xs: '10px', md: '12px' }, width: { xs: 20, md: 36 }, p: { xs: 1, md: 2 } }}>#</TableCell>

                                                {/* PO Number — always */}
                                                <TableCell sx={{ fontWeight: 700, color: '#374151', fontSize: { xs: '10px', md: '12px' }, p: { xs: 1, md: 2 } }}>PO Number</TableCell>

                                                {/* PR Number — tablet+ */}
                                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, fontWeight: 700, color: '#374151', fontSize: '12px' }}>PR Number</TableCell>

                                                {/* Product — always */}
                                                <TableCell sx={{ fontWeight: 700, color: '#374151', fontSize: { xs: '10px', md: '12px' }, p: { xs: 1, md: 2 } }}>Product</TableCell>

                                                {/* Supplier — tablet+ */}
                                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, fontWeight: 700, color: '#374151', fontSize: '12px' }}>Supplier</TableCell>

                                                {/* Amount — always */}
                                                <TableCell sx={{ fontWeight: 700, color: '#374151', fontSize: { xs: '10px', md: '12px' }, p: { xs: 1, md: 2 } }} align="right">Amount</TableCell>

                                                {/* Items — desktop only */}
                                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 700, color: '#374151', fontSize: '12px' }} align="center">Items</TableCell>

                                                {/* Received — tablet+ */}
                                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, fontWeight: 700, color: '#374151', fontSize: '12px' }} align="center">Received</TableCell>

                                                {/* Fulfilment — tablet+ */}
                                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, fontWeight: 700, color: '#374151', fontSize: '12px', minWidth: 140 }}>Fulfilment</TableCell>

                                                {/* Status — tablet+ */}
                                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, fontWeight: 700, color: '#374151', fontSize: '12px' }} align="center">Status</TableCell>

                                                {/* Date — desktop only */}
                                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 700, color: '#374151', fontSize: '12px' }}>Date</TableCell>

                                                {/* Actions — desktop only */}
                                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 700, color: '#374151', fontSize: '12px' }} align="center">Actions</TableCell>

                                                {/* Expand toggle — mobile & tablet */}
                                                <TableCell sx={{ display: { xs: 'table-cell', lg: 'none' }, bgcolor: '#F8FAFC', py: 2.5, borderBottom: 'none', width: 40 }} />
                                            </TableRow>
                                        </TableHead>

                                        <TableBody>
                                            {paginatedProducts.map((product, index) => {
                                                const po = product.purchaseOrder;
                                                const items = po?.items || [];
                                                const getReceivedQty = (itemId) => {
                                                    const records = receivedProducts.filter((p) => p.po_item_id === itemId && p.po_id === po?.id);
                                                    return records.reduce((sum, r) => sum + Number(r.received_qty), 0);
                                                };
                                                const totalQty = items.reduce((sum, it) => sum + (it.quantity || 0), 0);
                                                const totalReceived = items.reduce((sum, it) => sum + getReceivedQty(it.id), 0);
                                                const isComplete = totalReceived >= totalQty && totalQty > 0;
                                                const percentComplete = totalQty > 0 ? Math.round((totalReceived / totalQty) * 100) : 0;
                                                const totalAmount = items.reduce((sum, it) => sum + (it.totalAmount || 0), 0);
                                                const statusColor = isComplete ? '#10B981' : '#F59E0B';
                                                const isExpanded = expandedId === product.id;

                                                return (
                                                    <React.Fragment key={product.id}>
                                                        <TableRow hover sx={{ '&:last-child td': { border: 0 } }}>

                                                            {/* # — always */}
                                                            <TableCell sx={{ fontSize: '12px', color: '#6B7280', p: { xs: 1, md: 2 } }}>
                                                                {(page - 1) * itemsPerPage + index + 1}
                                                            </TableCell>

                                                            {/* PO Number — always */}
                                                            <TableCell sx={{ py: 1, px: 1, minWidth: '90px' }}>
                                                                <Typography sx={{ fontWeight: 700, fontSize: { xs: '11px', md: '13px' }, fontFamily: '"JetBrains Mono", monospace', color: '#111827', whiteSpace: 'nowrap' }}>
                                                                    {po?.poNumber || `PO-${product.id}`}
                                                                </Typography>
                                                            </TableCell>

                                                            {/* PR Number — tablet+ */}
                                                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                                <Typography sx={{ fontSize: '12px', color: '#6B7280', fontWeight: 500 }}>
                                                                    {product.purchaseRequest?.prNumber || 'N/A'}
                                                                </Typography>
                                                            </TableCell>

                                                            {/* Product — always */}
                                                            <TableCell sx={{ py: 1, px: 1 }}>
                                                                {items.length === 1 ? (
                                                                    <Typography sx={{ fontSize: { xs: '11px', md: '12px' }, color: '#111827', fontWeight: 500, maxWidth: { xs: '80px', md: 'none' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                        {items[0]?.itemDescription || 'N/A'}
                                                                    </Typography>
                                                                ) : (
                                                                    <Box sx={{ maxWidth: { xs: '80px', md: 'none' } }}>
                                                                        <Typography sx={{ fontSize: { xs: '11px', md: '12px' }, color: '#111827', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                            {items[0]?.itemDescription || 'N/A'}
                                                                        </Typography>
                                                                        {items.length > 1 && (
                                                                            <Typography sx={{ fontSize: '10px', color: '#6B7280' }}>+{items.length - 1} more</Typography>
                                                                        )}
                                                                    </Box>
                                                                )}
                                                            </TableCell>

                                                            {/* Supplier — tablet+ */}
                                                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                                <Typography sx={{ fontSize: '13px', color: '#111827', fontWeight: 600 }} noWrap>
                                                                    {po?.supplier?.name || 'N/A'}
                                                                </Typography>
                                                            </TableCell>

                                                            {/* Amount — always */}
                                                            <TableCell align="right" sx={{ py: 1, px: 1 }}>
                                                                <Typography sx={{ fontSize: { xs: '11px', md: '13px' }, fontWeight: 800, color: '#111827' }}>
                                                                    {Number(totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                </Typography>
                                                            </TableCell>

                                                            {/* Items — desktop only */}
                                                            <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                                <Typography sx={{ fontSize: '12px', color: '#374151', fontWeight: 600 }}>{items.length}</Typography>
                                                            </TableCell>

                                                            {/* Received — tablet+ */}
                                                            <TableCell align="center" sx={{ display: { xs: 'none', sm: 'table-cell' }, py: 1, px: 1 }}>
                                                                <Typography sx={{ fontSize: '12px', fontWeight: 700, color: '#10B981' }}>
                                                                    {totalReceived} / {totalQty}
                                                                </Typography>
                                                            </TableCell>

                                                            {/* Fulfilment — tablet+ */}
                                                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                    <Box sx={{ flex: 1, height: 6, bgcolor: '#F3F4F6', borderRadius: '3px', overflow: 'hidden', minWidth: 60 }}>
                                                                        <Box sx={{ width: `${percentComplete}%`, height: '100%', bgcolor: statusColor, transition: 'width 0.5s ease' }} />
                                                                    </Box>
                                                                    <Typography sx={{ fontSize: '11px', fontWeight: 700, color: '#374151', minWidth: 32 }}>{percentComplete}%</Typography>
                                                                </Box>
                                                            </TableCell>

                                                            {/* Status — tablet+ */}
                                                            <TableCell align="center" sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                                {isComplete ? (
                                                                    <Chip label="Complete" size="small" sx={{ bgcolor: '#10B981', color: 'white', fontWeight: 700, fontSize: '11px' }} />
                                                                ) : (
                                                                    <Chip label="Pending" size="small" sx={{ bgcolor: '#FEF3C7', color: '#D97706', fontWeight: 700, fontSize: '11px', border: '1px solid #FCD34D' }} />
                                                                )}
                                                            </TableCell>

                                                            {/* Date — desktop only */}
                                                            <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                                <Typography sx={{ fontSize: '12px', color: '#374151', fontWeight: 500 }}>
                                                                    {formatDateTime(product.delivered_at).split(',')[0]}
                                                                </Typography>
                                                            </TableCell>

                                                            {/* Actions — desktop only */}
                                                            <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                                <Stack direction="row" spacing={1} justifyContent="center">
                                                                    <Button size="small" variant="outlined" startIcon={<ViewIcon sx={{ fontSize: '14px !important' }} />} onClick={() => handleViewDetails(product)}
                                                                        sx={{ borderColor: '#E5E7EB', color: '#374151', fontSize: '10px', fontWeight: 700, textTransform: 'none', borderRadius: '6px', py: 0.5, '&:hover': { borderColor: '#D1D5DB', bgcolor: '#F9FAFB' } }}>
                                                                        View
                                                                    </Button>
                                                                    <Button size="small" variant="contained" startIcon={<PictureAsPdfIcon sx={{ fontSize: '14px !important' }} />} onClick={() => generateProductPDF(product)}
                                                                        sx={{ bgcolor: '#0085db', color: 'white', fontSize: '10px', fontWeight: 700, textTransform: 'none', borderRadius: '6px', py: 0.5, '&:hover': { bgcolor: '#FF9F80' } }}>
                                                                        PDF
                                                                    </Button>
                                                                </Stack>
                                                            </TableCell>

                                                            {/* Expand toggle — mobile & tablet */}
                                                            <TableCell align="center" sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 1 }}>
                                                                <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : product.id)}>
                                                                    {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                                                </IconButton>
                                                            </TableCell>

                                                        </TableRow>

                                                        {/* Expanded row — mobile & tablet */}
                                                        <TableRow sx={{ display: { xs: 'table-row', lg: 'none' } }}>
                                                            <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={10}>
                                                                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                                    <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                                                        <Grid container spacing={2}>

                                                                            {/* PR Number — mobile only (tablet shows in main row) */}
                                                                            <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>PR Number</Typography>
                                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{product.purchaseRequest?.prNumber || 'N/A'}</Typography>
                                                                            </Grid>

                                                                            {/* Supplier — mobile only (tablet shows in main row) */}
                                                                            <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Supplier</Typography>
                                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1e40af' }}>{po?.supplier?.name || 'N/A'}</Typography>
                                                                            </Grid>

                                                                            {/* Status — mobile only (tablet shows in main row) */}
                                                                            <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Status</Typography>
                                                                                {isComplete ? (
                                                                                    <Chip label="Complete" size="small" sx={{ bgcolor: '#10B981', color: 'white', fontWeight: 700, fontSize: '10px' }} />
                                                                                ) : (
                                                                                    <Chip label="Pending" size="small" sx={{ bgcolor: '#FEF3C7', color: '#D97706', fontWeight: 700, fontSize: '10px' }} />
                                                                                )}
                                                                            </Grid>

                                                                            {/* Received — mobile only (tablet shows in main row) */}
                                                                            <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Received</Typography>
                                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#10B981' }}>{totalReceived} / {totalQty}</Typography>
                                                                            </Grid>

                                                                            {/* Fulfilment — mobile only (tablet shows in main row) */}
                                                                            <Grid item xs={12} sx={{ display: { sm: 'none' } }}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Fulfilment</Typography>
                                                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                                    <Box sx={{ flex: 1, height: 6, bgcolor: '#E2E8F0', borderRadius: '3px', overflow: 'hidden' }}>
                                                                                        <Box sx={{ width: `${percentComplete}%`, height: '100%', bgcolor: statusColor }} />
                                                                                    </Box>
                                                                                    <Typography sx={{ fontSize: '11px', fontWeight: 700 }}>{percentComplete}%</Typography>
                                                                                </Box>
                                                                            </Grid>

                                                                            {/* Items — both mobile & tablet */}
                                                                            <Grid item xs={6} sm={4}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Items</Typography>
                                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#374151' }}>{items.length}</Typography>
                                                                            </Grid>

                                                                            {/* Date — both mobile & tablet */}
                                                                            <Grid item xs={6} sm={4}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Ordered Date</Typography>
                                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{formatDateTime(product.delivered_at).split(',')[0]}</Typography>
                                                                            </Grid>

                                                                            {/* Actions */}
                                                                            <Grid item xs={12}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 1, fontWeight: 600, textTransform: 'uppercase' }}>Actions</Typography>
                                                                                <Stack direction="row" spacing={1}>
                                                                                    <Button size="small" variant="contained" startIcon={<ViewIcon sx={{ fontSize: 14 }} />} onClick={() => handleViewDetails(product)} sx={{ bgcolor: '#0085db', textTransform: 'none' }}>View</Button>
                                                                                    <Button size="small" variant="outlined" startIcon={<PictureAsPdfIcon sx={{ fontSize: 14 }} />} onClick={() => generateProductPDF(product)} sx={{ color: '#0085db', borderColor: '#0085db', textTransform: 'none' }}>PDF</Button>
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
                                    flexDirection: { xs: isUltraCompact ? 'row' : 'row', sm: 'row' },
                                    gap: isUltraCompact ? 2 : 0,
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    bgcolor: 'white',
                                    borderTop: '1px solid #E5E7EB',
                                    borderRadius: '0 0 12px 12px'
                                }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Typography variant="body2" color="textSecondary" sx={{ fontSize: isUltraCompact ? '0.75rem' : undefined }}>Rows per page:</Typography>
                                        <Select
                                            value={itemsPerPage}
                                            onChange={(e) => { setItemsPerPage(e.target.value); setPage(1); }}
                                            variant="outlined"
                                            size="small"
                                            sx={{
                                                borderRadius: '8px',
                                                minWidth: '70px',
                                                fontSize: isUltraCompact ? '0.75rem' : undefined
                                            }}
                                            MenuProps={{
                                                PaperProps: {
                                                    sx: {
                                                        '& .MuiMenuItem-root': {
                                                            fontSize: isUltraCompact ? '0.75rem' : undefined
                                                        }
                                                    }
                                                }
                                            }}
                                        >
                                            {[5, 10, 50, 100].map(val => (
                                                <MenuItem key={val} value={val} sx={{ fontSize: isUltraCompact ? '0.75rem' : undefined }}>
                                                    {val}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </Box>
                                    <Pagination
                                        count={Math.ceil(sortedProducts.length / itemsPerPage)}
                                        page={page}
                                        onChange={(e, v) => setPage(v)}
                                        color="primary"
                                        shape="rounded"
                                        sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                                    />
                                </Box>
                            </Paper>

                            <Box sx={{ mt: 3 }}>
                                <Grid container spacing={2}>
                                    <Grid item xs={12} lg={6}>
                                        <Paper elevation={0} sx={{ p: 2, borderRadius: '14px', border: '1px solid #E5E7EB', height: '100%' }}>
                                            <Typography sx={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: 1.1, color: '#64748B', fontWeight: 800 }}>
                                                Monthly Analytics
                                            </Typography>
                                            <Typography sx={{ fontSize: '20px', color: '#1E293B', fontWeight: 800, mb: 1 }}>
                                                Month-wise Delivered Quantity
                                            </Typography>
                                            <Box sx={{ height: 300 }}>
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <BarChart data={analytics.monthlyDeliveredQty} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                                                        <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                                        <YAxis tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} allowDecimals={false} />
                                                        <RechartsTooltip formatter={(value) => [`${Number(value || 0).toLocaleString('en-IN')}`, 'Delivered Qty']} />
                                                        <Bar dataKey="deliveredQty" name="Delivered Qty" fill="#0085db" radius={[6, 6, 0, 0]} />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </Box>
                                        </Paper>
                                    </Grid>

                                    <Grid item xs={12} lg={6}>
                                        <Paper elevation={0} sx={{ p: 2, borderRadius: '14px', border: '1px solid #E5E7EB', height: '100%' }}>
                                            <Typography sx={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: 1.1, color: '#64748B', fontWeight: 800 }}>
                                                Delivery Completion
                                            </Typography>
                                            <Typography sx={{ fontSize: '20px', color: '#1E293B', fontWeight: 800, mb: 1 }}>
                                                Fully Delivered vs Remaining Items
                                            </Typography>
                                            <Grid container spacing={2} alignItems="center">
                                                <Grid item xs={12} md={7}>
                                                    <Box sx={{ height: 300 }}>
                                                        <ResponsiveContainer width="100%" height="100%">
                                                            <PieChart>
                                                                <Pie
                                                                    data={analytics.completionPie}
                                                                    dataKey="value"
                                                                    nameKey="name"
                                                                    cx="50%"
                                                                    cy="50%"
                                                                    innerRadius={64}
                                                                    outerRadius={102}
                                                                    paddingAngle={2}
                                                                    label={({ percent }) => `${((percent || 0) * 100).toFixed(0)}%`}
                                                                >
                                                                    {analytics.completionPie.map((entry, index) => (
                                                                        <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                                                    ))}
                                                                </Pie>
                                                                <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                                                                <RechartsTooltip formatter={(value, name) => [value, name]} />
                                                            </PieChart>
                                                        </ResponsiveContainer>
                                                    </Box>
                                                </Grid>
                                                <Grid item xs={12} md={5}>
                                                    <Box sx={{ display: 'grid', gap: 1.5 }}>
                                                        <Card elevation={0} sx={{ border: '1px solid #BBF7D0', bgcolor: '#F0FDF4', borderRadius: '12px' }}>
                                                            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                                                                <Typography sx={{ fontSize: 10, textTransform: 'uppercase', fontWeight: 800, letterSpacing: 1, color: '#15803D' }}>
                                                                    Fully Delivered Items
                                                                </Typography>
                                                                <Typography sx={{ fontSize: 28, fontWeight: 800, color: '#166534' }}>
                                                                    {analytics.deliveredItemLines}
                                                                </Typography>
                                                            </CardContent>
                                                        </Card>

                                                        <Card elevation={0} sx={{ border: '1px solid #FDE68A', bgcolor: '#FFFBEB', borderRadius: '12px' }}>
                                                            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                                                                <Typography sx={{ fontSize: 10, textTransform: 'uppercase', fontWeight: 800, letterSpacing: 1, color: '#B45309' }}>
                                                                    Remaining Items
                                                                </Typography>
                                                                <Typography sx={{ fontSize: 28, fontWeight: 800, color: '#D97706' }}>
                                                                    {analytics.remainingItemLines}
                                                                </Typography>
                                                                <Typography sx={{ mt: 0.5, fontSize: 11, fontWeight: 700, color: '#92400E' }}>
                                                                    Pending Qty: {Number(analytics.totalPendingQty || 0).toLocaleString('en-IN')}
                                                                </Typography>
                                                            </CardContent>
                                                        </Card>
                                                    </Box>
                                                </Grid>
                                            </Grid>
                                        </Paper>
                                    </Grid>
                                </Grid>

                                <Grid container spacing={2} sx={{ mt: 0 }}>
                                    <Grid item xs={12} lg={6}>
                                        <Paper elevation={0} sx={{ p: 2, borderRadius: '14px', border: '1px solid #E5E7EB' }}>
                                            <Typography sx={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: 1.1, color: '#64748B', fontWeight: 800 }}>
                                                Supplier Analytics
                                            </Typography>
                                            <Typography sx={{ fontSize: '20px', color: '#1E293B', fontWeight: 800, mb: 1 }}>
                                                Supplier-wise Delivered vs Pending (Quantity)
                                            </Typography>
                                            <Box sx={{ height: 320 }}>
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <BarChart
                                                        data={analytics.supplierWiseQty.slice(0, 10)}
                                                        layout="vertical"
                                                        margin={{ top: 8, right: 20, left: 20, bottom: 8 }}
                                                    >
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" horizontal={false} />
                                                        <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} allowDecimals={false} />
                                                        <YAxis
                                                            type="category"
                                                            dataKey="supplier"
                                                            width={145}
                                                            tick={{ fontSize: 11, fontWeight: 700, fill: '#64748B' }}
                                                            axisLine={false}
                                                            tickLine={false}
                                                        />
                                                        <RechartsTooltip
                                                            formatter={(value, name) => [value, name === 'deliveredQty' ? 'Delivered Qty' : 'Pending Qty']}
                                                        />
                                                        <Legend formatter={(value) => (value === 'deliveredQty' ? 'Delivered Qty' : 'Pending Qty')} />
                                                        <Bar dataKey="deliveredQty" stackId="qty" fill="#10B981" radius={[0, 6, 6, 0]} />
                                                        <Bar dataKey="pendingQty" stackId="qty" fill="#F59E0B" radius={[0, 6, 6, 0]} />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </Box>

                                            <TableContainer sx={{ mt: 1 }}>
                                                <Table size="small">
                                                    <TableHead>
                                                        <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                                                            <TableCell sx={{ fontWeight: 700, color: '#374151' }}>Supplier</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, color: '#374151' }} align="right">Delivered PO</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, color: '#374151' }} align="right">Pending PO</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, color: '#16A34A' }} align="right">Delivered Qty</TableCell>
                                                            <TableCell sx={{ fontWeight: 700, color: '#D97706' }} align="right">Pending Qty</TableCell>
                                                        </TableRow>
                                                    </TableHead>
                                                    <TableBody>
                                                        {analytics.supplierWiseQty.map((row, idx) => (
                                                            <TableRow key={`${row.supplier}-${idx}`}>
                                                                <TableCell>
                                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                        <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: SUPPLIER_COLORS[idx % SUPPLIER_COLORS.length] }} />
                                                                        <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>{row.supplier}</Typography>
                                                                    </Box>
                                                                </TableCell>
                                                                <TableCell align="right" sx={{ fontWeight: 700 }}>{row.deliveredPOs}</TableCell>
                                                                <TableCell align="right" sx={{ fontWeight: 700 }}>{row.pendingPOs}</TableCell>
                                                                <TableCell align="right" sx={{ fontWeight: 700, color: '#16A34A' }}>{Number(row.deliveredQty || 0).toLocaleString('en-IN')}</TableCell>
                                                                <TableCell align="right" sx={{ fontWeight: 700, color: '#D97706' }}>{Number(row.pendingQty || 0).toLocaleString('en-IN')}</TableCell>
                                                            </TableRow>
                                                        ))}
                                                    </TableBody>
                                                </Table>
                                            </TableContainer>
                                        </Paper>
                                    </Grid>
                                </Grid>
                            </Box>
                        </>

                    )}
                </Box>


                {/* Details Dialog */}
                <Dialog open={detailsOpen} onClose={handleCloseDetails} maxWidth="lg" fullWidth>
                    <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pr: 2 }}>
                        <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'IBM Plex Sans Condensed', sans-serif" }}>
                            Product Details - {selectedProducts?.poNumber || `${selectedProducts?.prdNumber}`}
                        </Typography>
                        <IconButton onClick={handleCloseDetails} size="small" sx={{ color: '#5A6A85' }}>
                            <X size={20} />
                        </IconButton>
                    </DialogTitle>
                    <DialogContent dividers sx={{ position: "relative" }}>
                        {selectedProducts && (
                            <>
                                {/* 🔥 Ninja Logo - Top Right */}
                                <Box
                                    component="img"
                                    src={logo}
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
                                            <Typography variant="body1">{selectedProducts.purchaseRequest?.prNumber}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Purchase Order ID:</strong>
                                            </Typography>
                                            <Typography variant="body1">{selectedProducts.purchaseOrder?.poNumber}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Ordered Date:</strong>
                                            </Typography>
                                            <Typography variant="body1">{selectedProducts.purchaseOrder?.orderDate}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Delivered Date:</strong>
                                            </Typography>
                                            <Typography variant="body1">{formatDateTime(selectedProducts.delivered_at)}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Order By:</strong>
                                            </Typography>
                                            <Typography variant="body1">{selectedProducts.purchaseOrder?.orderedBy?.business_name}</Typography>
                                            <Typography variant="body1">{selectedProducts.purchaseOrder?.orderedBy?.address}</Typography>
                                            <Typography variant="body1">GST:{selectedProducts.purchaseOrder?.orderedBy?.gstin}</Typography>
                                            <Typography variant="body1">PAN:{selectedProducts.purchaseOrder?.orderedBy?.pan}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Order To:</strong>
                                            </Typography>
                                            <Typography variant="body1">{selectedProducts.purchaseOrder?.supplier?.name}</Typography>
                                            <Typography variant="body1">{selectedProducts.purchaseOrder?.supplier?.address}</Typography>
                                            <Typography variant="body1">GST:{selectedProducts.purchaseOrder?.supplier?.gstNumber}</Typography>
                                            <Typography variant="body1">PAN:{selectedProducts.purchaseOrder?.supplier?.panNumber}</Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Purchase Request Created By:</strong>
                                            </Typography>
                                            <Typography variant="body1">
                                                {selectedProducts.purchaseRequest?.requester
                                                    ? `${selectedProducts.purchaseRequest?.requester.firstName} ${selectedProducts.purchaseRequest?.requester.lastName}`
                                                    : 'Unknown'}
                                            </Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary" >
                                                <strong>Total Amount:</strong>
                                            </Typography>
                                            <Typography variant="h6" color="primary">
                                                {formatCurrency(selectedProducts.purchaseOrder?.items?.[0]?.totalAmount)}
                                            </Typography>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">Product Image :</Typography>
                                            {selectedProducts.product_image ? (
                                                <Button
                                                    variant="outlined"
                                                    size="small"
                                                    onClick={() =>
                                                        window.open(
                                                            `${(process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com')}/${selectedProducts.product_image}`,
                                                            "_blank"
                                                        )
                                                    }
                                                >
                                                    View
                                                </Button>
                                            ) : (
                                                <Typography variant="body2" color="textSecondary">
                                                    No Image
                                                </Typography>
                                            )}
                                        </Grid>
                                    </Grid>
                                    <Divider sx={{ my: 2 }} />

                                    <Typography variant="h6" gutterBottom m={2}>
                                        Purchase Request Approval Workflow
                                    </Typography>
                                    <Typography variant="body2" color="textSecondary">
                                        <strong>Created By:</strong>
                                    </Typography>
                                    <Typography variant="body1">
                                        {selectedProducts.purchaseRequest?.requester
                                            ? `${selectedProducts.purchaseRequest?.requester.firstName} ${selectedProducts.purchaseRequest?.requester.lastName}`
                                            : 'Unknown'}

                                    </Typography>
                                    <TableContainer>
                                        <Table size="small">
                                            <TableHead sx={{
                                                background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                                                '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                                            }}>
                                                <TableRow>
                                                    <TableCell>S.No</TableCell>
                                                    <TableCell>Item Name</TableCell>
                                                    <TableCell align="right">Quantity</TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {(selectedProducts.purchaseRequest?.items || []).map((item, idx) => {
                                                    return (
                                                        <React.Fragment key={idx}>
                                                            <TableRow>
                                                                <TableCell>{idx + 1}</TableCell>
                                                                <TableCell>{item?.itemDescription}</TableCell>
                                                                <TableCell align="right">{item?.quantity}</TableCell>
                                                            </TableRow>
                                                            {item?.purchaseImage && (
                                                                <TableRow>
                                                                    <TableCell colSpan={3}>
                                                                        <Box sx={{ mt: 1, mb: 2 }}>
                                                                            <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                                Item Image:
                                                                            </Typography>
                                                                            <img
                                                                                src={`${(process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com')}/${item?.purchaseImage}`}
                                                                                alt={item?.itemDescription}
                                                                                style={{
                                                                                    maxWidth: '100px',
                                                                                    maxHeight: '100px',
                                                                                    borderRadius: '4px',
                                                                                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                                                                    cursor: 'pointer'
                                                                                }}
                                                                                onClick={() => window.open(`${(process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com')}/${item?.purchaseImage}`, '_blank')}
                                                                            />
                                                                        </Box>
                                                                    </TableCell>
                                                                </TableRow>
                                                            )}

                                                            {item?.imgUrl && (
                                                                <TableRow>
                                                                    <TableCell colSpan={3}>
                                                                        <Box sx={{ mt: 1, mb: 2, display: "flex", alignItems: "center", gap: 1 }}>
                                                                            <Typography>Item Image URL</Typography>
                                                                            <a href={item?.imgUrl} target="_blank" rel="noopener noreferrer" style={{ color: "blue", textDecoration: "underline" }}>
                                                                                View Image
                                                                            </a>
                                                                        </Box>
                                                                    </TableCell>
                                                                </TableRow>

                                                            )
                                                            }
                                                            {
                                                                item?.remarks && (
                                                                    <TableRow>
                                                                        <TableCell colSpan={3}>
                                                                            <Box sx={{ mt: 1, mb: 2, display: "flex", alignItems: "center", gap: 1 }}>
                                                                                <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                                    Item Remarks:
                                                                                </Typography>
                                                                                <Typography variant="body2" color="textSecondary">
                                                                                    {item?.remarks}
                                                                                </Typography>
                                                                            </Box>
                                                                        </TableCell>
                                                                    </TableRow>
                                                                )
                                                            }

                                                        </React.Fragment>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                    {quotes.length > 0 && (
                                        <>
                                            <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>
                                                Quote Details
                                            </Typography>

                                            <TableContainer component={Paper}>
                                                <Table size="small">
                                                    <TableHead sx={{
                                                        background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                                                        '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                                                    }}>
                                                        <TableRow>
                                                            {/* Expand toggle column (mobile only) */}
                                                            <TableCell>S.No</TableCell>
                                                            <TableCell>Supplier Name</TableCell>
                                                            <TableCell align="right">Actual Price</TableCell>
                                                            <TableCell align="right">Final Price</TableCell>
                                                            <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, p: 0.5, width: 36 }} />
                                                            {/* Hidden on mobile */}
                                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Manager Status</TableCell>
                                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Manager Reason</TableCell>
                                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Accounts Status</TableCell>
                                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Accounts Reason</TableCell>
                                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>CEO Approval</TableCell>
                                                        </TableRow>
                                                    </TableHead>

                                                    <TableBody>
                                                        {(quotes || []).map((quote, index) => {
                                                            const anyQuoteCeoApproved = (quotes || []).some(q => q.ceoApprovedBy);
                                                            const thisQuoteSelected = !!quote.ceoApprovedBy;
                                                            const thisQuoteRejected = anyQuoteCeoApproved && !thisQuoteSelected;

                                                            const prApprovals = selectedProducts?.purchaseRequest?.approvals || [];
                                                            const managerApproved = prApprovals.some(
                                                                a => a.status === 'APPROVED' && ['MANAGER', 'ADMIN'].includes(a.approver?.role)
                                                            ) || prApprovals.some(
                                                                a => a.status === 'APPROVED' && (a.approvalLevel === 1 || a.approvalLevel === 2)
                                                            );

                                                            const managerStatus = thisQuoteRejected ? 'REJECTED'
                                                                : (quote.managerApprovedBy || quote.approverApprovedBy) ? 'APPROVED'
                                                                    : 'PENDING';

                                                            const managerReasons = [
                                                                quote.approverApprovalReason,
                                                                quote.managerApprovalReason
                                                            ].filter(Boolean).join(", ");

                                                            const accountsStatus = thisQuoteRejected ? 'REJECTED'
                                                                : quote.accountsApprovedBy ? 'APPROVED'
                                                                    : 'PENDING';

                                                            const accountsReason = quote.accountsApprovalReason || "-";

                                                            const ceoStatus = thisQuoteSelected ? 'Approved' : thisQuoteRejected ? 'Rejected' : 'Pending';
                                                            const ceoColor = thisQuoteSelected ? 'success' : thisQuoteRejected ? 'error' : 'warning';

                                                            const finalVal = quote.ceoApprovedPrice || quote.accountsApprovedPrice || quote.managerApprovedPrice || quote.approverApprovedPrice;
                                                            const isQuoteExpanded = expandedQuoteRows[index] || false;

                                                            return (
                                                                <React.Fragment key={index}>
                                                                    <TableRow sx={{ opacity: thisQuoteRejected ? 0.65 : 1, bgcolor: thisQuoteRejected ? '#fef2f2' : 'inherit' }}>

                                                                        <TableCell>{index + 1}</TableCell>
                                                                        <TableCell>
                                                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                                                {quote.supplierName || "-"}
                                                                            </Typography>
                                                                        </TableCell>
                                                                        <TableCell align="right">{formatCurrency(quote.price)}</TableCell>
                                                                        <TableCell align="right">
                                                                            {finalVal && parseFloat(finalVal) !== parseFloat(quote.price) ? (
                                                                                <Box>
                                                                                    <Typography variant="body2" sx={{ textDecoration: 'line-through', color: '#9CA3AF', fontSize: '12px' }}>
                                                                                        {formatCurrency(quote.price)}
                                                                                    </Typography>
                                                                                    <Typography variant="body2" sx={{ fontWeight: 800, color: '#16a34a', fontSize: '13px' }}>
                                                                                        {formatCurrency(finalVal)}
                                                                                    </Typography>
                                                                                </Box>
                                                                            ) : (
                                                                                <Typography variant="body2" sx={{ color: '#6B7280', fontSize: '12px' }}>—</Typography>
                                                                            )}
                                                                        </TableCell>
                                                                        {/* Expand button (mobile only) */}
                                                                        <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, p: 0.5 }}>
                                                                            <IconButton size="small" onClick={() => setExpandedQuoteRows(prev => ({ ...prev, [index]: !prev[index] }))}>
                                                                                {isQuoteExpanded ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                                                                            </IconButton>
                                                                        </TableCell>
                                                                        {/* Desktop-only columns */}
                                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                            <Chip label={managerStatus} size="small" color={managerStatus === 'APPROVED' ? 'success' : managerStatus === 'REJECTED' ? 'error' : 'warning'} />
                                                                        </TableCell>
                                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{managerReasons || "-"}</Typography>
                                                                            {quote.quote_remark && (
                                                                                <Typography variant="caption" color="textSecondary" display="block" sx={{ mt: 1, fontStyle: 'italic' }}>Remark: {quote.quote_remark}</Typography>
                                                                            )}
                                                                        </TableCell>
                                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                            <Chip label={accountsStatus} size="small" color={accountsStatus === 'APPROVED' ? 'success' : accountsStatus === 'REJECTED' ? 'error' : 'warning'} />
                                                                        </TableCell>
                                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{accountsReason}</Typography>
                                                                        </TableCell>
                                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                            <Chip label={ceoStatus} size="small" color={ceoColor} />
                                                                        </TableCell>
                                                                    </TableRow>

                                                                    {/* Mobile expand row */}
                                                                    <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                                        <TableCell colSpan={5} sx={{ p: 0, borderBottom: isQuoteExpanded ? undefined : 'none' }}>
                                                                            <Collapse in={isQuoteExpanded} timeout="auto" unmountOnExit>
                                                                                <Box sx={{ p: 1.5, bgcolor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                                                                                    <Grid container spacing={1}>
                                                                                        <Grid item xs={6}>
                                                                                            <Typography variant="caption" color="textSecondary" display="block">Manager Status</Typography>
                                                                                            <Chip label={managerStatus} size="small" color={managerStatus === 'APPROVED' ? 'success' : managerStatus === 'REJECTED' ? 'error' : 'warning'} />
                                                                                        </Grid>
                                                                                        <Grid item xs={6}>
                                                                                            <Typography variant="caption" color="textSecondary" display="block">Accounts Status</Typography>
                                                                                            <Chip label={accountsStatus} size="small" color={accountsStatus === 'APPROVED' ? 'success' : accountsStatus === 'REJECTED' ? 'error' : 'warning'} />
                                                                                        </Grid>
                                                                                        <Grid item xs={6}>
                                                                                            <Typography variant="caption" color="textSecondary" display="block">Manager Reason</Typography>
                                                                                            <Typography variant="body2">{managerReasons || "-"}</Typography>
                                                                                            {quote.quote_remark && (
                                                                                                <Typography variant="caption" color="textSecondary" sx={{ fontStyle: 'italic' }}>Remark: {quote.quote_remark}</Typography>
                                                                                            )}
                                                                                        </Grid>
                                                                                        <Grid item xs={6}>
                                                                                            <Typography variant="caption" color="textSecondary" display="block">Accounts Reason</Typography>
                                                                                            <Typography variant="body2">{accountsReason}</Typography>
                                                                                        </Grid>
                                                                                        <Grid item xs={12}>
                                                                                            <Typography variant="caption" color="textSecondary" display="block">CEO Approval</Typography>
                                                                                            <Chip label={ceoStatus} size="small" color={ceoColor} />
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
                                        </>
                                    )}
                                    <List>
                                        {[...(selectedProducts.purchaseRequest?.approvals || [])]
                                            .sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0))
                                            .map((approval, idx) => (
                                                <ListItem key={idx}>
                                                    <ListItemText
                                                        primary={`${getRoleDisplayName(approval)} - ${approval.approver?.firstName} ${approval.approver?.lastName}`}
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

                                    <Typography variant="h6" gutterBottom m={2}>
                                        Purchase Order Items
                                    </Typography>
                                    <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #eb1f16', borderRadius: '8px', overflow: 'hidden' }}>
                                        <Table size="small">
                                            <TableHead sx={{
                                                background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                                            }}>
                                                {/* Desktop header row 1 */}
                                                <TableRow sx={{
                                                    '& .MuiTableCell-root': {
                                                        color: 'white',
                                                        fontWeight: 700,
                                                        backgroundColor: 'transparent',
                                                        borderBottom: '1px solid rgba(255, 255, 255, 0.2)'
                                                    }
                                                }}>
                                                    {/* Expand toggle (mobile only) */}

                                                    <TableCell rowSpan={2}>Item Name</TableCell>
                                                    <TableCell rowSpan={2} align="right">Qty</TableCell>
                                                    <TableCell rowSpan={2} align="right">Unit Price</TableCell>
                                                    <TableCell rowSpan={2} align="right">GST%</TableCell>
                                                    <TableCell rowSpan={2} sx={{ display: { xs: 'table-cell', md: 'none' }, p: 0.5, width: 36 }} />
                                                    {/* Desktop-only columns */}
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
                                                    <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                        Total Amount
                                                    </TableCell>
                                                </TableRow>
                                                <TableRow sx={{
                                                    '& .MuiTableCell-root': {
                                                        color: 'white',
                                                        fontWeight: 700,
                                                        backgroundColor: 'transparent',
                                                        borderBottom: '1px solid rgba(255, 255, 255, 0.2)'
                                                    }
                                                }}>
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
                                                {(selectedProducts?.purchaseOrder?.items || []).map((item, idx) => {
                                                    const taxMeta = getItemTaxMeta(item);
                                                    const receives = receivedProducts.filter(
                                                        (p) =>
                                                            p.po_item_id === item.id &&
                                                            p.po_id === selectedProducts.purchaseOrder?.id
                                                    );
                                                    const receivedQty = receives.reduce((sum, r) => sum + Number(r.received_qty), 0);
                                                    const pendingQty = item.quantity - receivedQty;
                                                    const isFullyReceived = pendingQty === 0;
                                                    const isPOItemExpanded = expandedPOItemRows[idx] || false;
                                                    const totalColSpan = 5 + (showCGSTSGST ? 2 : 0) + (showIGST ? 1 : 0) + discountColSpan + extraChargeColSpan + 1;

                                                    return (
                                                        <React.Fragment key={idx}>
                                                            <TableRow sx={{ backgroundColor: isFullyReceived ? '#e8f5e9' : '#ffebee' }}>

                                                                <TableCell>{item.itemDescription}</TableCell>
                                                                <TableCell align="right">
                                                                    {item.quantity}
                                                                    <Typography variant="caption" sx={{ display: 'block', color: 'green' }}>✔ Received: {receivedQty}</Typography>
                                                                    {pendingQty > 0 && (
                                                                        <Typography variant="caption" sx={{ display: 'block', color: 'red' }}>✖ Pending: {pendingQty}</Typography>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell align="right">{formatCurrency(item.unitPrice)}</TableCell>
                                                                <TableCell align="right">{item.gstRate}%</TableCell>
                                                                {/* Expand button (mobile only) */}
                                                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, p: 0.5 }}>
                                                                    <IconButton size="small" onClick={() => setExpandedPOItemRows(prev => ({ ...prev, [idx]: !prev[idx] }))}>
                                                                        {isPOItemExpanded ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                                                                    </IconButton>
                                                                </TableCell>
                                                                {/* Desktop-only cells */}
                                                                {showCGSTSGST && (
                                                                    <>
                                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(taxMeta.cgst || 0)}</TableCell>
                                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(taxMeta.sgst || 0)}</TableCell>
                                                                    </>
                                                                )}
                                                                {showIGST && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency(taxMeta.igst || 0)}</TableCell>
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
                                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                    {formatCurrency(
                                                                        selectedProducts.purchaseOrder?.items?.reduce(
                                                                            (sum, i) => sum + (i.totalAmount || 0), 0
                                                                        )
                                                                    )}
                                                                </TableCell>
                                                            </TableRow>

                                                            {/* Remarks row (desktop) */}
                                                            <TableRow sx={{ display: { xs: 'none', md: 'table-row' } }}>
                                                                <TableCell colSpan={totalColSpan} sx={{ py: 0 }}>
                                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                        <Typography variant="caption" sx={{ fontWeight: 'bold' }}>Remarks:</Typography>
                                                                        <Typography variant="caption">{item.remarks || 'No remarks'}</Typography>
                                                                        <Typography variant="caption" sx={{ fontWeight: 'bold' }}>Purchase Image:</Typography>
                                                                        <Typography variant="caption">
                                                                            <a href={`${(process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com')}/${item.purchaseImage}`} target="_blank" rel="noopener noreferrer" style={{ color: 'blue', textDecoration: 'underline' }}>View Image</a>
                                                                        </Typography>
                                                                    </Box>
                                                                </TableCell>
                                                            </TableRow>

                                                            {/* Mobile expand row */}
                                                            <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                                <TableCell colSpan={5} sx={{ p: 0, borderBottom: isPOItemExpanded ? undefined : 'none' }}>
                                                                    <Collapse in={isPOItemExpanded} timeout="auto" unmountOnExit>
                                                                        <Box sx={{ p: 1.5, bgcolor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                                                                            <Grid container spacing={1}>
                                                                                {showCGSTSGST && (
                                                                                    <>
                                                                                        <Grid item xs={6}>
                                                                                            <Typography variant="caption" color="textSecondary" display="block">CGST</Typography>
                                                                                            <Typography variant="body2">{formatCurrency(taxMeta.cgst || 0)}</Typography>
                                                                                        </Grid>
                                                                                        <Grid item xs={6}>
                                                                                            <Typography variant="caption" color="textSecondary" display="block">SGST</Typography>
                                                                                            <Typography variant="body2">{formatCurrency(taxMeta.sgst || 0)}</Typography>
                                                                                        </Grid>
                                                                                    </>
                                                                                )}
                                                                                {showIGST && (
                                                                                    <Grid item xs={6}>
                                                                                        <Typography variant="caption" color="textSecondary" display="block">IGST</Typography>
                                                                                        <Typography variant="body2">{formatCurrency(taxMeta.igst || 0)}</Typography>
                                                                                    </Grid>
                                                                                )}
                                                                                {showDiscountWithTax && (
                                                                                    <Grid item xs={6}>
                                                                                        <Typography variant="caption" color="textSecondary" display="block">Discount (With Tax)</Typography>
                                                                                        <Typography variant="body2">{formatCurrency(item.taxDiscountAmount || 0)}</Typography>
                                                                                    </Grid>
                                                                                )}
                                                                                {showDiscountWithoutTax && (
                                                                                    <Grid item xs={6}>
                                                                                        <Typography variant="caption" color="textSecondary" display="block">Discount (Without Tax)</Typography>
                                                                                        <Typography variant="body2">{formatCurrency(item.discountAmount || 0)}</Typography>
                                                                                    </Grid>
                                                                                )}
                                                                                {showExtraWithTax && (
                                                                                    <Grid item xs={6}>
                                                                                        <Typography variant="caption" color="textSecondary" display="block">Extra Charges (With Tax)</Typography>
                                                                                        <Typography variant="body2">{formatCurrency(item.taxExtraChargeAmount || 0)}</Typography>
                                                                                    </Grid>
                                                                                )}
                                                                                {showExtraWithoutTax && (
                                                                                    <Grid item xs={6}>
                                                                                        <Typography variant="caption" color="textSecondary" display="block">Extra Charges (Without Tax)</Typography>
                                                                                        <Typography variant="body2">{formatCurrency(item.extraChargeAmount || 0)}</Typography>
                                                                                    </Grid>
                                                                                )}
                                                                                <Grid item xs={6}>
                                                                                    <Typography variant="caption" color="textSecondary" display="block">Total Amount</Typography>
                                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                                        {formatCurrency(
                                                                                            selectedProducts.purchaseOrder?.items?.reduce(
                                                                                                (sum, i) => sum + (i.totalAmount || 0), 0
                                                                                            )
                                                                                        )}
                                                                                    </Typography>
                                                                                </Grid>
                                                                                <Grid item xs={12}>
                                                                                    <Typography variant="caption" color="textSecondary" display="block">Remarks</Typography>
                                                                                    <Typography variant="body2">{item.remarks || 'No remarks'}</Typography>
                                                                                </Grid>
                                                                                <Grid item xs={12}>
                                                                                    <Typography variant="caption" color="textSecondary" display="block">Purchase Image</Typography>
                                                                                    <Typography variant="body2">
                                                                                        <a href={`${(process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com')}/${item.purchaseImage}`} target="_blank" rel="noopener noreferrer" style={{ color: 'blue', textDecoration: 'underline' }}>View Image</a>
                                                                                    </Typography>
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


                                    <Typography variant="h6" gutterBottom>
                                        Purchase Order Approval Workflow
                                    </Typography>

                                    <Typography variant="body2" color="textSecondary">
                                        <strong>Created By:</strong>
                                    </Typography>

                                    {selectedProducts.purchaseOrder?.requester?.department === "Accounts" &&
                                        (selectedProducts.purchaseOrder?.approvals || []).length === 0 ? (

                                        <Typography sx={{ mt: 2 }} color="primary">
                                            No Approval – Directly Approved by Accounts Manager
                                        </Typography>

                                    ) : (

                                        <List>
                                            {[...(selectedProducts.purchaseOrder?.approvals || [])]
                                                .sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0))
                                                .map((approval, idx) => (
                                                    <ListItem key={idx}>
                                                        <ListItemText
                                                            primary={`${getRoleDisplayName(approval)} - ${approval.approver?.firstName || ''} ${approval.approver?.lastName || ''}`}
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

                                    )}

                                    {/* PRODUCT INFORMATION (Return Policy / COD / Warranty) */}
                                    {selectedProducts.purchaseOrder?.extra?.catalogProductInfo && (
                                        <Box p={1} mt={2}>
                                            <Typography fontWeight={600} fontSize="14px">
                                                Product Information
                                            </Typography>
                                            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mt: 0.5 }}>
                                                {selectedProducts.purchaseOrder.extra.catalogProductInfo.returnPolicy && (
                                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                        <AssignmentReturnIcon sx={{ fontSize: 16, color: "#2f67d9" }} />
                                                        <Typography fontSize="13px">
                                                            Return Policy: {selectedProducts.purchaseOrder.extra.catalogProductInfo.returnPolicyDays || 0} Day
                                                            {Number(selectedProducts.purchaseOrder.extra.catalogProductInfo.returnPolicyDays) === 1 ? "" : "s"}
                                                        </Typography>
                                                    </Box>
                                                )}

                                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                    <LocalAtmIcon sx={{ fontSize: 16, color: "#2f67d9" }} />
                                                    <Typography fontSize="13px">
                                                        Cash on Delivery: {selectedProducts.purchaseOrder.extra.catalogProductInfo.cashOnDelivery ? "Available" : "Not Available"}
                                                    </Typography>
                                                </Box>

                                                {selectedProducts.purchaseOrder.extra.catalogProductInfo.warranty && (
                                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                        <VerifiedUserIcon sx={{ fontSize: 16, color: "#2f67d9" }} />
                                                        <Typography fontSize="13px">
                                                            Warranty: {selectedProducts.purchaseOrder.extra.catalogProductInfo.warrantyValue} {selectedProducts.purchaseOrder.extra.catalogProductInfo.warrantyUnit}
                                                            {Number(selectedProducts.purchaseOrder.extra.catalogProductInfo.warrantyValue) === 1 ? "" : "S"}
                                                        </Typography>
                                                    </Box>
                                                )}
                                            </Box>
                                        </Box>
                                    )}

                                    <Grid container mt={1}>
                                        {/* LEFT SIDE */}
                                        <Grid item xs={6}>
                                            {[
                                                selectedProducts.purchaseOrder?.extra?.termsAndConditions,
                                                selectedProducts.purchaseOrder?.extra?.paymentTerms,
                                                selectedProducts.purchaseOrder?.extra?.notes,
                                            ]
                                                .filter(
                                                    (sec) =>
                                                        sec &&
                                                        (
                                                            (Array.isArray(sec.items) && sec.items.length > 0) ||
                                                            sec.content
                                                        )
                                                )
                                                .map((sec, i) => (
                                                    <Box key={i} p={1} mb={1}>
                                                        <Typography
                                                            fontWeight={600}
                                                            // color="#09a2db"
                                                            fontSize="14px"
                                                        >
                                                            {sec.title}
                                                        </Typography>

                                                        {/* If items array exists */}
                                                        {Array.isArray(sec.items) &&
                                                            sec.items.map((item, j) => (
                                                                <Typography fontSize="13px" key={j}>
                                                                    • {item.text}
                                                                </Typography>
                                                            ))}

                                                        {/* If content exists */}
                                                        {sec.content && (
                                                            <Typography
                                                                fontSize="13px"
                                                                component="div"
                                                                sx={{
                                                                    '& ul': { mt: 0, mb: 0, pl: 2 },
                                                                    '& li': { mb: 0.5 },
                                                                    '& p': { m: 0 }
                                                                }}
                                                                dangerouslySetInnerHTML={{ __html: sec.content }}
                                                            />
                                                        )}
                                                    </Box>
                                                ))}

                                            {/* 🔗 Attachments Section */}
                                            {selectedProducts.purchaseOrder?.extra?.attachment?.path && (
                                                <Box p={1} mt={1}>
                                                    <Typography
                                                        fontWeight={600}
                                                        // color="#09a2db"
                                                        fontSize="14px"
                                                    >
                                                        {selectedProducts.purchaseOrder?.extra?.attachment?.title || "Attachments"}
                                                    </Typography>

                                                    <Typography fontSize="13px">
                                                        •{" "}
                                                        <a
                                                            href={`${(process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com')}/${selectedProducts.purchaseOrder.extra.attachment.path.replace(/^\/?/, "")}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                        >
                                                            View Attachment
                                                        </a>
                                                    </Typography>
                                                </Box>
                                            )}

                                            {/* Additional Info (separate structure) */}
                                            {Array.isArray(selectedProducts.purchaseOrder?.extra?.additionalInfo) &&
                                                selectedProducts.purchaseOrder.extra.additionalInfo.length > 0 && (
                                                    <Box p={1} mb={1}>
                                                        <Typography
                                                            fontWeight={600}
                                                            // color="#09a2db"
                                                            fontSize="14px"
                                                        >
                                                            Additional Info
                                                        </Typography>

                                                        {selectedProducts.purchaseOrder.extra.additionalInfo.map((info, i) => (
                                                            <Typography fontSize="13px" key={i}>
                                                                • {info.label}: {info.value}
                                                            </Typography>
                                                        ))}
                                                    </Box>
                                                )}
                                        </Grid>

                                        {/* RIGHT SIDE */}
                                        <Grid item xs={6}>
                                            <Box
                                                p={1}
                                                height="100%"
                                                display="flex"
                                                alignItems="flex-end"
                                                justifyContent="flex-end"
                                            >
                                                <Box textAlign="right">
                                                    <Typography
                                                        fontWeight={600}
                                                        // color="#09a2db"
                                                        fontSize="14px"
                                                    >
                                                        Authorised Signatory
                                                    </Typography>

                                                    {selectedProducts.purchaseOrder?.extra?.signature?.path && (
                                                        <img
                                                            src={`${(process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com')}/${selectedProducts.purchaseOrder.extra.signature.path.replace(/^\/?/, "")}`}
                                                            height={70}
                                                            alt="sign"
                                                            crossOrigin="anonymous"
                                                            style={{ marginTop: "4px" }}
                                                        />
                                                    )}
                                                </Box>
                                            </Box>
                                        </Grid>
                                    </Grid>

                                </Box>
                            </>
                        )}
                    </DialogContent>
                    <DialogActions>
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
                            <strong>{selectedProducts?.prNumber || `PR-${selectedProducts?.id}`}</strong>?
                        </Typography>
                        <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
                            Total Amount: {formatCurrency(selectedProducts?.totalAmount || 0)}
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
                            <strong>{selectedProducts?.prNumber || `PR-${selectedProducts?.id}`}</strong>:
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

            <Dialog open={openReceive} onClose={() => setOpenReceive(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pr: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'IBM Plex Sans Condensed', sans-serif" }}>
                        Receive Product
                    </Typography>
                    <IconButton onClick={() => setOpenReceive(false)} size="small" sx={{ color: '#5A6A85' }}>
                        <X size={20} />
                    </IconButton>
                </DialogTitle>

                <DialogContent>
                    <Grid container spacing={2}>
                        <Grid item xs={6}>
                            <TextField
                                fullWidth
                                margin="dense"
                                label="PR ID"
                                value={selectedProducts?.purchaseRequest?.pr_number || selectedProducts?.purchaseRequest?.prNumber || ""}

                            />
                        </Grid>
                        <Grid item xs={6}>
                            <TextField
                                fullWidth
                                margin="dense"
                                label="PO ID"
                                value={selectedProducts?.poNumber || ""}

                            />
                        </Grid>
                    </Grid>
                    {/* Items Table */}
                    <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>
                        Ordered Items
                    </Typography>

                    <TableContainer component={Paper} sx={{ maxHeight: 250 }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell><strong>Description</strong></TableCell>
                                    <TableCell align="center"><strong>Qty</strong></TableCell>
                                    <TableCell align="right"><strong>Unit Price</strong></TableCell>
                                    <TableCell align="right"><strong>Total Amount</strong></TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {selectedProducts?.purchaseOrder?.items?.map((item, index) => (
                                    <TableRow key={index}>
                                        <TableCell>{item.itemDescription}</TableCell>
                                        <TableCell align="center">{item.quantity}</TableCell>
                                        <TableCell align="right">
                                            {formatCurrency(item.unitPrice)}
                                        </TableCell>
                                        <TableCell align="right">
                                            {formatCurrency(item.totalAmount)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                    <Button
                        variant="outlined"
                        component="label"
                        sx={{ mt: 2 }}
                    >
                        Upload Product Image
                        <input
                            type="file"
                            hidden
                            accept="image/*"
                            onChange={(e) => {
                                const file = e.target.files[0];
                                if (file) {
                                    setProductImage(file);
                                    setPreviewImage(URL.createObjectURL(file));
                                }
                            }}
                        />
                    </Button>

                    {productImage && (
                        <>
                            <Typography
                                variant="caption"
                                display="block"
                                sx={{ mt: 1 }}
                            >
                                {productImage.name}
                            </Typography>

                            <Box
                                component="img"
                                src={previewImage}
                                alt="Product Preview"
                                sx={{
                                    mt: 2,
                                    width: "100%",
                                    maxHeight: 250,
                                    objectFit: "contain",
                                    borderRadius: 2,
                                    border: "1px solid #ddd",
                                    p: 1,
                                    backgroundColor: "#fafafa"
                                }}
                            />
                        </>
                    )}

                </DialogContent>

                <DialogActions>
                    <Button onClick={() => setOpenReceive(false)}>
                        Cancel
                    </Button>

                    <Button
                        variant="contained"
                        color="success"
                        onClick={handleDeliveredProduct}
                        disabled={!productImage}
                    >
                        Received
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog open={rejectPoDialogOpen} onClose={() => setRejectPoDialogOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle>Delete Purchase Order</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to delete this Purchase Order?
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setRejectPoDialogOpen(false)}>Cancel</Button>
                    <Button variant="contained" color="error" onClick={handleConfirmRejectPO}>Delete</Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>
    )
}

export default ProductDetails;
