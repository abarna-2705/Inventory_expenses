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
    Tooltip,
    Avatar,
    Typography,
    Collapse,
    Pagination,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {
    Add as AddIcon,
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
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
} from '@mui/icons-material';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import api from '../services/api';
import {
    fetchPurchaseOrders,
    approvePurchaseOrder,
    rejectPurchaseOrder,
    updatePurchaseOrderStatus,
} from '../store/slices/procurementSlice';
import POanalytics from './POanalytics';

const RejectedPO = () => {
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

    const rejectedOrders = (purchaseOrders || []).filter(
        (order) => order.status === 'REJECTED'
    );

    const paginatedOrders = useMemo(() => {
        return rejectedOrders.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [rejectedOrders, page, itemsPerPage]);

    const refreshData = useCallback(() => {
        dispatch(fetchPurchaseOrders());
    }, [dispatch]);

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

    const handlePreviewPO = (poId) => {
        navigate(`/user-template1?poId=${poId}`);
    }


    const getApprovalLevelName = (level) => {
        const levels = {
            1: 'Manager',
            2: 'CEO',
            3: 'Finance',
        };
        return levels[level] || 'Unknown';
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

    // renderOrderCard removed in favor of direct table mapping

    return (
        <>
            <Box>
                {/* <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Typography variant="h4" fontSize="1.6rem">Rejected Purchase Orders</Typography>
                    <Tooltip title="Refresh">
                        <IconButton onClick={refreshData} disabled={loading}>
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                </Box> */}

                {error && (
                    <Alert severity="error" sx={{ mb: 3 }}>
                        {error}
                    </Alert>
                )}

                <Paper elevation={2} sx={{ p: 3, mb: 3 }}>

                    <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '12px' }}>
                        <Table sx={{ minWidth: { lg: 800 } }}>  {/* ← lg only */}
                            <TableHead sx={{
                                background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                                '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                            }}>
                                <TableRow>
                                    {/* S.No — always */}
                                    <TableCell sx={{ width: { xs: '30px', md: '50px' }, fontWeight: 800, py: 2, px: { xs: 1, md: 2 } }}>S.No</TableCell>

                                    {/* PR Number — tablet+ */}
                                    <TableCell sx={{ fontWeight: 800, display: { xs: 'none', sm: 'table-cell' } }}>PR Number</TableCell>

                                    {/* PO No & Dept — always */}
                                    <TableCell sx={{ fontWeight: 800, px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>PO No & Dept</TableCell>

                                    {/* Order Date — desktop only */}
                                    <TableCell sx={{ fontWeight: 800, display: { xs: 'none', lg: 'table-cell' } }}>Order Date</TableCell>

                                    {/* Supplier — tablet+ */}
                                    <TableCell sx={{ fontWeight: 800, display: { xs: 'none', sm: 'table-cell' } }}>Supplier</TableCell>

                                    {/* Ordered By — desktop only */}
                                    <TableCell sx={{ fontWeight: 800, display: { xs: 'none', lg: 'table-cell' } }}>Ordered By</TableCell>

                                    {/* Rejected By — tablet+ */}
                                    <TableCell sx={{ fontWeight: 800, display: { xs: 'none', sm: 'table-cell' } }}>Rejected By</TableCell>

                                    {/* Items — desktop only */}
                                    <TableCell sx={{ fontWeight: 800, display: { xs: 'none', lg: 'table-cell' } }}>Items</TableCell>

                                    {/* Amount — always */}
                                    <TableCell sx={{ fontWeight: 800 }}>Amount</TableCell>

                                    {/* Actions — desktop only */}
                                    <TableCell align="center" sx={{ fontWeight: 800, display: { xs: 'none', lg: 'table-cell' } }}>Actions</TableCell>

                                    {/* Expand toggle — mobile & tablet */}
                                    <TableCell sx={{ display: { xs: 'table-cell', lg: 'none' }, width: '40px' }} />
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {paginatedOrders.map((request, index) => {
                                    const isExpanded = expandedPoId === request.id;
                                    const rejectedBy = (() => {
                                        const rejection = request.approvals?.find(a => a.status === 'REJECTED');
                                        if (rejection?.approver) return `${rejection.approver.firstName} ${rejection.approver.lastName}`;
                                        return 'Unknown';
                                    })();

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

                                                {/* Rejected By — tablet+ */}
                                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                    <Typography variant="body2" sx={{ color: '#dc2626', fontWeight: 600 }}>{rejectedBy}</Typography>
                                                </TableCell>

                                                {/* Items — desktop only */}
                                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#0085db' }}>{request.items?.length || 0}</Typography>
                                                </TableCell>

                                                {/* Amount — always */}
                                                <TableCell>
                                                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#dc2626', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                        {formatCurrency(request.items?.[0]?.totalAmount)}
                                                    </Typography>
                                                </TableCell>

                                                {/* Actions — desktop only */}
                                                <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5 }}>
                                                        <Tooltip title="View Details"><IconButton size="small" onClick={() => handleViewDetails(request)}><ViewIcon fontSize="small" /></IconButton></Tooltip>
                                                        <Tooltip title="View PDF"><IconButton size="small" sx={{ color: '#E53935' }} onClick={() => handlePreviewPO(request.id)}><PictureAsPdfIcon fontSize="small" /></IconButton></Tooltip>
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

                                                                {/* PR Number — mobile only */}
                                                                <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>PR Number</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{request.purchaseRequest?.prNumber || request.purchaseRequest?.pr_number || 'N/A'}</Typography>
                                                                </Grid>

                                                                {/* Order Date — both mobile & tablet */}
                                                                <Grid item xs={6} sm={4}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Order Date</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{new Date(request.orderDate).toLocaleDateString()}</Typography>
                                                                </Grid>

                                                                {/* Supplier — mobile only */}
                                                                <Grid item xs={12} sx={{ display: { sm: 'none' } }}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Supplier</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1e40af' }}>{request.supplier?.name || 'N/A'}</Typography>
                                                                </Grid>

                                                                {/* Rejected By — mobile only */}
                                                                <Grid item xs={12} sx={{ display: { sm: 'none' } }}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Rejected By</Typography>
                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#dc2626' }}>{rejectedBy}</Typography>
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
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                                    <Stack direction="row" spacing={1} flexWrap="wrap">
                                                                        <Button size="small" variant="outlined" onClick={() => handleViewDetails(request)} startIcon={<ViewIcon fontSize="small" />}>View</Button>
                                                                        <Button size="small" variant="outlined" sx={{ color: '#E53935', borderColor: '#E53935' }} onClick={() => handlePreviewPO(request.id)} startIcon={<PictureAsPdfIcon fontSize="small" />}>PDF</Button>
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
                        borderRadius: '0 0 12px 12px'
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
                            count={Math.ceil(rejectedOrders.length / itemsPerPage)}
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
                        Rejected Purchase Orders Details - {selectedOrders?.poNumber || `PR-${selectedOrders?.id}`}
                    </DialogTitle>
                    <DialogContent dividers>
                        {selectedOrders && (
                            <>
                                <Box>
                                    <Grid container spacing={2}>
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary">
                                                <strong>Purchase Request ID:</strong>
                                            </Typography>
                                            <Typography variant="body1">{selectedOrders.purchaseRequest?.pr_number}</Typography>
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

                                                    {/* Tax columns (already dynamic in your case, optional) */}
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
                                                        <>
                                                            <TableRow key={idx}>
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

                                                                {/* Discount */}
                                                                {showDiscountWithTax && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                        {formatCurrency(item.taxDiscountAmount || 0)}
                                                                    </TableCell>
                                                                )}
                                                                {showDiscountWithoutTax && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                        {formatCurrency(item.discountAmount || 0)}
                                                                    </TableCell>
                                                                )}

                                                                {/* Extra Charges */}
                                                                {showExtraWithTax && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                        {formatCurrency(item.taxExtraChargeAmount || 0)}
                                                                    </TableCell>
                                                                )}
                                                                {showExtraWithoutTax && (
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                        {formatCurrency(item.extraChargeAmount || 0)}
                                                                    </TableCell>
                                                                )}

                                                                <TableCell align="right">
                                                                    {formatCurrency(item.totalAmount)}
                                                                </TableCell>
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
                                                                            {/* Remarks */}
                                                                            {item.remarks && (
                                                                                <Box sx={{ mb: 2 }}>
                                                                                    <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                                                                                        Remarks:
                                                                                    </Typography>
                                                                                    <Typography variant="body2">{item.remarks}</Typography>
                                                                                </Box>
                                                                            )}

                                                                            {item.purchaseImage && (
                                                                                <Box sx={{ mb: 2 }}>
                                                                                    <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                                        Purchase Image:
                                                                                    </Typography>
                                                                                    <img
                                                                                        src={`${apiUrl}/${item.purchaseImage}`}
                                                                                        alt={item.itemDescription}
                                                                                        style={{
                                                                                            maxWidth: '100px',
                                                                                            maxHeight: '100px',
                                                                                            borderRadius: '4px',
                                                                                            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                                                                            cursor: 'pointer'
                                                                                        }}
                                                                                        onClick={() => window.open(`${apiUrl}/${item.purchaseImage}`, '_blank')}
                                                                                    />
                                                                                </Box>
                                                                            )}

                                                                            {item.imgUrl && (
                                                                                <Box sx={{ mb: 2 }}>
                                                                                    <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                                        Image URL:
                                                                                    </Typography>
                                                                                    <a href={item.imgUrl} target="_blank" rel="noopener noreferrer" style={{ color: "blue", textDecoration: "underline" }}>
                                                                                        View Image
                                                                                    </a>
                                                                                </Box>
                                                                            )}
                                                                        </Box>
                                                                    </Collapse>
                                                                </TableCell>

                                                            </TableRow>
                                                        </>
                                                    );
                                                })

                                                }
                                            </TableBody>



                                        </Table>
                                    </TableContainer>

                                    <Divider sx={{ my: 2 }} />

                                    <Typography variant="h6" gutterBottom>
                                        Approval Workflow
                                    </Typography>
                                    <List>
                                        <Typography>
                                            Created By: {selectedOrders.requester?.firstName} {selectedOrders.requester?.lastName}({selectedOrders.requester?.role})
                                        </Typography>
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

                                    {/* Rejection Details Section */}
                                    {selectedOrders.approvals?.some(a => a.status === 'REJECTED') && (
                                        <Box sx={{ mb: 3 }}>
                                            <Typography variant="h6" color="error" gutterBottom>
                                                Rejection Details
                                            </Typography>
                                            {selectedOrders.approvals
                                                .filter(a => a.status === 'REJECTED')
                                                .map((rejection, idx) => (
                                                    <Paper
                                                        key={idx}
                                                        elevation={0}
                                                        sx={{
                                                            p: 2,
                                                            bgcolor: 'rgba(211, 47, 47, 0.05)',
                                                            border: '1px solid rgba(211, 47, 47, 0.2)',
                                                            borderRadius: 1
                                                        }}
                                                    >
                                                        <Grid container spacing={1}>
                                                            <Grid item xs={12}>
                                                                <Typography variant="body1" sx={{ fontWeight: 600, color: '#d32f2f' }}>
                                                                    Rejected By: {rejection.approver?.firstName} {rejection.approver?.lastName}
                                                                    <Chip
                                                                        label={rejection.approver?.role}
                                                                        size="small"
                                                                        sx={{ ml: 1, height: '20px', fontSize: '10px' }}
                                                                    />
                                                                </Typography>
                                                            </Grid>
                                                            <Grid item xs={12}>
                                                                <Typography variant="body2" sx={{ mt: 0.5 }}>
                                                                    <Box component="span" sx={{ fontWeight: 600 }}>Reason:</Box> {rejection.remark || 'No reason provided'}
                                                                </Typography>
                                                            </Grid>
                                                            <Grid item xs={12}>
                                                                <Typography variant="caption" color="textSecondary" sx={{ mt: 1, display: 'block' }}>
                                                                    Rejected on: {formatDateTime(rejection.rejectedAt)}
                                                                </Typography>
                                                            </Grid>
                                                        </Grid>
                                                    </Paper>
                                                ))}
                                        </Box>
                                    )}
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

                {/* Approve Dialog */}
                <Dialog open={approveDialogOpen} onClose={handleCloseApprove} maxWidth="sm" fullWidth>
                    <DialogTitle>Rejected Purchase Orders</DialogTitle>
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

export default RejectedPO;
