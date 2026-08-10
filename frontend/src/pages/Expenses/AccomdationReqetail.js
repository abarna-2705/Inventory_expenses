import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    InputAdornment,
    Snackbar,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import {
    Add as AddIcon,
    Close as CloseIcon,
    Delete as DeleteIcon,
    Edit as EditIcon,
    Search as SearchIcon,
    Visibility as EyeIcon,
    Hotel as HotelIcon,
} from '@mui/icons-material';
import jsPDF from 'jspdf';
import { accommodationRequestAPI } from '../../services/api';

const getStatusChipSx = (status) => {
    const v = String(status || '').toLowerCase();
    if (v === 'confirmed') return { bgcolor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' };
    if (v === 'rejected') return { bgcolor: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' };
    if (v.includes('pending')) return { bgcolor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' };
    if (v === 'draft') return { bgcolor: '#e2e8f0', color: '#334155', border: '1px solid #cbd5e1' };
    return { bgcolor: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' };
};

const formatStatusLabel = (status) =>
    String(status || 'draft').replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

const formatCurrency = (amount) => `Rs.${(Number(amount) || 0).toLocaleString('en-IN')}`;

const formatDateDisplay = (value) => {
    if (!value) return '-';
    const raw = String(value).trim();
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) {
        return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = String(parsed.getFullYear());
    return `${dd}-${mm}-${yyyy}`;
};

const parseAccomLines = (accomLines) => {
    if (!accomLines) return [];
    if (Array.isArray(accomLines)) return accomLines;
    try {
        const parsed = JSON.parse(accomLines);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const getLocationSummary = (req) => {
    const lines = parseAccomLines(req.accomLines);
    const labels = lines.map((line) => line.location).filter(Boolean);
    return [...new Set(labels)].join(', ') || '-';
};

const TABS = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'rejected', label: 'Rejected' },
];

const AccomdationReqetail = () => {
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState('all');
    const [search, setSearch] = useState('');
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);
    const [cancelReason, setCancelReason] = useState('');

    useEffect(() => {
        const fetchRequests = async () => {
            try {
                setLoading(true);
                const response = await accommodationRequestAPI.getMyRequests();
                if (response?.data?.success) {
                    setRequests(response.data.data || []);
                }
            } catch (error) {
                setSnackbar({
                    open: true,
                    message: error.response?.data?.message || 'Failed to fetch accommodation requests',
                    severity: 'error',
                });
            } finally {
                setLoading(false);
            }
        };

        fetchRequests();
    }, []);

    const tabCounts = useMemo(() => ({
        all: requests.length,
        pending: requests.filter((r) => String(r.status).includes('pending')).length,
        confirmed: requests.filter((r) => r.status === 'confirmed').length,
        rejected: requests.filter((r) => r.status === 'rejected').length,
    }), [requests]);

    const filteredRequests = useMemo(() => {
        return requests.filter((req) => {
            const matchesTab =
                activeTab === 'all' ||
                (activeTab === 'pending' && String(req.status).includes('pending')) ||
                (activeTab === 'confirmed' && req.status === 'confirmed') ||
                (activeTab === 'rejected' && req.status === 'rejected');

            const q = String(search || '').toLowerCase();
            const requestCode = String(req.requestCode || req.id || '').toLowerCase();
            const tripPurpose = String(req.tripPurpose || '').toLowerCase();
            const location = getLocationSummary(req).toLowerCase();
            const matchesSearch = !q || requestCode.includes(q) || tripPurpose.includes(q) || location.includes(q);

            return matchesTab && matchesSearch;
        });
    }, [activeTab, requests, search]);

    const handleView = (request) => {
        setSelectedRequest(request);
        setViewOpen(true);
    };

    const handleEdit = (request) => {
        navigate('/accommodation_request', { state: { requestId: request.id, isEditing: true } });
    };

    const handleAskDelete = (request) => {
        setSelectedRequest(request);
        setDeleteOpen(true);
    };

    const handleCancelReq = (request) => {
        setSelectedRequest(request);
        setCancelOpen(true);
    }

    const handleConfirmCancel = async () => {
        console.log('Canceling request with reason:', cancelReason);
        if (!selectedRequest?.id) {
            console.log('Bailing out — no selectedRequest.id!'); // add this
            return;
        }
        if (!cancelReason.trim()) {
            setSnackbar({ open: true, message: 'Please enter a reason for cancellation', severity: 'warning' });
            return;
        }
        setIsCanceling(true);
        try {
            await accommodationRequestAPI.cancelRequest(selectedRequest.id, cancelReason.trim());
            setSnackbar({ open: true, message: 'Request cancelled successfully', severity: 'success' });
            setCancelOpen(false);
            setCancelReason('');
            fetchRequests();
        } catch (error) {
            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to cancel request', severity: 'error' });
        } finally {
            setIsCanceling(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!selectedRequest?.id) return;

        setIsDeleting(true);
        try {
            await accommodationRequestAPI.deleteRequest(selectedRequest.id, 'Deleted from accommodation request list');
            setRequests((prev) => prev.filter((item) => item.id !== selectedRequest.id));
            setSnackbar({
                open: true,
                message: `Request ${selectedRequest.requestCode || selectedRequest.id} deleted successfully`,
                severity: 'success',
            });
            setDeleteOpen(false);
            setSelectedRequest(null);
        } catch (error) {
            setSnackbar({
                open: true,
                message: error.response?.data?.message || 'Failed to delete accommodation request',
                severity: 'error',
            });
        } finally {
            setIsDeleting(false);
        }
    };

    const handleDownloadPDF = () => {
        if (!selectedRequest) return;

        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 40;
        let y = 75;

        const accomLines = parseAccomLines(selectedRequest.accomLines);
        const requestCode = selectedRequest.requestCode || `ACM-${selectedRequest.id || ''}`;

        doc.setFillColor(11, 121, 255);
        doc.rect(0, 0, pageW, 58, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.text('Accommodation Request Details', margin, 28);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(186, 210, 255);
        doc.text(requestCode, margin, 44);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59);
        doc.text('Trip Details', margin, y);
        y += 16;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        const rows = [
            ['Trip Purpose', selectedRequest.tripPurpose || '-'],
            ['Trip Dates', `${formatDateDisplay(selectedRequest.startDate)} to ${formatDateDisplay(selectedRequest.endDate)}`],
            ['From', selectedRequest.from || '-'],
            ['To', selectedRequest.to || '-'],
            ['Status', formatStatusLabel(selectedRequest.status)],
            ['Total Amount', formatCurrency(selectedRequest.totalAmount)],
        ];

        rows.forEach(([label, value]) => {
            if (y > pageH - 70) {
                doc.addPage();
                y = 40;
            }
            doc.setTextColor(100, 116, 139);
            doc.text(`${label}:`, margin, y);
            doc.setTextColor(15, 23, 42);
            doc.setFont('helvetica', 'bold');
            doc.text(String(value), margin + 120, y);
            doc.setFont('helvetica', 'normal');
            y += 16;
        });

        y += 10;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59);
        doc.text('Accommodation Entries', margin, y);
        y += 16;

        accomLines.forEach((line, idx) => {
            if (y > pageH - 100) {
                doc.addPage();
                y = 40;
            }
            doc.setTextColor(15, 23, 42);
            doc.setFont('helvetica', 'bold');
            doc.text(`Entry ${idx + 1}: ${line.location || '-'}`, margin, y);
            y += 14;
            doc.setFont('helvetica', 'normal');
            doc.text(`Check-in: ${formatDateDisplay(line.checkIn)} | Check-out: ${formatDateDisplay(line.checkOut)} | Cost/Day: Rs.${line.costPerDay || 0}`, margin + 10, y);
            y += 14;
            if (line.specification) {
                doc.text(`Specification: ${line.specification}`, margin + 10, y);
                y += 14;
            }
        });

        doc.save(`${requestCode}.pdf`);
    };

    return (
        <Box sx={{ minHeight: '100vh', p: { xs: 2, md: 4 } }}>
            <Box sx={{ maxWidth: 1400, mx: 'auto' }}>
                <Stack direction="row" spacing={2} alignItems="center" mb={3}>
                    <HotelIcon sx={{ fontSize: 32, color: '#0b79ff' }} />
                    <Typography variant="h5" fontWeight={900}>Accommodation Requests</Typography>
                    <Chip label={`Total: ${requests.length}`} sx={{ ml: 2, fontWeight: 700 }} />
                </Stack>
                <Stack direction="row" spacing={1} mb={2}>
                    {TABS.map((tab) => (
                        <Button
                            key={tab.key}
                            variant={activeTab === tab.key ? 'contained' : 'outlined'}
                            onClick={() => setActiveTab(tab.key)}
                            sx={{ borderRadius: 2, fontWeight: 700 }}
                        >
                            {tab.label} ({tabCounts[tab.key] || 0})
                        </Button>
                    ))}
                    <TextField
                        size="small"
                        placeholder="Search by code, purpose, location..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        sx={{ ml: 2, width: 260 }}
                        InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }}
                    />
                </Stack>
                <TableContainer component={Box} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', mb: 3 }}>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell>Request Code</TableCell>
                                <TableCell>Trip Purpose</TableCell>
                                <TableCell>Trip Dates</TableCell>
                                <TableCell>From</TableCell>
                                <TableCell>To</TableCell>
                                <TableCell>Locations</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Total</TableCell>
                                <TableCell>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow><TableCell colSpan={9}><CircularProgress size={24} /></TableCell></TableRow>
                            ) : filteredRequests.length === 0 ? (
                                <TableRow><TableCell colSpan={9}><Typography>No requests found.</Typography></TableCell></TableRow>
                            ) : filteredRequests.map((req) => (
                                <TableRow key={req.id}>
                                    <TableCell>{req.requestCode || `ACM-${req.id}`}</TableCell>
                                    <TableCell>{req.tripPurpose}</TableCell>
                                    <TableCell>{formatDateDisplay(req.startDate)} → {formatDateDisplay(req.endDate)}</TableCell>
                                    <TableCell>{req.from}</TableCell>
                                    <TableCell>{req.to}</TableCell>
                                    <TableCell>{getLocationSummary(req)}</TableCell>
                                    <TableCell><Chip label={formatStatusLabel(req.status)} sx={getStatusChipSx(req.status)} /></TableCell>
                                    <TableCell>{formatCurrency(req.totalAmount)}</TableCell>
                                    <TableCell>
                                        <Tooltip title="View"><IconButton onClick={() => handleView(req)}><EyeIcon /></IconButton></Tooltip>
                                        <Tooltip title="Edit"><IconButton onClick={() => handleEdit(req)}><EditIcon /></IconButton></Tooltip>
                                        <Tooltip title="Delete"><IconButton color="error" onClick={() => handleAskDelete(req)}><DeleteIcon /></IconButton></Tooltip>
                                        <Tooltip title="Cancel"><IconButton color="warning" onClick={() => handleCancelReq(req)}><CloseIcon /></IconButton></Tooltip>
                                        <Tooltip title="Download PDF"><IconButton onClick={handleDownloadPDF}><ReceiptLongIcon /></IconButton></Tooltip>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
            {/* View Dialog */}
            <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Accommodation Request Details</DialogTitle>
                <DialogContent>
                    {selectedRequest && (
                        <Stack spacing={1.5}>
                            <Typography><b>Request Code:</b> {selectedRequest.requestCode || `ACM-${selectedRequest.id}`}</Typography>
                            <Typography><b>Trip Purpose:</b> {selectedRequest.tripPurpose}</Typography>
                            <Typography><b>Trip Dates:</b> {formatDateDisplay(selectedRequest.startDate)} → {formatDateDisplay(selectedRequest.endDate)}</Typography>
                            <Typography><b>From:</b> {selectedRequest.from}</Typography>
                            <Typography><b>To:</b> {selectedRequest.to}</Typography>
                            <Typography><b>Status:</b> {formatStatusLabel(selectedRequest.status)}</Typography>
                            <Typography><b>Total Amount:</b> {formatCurrency(selectedRequest.totalAmount)}</Typography>
                            <Typography><b>Locations:</b> {getLocationSummary(selectedRequest)}</Typography>
                            <Typography><b>Accommodation Entries:</b></Typography>
                            <ul>
                                {parseAccomLines(selectedRequest.accomLines).map((line, idx) => (
                                    <li key={idx}>
                                        {line.location} | {formatDateDisplay(line.checkIn)} → {formatDateDisplay(line.checkOut)} | Rs.{line.costPerDay} {line.specification ? `| ${line.specification}` : ''}
                                    </li>
                                ))}
                            </ul>
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setViewOpen(false)}>Close</Button>
                </DialogActions>
            </Dialog>
            {/* Delete Dialog */}
            <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
                <DialogTitle>Delete Accommodation Request</DialogTitle>
                <DialogContent>
                    <Typography>Are you sure you want to delete this request?</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteOpen(false)}>Cancel</Button>
                    <Button color="error" onClick={handleConfirmDelete} disabled={isDeleting}>Delete</Button>
                </DialogActions>
            </Dialog>

            <Dialog
                open={cancelOpen}
                onClose={() => { setCancelOpen(false); setCancelReason(''); }}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle>Cancel Advance Request</DialogTitle>
                <DialogContent>
                    <Typography sx={{ mb: 2 }}>
                        Are you sure you want to cancel this request
                        {selectedRequest?.requestCode ? ` (${selectedRequest.requestCode})` : ''}?
                    </Typography>
                    <TextField
                        label="Reason for cancellation"
                        placeholder="Please explain why you're cancelling this request..."
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        fullWidth
                        multiline
                        rows={3}
                        required
                        autoFocus
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => { setCancelOpen(false); setCancelReason(''); }} disabled={isCanceling}>
                        Keep Request
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={handleConfirmCancel}
                        disabled={isCanceling || !cancelReason.trim()}
                    >
                        {isCanceling ? 'Canceling...' : 'Cancel Request'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={3500}
                onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert severity={snackbar.severity} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} variant="filled">
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default AccomdationReqetail;
