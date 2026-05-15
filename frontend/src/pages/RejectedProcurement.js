import React, { useEffect, useState, useCallback } from 'react';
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
    Collapse,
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
    fetchPurchaseRequests
} from '../store/slices/procurementSlice';

const RejectedProcurement = () => {

    const [selectedOrders, setSelectedOrders] = useState(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [approveDialogOpen, setApproveDialogOpen] = useState(false);
    const [actionError, setActionError] = useState('');
    const [actionLoading, setActionLoading] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [tabValue, setTabValue] = useState(0);
    const [expandedId, setExpandedId] = useState(null);

    // Open in a new tab
    const API_BASE = process.env.REACT_APP_IMAGE_URL|| 'https://api.inventory.indianrailwayads.com';

    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success'
    });

    const handleCloseSnackbar = (event, reason) => {
        if (reason === 'clickaway') return;
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const TabPanel = ({ children, value, index }) => (
        <div hidden={value !== index}>{value === index ? <Box sx={{ p: 3 }}>{children}</Box> : null}</div>
    );

    const handleTabChange = (event, newValue) => {
        setTabValue(newValue);
    };

    const dispatch = useDispatch();
    const { purchaseOrders, purchaseRequests, loading, error } = useSelector((state) => state.procurement);
    const { user } = useSelector((state) => state.auth);


    const rejectedOrders = (purchaseOrders || []).filter(
        (order) => order.status === 'REJECTED'
    );

    const rejectedRequests = (purchaseRequests || []).filter(
        (request) => request.status === 'REJECTED'
    );

    useEffect(() => {
        dispatch((fetchPurchaseOrders()));
        dispatch((fetchPurchaseRequests()));
    }, [dispatch]);

    const refreshData = useCallback(() => {
        dispatch(fetchPurchaseOrders());
        dispatch(fetchPurchaseRequests());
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


        const pdfUrl = `${API_BASE}${purchaseOrder.pdfPath}`;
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

    const renderResponsiveTable = (data, type) => {
        return (
            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                <Table sx={{ minWidth: { xs: 300, md: 800 } }}>
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>#</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>{type === 'PO' ? 'PO Number' : 'PR Number'}</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>{type === 'PO' ? 'Supplier' : 'Department'}</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Requested By</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Date</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Amount</TableCell>
                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>
                            <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, bgcolor: '#0085db !important', color: 'white !important', py: 2.5, borderBottom: 'none', width: 40 }}></TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {data.map((item, index) => {
                            const isExpanded = expandedId === item.id;
                            const prNumber = type === 'PO' ? (item.purchaseRequest?.prNumber || item.prNumber || 'N/A') : (item.prNumber || `PR-${item.id}`);
                            const number = type === 'PO' ? (item.poNumber || `PO-${item.id}`) : prNumber;
                            const amount = type === 'PO' ? (item.items?.[0]?.totalAmount || item.netAmount) : item.totalAmount;
                            const date = item.createdAt || item.created_at || item.orderDate;

                            return (
                                <React.Fragment key={item.id}>
                                    <TableRow hover>
                                        <TableCell sx={{ fontSize: '0.75rem' }}>{index + 1}</TableCell>
                                        <TableCell sx={{ fontWeight: 600, color: '#1e40af', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                            {number}
                                        </TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                            {type === 'PO' ? (item.supplier?.name || 'N/A') : (item.department || 'N/A')}
                                        </TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                            {item.requester ? `${item.requester.firstName} ${item.requester.lastName}` : (item.requestedByName || 'Unknown')}
                                        </TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{new Date(date).toLocaleDateString()}</TableCell>
                                        <TableCell sx={{ fontWeight: 700, color: '#10b981', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                            {formatCurrency(amount)}
                                        </TableCell>
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                <Tooltip title="View Details">
                                                    <IconButton size="small" onClick={() => handleViewDetails(item)}>
                                                        <ViewIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="View PDF">
                                                    <IconButton size="small" color="error" onClick={() => handlePreviewPO(item.id)}>
                                                        <PictureAsPdfIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        </TableCell>
                                        <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                                            <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : item.id)}>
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
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>{type === 'PO' ? 'Supplier' : 'Department'}</Typography>
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>
                                                                {type === 'PO' ? (item.supplier?.name || 'N/A') : (item.department || 'N/A')}
                                                            </Typography>
                                                        </Grid>
                                                        <Grid item xs={6}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Date</Typography>
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{new Date(date).toLocaleDateString()}</Typography>
                                                        </Grid>
                                                        <Grid item xs={12}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Requested By</Typography>
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>
                                                                {item.requester ? `${item.requester.firstName} ${item.requester.lastName}` : (item.requestedByName || 'Unknown')}
                                                            </Typography>
                                                        </Grid>
                                                        <Grid item xs={12}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                            <Stack direction="row" spacing={1}>
                                                                <Button size="small" variant="outlined" sx={{ borderColor: '#0085db', color: '#0085db' }} onClick={() => handleViewDetails(item)} startIcon={<ViewIcon sx={{ fontSize: 14 }} />}>Details</Button>
                                                                <Button size="small" variant="outlined" color="error" startIcon={<PictureAsPdfIcon sx={{ fontSize: 14 }} />} onClick={() => handlePreviewPO(item.id)}>PDF</Button>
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
        );
    };

    return (
        <>
            <Box sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Typography variant="h4" fontSize="1.6rem">Purchase Request Rejected</Typography>
                    <Tooltip title="Refresh">
                        <IconButton onClick={refreshData} disabled={loading}>
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                </Box>

                {error && (
                    <Alert severity="error" sx={{ mb: 3 }}>
                        {error}
                    </Alert>
                )}

                <Paper elevation={2}>
                    <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                        <Tabs value={tabValue} onChange={handleTabChange}>
                            <Tab label='Rejected Purchase Requests' />
                            <Tab label='Rejected Purchase Orders' />
                        </Tabs>
                    </Box>
                    <TabPanel value={tabValue} index={0}>
                        <Paper elevation={0} sx={{ p: { xs: 1, md: 3 }, mb: 3 }}>
                            <Box sx={{ mb: 2 }}>
                                <Typography variant="h6" fontWeight={700}>
                                    Rejected Purchase Requests ({rejectedRequests.length})
                                </Typography>
                            </Box>
                            {rejectedRequests.length === 0 ? (
                                <Alert severity="info">No rejected purchase requests</Alert>
                            ) : (
                                renderResponsiveTable(rejectedRequests, 'PR')
                            )}
                        </Paper>
                    </TabPanel>
                    <TabPanel value={tabValue} index={1}>
                        <Paper elevation={0} sx={{ p: { xs: 1, md: 3 }, mb: 3 }}>
                            <Box sx={{ mb: 2 }}>
                                <Typography variant="h6" fontWeight={700}>
                                    Rejected Purchase Orders ({rejectedOrders.length})
                                </Typography>
                            </Box>
                            {rejectedOrders.length === 0 ? (
                                <Alert severity="info">No rejected purchase orders</Alert>
                            ) : (
                                renderResponsiveTable(rejectedOrders, 'PO')
                            )}
                        </Paper>
                    </TabPanel>
                    <TabPanel value={tabValue} index={2}>
                        <Typography sx={{ p: 2 }}>Workflow Status</Typography>
                    </TabPanel>

                </Paper>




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
                                            <Typography variant="body1">{selectedOrders.orderDate}</Typography>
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
                                                <strong>Expected Order Date:</strong>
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

                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="textSecondary" >
                                                <strong>Expected Delivery Date:</strong>
                                            </Typography>
                                            <Typography variant="body1">{formatDateTime(selectedOrders.expectedDeliveryDate)}</Typography>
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
                                                    <TableCell rowSpan={2} align="right">GST%</TableCell>

                                                    {/* Tax columns (already dynamic in your case, optional) */}
                                                    {showCGSTSGST && (
                                                        <>
                                                            <TableCell rowSpan={2} align="right">CGST</TableCell>
                                                            <TableCell rowSpan={2} align="right">SGST</TableCell>
                                                        </>
                                                    )}

                                                    {showIGST && (
                                                        <TableCell rowSpan={2} align="right">IGST</TableCell>
                                                    )}

                                                    {discountColSpan > 0 && (
                                                        <TableCell align="center" colSpan={discountColSpan}>
                                                            Discount
                                                        </TableCell>
                                                    )}

                                                    {extraChargeColSpan > 0 && (
                                                        <TableCell align="center" colSpan={extraChargeColSpan}>
                                                            Extra Charges
                                                        </TableCell>
                                                    )}

                                                    <TableCell rowSpan={2} align="right">
                                                        Total Amount
                                                    </TableCell>
                                                </TableRow>
                                                <TableRow>
                                                    {showDiscountWithTax && (
                                                        <TableCell align="right">With Tax</TableCell>
                                                    )}
                                                    {showDiscountWithoutTax && (
                                                        <TableCell align="right">Without Tax</TableCell>
                                                    )}

                                                    {showExtraWithTax && (
                                                        <TableCell align="right">With Tax</TableCell>
                                                    )}
                                                    {showExtraWithoutTax && (
                                                        <TableCell align="right">Without Tax</TableCell>
                                                    )}
                                                </TableRow>

                                            </TableHead>


                                            <TableBody>
                                                {items.map((item, idx) => (
                                                    <>
                                                        <TableRow key={idx}>
                                                            <TableCell>{item.itemDescription}</TableCell>
                                                            <TableCell align="right">{item.quantity}</TableCell>
                                                            <TableCell align="right">{formatCurrency(item.unitPrice)}</TableCell>
                                                            <TableCell align="right">{item.gstRate}%</TableCell>

                                                            {showCGSTSGST && (
                                                                <>
                                                                    <TableCell align="right">{formatCurrency(item.cgstAmount || 0)}</TableCell>
                                                                    <TableCell align="right">{formatCurrency(item.sgstAmount || 0)}</TableCell>
                                                                </>
                                                            )}

                                                            {showIGST && (
                                                                <TableCell align="right">{formatCurrency(item.igstAmount || 0)}</TableCell>
                                                            )}

                                                            {/* Discount */}
                                                            {showDiscountWithTax && (
                                                                <TableCell align="right">
                                                                    {formatCurrency(item.taxDiscountAmount || 0)}
                                                                </TableCell>
                                                            )}
                                                            {showDiscountWithoutTax && (
                                                                <TableCell align="right">
                                                                    {formatCurrency(item.discountAmount || 0)}
                                                                </TableCell>
                                                            )}

                                                            {/* Extra Charges */}
                                                            {showExtraWithTax && (
                                                                <TableCell align="right">
                                                                    {formatCurrency(item.taxExtraChargeAmount || 0)}
                                                                </TableCell>
                                                            )}
                                                            {showExtraWithoutTax && (
                                                                <TableCell align="right">
                                                                    {formatCurrency(item.extraChargeAmount || 0)}
                                                                </TableCell>
                                                            )}

                                                            <TableCell align="right">
                                                                {formatCurrency(item.totalAmount)}
                                                            </TableCell>
                                                        </TableRow>
                                                        <TableRow>
                                                            <TableCell colSpan={12} sx={{ p: 0 }}>
                                                                <Box sx={{ p: 2 }}>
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
                                                                                src={`${API_BASE}/${item.purchaseImage}`}
                                                                                alt={item.itemDescription}
                                                                                style={{
                                                                                    maxWidth: '100px',
                                                                                    maxHeight: '100px',
                                                                                    borderRadius: '4px',
                                                                                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                                                                    cursor: 'pointer'
                                                                                }}
                                                                                onClick={() => window.open(`${API_BASE}/${item.purchaseImage}`, '_blank')}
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
                                                            </TableCell>

                                                        </TableRow>
                                                    </>

                                                ))}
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
            </Box>
        </>
    )
}

export default RejectedProcurement;
