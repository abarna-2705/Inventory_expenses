import React, { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Grid,
    Typography,
    Stack,
    Paper,
    Avatar,
    Tooltip,
    IconButton,
    Divider,
    TextField,
    InputAdornment,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    List,
    ListItem,
    ListItemText,
    Snackbar,
    Alert,
    Collapse,
    useMediaQuery,
    useTheme,
    Pagination,
    MenuItem,
    Select,
    Menu,
} from '@mui/material';
import {
    Edit as EditIcon,
    CheckCircle as ApproveIcon,
    Cancel as RejectIcon,
    Close as CloseIcon,
    Add as AddIcon,
    Visibility as VisibilityIcon,
    Description as DescriptionIcon,
    Download as DownloadIcon,
    Delete as DeleteIcon,
    PlayArrow as PlayIcon,
    GraphicEq as VoiceNoteIcon,
    Search as SearchIcon,
    Sort as SortIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
} from '@mui/icons-material';
import {
    formatCurrency,
    formatDate,
    formatStatusLabel,
    toTitleCase,
    normalizeWhitespace,
    formatPriorityLabel,
    getInitials
} from '../utils/formatters';
import { getStatusColor, getPriorityColor } from '../utils/colors';
import {
    fetchPurchaseOrders,
    fetchPurchaseRequestApprovers,
    submitPurchaseOrder,
    approvePurchaseOrder,
    rejectPurchaseOrder
} from '../store/slices/procurementSlice';
import { procurementAPI } from '../services/api';
import "react-quill/dist/quill.snow.css";
import POpendingDetails from './POpendingDetails';
import PurchaseOrderApproval from './PurchaseOrderApproval';
import RejectedPO from './RejectedPO';
import NinjaLogo from '../assets/images/Ninja_media_logo.png';
import POanalytics from './POanalytics';

