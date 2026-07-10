import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Button,
    Chip,
    Grid,
    Typography,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Snackbar,
    Alert,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    List,
    ListItem, ListItemText, Divider,
    Stack,
    Collapse,
    IconButton,
    Tooltip,
    Paper,
    Avatar,
    Pagination,
    MenuItem,
    useMediaQuery,
    useTheme, Select
} from '@mui/material';
import {
    Send as SendIcon,
    CheckCircle as ApproveIcon,
    Cancel as RejectIcon,
    Visibility as VisibilityIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Description as DescriptionIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
} from '@mui/icons-material';
import {
    fetchPurchaseRequestApprovers,
    submitPurchaseOrder,
    approvePurchaseOrder,
    rejectPurchaseOrder
} from '../store/slices/procurementSlice';
import "react-quill/dist/quill.snow.css";
import NinjaLogo from '../assets/images/Ninja_media_logo.png';
import POanalytics from './POanalytics';

const POpendingDetails = () => {
    const theme = useTheme();
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const [actionError, setActionError] = useState(null);
    const [actionSuccess, setActionSuccess] = useState(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [selectedOrders, setSelectedOrders] = useState(null);
    const [expandedPoId, setExpandedPoId] = useState(null);
    const [expandedDialogItemIndex, setExpandedDialogItemIndex] = useState(null);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const isLargeScreen = useMediaQuery('(min-width:1280px)');

    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success'
    });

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

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
        }).format(amount || 0);
    };

    const { loading = false } = useSelector((state) => state.procurement);
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);
    const { purchaseOrders = [] } = useSelector((state) => state.procurement);

    const canUserTakeAction = (po) => {
        if (!user || !po?.approvals) return false;
        return po.approvals.some(
            (approval) =>
                approval.approverId === user.id &&
                approval.status === 'PENDING'
        );
    };

    const hiddenStatuses = ['ORDERED', 'REJECTED'];
    const visiblePurchaseOrders = purchaseOrders.filter(
        (po) => !hiddenStatuses.includes(po.status)
    );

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
                setSnackbar({ open: true, message: msg, severity: 'success' });
            }
            else if (actionType === 'approve') {
                response = await dispatch(approvePurchaseOrder(id)).unwrap();
                const msg = response?.message || 'Purchase Order Approved successfully';
                setActionSuccess(msg);
                setSnackbar({ open: true, message: msg, severity: 'success' });
            }
            else if (actionType === 'reject') {
                const reason = window.prompt('Provide a rejection reason (minimum 10 characters).');
                if (!reason || reason.trim().length < 10) {
                    const msg = 'Rejection reason must be at least 10 characters.';
                    setActionError(msg);
                    setSnackbar({ open: true, message: msg, severity: 'error' });
                    return;
                }
                response = await dispatch(rejectPurchaseOrder({ id, reason: { remark: reason.trim() } })).unwrap();
                const msg = response?.message || 'Purchase order rejected successfully';
                setActionSuccess(msg);
                setSnackbar({ open: true, message: msg, severity: 'success' });
            }
        } catch (err) {
            const errorMessage = err?.message || 'Unable to update status.';
            setActionError(errorMessage);
            setSnackbar({ open: true, message: errorMessage, severity: 'error' });
        }
    };

    const canUpdatePO = (po) => {
        if (!user || !po) return false;
        return po.createdBy === user.id || user.role === 'CEO';
    };

    const handleOpenPO = (poId) => navigate(`/po-design-open/${poId}`);
    const handleViewDetails = (po) => { setSelectedOrders(po); setExpandedDialogItemIndex(null); setDetailsOpen(true); };
    const handleCloseDetails = () => { setDetailsOpen(false); setSelectedOrders(null); setExpandedDialogItemIndex(null); };

    const formatDateTime = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-IN', {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        });
    };

    const getApprovalLevelName = (level, approver = {}) => {
        const normalizedRole = String(approver.role || '').toUpperCase();
        if (normalizedRole.includes('CEO')) return 'CEO';
        if (normalizedRole.includes('ACCOUNTS') || normalizedRole.includes('FINANCE')) return 'Accounts';
        if (normalizedRole.includes('MANAGER')) return 'Manager';
        return `Level ${level || 1}`;
    };

    const items = selectedOrders?.items || [];
    const showIGST = items.some(item => Number(item?.dynamicFields?.IGST || 0) > 0);
    const showCGSTSGST = !showIGST;
    const showDiscountWithTax = items.some(item => (item.taxDiscountAmount || 0) > 0);
    const showDiscountWithoutTax = items.some(item => (item.discountAmount || 0) > 0);
    const showExtraWithTax = items.some(item => (item.taxExtraChargeAmount || 0) > 0);
    const showExtraWithoutTax = items.some(item => (item.extraChargeAmount || 0) > 0);
    const discountColSpan = (showDiscountWithTax ? 1 : 0) + (showDiscountWithoutTax ? 1 : 0);
    const extraChargeColSpan = (showExtraWithTax ? 1 : 0) + (showExtraWithoutTax ? 1 : 0);

    return (
        <>
            <Box>
                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderColor: 'divider', borderRadius: '16px', overflowX: { xs: 'auto', xl: 'hidden' }, width: "100%", boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                    <Table
                        sx={{
                            minWidth: {
                                xs: 650,
                                md: 850,
                                lg: 900,
                                xl: '100%'
                            }
                        }}
                    >{/* ← lg only */}
                        <TableHead>
                            <TableRow>
                                {/* S.No — always */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, px: { xs: 1, md: 2 }, fontSize: { xs: '11px', md: '13px' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>S.No</TableCell>

                                {/* PR Number — tablet+ */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', sm: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>PR Number</TableCell>

                                {/* PO No & Dept — always */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, px: { xs: 1, md: 2 }, fontSize: { xs: '11px', md: '13px' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>PO No & Dept</TableCell>

                                {/* Order Date — desktop only */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: isLargeScreen ? 'table-cell' : 'none', textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Order Date</TableCell>

                                {/* Status — always */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, px: { xs: 1, md: 2 }, fontSize: { xs: '11px', md: '13px' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Status</TableCell>

                                {/* Supplier — tablet+ */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: 'none', sm: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Supplier</TableCell>

                                {/* Order By — desktop only */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: isLargeScreen ? 'table-cell' : 'none', textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Order By</TableCell>

                                {/* Items — desktop only */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: { xs: isUltraCompact ? 'none' : 'none', lg: 'table-cell' }, textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Items</TableCell>

                                {/* Amount — always */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, textTransform: 'uppercase', fontSize: { xs: '11px', md: '13px' }, letterSpacing: '0.05em', borderBottom: 'none' }}>Amount</TableCell>

                                {/* Actions — desktop only */}
                                <TableCell align="center" sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, display: isLargeScreen ? 'table-cell' : 'none', textTransform: 'uppercase', fontSize: '13px', letterSpacing: '0.05em', borderBottom: 'none' }}>Actions</TableCell>

                                {/* Expand toggle — mobile & tablet */}
                                <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', py: 2.5, display: isLargeScreen ? 'none' : 'table-cell', borderBottom: 'none', width: 40 }} />
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {paginatedOrders.map((po, index) => {
                                const isExpanded = expandedPoId === po.id;
                                return (
                                    <React.Fragment key={po.id}>
                                        <TableRow hover>

                                            {/* S.No — always */}
                                            <TableCell sx={{ width: { xs: '30px', md: 'auto' }, fontWeight: 600, px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                {(page - 1) * itemsPerPage + index + 1}
                                            </TableCell>

                                            {/* PR Number — tablet+ */}
                                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                <Typography variant="body2">{po.purchaseRequest?.prNumber || po.purchaseRequest?.pr_number || 'N/A'}</Typography>
                                            </TableCell>

                                            {/* PO No & Dept — always */}
                                            <TableCell sx={{ px: { xs: 1, md: 2 } }}>
                                                <Typography variant="body2" sx={{ fontWeight: 800, color: '#1e293b', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{po.poNumber || `PO-${po.id}`}</Typography>
                                                <Typography variant="caption" sx={{ color: '#64748b', fontSize: { xs: '0.65rem', md: '0.75rem' } }}>{po.department || 'General'}</Typography>
                                            </TableCell>

                                            {/* Order Date — desktop only */}
                                            <TableCell sx={{ display: isLargeScreen ? 'table-cell' : 'none' }}>
                                                <Typography variant="body2">{new Date(po.orderDate).toLocaleDateString()}</Typography>
                                            </TableCell>

                                            {/* Status — always */}
                                            <TableCell sx={{ px: { xs: 1, md: 2 } }}>
                                                <Chip
                                                    label={po.status} size="small"
                                                    sx={{
                                                        fontWeight: 800, fontSize: '0.6rem', height: '20px',
                                                        bgcolor: po.status === 'APPROVED' ? '#dcfce7' : po.status === 'PENDING' ? '#fef9c3' : '#f1f5f9',
                                                        color: po.status === 'APPROVED' ? '#166534' : po.status === 'PENDING' ? '#854d0e' : '#475569',
                                                        borderRadius: '4px',
                                                    }}
                                                />
                                            </TableCell>

                                            {/* Supplier — tablet+ */}
                                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>{po.supplier?.name || 'N/A'}</Typography>
                                            </TableCell>

                                            {/* Order By — desktop only */}
                                            <TableCell sx={{ display: isLargeScreen ? 'table-cell' : 'none' }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Avatar sx={{ width: 24, height: 24, fontSize: '0.75rem', bgcolor: 'primary.main' }}>
                                                        {(po.orderedBy?.businessName || 'N').charAt(0)}
                                                    </Avatar>
                                                    <Typography variant="body2" noWrap sx={{ maxWidth: '120px' }}>{po.orderedBy?.businessName || 'N/A'}</Typography>
                                                </Box>
                                            </TableCell>

                                            {/* Items — desktop only */}
                                            <TableCell sx={{ display: isLargeScreen ? 'table-cell' : 'none' }}>
                                                <Typography variant="body2" sx={{ fontWeight: 700, color: '#0085db' }}>{po.items?.length || 0}</Typography>
                                            </TableCell>

                                            {/* Amount — always */}
                                            <TableCell>
                                                <Typography variant="body2" sx={{ fontWeight: 700, color: '#10b981', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                    {formatCurrency(po.items?.[0]?.totalAmount)}
                                                </Typography>
                                            </TableCell>

                                            {/* Actions — desktop only */}
                                            <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                <Stack
                                                    direction="row"
                                                    spacing={0}
                                                    justifyContent="center"
                                                    sx={{
                                                        '& .MuiIconButton-root': {
                                                            padding: '4px'
                                                        }
                                                    }}
                                                >
                                                    <Tooltip title="View Details"><IconButton size="small" onClick={() => handleViewDetails(po)}><VisibilityIcon fontSize="small" /></IconButton></Tooltip>
                                                    {canUpdatePO(po) && (
                                                        <>
                                                            <Tooltip title="Update"><IconButton size="small" color="primary" onClick={() => navigate(`/update_po/${po.id}`)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                                                            <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => handleStatusUpdate(po.id, 'reject')}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                                                            <Tooltip title="Open PO"><IconButton size="small" color="warning" onClick={() => handleOpenPO(po.id)}><DescriptionIcon fontSize="small" /></IconButton></Tooltip>
                                                        </>
                                                    )}
                                                    {canUserTakeAction(po) && (
                                                        <>
                                                            <Tooltip title="Submit"><IconButton size="small" onClick={() => handleStatusUpdate(po.id, 'submit')} disabled={loading}><SendIcon fontSize="small" /></IconButton></Tooltip>
                                                            <Tooltip title="Approve"><IconButton size="small" color="success" onClick={() => handleStatusUpdate(po.id, 'approve')} disabled={loading}><ApproveIcon fontSize="small" /></IconButton></Tooltip>
                                                            <Tooltip title="Reject"><IconButton size="small" color="error" onClick={() => handleStatusUpdate(po.id, 'reject')} disabled={loading}><RejectIcon fontSize="small" /></IconButton></Tooltip>
                                                        </>
                                                    )}
                                                </Stack>
                                            </TableCell>

                                            {/* Expand toggle — mobile & tablet */}
                                            <TableCell align="center" sx={{ display: isLargeScreen ? 'none' : 'table-cell', px: 1 }}>
                                                <IconButton size="small" onClick={() => setExpandedPoId(isExpanded ? null : po.id)}>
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

                                                            {/* PR Number — mobile only (tablet shows in main row) */}
                                                            <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>PR Number</Typography>
                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{po.purchaseRequest?.prNumber || po.purchaseRequest?.pr_number || 'N/A'}</Typography>
                                                            </Grid>

                                                            {/* Order Date — both mobile & tablet */}
                                                            <Grid item xs={6} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Order Date</Typography>
                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{new Date(po.orderDate).toLocaleDateString()}</Typography>
                                                            </Grid>

                                                            {/* Supplier — mobile only (tablet shows in main row) */}
                                                            <Grid item xs={12} sx={{ display: { sm: 'none' } }}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Supplier</Typography>
                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1e40af' }}>{po.supplier?.name || 'N/A'}</Typography>
                                                            </Grid>

                                                            {/* Order By — both mobile & tablet */}
                                                            <Grid item xs={12} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Order By</Typography>
                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{po.orderedBy?.businessName || 'N/A'}</Typography>
                                                            </Grid>

                                                            {/* Items — both mobile & tablet */}
                                                            <Grid item xs={6} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Items</Typography>
                                                                <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#0085db' }}>{po.items?.length || 0}</Typography>
                                                            </Grid>

                                                            {/* Actions */}
                                                            <Grid item xs={12}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                                <Stack direction="row" spacing={1} flexWrap="wrap">
                                                                    <Button size="small" variant="outlined" sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }} onClick={() => handleViewDetails(po)} startIcon={<VisibilityIcon sx={{ fontSize: 14 }} />}>View</Button>
                                                                    {canUpdatePO(po) && (
                                                                        <>
                                                                            <Button size="small" variant="outlined" sx={{ color: '#0085db', borderColor: '#0085db', textTransform: 'none' }} onClick={() => navigate(`/update_po/${po.id}`)} startIcon={<EditIcon sx={{ fontSize: 14 }} />}>Edit</Button>
                                                                            <Button size="small" variant="outlined" color="error" sx={{ textTransform: 'none' }} onClick={() => handleStatusUpdate(po.id, 'reject')} startIcon={<DeleteIcon sx={{ fontSize: 14 }} />}>Delete</Button>
                                                                            <Button size="small" variant="outlined" color="warning" sx={{ textTransform: 'none' }} onClick={() => handleOpenPO(po.id)} startIcon={<DescriptionIcon sx={{ fontSize: 14 }} />}>Design</Button>
                                                                        </>
                                                                    )}
                                                                    {canUserTakeAction(po) && (
                                                                        <>
                                                                            <Button size="small" variant="contained" sx={{ textTransform: 'none' }} onClick={() => handleStatusUpdate(po.id, 'submit')} disabled={loading} startIcon={<SendIcon sx={{ fontSize: 14 }} />}>Submit</Button>
                                                                            <Button size="small" variant="contained" color="success" sx={{ textTransform: 'none', bgcolor: '#10b981' }} onClick={() => handleStatusUpdate(po.id, 'approve')} disabled={loading} startIcon={<ApproveIcon sx={{ fontSize: 14 }} />}>Approve</Button>
                                                                            <Button size="small" variant="contained" color="error" sx={{ textTransform: 'none' }} onClick={() => handleStatusUpdate(po.id, 'reject')} disabled={loading} startIcon={<RejectIcon sx={{ fontSize: 14 }} />}>Reject</Button>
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

                <POanalytics />
            </Box>

            <Dialog open={detailsOpen} onClose={handleCloseDetails} maxWidth="md" fullWidth>
                <DialogTitle>Purchase Orders Details - {selectedOrders?.poNumber || `PR-${selectedOrders?.id}`}</DialogTitle>
                <DialogContent dividers sx={{ position: "relative" }}>
                    {selectedOrders && (
                        <Box>
                            <Box component="img" src={NinjaLogo} alt="Ninja Logo" sx={{ position: "absolute", top: 16, right: 24, height: 80, objectFit: "contain" }} />

                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="body2" color="textSecondary"><strong>Purchase Request ID:</strong></Typography>
                                    <Typography variant="body1">{selectedOrders.purchaseRequest?.prNumber || selectedOrders.purchaseRequest?.pr_number || 'N/A'}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="body2" color="textSecondary"><strong>Ordered Date:</strong></Typography>
                                    <Typography variant="body1">{formatDialogDate(selectedOrders.orderDate)}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="body2" color="textSecondary"><strong>Order By:</strong></Typography>
                                    <Typography variant="body1">{selectedOrders.orderedBy?.businessName || selectedOrders.orderedBy?.business_name || 'N/A'}</Typography>
                                    <Typography variant="body1">{selectedOrders.orderedBy?.address || '-'}</Typography>
                                    <Typography variant="body1">GST:{selectedOrders.orderedBy?.gstin || '-'}</Typography>
                                    <Typography variant="body1">PAN:{selectedOrders.orderedBy?.pan || '-'}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="body2" color="textSecondary"><strong>Order To:</strong></Typography>
                                    <Typography variant="body1">{selectedOrders.supplier?.name || 'N/A'}</Typography>
                                    <Typography variant="body1">{selectedOrders.supplier?.address || '-'}</Typography>
                                    <Typography variant="body1">GST:{selectedOrders.supplier?.gstNumber || '-'}</Typography>
                                    <Typography variant="body1">PAN:{selectedOrders.supplier?.panNumber || '-'}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="body2" color="textSecondary"><strong>Requested By:</strong></Typography>
                                    <Typography variant="body1">{selectedOrders.requester ? `${selectedOrders.requester.firstName || ''} ${selectedOrders.requester.lastName || ''}`.trim() : 'Unknown'}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="body2" color="textSecondary"><strong>Expected Delivery Date:</strong></Typography>
                                    <Typography variant="body1">{formatDateTime(selectedOrders.expectedDeliveryDate)}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="body2" color="textSecondary"><strong>Total Amount:</strong></Typography>
                                    <Typography variant="h6" color="primary">{formatCurrency(selectedOrders.items?.[0]?.totalAmount)}</Typography>
                                </Grid>
                            </Grid>

                            <Divider sx={{ my: 2 }} />

                            <Typography variant="h6" gutterBottom sx={{ mt: 2, mb: 2, fontWeight: 700, color: '#2A3547' }}>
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

                                            {showIGST && <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>IGST</TableCell>}

                                            {discountColSpan > 0 && (
                                                <TableCell align="center" colSpan={discountColSpan} sx={{ display: { xs: 'none', md: 'table-cell' } }}>Discount</TableCell>
                                            )}

                                            {extraChargeColSpan > 0 && (
                                                <TableCell align="center" colSpan={extraChargeColSpan} sx={{ display: { xs: 'none', md: 'table-cell' } }}>Extra Charges</TableCell>
                                            )}

                                            <TableCell rowSpan={2} align="right">Total Amount</TableCell>
                                            <TableCell rowSpan={2} align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, width: 36 }} />
                                        </TableRow>
                                        <TableRow>
                                            {showDiscountWithTax && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>With Tax</TableCell>}
                                            {showDiscountWithoutTax && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Without Tax</TableCell>}
                                            {showExtraWithTax && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>With Tax</TableCell>}
                                            {showExtraWithoutTax && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Without Tax</TableCell>}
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

                                                    {(item.remarks || item.imgUrl || showCGSTSGST || showIGST || showDiscountWithTax || showDiscountWithoutTax || showExtraWithTax || showExtraWithoutTax) && (
                                                        <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                            <TableCell colSpan={5} sx={{ p: 0 }}>
                                                                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                                    <Box sx={{ p: 2 }}>
                                                                        <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                                                                            GST / Charges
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
                                                                                <Typography variant="body2" color="textSecondary">
                                                                                    {item.remarks}
                                                                                </Typography>
                                                                            </Box>
                                                                        )}

                                                                        {item.imgUrl && (
                                                                            <Box sx={{ mb: 1 }}>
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
                                                    )}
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
                                        const fullName = `${approverData.firstName || ''} ${approverData.lastName || ''}`.trim() || `Approver ${approval.approverId}`;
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
                                                    color={approval.status === 'APPROVED' ? 'success' : approval.status === 'REJECTED' ? 'error' : 'warning'}
                                                    sx={{ fontWeight: 700, fontSize: '10px' }}
                                                />
                                            </ListItem>
                                        );
                                    })}
                            </List>
                        </Box>
                    )}
                </DialogContent>
                <DialogActions><Button onClick={handleCloseDetails}>Close</Button></DialogActions>
            </Dialog>

            <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={handleCloseSnackbar} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity}>{snackbar.message}</Alert>
            </Snackbar>
        </>
    );
};

export default POpendingDetails;
