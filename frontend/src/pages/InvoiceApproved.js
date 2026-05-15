import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    Box,
    Typography,
    Button,
    Alert,
    Chip,
    Grid,
    Card, 
    CardContent,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Collapse,
    Tooltip,
    IconButton,
    Stack,
} from '@mui/material';
import {
    CloudUpload as UploadIcon,
    CheckCircle as ApproveIcon,
    Cancel as RejectIcon,
    Edit as EditIcon,
    Send as SendIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
    Visibility as ViewIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { procurementAPI } from '../services/api';

import {
    submitInvoice,
    approveInvoice,
    rejectInvoice
} from '../store/slices/invoiceSlice';

const InvoiceApproved = () => {
    const navigate = useNavigate();
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [actionError, setActionError] = useState(null);
    const [actionSuccess, setActionSuccess] = useState(null);

    const dispatch = useDispatch();
    const [expandedId, setExpandedId] = useState(null);
    const { user } = useSelector((state) => state.auth);

    // Fetch invoices on mount
    useEffect(() => {
        fetchInvoices();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const fetchInvoices = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await procurementAPI.getInvoices();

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

    const canUserUpdateInvoice = (invoice) => {
        if (!user) return false;

        const isCreator = invoice.uploader?.id === user.id;
        const isAdminOrCEO = user.role === "ADMIN" || user.role === "CEO";

        return isCreator || isAdminOrCEO;
    };

    const visibleInvoice = Array.isArray(invoices)
        ? invoices.filter(inv => inv.status !== 'APPROVED')
        : [];

    const canUserTakeAction = (Inv) => {
        if (!user || !Array.isArray(Inv?.approvals)) return false;

        console.log("Approved ID:", Inv.approvals);
        return Inv.approvals.some(
            (approval) =>
                approval.approver?.id === user.id &&
                approval.status === 'PENDING'
        );
    };



    const handleStatusUpdate = async (id, actionType) => {
        if (!id) return;

        // setActionError(null);
        // setActionSuccess(null);

        try {
            let response;

            if (actionType === 'submit') {
                response = await dispatch(submitInvoice({ id })).unwrap();
                setActionSuccess(response?.message || 'Invoice submitted successfully');
                alert("Invoice Submited Successfully");
            }
            else if (actionType === 'approve') {
                response = await dispatch(approveInvoice(id)).unwrap();
                setActionSuccess(response?.message || 'Invoice approved successfully');
                alert('Invoice Approved successfully');
                fetchInvoices();
            }
            else if (actionType === 'reject') {
                const reason = window.prompt('Provide a rejection reason (minimum 10 characters).');

                if (!reason || reason.trim().length < 10) {
                    // setActionError('Rejection reason must be at least 10 characters.');
                    alert("Rejection reason must be at least 10 characters.");
                    return;
                }

                response = await dispatch(
                    rejectInvoice({
                        id,
                        reason: { rejectionReason: reason.trim() }
                    })
                ).unwrap();

                setActionSuccess(response?.message || 'Invoice rejected successfully');
                alert('Invoice rejected successfully');
            }
        } catch (updateError) {
            setActionError(
                updateError?.message || 'Unable to update the request status right now.'
            );
        }
    };

    const handleUpdateInvoice = (invoice) => {
        navigate(`/invoices/edit/${invoice.id}`);
    };

    const renderResponsiveTable = (data) => {
        return (
            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                <Table sx={{ minWidth: { xs: 300, md: 800 } }}>
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>#</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Invoice No</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Supplier</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Department</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Status</TableCell>
                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', py: 2.5, display: { xs: 'table-cell', md: 'none' }, borderBottom: 'none', width: 40 }}></TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {data.map((inv, index) => {
                            const isExpanded = expandedId === inv.id;
                            const desc = typeof inv.description === "string" ? JSON.parse(inv.description) : inv.description;
                            
                            return (
                                <React.Fragment key={inv.id}>
                                    <TableRow hover>
                                        <TableCell sx={{ fontSize: '0.75rem' }}>{index + 1}</TableCell>
                                        <TableCell sx={{ fontWeight: 600, color: '#1e40af', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                            {inv.invoiceNumber || `INV-${inv.id}`}
                                        </TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{desc?.supplierName || "N/A"}</TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{desc?.department || "N/A"}</TableCell>
                                        <TableCell>
                                            <Chip
                                                label={inv.status}
                                                color={inv.status === "APPROVED" ? "success" : inv.status === "PENDING" ? "warning" : "default"}
                                                size="small"
                                                sx={{ borderRadius: '6px', fontWeight: 600, fontSize: '0.65rem' }}
                                            />
                                        </TableCell>
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                {canUserTakeAction(inv) && (
                                                    <>
                                                        <Tooltip title="Approve">
                                                            <IconButton size="small" color="success" onClick={() => handleStatusUpdate(inv.id, "approve")}>
                                                                <ApproveIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                        <Tooltip title="Reject">
                                                            <IconButton size="small" color="error" onClick={() => handleStatusUpdate(inv.id, "reject")}>
                                                                <RejectIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </>
                                                )}
                                                {canUserUpdateInvoice(inv) && (
                                                    <Tooltip title="Edit">
                                                        <IconButton size="small" color="primary" onClick={() => handleUpdateInvoice(inv)}>
                                                            <EditIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}
                                            </Box>
                                        </TableCell>
                                        <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                                            <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : inv.id)}>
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
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{desc?.supplierName || "N/A"}</Typography>
                                                        </Grid>
                                                        <Grid item xs={6}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Department</Typography>
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{desc?.department || "N/A"}</Typography>
                                                        </Grid>
                                                        <Grid item xs={12}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Purchased By</Typography>
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{desc?.purchasedBy || "N/A"}</Typography>
                                                        </Grid>
                                                        <Grid item xs={12}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                                                            <Stack direction="row" spacing={1}>
                                                                {canUserTakeAction(inv) && (
                                                                    <>
                                                                        <Button size="small" variant="contained" color="success" onClick={() => handleStatusUpdate(inv.id, "approve")} sx={{ textTransform: 'none', bgcolor: '#10b981' }}>Approve</Button>
                                                                        <Button size="small" variant="contained" color="error" onClick={() => handleStatusUpdate(inv.id, "reject")} sx={{ textTransform: 'none' }}>Reject</Button>
                                                                    </>
                                                                )}
                                                                {canUserUpdateInvoice(inv) && (
                                                                    <Button size="small" variant="outlined" sx={{ textTransform: 'none', borderColor: '#0085db', color: '#0085db' }} onClick={() => handleUpdateInvoice(inv)}>Edit</Button>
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
        );
    };

    return (
        <Box sx={{ pb: 4 }}>
            {/* Header */}
            <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                    <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                        View Invoice
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        Manage and view all uploaded invoices
                    </Typography>
                </Box>
                <Button
                    variant="contained"
                    startIcon={<UploadIcon />}
                    onClick={() => navigate('/invoices/add')}
                >
                    Add Invoice
                </Button>
            </Box>

            {/* Error Alert */}
            {error && (
                <Alert severity="error" sx={{ mb: 3 }}>
                    {error}
                </Alert>
            )}

            {visibleInvoice.length === 0 ? (
                <Alert severity="info">No invoices found</Alert>
            ) : (
                renderResponsiveTable(visibleInvoice)
            )}


        </Box>
    );
};

export default InvoiceApproved;