const POapprovalDetails = () => {
    const [statusFilter, setStatusFilter] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [itemNameFilter, setItemNameFilter] = useState('');
    const [supplierFilter, setSupplierFilter] = useState('');
    const [actionError, setActionError] = useState(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [selectedOrders, setSelectedOrders] = useState(null);
    const [expandedPoId, setExpandedPoId] = useState(null);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const [sortAnchorEl, setSortAnchorEl] = useState(null);
    const [sortBy, setSortBy] = useState('createdAt');
    const [sortOrder, setSortOrder] = useState('desc');

    const handleSortMenuOpen = (e) => setSortAnchorEl(e.currentTarget);
    const handleSortMenuClose = () => setSortAnchorEl(null);
    const handleSortSelect = (field) => setSortBy(field);
    const handleOrderSelect = (order) => setSortOrder(order);

    const [deletePoDialogOpen, setDeletePoDialogOpen] = useState(false);
    const [poToDelete, setPoToDelete] = useState(null);

    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const isPOTableCompact = useMediaQuery('(max-width:370px)');
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    const [actionSuccess, setActionSuccess] = useState(null);
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success'
    });
    const [expandedItemRows, setExpandedItemRows] = useState({});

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

    const {
        loading = false,
        error = null,
    } = useSelector((state) => state.procurement);

    const dispatch = useDispatch();

    const navigate = useNavigate();

    const { user } = useSelector((state) => state.auth);
    const {
        purchaseOrders = [],
        approvers = [],
    } = useSelector((state) => state.procurement);

    useEffect(() => {
        dispatch(fetchPurchaseOrders());

        const refreshInterval = setInterval(() => {
            dispatch(fetchPurchaseOrders());
        }, 30000);

        return () => clearInterval(refreshInterval);
    }, [dispatch]);

    const getTabCount = React.useCallback((tabName) => {
        if (!purchaseOrders) return 0;
        switch (tabName) {
            case 'All':
                return purchaseOrders.filter(po => po.status !== 'REJECTED').length;
            case 'Pending':
                return purchaseOrders.filter(po => !['ORDERED', 'REJECTED'].includes(po.status)).length;
            case 'Approved':
                return purchaseOrders.filter(po => ['APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(po.status)).length;
            case 'Rejected':
                return purchaseOrders.filter(po => po.status === 'REJECTED').length;
            case 'Issued PO':
                return purchaseOrders.filter(po => ['PRODUCT', 'PRODUCT_RECEIVED', 'PRODUCT DELIVERED', 'RECEIVED'].includes(po.status)).length;
            default:
                return 0;
        }
    }, [purchaseOrders]);

    const canUserTakeAction = (po) => {
        if (!user || !po?.approvals) return false;

        return po.approvals.some(
            (approval) =>
                approval.approverId === user.id &&
                approval.status === 'PENDING'
        );
    };

    const hiddenStatuses = ['REJECTED'];

    const visiblePurchaseOrders = React.useMemo(() => {
        let result = purchaseOrders.filter((po) => !hiddenStatuses.includes(po.status));

        if (statusFilter === 'Issued PO') {
            result = purchaseOrders.filter((po) => {
                const s = po.status || '';
                return s === 'PRODUCT' || s === 'PRODUCT_RECEIVED' || s === 'PRODUCT DELIVERED' || s === 'RECEIVED';
            });
        }

        if (searchQuery.trim()) {
            const lowerQuery = searchQuery.toLowerCase().trim();
            result = result.filter((po) => {
                const poNumber = (po.poNumber || `PO-${po.id}`).toLowerCase();
                return poNumber.includes(lowerQuery);
            });
        }

        if (itemNameFilter) {
            result = result.filter((po) =>
                Array.isArray(po.items) &&
                po.items.some((item) =>
                    (item.itemDescription || '').toLowerCase().includes(itemNameFilter.toLowerCase())
                )
            );
        }

        if (supplierFilter) {
            result = result.filter((po) =>
                (po.supplier?.name || '').toLowerCase() === supplierFilter.toLowerCase()
            );
        }

        const sorted = [...result].sort((a, b) => {
            let valA, valB;
            switch (sortBy) {
                case 'status':
                    valA = a.status || '';
                    valB = b.status || '';
                    return sortOrder === 'asc'
                        ? valA.localeCompare(valB)
                        : valB.localeCompare(valA);
                case 'requestedBy':
                    valA = `${a.requester?.firstName || ''} ${a.requester?.lastName || ''}`.trim();
                    valB = `${b.requester?.firstName || ''} ${b.requester?.lastName || ''}`.trim();
                    return sortOrder === 'asc'
                        ? valA.localeCompare(valB)
                        : valB.localeCompare(valA);
                case 'approvalLevel':
                    valA = (a.approvals || []).length;
                    valB = (b.approvals || []).length;
                    return sortOrder === 'asc' ? valA - valB : valB - valA;
                case 'createdAt':
                default:
                    valA = new Date(a.createdAt || 0).getTime();
                    valB = new Date(b.createdAt || 0).getTime();
                    return sortOrder === 'asc' ? valA - valB : valB - valA;
            }
        });

        return sorted;
    }, [purchaseOrders, searchQuery, statusFilter, itemNameFilter, supplierFilter, sortBy, sortOrder]);

    // Reset page when filter or search changes
    React.useEffect(() => {
        setPage(1);
    }, [statusFilter, searchQuery, itemNameFilter, supplierFilter]);

    const paginatedOrders = React.useMemo(() => {
        return visiblePurchaseOrders.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [visiblePurchaseOrders, page, itemsPerPage]);

    const handleStatusUpdate = async (id, actionType) => {
        if (!id) return;

        setActionError(null);
        setActionSuccess(null);

        try {
            let response;

            if (actionType === 'submit') {
                response = await dispatch(submitPurchaseOrder({ id })).unwrap();
                const msg = response?.message || "Purchase Order Submitted Successfully";
                setActionSuccess(msg);
                setSnackbar({
                    open: true,
                    message: msg,
                    severity: 'success'
                });
                dispatch(fetchPurchaseOrders());
            }
            else if (actionType === 'approve') {
                response = await dispatch(approvePurchaseOrder(id)).unwrap();
                const msg = response?.message || 'Purchase Order Approved successfully, Email Sent to the Admin';
                setActionSuccess(msg);
                setSnackbar({
                    open: true,
                    message: msg,
                    severity: 'success'
                });
                dispatch(fetchPurchaseOrders());
            }
            else if (actionType === 'reject') {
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

                response = await dispatch(
                    rejectPurchaseOrder({
                        id,
                        reason: { remark: reason.trim() }
                    })
                ).unwrap();

                const msg = response?.message || 'Purchase order rejected successfully';
                setActionSuccess(msg);
                setSnackbar({
                    open: true,
                    message: msg,
                    severity: 'success'
                });
                dispatch(fetchPurchaseOrders());
            }
        } catch (updateError) {
            const errorMessage = typeof updateError === 'string'
                ? updateError
                : updateError?.message || 'Unable to update the request status right now.';
            setActionError(errorMessage);
            setSnackbar({
                open: true,
                message: errorMessage,
                severity: 'error'
            });
        }
    };

    const canUpdatePO = (po) => {
        if (!user || !po) return false;

        const isCreator = po.createdBy === user.id;   // adjust field if needed
        const isCEO = user.role === 'CEO';            // adjust role key if needed

        return isCreator || isCEO;
    };

    const handleDeletePO = async (po) => {
        if (!po?.id) return;

        try {
            const response = await procurementAPI.deletePurchaseOrder(po.id);
            setSnackbar({
                open: true,
                message: response?.data?.message || 'Purchase order deleted successfully',
                severity: 'success'
            });

            if (selectedOrders?.id === po.id) {
                handleCloseDetails();
            }

            dispatch(fetchPurchaseOrders());
        } catch (deleteError) {
            const errorMessage =
                deleteError?.response?.data?.message ||
                deleteError?.message ||
                'Failed to delete purchase order';

            setSnackbar({
                open: true,
                message: errorMessage,
                severity: 'error'
            });
        }
    };

    const handleAskDeletePO = (po) => {
        setPoToDelete(po);
        setDeletePoDialogOpen(true);
    };

    const handleConfirmDeletePO = async () => {
        if (!poToDelete) return;
        await handleDeletePO(poToDelete);
        setDeletePoDialogOpen(false);
        setPoToDelete(null);
    };

    const handleOpenPO = (poId) => {
        navigate(`/po-design-open/${poId}`);
    }

    const handleNewOrdersClick = () => {
        navigate("/purchaseOrder");
    };

    const handleViewDetails = (po) => {
        setSelectedOrders(po);
        setDetailsOpen(true);
    };
    const handleCloseDetails = () => {
        setDetailsOpen(false);
        setSelectedOrders(null);
        setExpandedItemRows({});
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

    const allUploadedQuotes = (() => {
        if (!selectedOrders?.purchaseRequest?.quoteDocument) return [];
        try {
            const parsed = typeof selectedOrders.purchaseRequest.quoteDocument === 'string'
                ? JSON.parse(selectedOrders.purchaseRequest.quoteDocument)
                : selectedOrders.purchaseRequest.quoteDocument;
            return parsed.quotes || [];
        } catch (e) {
            console.error("Failed to parse quoteDocument:", e);
            return [];
        }
    })();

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

    const items = selectedOrders?.items || [];

    const parseDynamicFields = (dynamicFields) => {
        if (!dynamicFields) return {};
        if (typeof dynamicFields === 'object') return dynamicFields;
        if (typeof dynamicFields === 'string') {
            try {
                const parsed = JSON.parse(dynamicFields);
                return parsed && typeof parsed === 'object' ? parsed : {};
            } catch {
                return {};
            }
        }
        return {};
    };

    const resolveTaxValue = (item, keys = []) => {
        const parsedDynamicFields = parseDynamicFields(item?.dynamicFields);
        for (const key of keys) {
            if (item?.[key] !== undefined && item?.[key] !== null && item?.[key] !== '') {
                const value = Number(item[key]);
                if (Number.isFinite(value)) return value;
            }
            if (parsedDynamicFields?.[key] !== undefined && parsedDynamicFields?.[key] !== null && parsedDynamicFields?.[key] !== '') {
                const value = Number(parsedDynamicFields[key]);
                if (Number.isFinite(value)) return value;
            }
        }
        return 0;
    };

    const showIGST = items.some(
        (item) => resolveTaxValue(item, ['igstAmount', 'igst', 'IGST']) > 0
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

    return (
        <>
            <Paper
                elevation={0}
                sx={{
                    p: 0,
                    borderRadius: '24px',
                    backgroundColor: 'transparent',
                    border: 'none',
                    boxShadow: 'none',
                    mb: 3
                }}
            >
                {/* Row 1: Status tabs + New Order button */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box
                        sx={{
                            display: 'flex',
                            flexWrap: { xs: 'wrap', md: 'nowrap' },
                            border: '1px solid',
                            borderColor: 'divider',
                            borderRadius: '10px',
                            overflowX: 'auto',
                            msOverflowStyle: 'none',
                            scrollbarWidth: 'none',
                            '&::-webkit-scrollbar': { display: 'none' },
                            bgcolor: 'white',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                            width: { xs: '100%', md: 'auto' }
                        }}
                    >
                        {['All', 'Pending', 'Approved', 'Rejected', 'Issued PO'].map((status, index, arr) => {
                            const isActive = statusFilter === status;
                            return (
                                <Box
                                    key={status}
                                    onClick={() => setStatusFilter(status)}
                                    sx={{
                                        px: { xs: 2, sm: 3 },
                                        py: 1.2,
                                        cursor: 'pointer',
                                        bgcolor: isActive ? '#0085db' : 'transparent',
                                        color: isActive ? 'white' : 'text.secondary',
                                        fontWeight: 600,
                                        fontSize: '0.875rem',
                                        transition: 'all 0.2s',
                                        borderRight: index < arr.length - 1 ? '1px solid' : 'none',
                                        borderColor: 'divider',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flex: { xs: 1, sm: 'none' },
                                        minWidth: { xs: '33.33%', sm: '100px' },
                                        '&:hover': {
                                            bgcolor: isActive ? '#0085db' : '#f8fafc',
                                            color: isActive ? 'white' : '#0085db'
                                        }
                                    }}
                                >
                                    {status}
                                    {isActive && (
                                        <Box
                                            component="span"
                                            sx={{
                                                ml: 1,
                                                fontSize: '0.75rem',
                                                opacity: 0.9,
                                                bgcolor: 'rgba(255,255,255,0.2)',
                                                px: 0.8,
                                                borderRadius: '10px'
                                            }}
                                        >
                                            {getTabCount(status)}
                                        </Box>
                                    )}
                                </Box>
                            );
                        })}
                    </Box>
                    <Button
                        variant='contained'
                        startIcon={<AddIcon />}
                        onClick={handleNewOrdersClick}
                        sx={{
                            backgroundColor: '#0085db',
                            whiteSpace: 'nowrap',
                            width: { xs: '100%', sm: 'auto' },
                            '&:hover': { backgroundColor: '#006bbd' }
                        }}
                    >
                        New Order
                    </Button>
                </Box>

                {/* Row 2: Filter fields */}
                <Box sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    gap: 2,
                    alignItems: 'center',
                    mt: 2,
                    width: '100%'
                }}>
                    {/* Search — Full width on mobile */}
                    <TextField
                        size="small"
                        placeholder="Search by PO Number..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                                </InputAdornment>
                            ),
                        }}
                        sx={{
                            width: { xs: '100%', sm: 'auto' },  // ✅ full width on mobile
                            flex: { xs: 'unset', sm: 1 },
                            minWidth: { xs: '100%', sm: '200px' },
                            '& .MuiOutlinedInput-root': {
                                borderRadius: '8px',
                                backgroundColor: 'white',
                            }
                        }}
                    />

                    {/* All Items + All Suppliers — Same row on mobile */}
                    <Box sx={{
                        display: 'flex',
                        flexDirection: 'row',   // ✅ always row
                        gap: 2,
                        width: { xs: '100%', sm: 'auto' },
                        flex: { xs: 'unset', sm: 2 },
                    }}>
                        <Select
                            size="small"
                            displayEmpty
                            value={itemNameFilter}
                            onChange={(e) => setItemNameFilter(e.target.value)}
                            sx={{
                                flex: 1,
                                minWidth: { xs: '0', sm: '200px' },
                                borderRadius: '8px',
                                backgroundColor: 'white',
                                fontSize: { xs: '14px', sm: '18px' }
                            }}
                        >
                            <MenuItem value="">All Items</MenuItem>
                            {Array.from(
                                new Set(
                                    purchaseOrders
                                        .flatMap((po) => (Array.isArray(po.items) ? po.items : []))
                                        .map((item) => (item.itemDescription || '').trim())
                                        .filter(Boolean)
                                )
                            ).sort().map((name) => (
                                <MenuItem key={name} value={name}>{name}</MenuItem>
                            ))}
                        </Select>

                        <Select
                            size="small"
                            displayEmpty
                            value={supplierFilter}
                            onChange={(e) => setSupplierFilter(e.target.value)}
                            sx={{
                                flex: 1,
                                minWidth: { xs: '0', sm: '200px' },
                                borderRadius: '8px',
                                backgroundColor: 'white',
                                fontSize: { xs: '14px', sm: '18px' }
                            }}
                        >
                            <MenuItem value="">All Suppliers</MenuItem>
                            {Array.from(
                                new Set(
                                    purchaseOrders
                                        .map((po) => (po.supplier?.name || '').trim())
                                        .filter(Boolean)
                                )
                            ).sort().map((name) => (
                                <MenuItem key={name} value={name}>{name}</MenuItem>
                            ))}
                        </Select>
                    </Box>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<SortIcon fontSize="small" />}
                        onClick={handleSortMenuOpen}
                        sx={{
                            whiteSpace: 'nowrap',
                            borderColor: '#cbd5e1',
                            color: '#334155',
                            bgcolor: 'white',
                            textTransform: 'none',
                            borderRadius: '8px'
                        }}
                    >
                        Sort
                    </Button>

                    <Menu
                        anchorEl={sortAnchorEl}
                        open={Boolean(sortAnchorEl)}
                        onClose={handleSortMenuClose}
                    >
                        <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
                            Sort By
                        </Typography>
                        {[
                            { key: 'createdAt', label: 'Date Created' },
                            { key: 'status', label: 'Status' },
                            { key: 'requestedBy', label: 'Requested By (User)' },
                            { key: 'approvalLevel', label: 'Approval Level (Progress)' },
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
                </Box>
            </Paper>

            {statusFilter === 'Pending' ? (
                <POpendingDetails />
            ) : statusFilter === 'Approved' ? (
                <PurchaseOrderApproval />
            ) : statusFilter === 'Rejected' ? (
                <RejectedPO />
            ) : (
                <>
                    {visiblePurchaseOrders.length === 0 ? (
                        <Box
                            sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                py: 12,
                                opacity: 0.8
                            }}
                        >
                            <img
                                src={`${process.env.PUBLIC_URL}/assets/Nodata.svg`}
                                alt="No Data"
                                style={{ width: '160px', height: '160px', marginBottom: '24px' }}
                            />
                            <Typography variant="h5" sx={{ fontWeight: 700, color: '#1a335e', mb: 1 }}>
                                No Purchase Orders
                            </Typography>
                            <Typography variant="body2" color="textSecondary">
                                There are no purchase orders for the {statusFilter !== 'All' ? statusFilter.toLowerCase() : ''} filter.
                            </Typography>
                        </Box>
                    ) : (
                        <>
                            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderColor: 'divider', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                                <Table sx={{ minWidth: { lg: 800 } }}>  {/* ← remove md minWidth */}
                                    <TableHead>
                                        <TableRow>
                                            {/* S.No — always */}
                                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, px: { xs: 1, md: 2 }, fontSize: { xs: '11px', md: '13px' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>S.No</TableCell>

                                            {/* PR Number — tablet+ */}
                                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', sm: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>PR Number</TableCell>

                                            {/* PO.No & Dept — always */}
                                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { sm: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>PO.No & Dept</TableCell>

                                            {/* Order Date — desktop only */}
                                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Order Date</TableCell>

                                            {/* Status — always */}
                                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, px: { xs: 1, md: 2 }, fontSize: { xs: '11px', md: '13px' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Status</TableCell>

                                            {/* Order To (Supplier) — tablet+ */}
                                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', sm: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Order To (Supplier)</TableCell>

                                            {/* Ordered By — desktop only */}
                                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Ordered By</TableCell>

                                            {/* Items — desktop only */}
                                            <TableCell align="center" sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Items</TableCell>

                                            {/* Total Amount — always */}
                                            <TableCell sx={{ display: isPOTableCompact ? 'none' : 'table-cell', bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, textTransform: 'uppercase', fontSize: { xs: '11px', md: '13px' }, letterSpacing: '0.05em', borderBottom: 'none' }}>Total Amount</TableCell>

                                            {/* Actions — desktop only */}
                                            <TableCell align="center" sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Actions</TableCell>

                                            {/* Expand toggle — mobile & tablet */}
                                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', py: 2.5, display: { xs: 'table-cell', lg: 'none' }, borderBottom: 'none', width: 40 }} />
                                        </TableRow>
                                    </TableHead>

                                    <TableBody>
                                        {paginatedOrders.map((po, index) => {
                                            const poNum = po.poNumber || po.orderNumber || `PO-${String(po.id).padStart(4, '0')}`;
                                            const totalAmount = (po.items || []).reduce((acc, item) => acc + (parseFloat(item.totalPrice || item.totalAmount || 0)), 0);
                                            const prNum = po.purchaseRequest?.prNumber || po.purchaseRequest?.pr_number || 'N/A';
                                            const isNewPO = po.createdAt && (Date.now() - new Date(po.createdAt).getTime()) < 48 * 60 * 60 * 1000;
                                            const isExpanded = expandedPoId === po.id;

                                            return (
                                                <React.Fragment key={po.id}>
                                                    <TableRow hover sx={isNewPO ? { bgcolor: '#fff7ed', '&:hover': { bgcolor: '#ffedd5' } } : {}}>

                                                        {/* S.No — always */}
                                                        <TableCell sx={{ width: { xs: '30px', md: 'auto' }, fontWeight: 600, px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                            {(page - 1) * itemsPerPage + index + 1}
                                                        </TableCell>

                                                        {/* PR Number — tablet+ */}
                                                        <TableCell sx={{ fontWeight: 500, color: '#475569', display: { xs: 'none', sm: 'table-cell' } }}>
                                                            {prNum}
                                                        </TableCell>

                                                        {/* PO.No & Dept — always */}
                                                        <TableCell sx={{ px: { xs: 1, md: 2 } }}>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                <Box>
                                                                    <Typography variant="body2" sx={{ fontWeight: 800, color: '#1e293b', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{poNum}</Typography>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontSize: { xs: '0.65rem', md: '0.75rem' } }}>{po.department || 'Procurement'}</Typography>
                                                                </Box>
                                                                {isNewPO && (
                                                                    <Chip label="NEW" size="small" sx={{ fontWeight: 800, fontSize: '0.5rem', height: '16px', bgcolor: '#f97316', color: '#fff', borderRadius: '4px' }} />
                                                                )}
                                                            </Box>
                                                        </TableCell>

                                                        {/* Order Date — desktop only */}
                                                        <TableCell sx={{ fontWeight: 500, color: '#475569', display: { xs: 'none', lg: 'table-cell' } }}>
                                                            {formatDate(po.orderDate)}
                                                        </TableCell>

                                                        {/* Status — always */}
                                                        <TableCell sx={{ px: { xs: 1, md: 2 } }}>
                                                            <Chip
                                                                label={po.status?.toUpperCase()} size="small"
                                                                sx={{
                                                                    fontWeight: 800, fontSize: '0.6rem', height: '20px',
                                                                    bgcolor: po.status === 'APPROVED' ? '#dcfce7' : po.status === 'REJECTED' ? '#fee2e2' : '#fef9c3',
                                                                    color: po.status === 'APPROVED' ? '#166534' : po.status === 'REJECTED' ? '#991b1b' : '#854d0e',
                                                                    borderRadius: '4px',
                                                                }}
                                                            />
                                                        </TableCell>

                                                        {/* Order To (Supplier) — tablet+ */}
                                                        <TableCell sx={{ fontWeight: 600, color: '#334155', display: { xs: 'none', sm: 'table-cell' } }}>
                                                            {po.supplier?.name || 'N/A'}
                                                        </TableCell>

                                                        {/* Ordered By — desktop only */}
                                                        <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                <Avatar sx={{ width: 24, height: 24, fontSize: '0.65rem', bgcolor: '#0085db' }}>
                                                                    {getInitials(po.orderedBy?.businessName || 'S')}
                                                                </Avatar>
                                                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#334155' }}>
                                                                    {po.orderedBy?.businessName || 'System'}
                                                                </Typography>
                                                            </Box>
                                                        </TableCell>

                                                        {/* Items — desktop only */}
                                                        <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 700, color: '#0085db', fontSize: '0.875rem' }}>
                                                            {po.items?.length || 0}
                                                        </TableCell>

                                                        {/* Total Amount — always */}
                                                        <TableCell sx={{ display: isPOTableCompact ? 'none' : 'table-cell', fontWeight: 700, color: '#10b981', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                            {formatCurrency(totalAmount)}
                                                        </TableCell>

                                                        {/* Actions — desktop only */}
                                                        <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                            <Stack direction="row" spacing={0.5} justifyContent="center" alignItems="center">
                                                                <Tooltip title="View Details">
                                                                    <IconButton size="small" color="primary" onClick={() => handleViewDetails(po)}>
                                                                        <VisibilityIcon sx={{ fontSize: 18 }} />
                                                                    </IconButton>
                                                                </Tooltip>
                                                                {canUpdatePO(po) && statusFilter !== 'Issued PO' && (
                                                                    <>
                                                                        <Tooltip title="Update/Edit">
                                                                            <IconButton size="small" sx={{ color: '#0085db' }} onClick={() => navigate(`/update_po/${po.id}`)}>
                                                                                <EditIcon sx={{ fontSize: 18 }} />
                                                                            </IconButton>
                                                                        </Tooltip>
                                                                        <Tooltip title="Delete">
                                                                            <IconButton size="small" color="error" onClick={() => handleDeletePO(po.id)}>
                                                                                <DeleteIcon sx={{ fontSize: 18 }} />
                                                                            </IconButton>
                                                                        </Tooltip>
                                                                    </>
                                                                )}
                                                                <Tooltip title="Open PO Design">
                                                                    <IconButton size="small" sx={{ color: '#475569' }} onClick={() => handleOpenPO(po.id)}>
                                                                        <DescriptionIcon sx={{ fontSize: 18 }} />
                                                                    </IconButton>
                                                                </Tooltip>
                                                                {canUserTakeAction(po) && (
                                                                    <>
                                                                        <Tooltip title="Approve">
                                                                            <IconButton size="small" sx={{ color: '#10b981' }} onClick={() => handleStatusUpdate(po.id, 'approve')}>
                                                                                <ApproveIcon sx={{ fontSize: 18 }} />
                                                                            </IconButton>
                                                                        </Tooltip>
                                                                        <Tooltip title="Reject">
                                                                            <IconButton size="small" color="error" onClick={() => handleStatusUpdate(po.id, 'reject')}>
                                                                                <RejectIcon sx={{ fontSize: 18 }} />
                                                                            </IconButton>
                                                                        </Tooltip>
                                                                    </>
                                                                )}
                                                            </Stack>
                                                        </TableCell>

                                                        {/* Expand toggle — mobile & tablet */}
                                                        <TableCell align="center" sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 1 }}>
                                                            <IconButton size="small" onClick={() => setExpandedPoId(isExpanded ? null : po.id)}>
                                                                {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                                            </IconButton>
                                                        </TableCell>

                                                    </TableRow>

                                                    {/* Expanded row — mobile & tablet */}
                                                    <TableRow>
                                                        <TableCell style={{ paddingBottom: 0, paddingTop: 0, maxWidth: 0 }} colSpan={11}>
                                                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                                <Box sx={{ display: { xs: 'block', lg: 'none' }, p: 2, bgcolor: '#f1f5f9', borderRadius: '8px', mt: 1, mb: 1, border: '1px solid #e2e8f0' }}>
                                                                    <Grid container spacing={2}>

                                                                        {/* Order Date — both mobile & tablet */}
                                                                        <Grid item xs={6} sm={4}>
                                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Order Date</Typography>
                                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{formatDate(po.orderDate)}</Typography>
                                                                        </Grid>

                                                                        {isPOTableCompact && (
                                                                            <Grid item xs={6} sm={4}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Total Amount</Typography>
                                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#10b981' }}>{formatCurrency(totalAmount)}</Typography>
                                                                            </Grid>
                                                                        )}

                                                                        {/* PR Number — mobile only (tablet shows in main row) */}
                                                                        <Grid item xs={6} sm={4} sx={{ display: { sm: 'none' } }}>
                                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>PR Number</Typography>
                                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{prNum}</Typography>
                                                                        </Grid>

                                                                        {/* Supplier — mobile only (tablet shows in main row) */}
                                                                        <Grid item xs={12} sm={4} sx={{ display: { sm: 'none' } }}>
                                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Supplier Name</Typography>
                                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1e40af' }}>{po.supplier?.name || 'N/A'}</Typography>
                                                                        </Grid>

                                                                        {/* Ordered By — both mobile & tablet */}
                                                                        <Grid item xs={12} sm={4}>
                                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Ordered By</Typography>
                                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                                <Avatar sx={{ width: 22, height: 22, fontSize: '0.6rem', bgcolor: '#0085db' }}>
                                                                                    {getInitials(po.orderedBy?.businessName || 'S')}
                                                                                </Avatar>
                                                                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#334155' }}>
                                                                                    {po.orderedBy?.businessName || 'System'}
                                                                                </Typography>
                                                                            </Box>
                                                                        </Grid>

                                                                        {/* Items — both mobile & tablet */}
                                                                        <Grid item xs={6} sm={4}>
                                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Items</Typography>
                                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#0085db' }}>{po.items?.length || 0}</Typography>
                                                                        </Grid>

                                                                        {/* Actions */}
                                                                        <Grid item xs={12}>
                                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 1, fontWeight: 800, textTransform: 'uppercase' }}>Actions</Typography>
                                                                            <Stack direction="row" spacing={1} flexWrap="wrap">
                                                                                <Button size="small" variant="outlined" sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }} onClick={() => handleViewDetails(po)} startIcon={<VisibilityIcon sx={{ fontSize: 14 }} />}>View</Button>
                                                                                {canUpdatePO(po) && statusFilter !== 'Issued PO' && (
                                                                                    <Button size="small" variant="outlined" sx={{ color: '#0085db', borderColor: '#0085db', textTransform: 'none' }} onClick={() => navigate(`/update_po/${po.id}`)} startIcon={<EditIcon sx={{ fontSize: 14 }} />}>Edit</Button>
                                                                                )}
                                                                                <Button size="small" variant="outlined" sx={{ color: '#475569', borderColor: '#475569', textTransform: 'none' }} onClick={() => handleOpenPO(po.id)} startIcon={<DescriptionIcon sx={{ fontSize: 14 }} />}>Design</Button>
                                                                                {canUserTakeAction(po) && (
                                                                                    <>
                                                                                        <Button size="small" variant="contained" color="success" onClick={() => handleStatusUpdate(po.id, 'approve')} startIcon={<ApproveIcon sx={{ fontSize: 14 }} />} sx={{ textTransform: 'none', bgcolor: '#10b981' }}>Approve</Button>
                                                                                        <Button size="small" variant="contained" color="error" onClick={() => handleStatusUpdate(po.id, 'reject')} startIcon={<RejectIcon sx={{ fontSize: 14 }} />} sx={{ textTransform: 'none' }}>Reject</Button>
                                                                                    </>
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
                                borderRadius: '0 0 16px 16px',
                                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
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
                                    count={Math.ceil(visiblePurchaseOrders.length / itemsPerPage)}
                                    page={page}
                                    onChange={(e, v) => setPage(v)}
                                    color="primary"
                                    shape="rounded"
                                    sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                                />
                            </Box>
                        </>

                    )
                    }

                    <POanalytics />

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
                                            {/* <Grid item xs={12} sm={6}>
                                                            <Typography variant="body2" color="textSecondary">
                                                                <strong>Order Created Date & Time:</strong>
                                                            </Typography>
                                                            <Typography variant="body1">{formatDateTime(selectedOrders.created_at)}</Typography>
                                                        </Grid> */}
                                            <Grid item xs={12} sm={6}>
                                                <Typography variant="body2" color="textSecondary" >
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

                                        {/* Standardized Quote Details Table */}
                                        {allUploadedQuotes.length > 0 && (
                                            <>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 3, mb: 2 }}>
                                                    <DescriptionIcon color="primary" sx={{ opacity: 0.8 }} />
                                                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                                        Quote Details ({allUploadedQuotes.length})
                                                    </Typography>
                                                </Box>
                                                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden', mb: 3 }}>
                                                    <Table size="small">
                                                        <TableHead sx={{
                                                            background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                                                            '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                                                        }}>
                                                            <TableRow>
                                                                <TableCell sx={{ color: 'white', fontWeight: 700 }}>Quote No</TableCell>
                                                                <TableCell sx={{ color: 'white', fontWeight: 700 }}>Supplier Name</TableCell>
                                                                <TableCell align="right" sx={{ color: 'white', fontWeight: 700 }}>Actual Price</TableCell>
                                                                <TableCell align="right" sx={{ color: 'white', fontWeight: 700 }}>Final Price</TableCell>
                                                                <TableCell sx={{ color: 'white', fontWeight: 700 }}>Manager Status</TableCell>
                                                                <TableCell sx={{ color: 'white', fontWeight: 700 }}>Manager Reason</TableCell>
                                                                <TableCell sx={{ color: 'white', fontWeight: 700 }}>Accounts Status</TableCell>
                                                                <TableCell sx={{ color: 'white', fontWeight: 700 }}>Accounts Reason</TableCell>
                                                                <TableCell sx={{ color: 'white', fontWeight: 700 }}>CEO Approval</TableCell>
                                                            </TableRow>
                                                        </TableHead>
                                                        <TableBody>
                                                            {allUploadedQuotes.map((quote, idx) => {
                                                                const anyQuoteCeoApproved = allUploadedQuotes.some(q => q.ceoApprovedBy);
                                                                const thisQuoteSelectedByCeo = !!quote.ceoApprovedBy;
                                                                const thisQuoteRejectedByCeo = anyQuoteCeoApproved && !thisQuoteSelectedByCeo;

                                                                const managerStatus = thisQuoteRejectedByCeo ? 'REJECTED'
                                                                    : (quote.managerApprovedBy || quote.approverApprovedBy) ? 'APPROVED'
                                                                        : (quote.status === "REJECTED" ? 'REJECTED' : 'PENDING');

                                                                const managerReasons = [quote.approverApprovalReason, quote.managerApprovalReason].filter(Boolean).join(", ");

                                                                const accountsStatus = thisQuoteRejectedByCeo ? 'REJECTED'
                                                                    : quote.accountsApprovedBy ? 'APPROVED'
                                                                        : (quote.status === "REJECTED" ? 'REJECTED' : 'PENDING');

                                                                const ceoStatus = thisQuoteSelectedByCeo ? 'APPROVED' : thisQuoteRejectedByCeo ? 'REJECTED' : 'PENDING';
                                                                const ceoColor = thisQuoteSelectedByCeo ? 'success' : thisQuoteRejectedByCeo ? 'error' : 'warning';

                                                                return (
                                                                    <TableRow key={idx} sx={{
                                                                        opacity: thisQuoteRejectedByCeo ? 0.7 : 1,
                                                                        bgcolor: thisQuoteSelectedByCeo ? 'rgba(16, 185, 129, 0.04)' : 'inherit',
                                                                        borderLeft: thisQuoteSelectedByCeo ? '4px solid #10B981' : 'none'
                                                                    }}>
                                                                        <TableCell sx={{ fontWeight: 600, color: '#111827' }}>{quote.quoteNumber || `Quote #${idx + 1}`}</TableCell>
                                                                        <TableCell>
                                                                            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1e40af' }}>
                                                                                {quote.supplierName || "-"}
                                                                            </Typography>
                                                                        </TableCell>
                                                                        <TableCell align="right" sx={{ fontWeight: 500 }}>{formatCurrency(quote.price)}</TableCell>
                                                                        <TableCell align="right">
                                                                            {(() => {
                                                                                const finalVal = quote.ceoApprovedPrice || quote.accountsApprovedPrice || quote.managerApprovedPrice || quote.approverApprovedPrice;
                                                                                if (finalVal && parseFloat(finalVal) !== parseFloat(quote.price)) {
                                                                                    return (
                                                                                        <Box>
                                                                                            <Typography variant="body2" sx={{ textDecoration: 'line-through', color: '#9CA3AF', fontSize: '11px' }}>
                                                                                                {formatCurrency(quote.price)}
                                                                                            </Typography>
                                                                                            <Typography variant="body2" sx={{ fontWeight: 800, color: '#16a34a', fontSize: '12px' }}>
                                                                                                {formatCurrency(finalVal)}
                                                                                            </Typography>
                                                                                        </Box>
                                                                                    );
                                                                                }
                                                                                return <Typography variant="body2" sx={{ color: '#6B7280', fontSize: '11px' }}>—</Typography>;
                                                                            })()}
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Chip
                                                                                label={managerStatus}
                                                                                size="small"
                                                                                color={managerStatus === 'APPROVED' ? 'success' : managerStatus === 'REJECTED' ? 'error' : 'warning'}
                                                                                sx={{ fontWeight: 700, fontSize: '10px' }}
                                                                            />
                                                                        </TableCell>
                                                                        <TableCell sx={{ maxWidth: 150 }}>
                                                                            <Typography variant="body2" sx={{ fontSize: '11px', color: '#4B5563', whiteSpace: 'pre-wrap' }}>
                                                                                {managerReasons || "-"}
                                                                            </Typography>
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Chip
                                                                                label={accountsStatus}
                                                                                size="small"
                                                                                color={accountsStatus === 'APPROVED' ? 'success' : accountsStatus === 'REJECTED' ? 'error' : 'warning'}
                                                                                sx={{ fontWeight: 700, fontSize: '10px' }}
                                                                            />
                                                                        </TableCell>
                                                                        <TableCell sx={{ maxWidth: 150 }}>
                                                                            <Typography variant="body2" sx={{ fontSize: '11px', color: '#4B5563', whiteSpace: 'pre-wrap' }}>
                                                                                {quote.accountsApprovalReason || "-"}
                                                                            </Typography>
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            <Chip
                                                                                label={ceoStatus}
                                                                                size="small"
                                                                                color={ceoColor}
                                                                                sx={{ fontWeight: 700, fontSize: '10px' }}
                                                                            />
                                                                        </TableCell>
                                                                    </TableRow>
                                                                );
                                                            })}
                                                        </TableBody>
                                                    </Table>
                                                </TableContainer>
                                            </>
                                        )}

                                        <Divider sx={{ my: 2 }} />

                                        <Typography variant="h6" gutterBottom m={2}>
                                            Items
                                        </Typography>
                                        <TableContainer sx={{ overflowX: 'auto' }}>
                                            <Table
                                                size="small"
                                                sx={{
                                                    minWidth: { xs: 460, sm: 540, md: 620 },
                                                    tableLayout: 'fixed'
                                                }}
                                            >
                                                <TableHead sx={{
                                                    background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                                                    '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                                                }}>
                                                    <TableRow>
                                                        <TableCell sx={{ width: { xs: '28%', sm: '30%', md: '32%' }, px: { xs: 1, sm: 1.5 } }}>Item Image</TableCell>
                                                        <TableCell align="right" sx={{ width: { xs: '16%', sm: '15%', md: '14%' }, px: { xs: 0.8, sm: 1.2 } }}>Qty</TableCell>
                                                        <TableCell align="right" sx={{ width: { xs: '24%', sm: '23%', md: '23%' }, px: { xs: 0.8, sm: 1.2 } }}>Unit Price</TableCell>
                                                        <TableCell align="right" sx={{ width: { xs: '24%', sm: '23%', md: '23%' }, px: { xs: 0.8, sm: 1.2 } }}>Total Amount</TableCell>
                                                        <TableCell align="center" sx={{ width: { xs: '8%', sm: '9%', md: '8%' }, px: { xs: 0.5, sm: 1 } }} />
                                                    </TableRow>
                                                </TableHead>


                                                <TableBody>
                                                    {items.map((item, idx) => {
                                                        const imageRaw = item.purchaseImage || item.imgUrl || null;
                                                        const imageSrc = imageRaw
                                                            ? (/^https?:\/\//i.test(String(imageRaw))
                                                                ? String(imageRaw)
                                                                : `${API_BASE}/${String(imageRaw).replace(/^\/+/, '')}`)
                                                            : null;
                                                        const isExpanded = !!expandedItemRows[idx];
                                                        const cgstValue = resolveTaxValue(item, ['cgstAmount', 'cgst', 'CGST']);
                                                        const sgstValue = resolveTaxValue(item, ['sgstAmount', 'sgst', 'SGST']);
                                                        const igstValue = resolveTaxValue(item, ['igstAmount', 'igst', 'IGST']);
                                                        const expandedColSpan = 5;

                                                        return (
                                                            <React.Fragment key={idx}>
                                                                <TableRow hover>
                                                                    <TableCell sx={{ px: { xs: 1, sm: 1.5 }, py: 1 }}>
                                                                        {imageSrc ? (
                                                                            <Box
                                                                                component="img"
                                                                                src={imageSrc}
                                                                                alt={item.itemDescription || `Item ${idx + 1}`}
                                                                                onClick={() => window.open(imageSrc, '_blank')}
                                                                                sx={{
                                                                                    width: { xs: 42, sm: 52 },
                                                                                    height: { xs: 42, sm: 52 },
                                                                                    borderRadius: '6px',
                                                                                    objectFit: 'cover',
                                                                                    border: '1px solid #e2e8f0',
                                                                                    cursor: 'pointer'
                                                                                }}
                                                                            />
                                                                        ) : (
                                                                            <Typography variant="caption" color="text.secondary">No Image</Typography>
                                                                        )}
                                                                    </TableCell>
                                                                    <TableCell align="right" sx={{ px: { xs: 0.8, sm: 1.2 }, whiteSpace: 'nowrap' }}>{item.quantity || 0}</TableCell>
                                                                    <TableCell align="right" sx={{ px: { xs: 0.8, sm: 1.2 }, whiteSpace: 'nowrap' }}>{formatCurrency(item.unitPrice || 0)}</TableCell>
                                                                    <TableCell align="right" sx={{ px: { xs: 0.8, sm: 1.2 }, whiteSpace: 'nowrap', fontWeight: 700, color: '#0f766e' }}>{formatCurrency(item.totalAmount || 0)}</TableCell>
                                                                    <TableCell align="center" sx={{ px: { xs: 0.5, sm: 1 } }}>
                                                                        <IconButton
                                                                            size="small"
                                                                            onClick={() => setExpandedItemRows((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                                                                        >
                                                                            {isExpanded ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                                                                        </IconButton>
                                                                    </TableCell>
                                                                </TableRow>

                                                                <TableRow>
                                                                    <TableCell colSpan={expandedColSpan} sx={{ p: 0, borderBottom: isExpanded ? '1px solid #e2e8f0' : 0 }}>
                                                                        <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                                            <Box sx={{ p: 2, bgcolor: '#f8fafc' }}>
                                                                                <Grid container spacing={1.5}>
                                                                                    <Grid item xs={12} sm={6}>
                                                                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Item Name / Description</Typography>
                                                                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{item.itemDescription || item.itemName || '-'}</Typography>
                                                                                    </Grid>
                                                                                    <Grid item xs={6} sm={3}>
                                                                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>GST%</Typography>
                                                                                        <Typography variant="body2">{item.gstRate || 0}%</Typography>
                                                                                    </Grid>

                                                                                    {showCGSTSGST && (
                                                                                        <>
                                                                                            <Grid item xs={6} sm={3}>
                                                                                                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>CGST</Typography>
                                                                                                <Typography variant="body2">{formatCurrency(cgstValue)}</Typography>
                                                                                            </Grid>
                                                                                            <Grid item xs={6} sm={3}>
                                                                                                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>SGST</Typography>
                                                                                                <Typography variant="body2">{formatCurrency(sgstValue)}</Typography>
                                                                                            </Grid>
                                                                                        </>
                                                                                    )}

                                                                                    {showIGST && (
                                                                                        <Grid item xs={6} sm={3}>
                                                                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>IGST</Typography>
                                                                                            <Typography variant="body2">{formatCurrency(igstValue)}</Typography>
                                                                                        </Grid>
                                                                                    )}

                                                                                    {showDiscountWithTax && (
                                                                                        <Grid item xs={6} sm={3}>
                                                                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Discount (With Tax)</Typography>
                                                                                            <Typography variant="body2">{formatCurrency(item.taxDiscountAmount || 0)}</Typography>
                                                                                        </Grid>
                                                                                    )}
                                                                                    {showDiscountWithoutTax && (
                                                                                        <Grid item xs={6} sm={3}>
                                                                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Discount (Without Tax)</Typography>
                                                                                            <Typography variant="body2">{formatCurrency(item.discountAmount || 0)}</Typography>
                                                                                        </Grid>
                                                                                    )}

                                                                                    {showExtraWithTax && (
                                                                                        <Grid item xs={6} sm={3}>
                                                                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Extra (With Tax)</Typography>
                                                                                            <Typography variant="body2">{formatCurrency(item.taxExtraChargeAmount || 0)}</Typography>
                                                                                        </Grid>
                                                                                    )}
                                                                                    {showExtraWithoutTax && (
                                                                                        <Grid item xs={6} sm={3}>
                                                                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Extra (Without Tax)</Typography>
                                                                                            <Typography variant="body2">{formatCurrency(item.extraChargeAmount || 0)}</Typography>
                                                                                        </Grid>
                                                                                    )}

                                                                                    {item.remarks && (
                                                                                        <Grid item xs={12}>
                                                                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Remarks</Typography>
                                                                                            <Typography variant="body2">{item.remarks}</Typography>
                                                                                        </Grid>
                                                                                    )}

                                                                                    {item.imgUrl && (
                                                                                        <Grid item xs={12}>
                                                                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Image URL</Typography>
                                                                                            <Typography
                                                                                                component="a"
                                                                                                href={item.imgUrl}
                                                                                                target="_blank"
                                                                                                rel="noopener noreferrer"
                                                                                                sx={{ display: 'block', color: '#2563eb', textDecoration: 'underline', fontSize: '0.85rem' }}
                                                                                            >
                                                                                                View Image URL
                                                                                            </Typography>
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

                                        <Divider sx={{ my: 2 }} />

                                        <Typography variant="h6" gutterBottom sx={{ mt: 3, mb: 2, fontWeight: 700, color: '#2A3547' }}>
                                            Approval Workflow
                                        </Typography>
                                        <List sx={{ bgcolor: '#f8fafc', borderRadius: '12px', p: 1 }}>
                                            {[...(selectedOrders.approvals || [])]
                                                .sort((a, b) => {
                                                    const levelDiff = (a.approvalLevel || 0) - (b.approvalLevel || 0);
                                                    if (levelDiff !== 0) return levelDiff;
                                                    return new Date(a.decidedAt || 0) - new Date(b.decidedAt || 0);
                                                })
                                                .map((approval, idx) => {
                                                    const approverData = approval.approver || {};
                                                    const fullName = `${approverData.firstName || ""} ${approverData.lastName || ""}`.trim() || `Approver ${approval.approverId}`;
                                                    const levelName = getApprovalLevelName(approval.approvalLevel, approverData);

                                                    return (
                                                        <ListItem
                                                            key={idx}
                                                            sx={{
                                                                mb: 1,
                                                                bgcolor: 'white',
                                                                borderRadius: '8px',
                                                                border: '1px solid #e2e8f0',
                                                                boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
                                                            }}
                                                        >
                                                            <ListItemText
                                                                primary={
                                                                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#1e293b' }}>
                                                                        {levelName} — {fullName}
                                                                    </Typography>
                                                                }
                                                                secondary={
                                                                    <Typography variant="caption" sx={{ color: '#64748b' }}>
                                                                        Status: {approval.status} {approval.decidedAt ? `• ${formatDateTime(approval.decidedAt)}` : ''}
                                                                    </Typography>
                                                                }
                                                            />
                                                            <Chip
                                                                label={approval.status}
                                                                size="small"
                                                                variant="tonal"
                                                                color={
                                                                    approval.status === 'APPROVED'
                                                                        ? 'success'
                                                                        : approval.status === 'REJECTED'
                                                                            ? 'error'
                                                                            : 'warning'
                                                                }
                                                                sx={{ fontWeight: 700, fontSize: '0.65rem' }}
                                                            />
                                                        </ListItem>
                                                    );
                                                })}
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
                            <Button onClick={handleCloseDetails}>Close</Button>
                        </DialogActions>
                    </Dialog>

                    <Dialog open={deletePoDialogOpen} onClose={() => setDeletePoDialogOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
                        <DialogTitle sx={{ fontWeight: 700 }}>Delete Purchase Order</DialogTitle>
                        <DialogContent>
                            <Typography>
                                Delete <strong>{poToDelete?.poNumber || `PO-${poToDelete?.id}`}</strong>? This action cannot be undone.
                            </Typography>
                        </DialogContent>
                        <DialogActions sx={{ p: 2 }}>
                            <Button onClick={() => setDeletePoDialogOpen(false)}>Cancel</Button>
                            <Button variant="contained" color="error" onClick={handleConfirmDeletePO}>Delete</Button>
                        </DialogActions>
                    </Dialog>

                </>
            )}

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
    )
}

export default POapprovalDetails;
