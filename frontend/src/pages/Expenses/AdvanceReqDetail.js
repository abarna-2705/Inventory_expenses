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
    FormControl,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Select,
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
    Grid,
    Collapse,
    Menu,
} from '@mui/material';
import {
    Add as AddIcon,
    Close as CloseIcon,
    Delete as DeleteIcon,
    Edit as EditIcon,
    Search as SearchIcon,
    Visibility as EyeIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
    Done as DoneIcon,
    ReceiptLong as ReceiptLongIcon,
    CloudUpload as CloudUploadIcon,
    Share as ShareIcon,
    WhatsApp as WhatsAppIcon,
    Email as EmailIcon,
    AccountTree as FlowIcon,
    Cancel as CancelIcon,
} from '@mui/icons-material';
import {
    Stepper,
    Step,
    StepLabel,
    Divider,
    Pagination,
    PaginationItem,
    useMediaQuery,
} from '@mui/material';
import {
    ArrowBack as ArrowBackIcon,
    ArrowForward as ArrowForwardIcon,
} from '@mui/icons-material';
import jsPDF from 'jspdf';
import { useSelector } from 'react-redux';
import { advanceRequestAPI, userAPI, expensesDashboardAPI, approvalFlowSettingsAPI } from '../../services/api';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend, ResponsiveContainer,
    PieChart, Pie, Cell, Tooltip as RechartsTooltip
} from 'recharts';
import { format } from 'date-fns';
import { CalendarMonth as CalendarIcon } from '@mui/icons-material';
import { Popover } from '@mui/material';
import { DateRange } from 'react-date-range';
import 'react-date-range/dist/styles.css';
import 'react-date-range/dist/theme/default.css';

const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

// const toPublicUploadUrl = (filePath) => {
//     if (!filePath) return '';
//     if (/^https?:\/\//i.test(filePath)) return filePath;
//     const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`;
//     return `${backendOrigin}${normalized}`;
// };

const getStatusChipSx = (status) => {
    const v = String(status || '').toLowerCase();
    if (v === 'approved') return { bgcolor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' };
    if (v === 'rejected') return { bgcolor: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' };
    if (v === 'cancelled') return { bgcolor: '#fef2f2', color: '#dc2626', border: '1px solid #fecdd3' };
    if (v.includes('pending')) return { bgcolor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' };
    if (v === 'draft') return { bgcolor: '#e2e8f0', color: '#334155', border: '1px solid #cbd5e1' };
    return { bgcolor: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' };
};

const formatStatusLabel = (status) => {
    const v = String(status || 'draft').toLowerCase();
    if (v === 'pending_ceo') return 'Pending CEO';
    if (v === 'pending_manager') return 'Pending Manager';
    if (v === 'pending_payment') return 'Pending Payment Clearance';
    return v.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
};

const formatCurrency = (amount) => `Rs.${(Number(amount) || 0).toLocaleString('en-IN')}`;

const parsePurposeLines = (purposeLines) => {
    if (!purposeLines) return [];
    if (Array.isArray(purposeLines)) return purposeLines;
    try {
        const parsed = typeof purposeLines === 'string' ? JSON.parse(purposeLines) : purposeLines;
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const safeParse = (data) => {
    if (!data) return null;
    if (typeof data === 'object') return data;
    try {
        return JSON.parse(data);
    } catch {
        return null;
    }
};

const getPurposeHeads = (req) => {
    const lines = parsePurposeLines(req.purposeLines);
    const labels = lines
        .map((line) => (line.purpose === 'Others' && line.othersDescription ? line.othersDescription : line.purpose))
        .filter(Boolean);
    return [...new Set(labels)].join(', ') || '-';
};

const TABS = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'returned', label: 'Returned' },
    { key: 'cancelled', label: 'Cancelled' },
];

const CHART_COLORS = [
    '#6979f8', '#f59e0b', '#16a34a', '#0085db', 'rgb(239, 68, 68)',
    '#8b5cf6', '#14b8a6', '#f97316', '#e879f9', '#22d3ee',
];

// --- Row Component for Collapsible Table --------------------------------------

const Row = ({ req, index, user, handleView, handleEdit, handleAskDelete, handleCancelReq, handleShareTicket, approvalSettings }) => {
    const [open, setOpen] = useState(false);
    const isMidRange = useMediaQuery('(min-width: 900px) and (max-width: 1899px)');
    const isIphoneCompact = useMediaQuery('(max-width:301px)');
    const trNumber = req.requestCode || `ADV-${req.id}`;
    const formatDate = (date) => {
        if (!date) return '—';
        const d = new Date(date);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
    };

    const creatorName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
    const fmtDate = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;

    const rejData = safeParse(req.approvalComments);
    const retData = safeParse(req.returnComments);
    const isRejected = req.status === 'rejected';
    const isReturned = req.status === 'returned';
    const hasBeenReturned = !!(req.returnedAt || retData?.date || (typeof req.returnComments === 'string' && req.returnComments.length > 5));

    let steps = [
        { label: 'Request Created', name: creatorName, date: fmtDate(req.createdAt), done: true, active: false, color: '#10b981' },
    ];

    if (hasBeenReturned) {
        steps.push({
            label: 'Returned for Correction',
            name: retData?.approverName || 'Manager',
            date: fmtDate(req.returnedAt || retData?.date),
            reason: retData?.reason || (typeof req.returnComments === 'string' && !req.returnComments.includes('{') ? req.returnComments : 'Please update the details as requested'),
            done: true,
            active: false,
            color: '#f59e0b'
        });
    }

    // Determine if CEO approval is required for this advance request
    const moduleSetting = (approvalSettings || []).find(s => String(s.module || '').toLowerCase() === 'advance');
    const computeAmountForReq = () => {
        try {
            const baseLines = parsePurposeLines(req.purposeLines);
            const topUp = Array.isArray(req.topUpEntries) ? [...req.topUpEntries].reverse().find(e => e && e.status && e.status !== 'approved' && e.status !== 'rejected') : null;
            if (topUp && typeof topUp.amount !== 'undefined') return Number(topUp.amount) || 0;
            const sum = baseLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0);
            return sum || Number(req.totalAmount) || 0;
        } catch (e) { return Number(req.totalAmount) || 0; }
    };
    const amountForDecision = computeAmountForReq();
    const compareByOp = (op, a, b) => {
        const A = Number(a || 0);
        const B = Number(b || 0);
        switch (op) {
            case 'gt': return A > B;
            case 'gte': return A >= B;
            case 'eq': return A === B;
            case 'lte': return A <= B;
            case 'lt': return A < B;
            default: return A >= B;
        }
    };
    const shouldRequireCeo = moduleSetting ? (Boolean(moduleSetting.ceoApprovalEnabled) && compareByOp(moduleSetting.ceoComparison || 'gte', amountForDecision, moduleSetting.ceoAmountThreshold || 0)) : true;

    const workflowSteps = [
        { id: 'pending_manager', label: 'Dept Manager Approval', name: req.managerApproval?.approverName, date: fmtDate(req.managerApproval?.date), done: !!req.managerApproval, active: req.status === 'pending_manager', color: req.managerApproval ? '#10b981' : '#f59e0b' },
        ...(shouldRequireCeo ? [{ id: 'pending_ceo', label: 'CEO Approval', name: req.ceoApproval?.approverName, date: fmtDate(req.ceoApproval?.date), done: !!req.ceoApproval, active: req.status === 'pending_ceo', color: req.ceoApproval ? '#10b981' : '#f59e0b' }] : []),
        { id: 'pending_payment', label: 'Payment Clearance', name: req.paymentCleared?.approverName, date: fmtDate(req.paymentCleared?.date), done: req.status === 'approved', active: req.status === 'pending_payment', color: req.status === 'approved' ? '#10b981' : '#6366f1' },
    ];

    steps = [...steps, ...workflowSteps];

    if (isRejected) {
        const activeIdx = steps.findIndex(s => !s.done);
        if (activeIdx !== -1) {
            steps[activeIdx] = {
                label: 'Request Rejected',
                name: rejData?.approverName || (typeof req.approvalComments === 'string' ? req.approvalComments.split(' by ')[1] : 'Decision Maker'),
                date: fmtDate(req.rejectedAt || rejData?.date),
                reason: rejData?.reason || (typeof req.approvalComments === 'string' && !req.approvalComments.includes('{') ? req.approvalComments : 'No reason provided'),
                done: false,
                active: false,
                isError: true,
                color: '#ef4444'
            };
            steps = steps.slice(0, activeIdx + 1);
        }
    }

    if (req.status === 'returned') {
        const activeIdx = steps.findIndex(s => s.label === 'Returned for Correction');
        if (activeIdx !== -1) {
            steps[activeIdx].isError = true;
            steps[activeIdx].done = false;
            steps = steps.slice(0, activeIdx + 1);
        }
    }

    const isCancelled = req.status === 'cancelled';

    if (isCancelled) {
        const activeIdx = steps.findIndex(s => !s.done);
        const cancelStep = {
            label: 'Request Cancelled',
            name: creatorName,
            date: fmtDate(req.cancelledAt),
            reason: req.cancelReason || 'No reason provided',
            done: false,
            active: false,
            isError: true,
            color: '#ef4444'
        };
        if (activeIdx !== -1) {
            steps[activeIdx] = cancelStep;
            steps = steps.slice(0, activeIdx + 1);
        } else {
            steps.push(cancelStep);
        }
    }


    const flowSteps = steps;

    const actions = (
        <Stack direction="row" spacing={0.8} justifyContent={{ xs: 'flex-end', md: 'flex-start' }}>
            <Tooltip title="View">
                <IconButton size="small" onClick={() => handleView(req)} sx={{ color: '#1d4ed8', '&:hover': { color: '#083dcf' } }}>
                    <EyeIcon sx={{ fontSize: 18 }} />
                </IconButton>
            </Tooltip>

            <Tooltip title="Flow">
                <IconButton size="small" onClick={() => setOpen((prev) => !prev)} sx={{ display: { xs: 'none', md: 'inline-flex' }, color: open ? '#6366f1' : '#64748b', '&:hover': { color: '#4338ca' } }}>
                    <FlowIcon sx={{ fontSize: 18 }} />
                </IconButton>
            </Tooltip>

            {user?.id === req.userId && !['approved', 'rejected'].includes(req.status) && (
                <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => handleEdit(req)} sx={{ color: '#f59e0b', '&:hover': { color: '#ffa200' } }}>
                        <EditIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Tooltip>
            )}

            {req.status === 'approved' && (
                <Tooltip title="Share Details">
                    <IconButton size="small" onClick={(e) => handleShareTicket(e, req)} sx={{ color: '#0ea5e9', '&:hover': { color: '#0284c7' } }}>
                        <ShareIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Tooltip>
            )}

            {user?.id === req.userId && !['APPROVED', 'REJECTED', 'CANCELLED'].includes(String(req.status).toUpperCase()) && (
                <Tooltip title="Cancel Request">
                    <IconButton size="small" onClick={() => handleCancelReq(req)} sx={{ color: '#f59e0b', '&:hover': { color: '#ffa200' } }}>
                        <CancelIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Tooltip>
            )}

            {user?.role === 'CEO' && (
                <Tooltip title="Delete">
                    <IconButton size="small" onClick={() => handleAskDelete(req)} sx={{ color: '#ef4444', '&:hover': { color: '#f52525' } }}>
                        <DeleteIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Tooltip>
            )}
        </Stack>
    );

    return (
        <React.Fragment>
            <TableRow hover sx={{ '& > *': { borderBottom: 'unset' } }}>
                <TableCell sx={{ fontSize: 13 }}>{index + 1}</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#1d4ed8', fontSize: 13 }}>{trNumber}</TableCell>
                <TableCell sx={{
                    display: isIphoneCompact ? 'none' : 'table-cell',
                    maxWidth: { xs: 120, md: 220 }, fontSize: 13
                }}>
                    <Typography noWrap sx={{ fontSize: 13 }}>{req.tripPurpose || '-'}</Typography>
                </TableCell>

                {/* Location — main column: always visible at 900px+ */}
                <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontSize: 13 }}>{req.location || '-'}</TableCell>
                {/* Trip Dates — hidden at mid-range, shown at 1900px+ */}
                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontSize: 13, whiteSpace: 'nowrap' }}>{formatDate(req.startDate) || '-'} - {formatDate(req.endDate) || '-'}</TableCell>
                {/* Purpose Heads — hidden at mid-range, shown at 1900px+ */}
                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, maxWidth: 220, fontSize: 13 }}>
                    <Typography noWrap sx={{ fontSize: 13 }}>{getPurposeHeads(req)}</Typography>
                </TableCell>
                {/* Amount — main column: always visible at 900px+ */}
                <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, fontSize: 13 }}>
                    {(() => {
                        const history = safeParse(req.paymentHistory) || [];
                        // Total Advance = sum of all actual payment amounts from paymentHistory
                        // (base payment + supplementary payments + extend trip payments)
                        // If nothing paid yet → use initial requested amount
                        const totalAdvance = history.length > 0
                            ? history.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0)
                            : (parseFloat(req.totalAmount) || 0);

                        return (
                            <Box sx={{ textAlign: 'left' }}>
                                <Typography sx={{ fontSize: 14, fontWeight: 800, color: '#1d4ed8' }}>
                                    {formatCurrency(totalAdvance)}
                                </Typography>
                            </Box>
                        );
                    })()}
                </TableCell>

                <TableCell>
                    <Chip
                        size="small"
                        label={formatStatusLabel(req.status)}
                        sx={{ ...getStatusChipSx(req.status), fontWeight: 700, fontSize: 12, height: 24, '& .MuiChip-label': { px: 1 } }}
                    />
                </TableCell>

                {/* Created By — main column: always visible at 900px+ */}
                <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontSize: 13 }}>
                    {req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'N/A'}
                </TableCell>
                {/* Actions — hidden at mid-range, shown at 1900px+ */}
                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' } }}>
                    {actions}
                </TableCell>

                {/* Toggle button: visible on mobile AND mid-range (900–1899px) */}
                <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'table-cell', md: 'none' }, width: 40 }}>
                    <IconButton size="small" onClick={() => setOpen(!open)}>
                        {open ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                    </IconButton>
                </TableCell>
            </TableRow>

            {/* Expandable Desktop / Mid-range Approval Flow Row */}
            <TableRow sx={{ display: isMidRange ? 'table-row' : { xs: 'none', md: 'table-row' } }}>
                <TableCell style={{ paddingBottom: 0, paddingTop: 0, borderBottom: open ? '1px solid #e2e8f0' : 'none' }} colSpan={11}>
                    <Collapse in={open} timeout="auto" unmountOnExit>
                        <Box sx={{ m: 1.5, p: 2, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                            {isIphoneCompact && (
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Purpose</Typography>
                                    <Typography sx={{ fontSize: 13, fontWeight: 600, maxWidth: '60%', textAlign: 'right' }}>
                                        {req.tripPurpose || '-'}
                                    </Typography>
                                </Box>
                            )}

                            {/* Mid-range only: show hidden column details (Trip Dates, Purpose Heads, Actions) */}
                            {isMidRange && (
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 3, mb: 2, pb: 2, borderBottom: '1px solid #e2e8f0' }}>
                                    <Box>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', mb: 0.3 }}>Trip Dates</Typography>
                                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDate(req.startDate) || '-'} – {formatDate(req.endDate) || '-'}</Typography>
                                    </Box>
                                    <Box sx={{ flex: 1, minWidth: 160 }}>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', mb: 0.3 }}>Purpose Heads</Typography>
                                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{getPurposeHeads(req)}</Typography>
                                    </Box>
                                    <Box sx={{ ml: 'auto' }}>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', mb: 0.3 }}>Actions</Typography>
                                        {actions}
                                    </Box>
                                </Box>
                            )}

                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                                <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#334155' }}>Approval Flow</Typography>
                                {(isRejected || isReturned || isCancelled) && (
                                    <Chip
                                        size="small"
                                        label={isRejected ? 'Rejected' : isReturned ? 'Returned' : 'Cancelled'}
                                        sx={{
                                            bgcolor: isRejected ? '#fee2e2' : isReturned ? '#fffbeb' : '#fef2f2',
                                            color: isRejected ? '#b91c1c' : isReturned ? '#b45309' : '#dc2626',
                                            fontWeight: 700
                                        }}
                                    />
                                )}
                            </Box>

                            <Stepper orientation="horizontal" alternativeLabel sx={{ '& .MuiStepLabel-label': { fontSize: 11, fontWeight: 700 } }}>
                                {flowSteps.map((step, stepIndex) => (
                                    <Step key={`${step.label}-${stepIndex}`} active={step.active} completed={step.done} error={step.isError}>
                                        <StepLabel
                                            error={step.isError}
                                            StepIconProps={{ sx: { color: `${step.color} !important` } }}
                                        >
                                            {step.label}
                                            {step.name && (
                                                <Typography sx={{ fontSize: 10, color: '#64748b', mt: 0.4 }}>{step.name}</Typography>
                                            )}
                                            {step.date && (
                                                <Typography sx={{ fontSize: 10, color: '#94a3b8' }}>{step.date}</Typography>
                                            )}
                                        </StepLabel>
                                    </Step>
                                ))}
                            </Stepper>

                            {/* {(isRejected || isReturned || isCancelled) && (req.approvalComments || req.returnComments || req.cancelReason) && (
                                <Alert sx={{ mt: 2 }} severity={isRejected ? 'error' : isCancelled ? 'error' : 'warning'}>
                                    {isRejected
                                        ? (rejData?.reason || (typeof req.approvalComments === 'string' && !req.approvalComments.includes('{') ? req.approvalComments : 'No reason provided'))
                                        : isCancelled
                                            ? req.cancelReason
                                            : (retData?.reason || (typeof req.returnComments === 'string' && !req.returnComments.includes('{') ? req.returnComments : 'Please update the details as requested'))
                                    }
                                </Alert>
                            )} */}
                        </Box>
                    </Collapse>
                </TableCell>
            </TableRow>

            {/* Expandable Mobile Content */}
            <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                <TableCell style={{ paddingBottom: 0, paddingTop: 0, borderBottom: open ? '1px solid #e2e8f0' : 'none' }} colSpan={11}>
                    <Collapse in={open} timeout="auto" unmountOnExit>
                        <Box sx={{ margin: 1, py: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography sx={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>CUMULATIVE ADVANCE</Typography>
                                <Typography sx={{ fontSize: 16, fontWeight: 800, color: '#1d4ed8' }}>
                                    {(() => {
                                        const history = safeParse(req.paymentHistory) || [];
                                        const historyTotal = history.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0);
                                        return formatCurrency(historyTotal + (parseFloat(req.totalAmount) || 0));
                                    })()}
                                </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Created By</Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'N/A'}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Location</Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{req.location || '-'}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Dates</Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDate(req.startDate || '-')} - {formatDate(req.endDate || '-')}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Heads</Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600, maxWidth: '60%', textAlign: 'right' }}>{getPurposeHeads(req)}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Amount</Typography>
                                <Box sx={{ textAlign: 'right' }}>
                                    {(() => {
                                        const originalTotal = parsePurposeLines(req.purposeLines).reduce((sum, l) => sum + (parseFloat(l.originalAmount !== undefined ? l.originalAmount : l.amount) || 0), 0);
                                        const currentTotal = parseFloat(req.totalAmount) || 0;
                                        const hasChanged = originalTotal > 0 && Math.abs(originalTotal - currentTotal) > 0.01;
                                        return (
                                            <>
                                                {hasChanged && (
                                                    <Typography sx={{ fontSize: 11, color: '#94a3b8', textDecoration: 'line-through', fontWeight: 600, mb: -0.5 }}>
                                                        {formatCurrency(originalTotal)}
                                                    </Typography>
                                                )}
                                                <Typography sx={{ fontSize: 14, fontWeight: 800, color: hasChanged ? '#10b981' : '#1d4ed8' }}>{formatCurrency(req.totalAmount)}</Typography>
                                            </>
                                        );
                                    })()}
                                </Box>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Actions</Typography>
                                {actions}
                            </Box>
                            {/* Mobile Approval Flow */}
                            <Box sx={{ mt: 2 }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase', display: 'block', mb: 1 }}>Approval Flow</Typography>
                                <Stepper orientation="vertical" sx={{ '& .MuiStepLabel-label': { fontSize: 11, fontWeight: 700 } }}>
                                    {flowSteps.map((step, stepIndex) => (
                                        <Step key={`mob-flow-${step.label}-${stepIndex}`} active={step.active} completed={step.done}>
                                            <StepLabel>
                                                {step.label}
                                                {step.name && <Typography sx={{ fontSize: 10, color: '#64748b' }}>{step.name}</Typography>}
                                                {step.date && <Typography sx={{ fontSize: 10, color: '#94a3b8' }}>{step.date}</Typography>}
                                            </StepLabel>
                                        </Step>
                                    ))}
                                </Stepper>
                                {isRejected && (rejData?.reason || req.approvalComments) && (
                                    <Alert sx={{ mt: 1 }} severity="error">{rejData?.reason || req.approvalComments}</Alert>
                                )}
                                {isReturned && (retData?.reason || req.returnComments) && (
                                    <Alert sx={{ mt: 1 }} severity="warning">{retData?.reason || req.returnComments}</Alert>
                                )}
                                {isCancelled && req.cancelReason && (
                                    <Alert sx={{ mt: 1 }} severity="error">{req.cancelReason}</Alert>
                                )}
                            </Box>
                        </Box>
                    </Collapse>
                </TableCell>
            </TableRow>
        </React.Fragment>
    );
};

const AdvanceReqDetail = () => {
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const isMidRange = useMediaQuery('(min-width: 900px) and (max-width: 1899px)');

    const [activeTab, setActiveTab] = useState('all');
    const [search, setSearch] = useState('');
    const [userFilter, setUserFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [fromDate, setFromDate] = useState(null);
    const [toDate, setToDate] = useState(null);
    const [anchorElDate, setAnchorElDate] = useState(null);
    const [users, setUsers] = useState([]);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isCanceling, setIsCanceling] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [reason, setReason] = useState('');
    const [reasonModal, setReasonModal] = useState({ open: false, type: '', id: null });

    const [cancelReason, setCancelReason] = useState('');

    // Analytics State
    const [analyticsData, setAnalyticsData] = useState(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(false);
    const [pieUserFilter, setPieUserFilter] = useState('all');
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    const selectedDateRange = useMemo(() => ({
        startDate: fromDate || new Date(),
        endDate: toDate || fromDate || new Date(),
        key: 'selection'
    }), [fromDate, toDate]);

    const trendChartData = useMemo(() => {
        if (!analyticsData?.monthlyUserTrend) return [];

        const currentYear = new Date().getFullYear();
        const months = [];
        for (let i = 0; i < 12; i++) {
            const period = `${currentYear}-${String(i + 1).padStart(2, '0')}`;
            const row = { period };

            // If we have data for this period, add it
            if (analyticsData.monthlyUserTrend[period]) {
                Object.entries(analyticsData.monthlyUserTrend[period]).forEach(([user, stats]) => {
                    row[user] = stats.amount;
                    row[`${user}_count`] = stats.count;
                });
            }
            months.push(row);
        }
        return months;
    }, [analyticsData]);

    // Helper function (define outside your component or at the top)
    const formatDate = (date) => {
        if (!date) return '—';
        const d = new Date(date);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
    };

    const uniqueUsers = useMemo(() => {
        if (!analyticsData?.monthlyUserTrend) return [];
        const users = new Set();
        Object.values(analyticsData.monthlyUserTrend).forEach(monthData => {
            Object.keys(monthData).forEach(u => users.add(u));
        });
        return Array.from(users).sort();
    }, [analyticsData]);

    const pieChartData = useMemo(() => {
        if (!analyticsData?.categoryDistribution) return [];
        const catMap = {};

        const usersToProcess = pieUserFilter === 'all' ? Object.keys(analyticsData.categoryDistribution) : [pieUserFilter];

        usersToProcess.forEach(userName => {
            const userCats = analyticsData.categoryDistribution[userName] || {};
            Object.entries(userCats).forEach(([cat, amount]) => {
                catMap[cat] = (catMap[cat] || 0) + amount;
            });
        });

        return Object.entries(catMap)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);
    }, [analyticsData, pieUserFilter]);

    const CustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            const total = payload.reduce((sum, entry) => sum + entry.value, 0);
            return (
                <Box sx={{
                    bgcolor: '#fff',
                    p: 2,
                    border: '1px solid #e2e8f0',
                    borderRadius: 3,
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                    minWidth: 160
                }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1e293b', mb: 1.5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {label ? format(new Date(label + "-01"), 'MMM') : ''}
                    </Typography>
                    <Stack spacing={1}>
                        {payload.map((entry, index) => (
                            <Box key={index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 3 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: entry.color }} />
                                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#64748b' }}>{entry.name.split(' ')[0]}</Typography>
                                </Box>
                                <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1e293b' }}>₹{entry.value.toLocaleString()}</Typography>
                            </Box>
                        ))}
                    </Stack>
                    <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Typography sx={{ fontSize: 12, fontWeight: 900, color: '#1d4ed8', letterSpacing: '0.05em' }}>TOTAL</Typography>
                        <Typography sx={{ fontSize: 13, fontWeight: 900, color: '#1d4ed8' }}>₹{total.toLocaleString()}</Typography>
                    </Box>
                </Box>
            );
        }
        return null;
    };

    const PieTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const total = pieChartData.reduce((s, c) => s + c.value, 0);
            const data = payload[0].payload;
            const percent = ((data.value / total) * 100).toFixed(1);
            return (
                <Box sx={{
                    bgcolor: '#fff',
                    p: 2,
                    border: '1px solid #e2e8f0',
                    borderRadius: 3,
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                    minWidth: 150
                }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 800, color: '#1e293b', mb: 0.5 }}>{data.name}</Typography>
                    <Typography sx={{ fontSize: 16, fontWeight: 800, color: payload[0].payload.fill || '#1d4ed8', mb: 0.5 }}>₹{data.value.toLocaleString()}</Typography>
                    <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>{percent}% of total</Typography>
                </Box>
            );
        }
        return null;
    };

    // Payment clearing states
    const [paymentFile, setPaymentFile] = useState(null);
    const [paymentDesc, setPaymentDesc] = useState('');
    const [finalPaidAmount, setFinalPaidAmount] = useState('');

    // Finance Staff Edit states
    const [editingPurposeLines, setEditingPurposeLines] = useState([]);
    const [isEditingLines, setIsEditingLines] = useState(false);
    const [financeUpdateReason, setFinanceUpdateReason] = useState('');

    const isPrivileged = useMemo(() => {
        if (!user) return false;
        const role = (user.role || '').toUpperCase();
        const dept = (user.department || '').toLowerCase();
        const isCEO = role === 'CEO' || role === 'ADMIN';
        const isFinance = dept === 'accounts' || dept === 'finance';
        const isManager = role === 'MANAGER';
        return isCEO || isFinance || isManager;
    }, [user]);

    const [approvalSettings, setApprovalSettings] = useState([]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);

                // 1. Fetch Requests
                let reqResponse;
                if (isPrivileged) {
                    reqResponse = await advanceRequestAPI.getAllRequests();
                } else {
                    reqResponse = await advanceRequestAPI.getMyRequests();
                }

                if (reqResponse?.data?.success) {
                    setRequests(reqResponse.data.data || []);
                }

                // 2. Fetch Users (for dropdown)
                if (isPrivileged) {
                    const userResponse = await userAPI.getUsers();
                    if (userResponse?.data?.success) {
                        const allUsers = Array.isArray(userResponse.data.data.users) ? userResponse.data.data.users : [];
                        const role = (user?.role || '').toUpperCase();
                        const dept = (user?.department || '').toLowerCase();
                        const isFinance = dept === 'accounts' || dept === 'finance';

                        if (role === 'CEO' || role === 'ADMIN' || isFinance) {
                            setUsers(allUsers);
                        } else if (role === 'MANAGER') {
                            const deptUsers = allUsers.filter(u => (u.department || '').toLowerCase() === (user.department || '').toLowerCase());
                            setUsers(deptUsers);
                        }
                    }
                }

                // 3. Fetch Analytics
                fetchAnalytics();

                // 4. Fetch approval flow settings
                try {
                    const settingsRes = await approvalFlowSettingsAPI.getSettings().catch(() => null);
                    if (settingsRes?.data?.success) setApprovalSettings(settingsRes.data.data || []);
                } catch (e) {}
            } catch (error) {
                setSnackbar({
                    open: true,
                    message: error.response?.data?.message || 'Failed to fetch data',
                    severity: 'error',
                });
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [isPrivileged, user]);

    const fetchAnalytics = async () => {
        try {
            setAnalyticsLoading(true);
            const res = await expensesDashboardAPI.getAdvanceAnalytics({
                ...(user?.role === 'ADMIN' || user?.role === 'CEO' ? { adminMode: 'true' } : {}),
                ...(user?.role === 'MANAGER' ? { managerMode: 'true' } : {}),
            });
            if (res.data.success) {
                setAnalyticsData(res.data.data);
            }
        } catch (error) {
            console.error("Failed to fetch advance analytics:", error);
        } finally {
            setAnalyticsLoading(false);
        }
    };

    const tabCounts = useMemo(() => {
        const supersededCodes = new Set(requests.map(r => r.originalRequestCode).filter(Boolean));
        const activeRequests = requests.filter(r => !supersededCodes.has(r.requestCode));

        return {
            all: activeRequests.length,
            pending: activeRequests.filter((r) => String(r.status).includes('pending')).length,
            approved: activeRequests.filter((r) => r.status === 'approved').length,
            rejected: activeRequests.filter((r) => r.status === 'rejected').length,
            returned: activeRequests.filter((r) => r.status === 'returned').length,
            cancelled: activeRequests.filter((r) => r.status === 'cancelled').length,
        };
    }, [requests]);

    const filteredRequests = useMemo(() => {
        return requests.filter((req) => {
            // 1. Tab Filter
            const matchesTab =
                activeTab === 'all' ||
                (activeTab === 'pending' && String(req.status).includes('pending')) ||
                (activeTab === 'approved' && req.status === 'approved') ||
                (activeTab === 'rejected' && req.status === 'rejected') ||
                (activeTab === 'returned' && req.status === 'returned') ||
                (activeTab === 'cancelled' && req.status === 'cancelled');

            // 2. User Filter
            const matchesUser = userFilter === 'all' || Number(req.userId) === Number(userFilter);

            // 3. Category Filter (Purpose)
            const purposeHeads = getPurposeHeads(req).toLowerCase();
            const matchesCategory = categoryFilter === 'all' || purposeHeads.includes(categoryFilter.toLowerCase());

            // 4. Date Range Filter
            let matchesDate = true;
            if (fromDate || toDate) {
                const tripDate = new Date(req.startDate);
                tripDate.setHours(0, 0, 0, 0);

                if (fromDate) {
                    const start = new Date(fromDate);
                    start.setHours(0, 0, 0, 0);
                    if (tripDate < start) matchesDate = false;
                }
                if (toDate) {
                    const end = new Date(toDate);
                    end.setHours(0, 0, 0, 0);
                    if (tripDate > end) matchesDate = false;
                }
            }

            // 5. Search Filter
            const q = String(search || '').toLowerCase();
            const requestCode = String(req.requestCode || req.id || '').toLowerCase();
            const tripPurpose = String(req.tripPurpose || '').toLowerCase();
            const location = String(req.location || '').toLowerCase();
            const requesterName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}`.toLowerCase() : '';

            const matchesSearch = !q ||
                requestCode.includes(q) ||
                tripPurpose.includes(q) ||
                location.includes(q) ||
                requesterName.includes(q);

            // 6. Chain Filter (Hide superseded requests)
            const supersededCodes = new Set(requests.map(r => r.originalRequestCode).filter(Boolean));
            const isSuperseded = supersededCodes.has(req.requestCode);

            return matchesTab && matchesUser && matchesCategory && matchesDate && matchesSearch && !isSuperseded;
        });
    }, [activeTab, requests, search, userFilter, categoryFilter, fromDate, toDate]);

    const handleView = (request) => {
        setSelectedRequest(request);
        setViewOpen(true);
    };

    const handleEdit = (request) => {
        navigate('/advance_request', { state: { requestId: request.id, isEditing: true } });
    };

    const handleAskDelete = (request) => {
        setSelectedRequest(request);
        setDeleteOpen(true);
    };

    const handleCancelReq = (request) => {
        setCancelOpen(true);
        setSelectedRequest(request);
    }

    const [page, setPage] = useState(1);
    const rowsPerPage = 5;

    const fetchRequests = async () => {
        try {
            setLoading(true);
            let reqResponse;
            if (isPrivileged) {
                reqResponse = await advanceRequestAPI.getAllRequests();
            } else {
                reqResponse = await advanceRequestAPI.getMyRequests();
            }
            if (reqResponse?.data?.success) {
                setRequests(reqResponse.data.data || []);
            }
        } catch (error) {
            setSnackbar({ open: true, message: 'Failed to fetch requests', severity: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (id, currentStatus) => {
        try {
            setIsProcessing(true);
            await advanceRequestAPI.approveRequest(id, 'Approved through dashboard');
            setSnackbar({ open: true, message: 'Request approved successfully', severity: 'success' });
            setViewOpen(false);
            fetchRequests();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Approval failed', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    const paginatedRequests = useMemo(() => {
        return filteredRequests.slice((page - 1) * rowsPerPage, page * rowsPerPage);
    }, [filteredRequests, page]);

    const totalPages = Math.ceil(filteredRequests.length / rowsPerPage);

    const handlePageChange = (event, value) => {
        setPage(value);
    };

    const handleActionSubmit = async () => {
        if (!reason) {
            setSnackbar({ open: true, message: 'Please provide a reason', severity: 'warning' });
            return;
        }
        try {
            setIsProcessing(true);
            if (reasonModal.type === 'REJECT') {
                await advanceRequestAPI.rejectRequest(reasonModal.id, reason);
            } else {
                await advanceRequestAPI.returnRequest(reasonModal.id, reason);
            }
            setSnackbar({ open: true, message: `Request ${reasonModal.type === 'REJECT' ? 'rejected' : 'returned'} successfully`, severity: 'success' });
            setReasonModal({ open: false, type: '', id: null });
            setReason('');
            setViewOpen(false);
            fetchRequests();
        } catch (err) {
            setSnackbar({ open: true, message: 'Action failed', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleClearPayment = async () => {
        if (!paymentFile) {
            setSnackbar({ open: true, message: 'Payment screenshot is required', severity: 'error' });
            return;
        }
        try {
            setIsProcessing(true);
            const formData = new FormData();
            formData.append('paymentFile', paymentFile);
            formData.append('description', paymentDesc);

            // Handle dual-update if lines were edited
            // We check if finalPaidAmount was set via Confirm Adjustments Locally or manually
            const adjustedTotal = editingPurposeLines.length > 0 ? editingPurposeLines.reduce((sum, l) => sum + (parseFloat(l.amount) || 0), 0) : 0;
            const isModified = JSON.stringify(editingPurposeLines) !== JSON.stringify(parsePurposeLines(selectedRequest.purposeLines));

            if (isModified && editingPurposeLines.length > 0) {
                formData.append('purposeLines', JSON.stringify(editingPurposeLines));
                formData.append('totalAmount', adjustedTotal);
                formData.append('finalAmount', finalPaidAmount || adjustedTotal);
            } else {
                formData.append('finalAmount', finalPaidAmount || selectedRequest.totalAmount);
            }

            await advanceRequestAPI.clearPayment(selectedRequest.id, formData);
            setSnackbar({ open: true, message: 'Payment cleared and request finalized!', severity: 'success' });
            setViewOpen(false);
            setPaymentFile(null);
            setPaymentDesc('');
            setFinalPaidAmount('');
            setEditingPurposeLines([]);
            setIsEditingLines(false);
            fetchRequests();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Clearing payment failed', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    // --- Share Logic ---
    const [anchorElShare, setAnchorElShare] = useState(null);
    const [shareRequest, setShareRequest] = useState(null);

    const handleShareTicket = (event, req) => {
        setAnchorElShare(event.currentTarget);
        setShareRequest(req);
    };

    const handleShareClose = () => {
        setAnchorElShare(null);
        setShareRequest(null);
    };

    const handleWhatsAppShare = async () => {
        if (!shareRequest) return;

        const paymentData = safeParse(shareRequest.paymentCleared);
        const screenshotPath = paymentData?.screenshot || shareRequest.paymentScreenshot;
        const paymentImgUrl = `${API_BASE}/${screenshotPath}`;
        const purpose = getPurposeHeads(shareRequest);

        // Calculate amounts
        const originalTotal = parsePurposeLines(shareRequest.purposeLines).reduce((sum, l) =>
            sum + (parseFloat(l.originalAmount !== undefined ? l.originalAmount : l.amount) || 0), 0);
        const currentTotal = parseFloat(shareRequest.totalAmount) || 0;
        const paidAmount = parseFloat(paymentData?.finalAmount) || currentTotal;

        let message = `*Advance Request Details (${shareRequest.requestCode || `ADV-${shareRequest.id}`})*\n\n`;
        message += `*Purpose:* ${purpose}\n`;
        message += `*Amount Breakdown:*\n`;
        message += `• *User Requested Amount:* ${formatCurrency(originalTotal)}\n`;

        if (Math.abs(originalTotal - currentTotal) > 0.01) {
            message += `• *Finance Audited Amount:* ${formatCurrency(currentTotal)}\n`;
        }

        message += `• *Payment Final Amount:* ${formatCurrency(paidAmount)}\n\n`;

        if (screenshotPath) {
            message += `*Payment Screenshot:* ${paymentImgUrl}\n`;
        }

        message += `\n_Generated from Inventory Management System_`;

        // 1. Detect if it's a mobile device
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

        // 2. Try Native File Share ONLY on Mobile if image exists
        if (isMobile && navigator.share && screenshotPath) {
            try {
                const response = await fetch(paymentImgUrl);
                const blob = await response.blob();
                const fileName = screenshotPath.split('/').pop() || `Payment-${shareRequest.requestCode}.png`;
                const file = new File([blob], fileName, { type: blob.type });

                if (navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        files: [file],
                        title: `Advance Payment - ${shareRequest.requestCode}`,
                        text: message,
                    });
                    handleShareClose();
                    return;
                }
            } catch (error) {
                console.warn('Native share failed:', error);
            }
        }

        // 3. Fallback for Desktop (WhatsApp Web)
        const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
        window.open(waUrl, '_blank');
        handleShareClose();
    };

    const handleEmailShare = () => {
        if (!shareRequest) return;

        const paymentData = safeParse(shareRequest.paymentCleared);
        const screenshotPath = paymentData?.screenshot || shareRequest.paymentScreenshot;
        const paymentImgUrl = `${API_BASE}/${screenshotPath}`;
        const purpose = getPurposeHeads(shareRequest);

        const originalTotal = parsePurposeLines(shareRequest.purposeLines).reduce((sum, l) =>
            sum + (parseFloat(l.originalAmount !== undefined ? l.originalAmount : l.amount) || 0), 0);
        const currentTotal = parseFloat(shareRequest.totalAmount) || 0;
        const paidAmount = parseFloat(paymentData?.finalAmount) || currentTotal;

        const subject = `Advance Request Payment Details - ${shareRequest.requestCode || shareRequest.id}`;
        let body = `Hi,\n\nPlease find the advance request payment details below:\n\n`;
        body += `Request Code: ${shareRequest.requestCode || shareRequest.id}\n`;
        body += `Purpose: ${purpose}\n\n`;
        body += `Amount Breakdown:\n`;
        body += `- User Requested Amount: ${formatCurrency(originalTotal)}\n`;
        if (Math.abs(originalTotal - currentTotal) > 0.01) {
            body += `- Finance Audited Amount: ${formatCurrency(currentTotal)}\n`;
        }
        body += `- Payment Final Amount: ${formatCurrency(paidAmount)}\n\n`;

        if (screenshotPath) {
            body += `Payment Screenshot: ${paymentImgUrl}\n\n`;
        }

        body += `Regards.`;

        window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
        handleShareClose();
    };

    const handleUpdateLinesAndApprove = async () => {
        if (!financeUpdateReason) {
            setSnackbar({ open: true, message: 'Please provide a reason for the adjustment', severity: 'warning' });
            return;
        }
        try {
            setIsProcessing(true);
            const totalAmount = editingPurposeLines.reduce((sum, line) => sum + (parseFloat(line.amount) || 0), 0);

            // 1. Update the request with lines and the reason
            await advanceRequestAPI.updateRequest(selectedRequest.id, {
                purposeLines: editingPurposeLines,
                totalAmount,
                financeUpdateReason
            });

            // 2. Then approve IF NOT already at final stage
            if (selectedRequest.status !== 'pending_payment') {
                await advanceRequestAPI.approveRequest(selectedRequest.id, financeUpdateReason);
                setSnackbar({ open: true, message: 'Updated and Approved successfully', severity: 'success' });
            } else {
                setSnackbar({ open: true, message: 'Adjustments saved successfully', severity: 'success' });
            }

            setIsEditingLines(false);
            setFinanceUpdateReason('');
            fetchRequests();
            setViewOpen(false);
        } catch (err) {
            setSnackbar({ open: true, message: 'Failed to update request', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!selectedRequest?.id) return;
        setIsDeleting(true);
        try {
            await advanceRequestAPI.deleteRequest(selectedRequest.id, 'Deleted from list');
            setSnackbar({ open: true, message: 'Deleted successfully', severity: 'success' });
            setDeleteOpen(false);
            fetchRequests();
        } catch (error) {
            setSnackbar({ open: true, message: 'Delete failed', severity: 'error' });
        } finally {
            setIsDeleting(false);
        }
    };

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
            await advanceRequestAPI.cancelRequest(selectedRequest.id, cancelReason.trim());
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

    const handleDownloadPDF = () => {
        if (!selectedRequest) return;

        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 40;
        const contentW = pageW - margin * 2;
        let y = 75;

        const purposeLines = parsePurposeLines(selectedRequest.purposeLines);
        const requestCode = selectedRequest.requestCode || `ADV-${selectedRequest.id || ''}`;

        doc.setFillColor(29, 78, 216);
        doc.rect(0, 0, pageW, 58, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.text('Advance Request Details', margin, 28);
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
            ['Location', selectedRequest.location || '-'],
            ['Trip Dates', selectedRequest.isExtension
                ? `${selectedRequest.originalStartDate} to ${selectedRequest.originalEndDate} (Extended to: ${selectedRequest.endDate})`
                : `${selectedRequest.startDate || '-'} to ${selectedRequest.endDate || '-'}`
            ],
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
        doc.text('Purpose Lines', margin, y);
        y += 16;

        purposeLines.forEach((line, idx) => {
            if (y > pageH - 100) {
                doc.addPage();
                y = 40;
            }

            const purposeLabel = (line.purpose === 'Others' || line.purpose === 'General Advance') && line.othersDescription
                ? (line.purpose === 'General Advance' ? line.othersDescription : `Others (${line.othersDescription})`)
                : (line.purpose || '-');

            doc.setDrawColor(203, 213, 225);
            doc.roundedRect(margin, y - 12, contentW, 44, 3, 3, 'S');

            doc.setTextColor(29, 78, 216);
            doc.setFont('helvetica', 'bold');
            doc.text(`${idx + 1}. ${purposeLabel}`, margin + 10, y + 4);

            doc.setTextColor(15, 23, 42);
            doc.setFont('helvetica', 'normal');
            doc.text(`Amount: ${formatCurrency(line.amount)}`, margin + 10, y + 20);
            y += 52;
        });

        const pageCount = doc.internal.getNumberOfPages();
        for (let p = 1; p <= pageCount; p++) {
            doc.setPage(p);
            doc.setFontSize(8);
            doc.setTextColor(148, 163, 184);
            doc.text(`Page ${p} of ${pageCount}`, pageW / 2, pageH - 20, { align: 'center' });
        }

        doc.save(`AdvanceRequest_${requestCode}.pdf`);
    };

    return (
        <>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pb: 4, pt: 2, px: 2 }}>
                <Box sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                }}>
                    <Box sx={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 2,
                        justifyContent: 'space-between'
                    }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Box
                                component="img"
                                src={`${process.env.PUBLIC_URL}/assets/PurchaseRequest.svg`}
                                sx={{
                                    width: { xs: 60, md: 100 },
                                    height: { xs: 60, md: 100 },
                                    objectFit: 'contain',
                                }}
                            />
                            <Typography variant="h4" sx={{ fontWeight: 700, color: '#1a335e', lineHeight: 1.2, fontSize: { xs: '1.5rem', md: '2.125rem' } }}>
                                Advance Requests
                            </Typography>
                        </Box>

                        <Box sx={{ display: { xs: 'none', md: 'block' } }}>
                            <Button
                                variant="contained"
                                startIcon={<AddIcon />}
                                onClick={() => navigate('/advance_request')}
                                disableElevation
                                sx={{
                                    borderRadius: 2,
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    fontSize: 14,
                                    px: 3,
                                    py: 1.2,
                                    backgroundColor: '#1d4ed8',
                                    '&:hover': { backgroundColor: '#1e40af' },
                                }}
                            >
                                New Request
                            </Button>
                        </Box>
                    </Box>

                    <Box sx={{
                        display: 'flex',
                        flexDirection: { xs: 'column', md: 'row' },
                        alignItems: { xs: 'stretch', md: 'center' },
                        justifyContent: 'space-between',
                        gap: 2
                    }}>
                        <Typography variant="body1" sx={{ color: '#5A6A85', fontWeight: 400, fontSize: { xs: '0.875rem', md: '1rem' } }}>
                            Manage and monitor all your pre-trip advance requests in one place
                        </Typography>

                        <Box sx={{ display: { xs: 'block', md: 'none' } }}>
                            <Button
                                variant="contained"
                                fullWidth
                                startIcon={<AddIcon />}
                                onClick={() => navigate('/advance_request')}
                                disableElevation
                                sx={{
                                    borderRadius: 2,
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    fontSize: 14,
                                    py: 1.2,
                                    backgroundColor: '#1d4ed8',
                                    '&:hover': { backgroundColor: '#1e40af' },
                                }}
                            >
                                New Request
                            </Button>
                        </Box>
                    </Box>
                </Box>

                <Box sx={{ borderBottom: '1px solid #e2e8f0', pb: isUltraCompact ? 1 : 2, overflowX: 'auto' }}>
                    <Stack direction="row" spacing={isUltraCompact ? 0 : 1.5} sx={{ flexWrap: isUltraCompact ? 'wrap' : 'nowrap', gap: isUltraCompact ? 0.5 : 0, justifyContent: isUltraCompact ? 'center' : 'flex-start', }}>
                        {TABS.map((tab) => (
                            <Button
                                key={tab.key}
                                onClick={() => {
                                    setActiveTab(tab.key);
                                    setSearch('');
                                }}
                                sx={{
                                    textTransform: 'none',
                                    fontWeight: activeTab === tab.key ? 700 : 500,
                                    fontSize: isUltraCompact ? 11 : 14,
                                    color: activeTab === tab.key ? '#1d4ed8' : '#6b7280',
                                    borderBottom: activeTab === tab.key ? '2px solid #1d4ed8' : 'none',
                                    pb: 1,
                                    px: isUltraCompact ? 1 : 1.5,

                                    mb: -1.5,
                                    minWidth: 'unset',
                                    '&:hover': { color: '#1d4ed8' },
                                }}
                            >
                                {tab.label} ({tabCounts[tab.key]})
                            </Button>
                        ))}
                    </Stack>
                </Box>

                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={2.5}>
                        <TextField
                            fullWidth
                            placeholder="Search by request code, purpose, or location..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            size="small"
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon sx={{ color: '#9ca3af', fontSize: 18 }} />
                                    </InputAdornment>
                                ),
                            }}
                            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        />
                    </Grid>

                    {isPrivileged && (
                        <Grid item xs={6} md={2}>
                            <FormControl size="small" fullWidth>
                                <InputLabel>Filter by User</InputLabel>
                                <Select
                                    value={userFilter}
                                    label="Filter by User"
                                    onChange={(e) => setUserFilter(e.target.value)}
                                    sx={{ borderRadius: 2 }}
                                >
                                    <MenuItem value="all">All Users</MenuItem>
                                    {Array.isArray(users) && users.map((u) => (
                                        <MenuItem key={u.id} value={u.id}>
                                            {u.firstName} {u.lastName}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                    )}

                    <Grid item xs={6} md={2.2}>
                        <FormControl size="small" fullWidth>
                            <InputLabel>Filter by Type</InputLabel>
                            <Select
                                value={categoryFilter}
                                label="Filter by Type"
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                sx={{ borderRadius: 2 }}
                            >
                                <MenuItem value="all">All Types</MenuItem>
                                <MenuItem value="Traveling">Traveling</MenuItem>
                                <MenuItem value="Living expenses">Living expenses</MenuItem>
                                <MenuItem value="Local Travel">Local Travel</MenuItem>
                                <MenuItem value="Misc">Misc</MenuItem>
                                <MenuItem value="Others">Others</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>

                    <Grid item xs={12} md={5.3}>
                        <Box
                            onClick={(e) => setAnchorElDate(e.currentTarget)}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                p: '8.5px 14px',
                                border: '1px solid #e2e8f0',
                                borderRadius: 2,
                                cursor: 'pointer',
                                bgcolor: '#fff',
                                '&:hover': { borderColor: '#1d4ed8' },
                                minHeight: 40
                            }}
                        >
                            <CalendarIcon sx={{ color: '#0085db', fontSize: 20 }} />
                            <Box sx={{ flex: 1 }}>
                                <Typography variant="caption" sx={{ display: 'block', color: '#64748b', fontSize: 10, fontWeight: 700, mt: -0.5 }}>
                                    TRIP PERIOD
                                </Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600, color: (fromDate || toDate) ? '#1e293b' : '#94a3b8' }}>
                                    {fromDate && toDate
                                        ? `${format(fromDate, 'MM/dd/yyyy')} — ${format(toDate, 'MM/dd/yyyy')}`
                                        : fromDate
                                            ? `${format(fromDate, 'MM/dd/yyyy')} — ...`
                                            : 'Select Trip Date Range'}
                                </Typography>
                            </Box>
                            {(fromDate || toDate) && (
                                <IconButton
                                    size="small"
                                    onClick={(e) => { e.stopPropagation(); setFromDate(null); setToDate(null); }}
                                    sx={{ p: 0.5 }}
                                >
                                    <CloseIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                            )}
                        </Box>

                        <Popover
                            open={Boolean(anchorElDate)}
                            anchorEl={anchorElDate}
                            onClose={() => setAnchorElDate(null)}
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                            transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                            PaperProps={{ sx: { borderRadius: 3, mt: 1, boxShadow: '0 10px 40px rgba(0,0,0,0.1)', overflow: 'hidden' } }}
                        >
                            <Box sx={{ p: 1 }}>
                                <DateRange
                                    onChange={(ranges) => {
                                        const selection = ranges.selection;
                                        setFromDate(selection.startDate || null);
                                        setToDate(selection.endDate || null);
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
                                            setFromDate(null);
                                            setToDate(null);
                                        }}
                                    >
                                        Reset
                                    </Button>
                                    <Button
                                        variant="contained"
                                        size="small"
                                        onClick={() => setAnchorElDate(null)}
                                    >
                                        Done
                                    </Button>
                                </Stack>
                            </Box>
                        </Popover>
                    </Grid>
                </Grid>

                <Box sx={{ borderRadius: 2, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                    <TableContainer>
                        <Table>
                            <TableHead>
                                <TableRow sx={{ backgroundColor: '#0085db' }}>
                                    <TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>S.No</TableCell>
                                    <TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>Adv.No</TableCell>
                                    <TableCell sx={{
                                        display: isIphoneCompact ? 'none' : 'table-cell',
                                        fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase'
                                    }}>
                                        Purpose
                                    </TableCell>                                    {/* Location — main col at mid-range */}
                                    <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>Location</TableCell>
                                    {/* Trip Dates — hidden at mid-range */}
                                    <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>Trip Dates</TableCell>
                                    {/* Purpose Heads — hidden at mid-range */}
                                    <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>Purpose Heads</TableCell>
                                    {/* Amount — main col at mid-range */}
                                    <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>Amount</TableCell>
                                    <TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>Status</TableCell>
                                    {/* Created By — main col at mid-range */}
                                    <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>Created By</TableCell>
                                    {/* Actions — hidden at mid-range */}
                                    <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12, textTransform: 'uppercase' }}>Actions</TableCell>
                                    {/* Expand toggle — visible at mobile AND mid-range */}
                                    <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'table-cell', md: 'none' } }} />
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell colSpan={11} align="center" sx={{ py: 6 }}>
                                            <CircularProgress size={40} />
                                        </TableCell>
                                    </TableRow>
                                ) : filteredRequests.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={11} align="center" sx={{ py: 8 }}>
                                            <Box sx={{ color: '#94a3b8' }}>
                                                <ReceiptLongIcon sx={{ fontSize: 48, mb: 1, opacity: 0.5 }} />
                                                <Typography variant="body1" sx={{ fontWeight: 600 }}>No requests found</Typography>
                                                <Typography variant="body2">Try adjusting your filters or create a new request</Typography>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    paginatedRequests.map((req, idx) => (
                                        <Row
                                            key={req.id}
                                            req={req}
                                            index={idx}
                                            user={user}
                                            handleView={handleView}
                                            handleEdit={handleEdit}
                                            handleAskDelete={handleAskDelete}
                                            handleCancelReq={handleCancelReq}
                                            handleShareTicket={handleShareTicket}
                                            approvalSettings={approvalSettings}
                                        />
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    {/* Custom Pagination Footer */}
                    {!loading && filteredRequests.length > 0 && (
                        <Box sx={{
                            px: isUltraCompact ? 1.5 : 3,
                            py: 2,
                            display: 'flex',
                            flexDirection: isUltraCompact ? 'column' : 'row',
                            alignItems: 'center',
                            justifyContent: isUltraCompact ? 'center' : 'space-between',
                            gap: isUltraCompact ? 1.5 : 0,
                            borderTop: '1px solid #e2e8f0',
                            bgcolor: '#fff'
                        }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#0085db' }} />
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    Found {filteredRequests.length} records in this view
                                </Typography>
                            </Box>

                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={handlePageChange}
                                renderItem={(item) => (
                                    <PaginationItem
                                        slots={{ previous: ArrowBackIcon, next: ArrowForwardIcon }}
                                        {...item}
                                        sx={{
                                            '&.Mui-selected': {
                                                bgcolor: '#0085db',
                                                color: '#fff',
                                                fontWeight: 700,
                                                '&:hover': {
                                                    bgcolor: '#0074c2',
                                                }
                                            },
                                            borderRadius: '8px',
                                            fontWeight: 600,
                                            fontSize: 13,
                                            '&:hover': {
                                                bgcolor: '#f1f5f9',
                                            },
                                            border: item.type === 'page' ? 'none' : '1px solid #e2e8f0',
                                            mx: 0.5
                                        }}
                                    />
                                )}
                            />
                        </Box>
                    )}
                </Box>

                {/* --- Analytics Section --- */}
                {analyticsData && (
                    <Grid container spacing={3} sx={{ mt: 1 }}>
                        {/* Left: Monthly Trend */}
                        <Grid item xs={12} lg={7.5}>
                            <Box sx={{
                                p: 3,
                                bgcolor: '#fff',
                                borderRadius: 4,
                                border: '1px solid #e2e8f0',
                                boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                                minHeight: 480
                            }}>
                                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 3 }}>
                                    <Box>
                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>APPROVED ADVANCE TREND</Typography>
                                        <Typography variant="h4" sx={{ fontWeight: 900, color: '#1e293b', mt: 0.5 }}>
                                            ₹{trendChartData.reduce((acc, row) => {
                                                uniqueUsers.forEach(u => acc += (row[u] || 0));
                                                return acc;
                                            }, 0).toLocaleString()}
                                        </Typography>
                                    </Box>
                                    <Box sx={{
                                        px: 2, py: 0.7,
                                        border: '1px solid #e2e8f0',
                                        borderRadius: 2,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1,
                                        bgcolor: '#f8fafc',
                                        cursor: 'pointer'
                                    }}>
                                        <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1e293b' }}>2026</Typography>
                                        <KeyboardArrowDownIcon sx={{ fontSize: 18, color: '#64748b' }} />
                                    </Box>
                                </Box>

                                <Box sx={{ width: '100%', height: 380 }}>
                                    <ResponsiveContainer>
                                        <BarChart data={trendChartData}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="period"
                                                axisLine={false}
                                                tickLine={false}
                                                tickFormatter={(val) => format(new Date(val + "-01"), 'MMM').toUpperCase()}
                                                tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                                                dy={10}
                                            />
                                            <YAxis
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                                                tickFormatter={(val) => `₹${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`}
                                            />
                                            <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: '#f8fafc' }} />
                                            <Legend
                                                verticalAlign="top"
                                                align="right"
                                                iconType="circle"
                                                wrapperStyle={{ paddingTop: 0, paddingBottom: 25, fontSize: 12, fontWeight: 700 }}
                                            />
                                            {uniqueUsers.map((userName, idx) => (
                                                <Bar
                                                    key={userName}
                                                    dataKey={userName}
                                                    name={userName}
                                                    stackId="a"
                                                    fill={CHART_COLORS[idx % CHART_COLORS.length]}
                                                    radius={idx === uniqueUsers.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                                                    barSize={32}
                                                />
                                            ))}
                                        </BarChart>
                                    </ResponsiveContainer>
                                </Box>
                            </Box>
                        </Grid>

                        {/* Right: Category Distribution */}
                        <Grid item xs={12} lg={4.5}>
                            <Box sx={{
                                p: 3,
                                bgcolor: '#fff',
                                borderRadius: 4,
                                border: '1px solid #e2e8f0',
                                boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                                minHeight: 480,
                                display: 'flex',
                                flexDirection: 'column'
                            }}>
                                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1 }}>
                                    <Box>
                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>EXPENSE CATEGORIES</Typography>
                                        <Typography variant="h4" sx={{ fontWeight: 900, color: '#1e293b', mt: 0.5 }}>
                                            ₹{pieChartData.reduce((s, c) => s + c.value, 0).toLocaleString()}
                                        </Typography>
                                    </Box>
                                    <Select
                                        value={pieUserFilter}
                                        onChange={(e) => setPieUserFilter(e.target.value)}
                                        size="small"
                                        variant="outlined"
                                        sx={{
                                            height: 32,
                                            fontSize: 12,
                                            fontWeight: 700,
                                            color: '#1e293b',
                                            bgcolor: '#f8fafc',
                                            '& .MuiOutlinedInput-notchedOutline': { border: '1px solid #e2e8f0' },
                                            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#cbd5e1' },
                                            borderRadius: 2,
                                            minWidth: 100
                                        }}
                                        IconComponent={KeyboardArrowDownIcon}
                                    >
                                        <MenuItem value="all" sx={{ fontSize: 12, fontWeight: 700 }}>All Users</MenuItem>
                                        {uniqueUsers.map(user => (
                                            <MenuItem key={user} value={user} sx={{ fontSize: 12, fontWeight: 700 }}>{user}</MenuItem>
                                        ))}
                                    </Select>
                                </Box>

                                <Box sx={{ flex: 1, position: 'relative', width: '100%', minHeight: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <ResponsiveContainer width="100%" height={220}>
                                        <PieChart>
                                            <Pie
                                                data={pieChartData}
                                                cx="50%"
                                                cy="80%"
                                                innerRadius={80}
                                                outerRadius={110}
                                                paddingAngle={2}
                                                dataKey="value"
                                                stroke="none"
                                                startAngle={180}
                                                endAngle={0}
                                            >
                                                {pieChartData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <RechartsTooltip content={<PieTooltip />} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <Box sx={{ position: 'absolute', bottom: '20%', textAlign: 'center' }}>
                                        <Typography sx={{ fontSize: 28, fontWeight: 900, color: '#1e293b' }}>
                                            ₹{(pieChartData.reduce((s, c) => s + c.value, 0) / 1000).toFixed(1)}k
                                        </Typography>
                                        <Typography sx={{ fontSize: 10, fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>TOTAL</Typography>
                                    </Box>
                                </Box>

                                <Stack spacing={2} sx={{ mt: 1 }}>
                                    {pieChartData.slice(0, 4).map((cat, idx) => {
                                        const total = pieChartData.reduce((s, c) => s + c.value, 0);
                                        const percent = total > 0 ? ((cat.value / total) * 100).toFixed(0) : 0;
                                        const color = CHART_COLORS[idx % CHART_COLORS.length];

                                        return (
                                            <Box key={idx}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
                                                        <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{cat.name}</Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                        <Typography sx={{ fontSize: 13, fontWeight: 800, color: color }}>₹{cat.value.toLocaleString()}</Typography>
                                                        <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', minWidth: 30, textAlign: 'right' }}>{percent}%</Typography>
                                                    </Box>
                                                </Box>
                                                <Box sx={{ width: '100%', height: 5, bgcolor: '#f1f5f9', borderRadius: 3, overflow: 'hidden' }}>
                                                    <Box sx={{ width: `${percent}%`, height: '100%', bgcolor: color }} />
                                                </Box>
                                            </Box>
                                        );
                                    })}
                                </Stack>
                            </Box>
                        </Grid>
                    </Grid>
                )}
            </Box>

            {/* Share Menu */}
            <Menu
                anchorEl={anchorElShare}
                open={Boolean(anchorElShare)}
                onClose={handleShareClose}
            >
                <MenuItem onClick={handleWhatsAppShare}>
                    <WhatsAppIcon sx={{ mr: 1, color: '#25D366' }} /> WhatsApp
                </MenuItem>
                <MenuItem onClick={handleEmailShare}>
                    <EmailIcon sx={{ mr: 1, color: '#EA4335' }} /> Email
                </MenuItem>
            </Menu>

            <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1, borderBottom: '1px solid #e2e8f0' }}>
                    <Box>
                        <Typography sx={{ fontWeight: 700, fontSize: 18, color: '#1a335e' }}>Advance Request Details</Typography>
                        <Typography variant="caption" sx={{ color: '#6b7280', fontWeight: 500 }}>
                            {selectedRequest?.requestCode || (selectedRequest?.id ? `ADV-${selectedRequest.id}` : '-')}
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        {selectedRequest && <Chip label={formatStatusLabel(selectedRequest.status)} sx={{ ...getStatusChipSx(selectedRequest.status), fontWeight: 700, fontSize: 11, height: 24 }} size="small" />}
                        <IconButton onClick={() => setViewOpen(false)} size="small" sx={{ color: '#94a3b8' }}>
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </Box>
                </DialogTitle>

                <DialogContent dividers sx={{ p: 2.5 }}>
                    {selectedRequest && (() => {
                        const selectedPurposeLines = parsePurposeLines(selectedRequest.purposeLines);
                        const financeApproval = safeParse(selectedRequest.financeApproval);
                        const paymentCleared = safeParse(selectedRequest.paymentCleared);

                        const isFinanceManagerStage = selectedRequest.status === 'pending_payment' && (user?.department?.toLowerCase() === 'accounts' || user?.department?.toLowerCase() === 'finance') && user?.role === 'MANAGER';
                        const isCreator = Number(selectedRequest.userId) === Number(user?.id);

                        // The supplementary entry currently awaiting action (not yet approved/rejected)
                        const pendingTopUpEntry = Array.isArray(selectedRequest.topUpEntries)
                            ? [...selectedRequest.topUpEntries].reverse().find(e => e.status && e.status !== 'approved' && e.status !== 'rejected')
                            : null;
                        const activePurposeLines = pendingTopUpEntry ? parsePurposeLines(pendingTopUpEntry.purposeLines) : selectedPurposeLines;
                        const activeAmount = pendingTopUpEntry ? pendingTopUpEntry.amount : selectedRequest.totalAmount;
                        const activeLabel = pendingTopUpEntry
                            ? `Supplementary (${pendingTopUpEntry.type === 'extend' ? 'Trip Extension' : 'Same Trip'}) — ${formatCurrency(pendingTopUpEntry.amount)}`
                            : `Current Request: ${selectedRequest.requestCode}`;

                        // True cumulative total = base originally-approved amount + all supplementary amounts (finalAmount if cleared, else requested amount)
                        const baseApprovedAmount = (() => {
                            const history = safeParse(selectedRequest.paymentHistory) || [];
                            if (history.length > 0) return history.reduce((s, h) => s + (parseFloat(h.amount) || 0), 0);
                            // No history yet: base amount is whatever the first (non-topup) purposeLines totalled,
                            // OR if base itself is already cleared use paymentCleared.finalAmount when there are no topUpEntries pending after it
                            if (!Array.isArray(selectedRequest.topUpEntries) || selectedRequest.topUpEntries.length === 0) {
                                return parseFloat(selectedRequest.totalAmount) || 0;
                            }
                            // base was requested at whatever selectedRequest.purposeLines originally summed to
                            return parsePurposeLines(selectedRequest.purposeLines).reduce((s, l) => s + (parseFloat(l.originalAmount !== undefined ? l.originalAmount : l.amount) || 0), 0);
                        })();
                        const supplementaryTotal = Array.isArray(selectedRequest.topUpEntries)
                            ? selectedRequest.topUpEntries.reduce((s, e) => s + (parseFloat(e.finalAmount !== undefined ? e.finalAmount : e.amount) || 0), 0)
                            : 0;
                        const grandTotal = baseApprovedAmount + supplementaryTotal;

                        return (
                            <Stack spacing={2.5}>
                                {/* Trip Details Card */}
                                <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 3, overflow: 'hidden', bgcolor: '#f8fafc' }}>
                                    <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>Trip Information</Typography>
                                    </Box>
                                    <Box sx={{ p: 2.5 }}>
                                        <Grid container spacing={3}>
                                            <Grid item xs={12} md={8}>
                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', mb: 0.5, display: 'block' }}>Trip Purpose</Typography>
                                                <Typography sx={{ fontWeight: 600, fontSize: 14, color: '#0f172a' }}>{selectedRequest.tripPurpose || '-'}</Typography>
                                            </Grid>
                                            <Grid item xs={6} md={4}>
                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', mb: 0.5, display: 'block' }}>Location</Typography>
                                                <Typography sx={{ fontWeight: 600, fontSize: 14, color: '#0f172a' }}>{selectedRequest.location || '-'}</Typography>
                                            </Grid>
                                            <Grid item xs={6} md={4}>
                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', mb: 0.5, display: 'block' }}>Dates</Typography>
                                                {selectedRequest.isExtension ? (
                                                    <Box>
                                                        <Typography sx={{ fontWeight: 600, fontSize: 12, color: '#94a3b8', textDecoration: 'line-through' }}>
                                                            {formatDate(selectedRequest.originalStartDate)} to {formatDate(selectedRequest.originalEndDate)}
                                                        </Typography>
                                                        <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#10b981', mt: -0.5 }}>
                                                            Extended to: {formatDate(selectedRequest.endDate)}
                                                        </Typography>
                                                    </Box>
                                                ) : (
                                                    <Typography sx={{ fontWeight: 600, fontSize: 14, color: '#0f172a' }}>{formatDate(selectedRequest.startDate)} to {formatDate(selectedRequest.endDate)}</Typography>
                                                )}
                                            </Grid>
                                            <Grid item xs={6} md={4}>
                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', mb: 0.5, display: 'block' }}>Total Advance</Typography>
                                                {(() => {
                                                    // Total Advance = sum of all actual payment amounts from paymentHistory
                                                    // (base payment + supplementary payments + extend trip payments)
                                                    // If nothing paid yet → use initial requested amount from purposeLines
                                                    const historyPayments = safeParse(selectedRequest.paymentHistory) || [];
                                                    const totalAdvance = historyPayments.length > 0
                                                        ? historyPayments.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0)
                                                        : parsePurposeLines(selectedRequest.purposeLines).reduce(
                                                            (sum, l) => sum + (parseFloat(l.amount) || 0), 0
                                                          ) || parseFloat(selectedRequest.totalAmount) || 0;

                                                    return (
                                                        <Typography sx={{ fontWeight: 800, fontSize: 16, color: '#1d4ed8' }}>
                                                            {formatCurrency(totalAdvance)}
                                                        </Typography>
                                                    );
                                                })()}
                                            </Grid>
                                        </Grid>
                                    </Box>
                                </Box>

                                {/* Purpose Lines Card */}
                                <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                    <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>Expenditure Breakdown</Typography>
                                        {isFinanceManagerStage && (
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                startIcon={<EditIcon sx={{ fontSize: 14 }} />}
                                                onClick={() => {
                                                    setEditingPurposeLines([...activePurposeLines]);
                                                    setIsEditingLines(true);
                                                }}
                                                sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 700 }}
                                            >
                                                Edit Lines
                                            </Button>
                                        )}
                                    </Box>

                                    <Stack spacing={1.5} sx={{ p: 2, bgcolor: '#ffffff' }}>
                                        {isEditingLines ? (
                                            <Stack spacing={2}>
                                                {editingPurposeLines.map((line, idx) => (
                                                    <Box key={idx} sx={{ p: 2, border: '1px solid #e2e8f0', borderRadius: 2, position: 'relative' }}>
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => setEditingPurposeLines(p => p.filter((_, i) => i !== idx))}
                                                            sx={{ position: 'absolute', top: 8, right: 8, color: '#ef4444' }}
                                                        >
                                                            <DeleteIcon sx={{ fontSize: 18 }} />
                                                        </IconButton>
                                                        <Grid container spacing={2}>
                                                            <Grid item xs={12} sm={8}>
                                                                <TextField
                                                                    fullWidth
                                                                    label="Purpose"
                                                                    size="small"
                                                                    value={line.purpose === 'Others' ? (line.othersDescription || '') : line.purpose}
                                                                    onChange={e => {
                                                                        const newLines = [...editingPurposeLines];
                                                                        if (newLines[idx].purpose === 'Others') {
                                                                            newLines[idx].othersDescription = e.target.value;
                                                                        } else {
                                                                            newLines[idx].purpose = e.target.value;
                                                                        }
                                                                        setEditingPurposeLines(newLines);
                                                                    }}
                                                                    placeholder={line.purpose === 'Others' ? 'Specify other purpose...' : ''}
                                                                />
                                                            </Grid>
                                                            <Grid item xs={12} sm={4}>
                                                                <TextField
                                                                    fullWidth
                                                                    label="Amount"
                                                                    type="number"
                                                                    size="small"
                                                                    value={line.amount}
                                                                    onChange={e => {
                                                                        const newLines = [...editingPurposeLines];
                                                                        const val = parseFloat(e.target.value) || 0;
                                                                        // Store original amount if not already stored
                                                                        if (newLines[idx].originalAmount === undefined) {
                                                                            newLines[idx].originalAmount = newLines[idx].amount;
                                                                        }
                                                                        newLines[idx].amount = val;
                                                                        setEditingPurposeLines(newLines);
                                                                    }}
                                                                />
                                                            </Grid>
                                                        </Grid>
                                                    </Box>
                                                ))}

                                                <Box sx={{ p: 2, bgcolor: '#f1f5f9', borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <Typography sx={{ fontWeight: 700, color: '#475569', fontSize: 14 }}>ADJUSTED TOTAL:</Typography>
                                                    <Typography sx={{ fontWeight: 900, color: '#1d4ed8', fontSize: 18 }}>
                                                        {formatCurrency(editingPurposeLines.reduce((sum, l) => sum + (parseFloat(l.amount) || 0), 0))}
                                                    </Typography>
                                                </Box>

                                                <Divider sx={{ my: 1 }} />
                                                <Box sx={{ px: 1 }}>
                                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', mb: 1, display: 'block' }}>REASON FOR ADJUSTMENT (REQUIRED)</Typography>
                                                    <TextField
                                                        fullWidth
                                                        multiline
                                                        rows={2}
                                                        placeholder="Explain why you are changing the amounts..."
                                                        value={financeUpdateReason}
                                                        onChange={e => setFinanceUpdateReason(e.target.value)}
                                                    />
                                                </Box>

                                                <Stack direction="row" spacing={1.5} sx={{ mt: 1 }}>
                                                    {!isFinanceManagerStage && (
                                                        <Button
                                                            variant="contained"
                                                            fullWidth
                                                            onClick={handleUpdateLinesAndApprove}
                                                            disabled={isProcessing}
                                                            sx={{ bgcolor: '#10b981', '&:hover': { bgcolor: '#059669' }, fontWeight: 700 }}
                                                        >
                                                            {isProcessing ? 'Saving...' : 'Save & Approve'}
                                                        </Button>
                                                    )}
                                                    {isFinanceManagerStage && (
                                                        <Button
                                                            variant="contained"
                                                            fullWidth
                                                            color="primary"
                                                            onClick={() => {
                                                                const total = editingPurposeLines.reduce((sum, l) => sum + (parseFloat(l.amount) || 0), 0);
                                                                setFinalPaidAmount(total);
                                                                setIsEditingLines(false);
                                                            }}
                                                            sx={{ fontWeight: 700 }}
                                                        >
                                                            Confirm Adjustments Locally
                                                        </Button>
                                                    )}
                                                    <Button
                                                        variant="contained"
                                                        color="error"
                                                        onClick={() => setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id })}
                                                        sx={{ fontWeight: 700 }}
                                                    >
                                                        Reject
                                                    </Button>
                                                    <Button
                                                        variant="outlined"
                                                        color="warning"
                                                        onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })}
                                                        sx={{ fontWeight: 700 }}
                                                    >
                                                        Return
                                                    </Button>
                                                    <Button variant="outlined" color="inherit" onClick={() => setIsEditingLines(false)}>Cancel</Button>
                                                </Stack>
                                            </Stack>
                                        ) : (
                                            (() => {
                                                const history = safeParse(selectedRequest.paymentHistory) || [];
                                                const topUps = Array.isArray(selectedRequest.topUpEntries) ? selectedRequest.topUpEntries : [];

                                                // ─── Build expenditure blocks in CREATION order ───
                                                // Block 0: Base request
                                                const baseHistEntry = history.find(h => h.entryType === 'base' || (!h.entryType && h.entryIndex == null));
                                                const baseLines = parsePurposeLines(selectedRequest.purposeLines);
                                                // Finance changed the base amount if the cleared amount ≠ sum of purpose lines
                                                const baseLinesSum = baseLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0);
                                                const baseFinanceChanged = baseHistEntry && Math.round(parseFloat(baseHistEntry.amount)) !== Math.round(baseLinesSum);

                                                const expendBlocks = [
                                                    {
                                                        key: 'base',
                                                        header: `Current Request: ${selectedRequest.requestCode}`,
                                                        headerColor: '#0085db',
                                                        headerBg: '#f0f9ff',
                                                        borderColor: '#0085db',
                                                        lines: baseLines,
                                                        clearedAmount: baseHistEntry ? parseFloat(baseHistEntry.amount) : null,
                                                        requestedTotal: baseLinesSum,
                                                        financeChanged: baseFinanceChanged,
                                                    },
                                                    ...topUps.map((entry, idx) => {
                                                        const isExtend = entry.type === 'extend';
                                                        const entryLines = parsePurposeLines(entry.purposeLines);
                                                        const entryLinesSum = entryLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0);
                                                        // The payment for this topup is the history entry that matches its index
                                                        const entryHistEntry = history.find(h => h.entryIndex === idx);
                                                        const requestedAmt = parseFloat(entry.amount) || entryLinesSum;
                                                        const clearedAmt = entry.finalAmount !== undefined ? parseFloat(entry.finalAmount) : (entryHistEntry ? parseFloat(entryHistEntry.amount) : null);
                                                        const financeChanged = clearedAmt !== null && Math.round(clearedAmt) !== Math.round(requestedAmt);
                                                        return {
                                                            key: `topup-${idx}`,
                                                            header: isExtend
                                                                ? `Extend Trip #${idx + 1}`
                                                                : `Supplementary #${idx + 1} (Same Trip)`,
                                                            headerColor: isExtend ? '#c2410c' : '#0085db',
                                                            headerBg: isExtend ? '#fff7ed' : '#f0f9ff',
                                                            borderColor: isExtend ? '#fed7aa' : '#bae6fd',
                                                            lines: entryLines,
                                                            clearedAmount: clearedAmt,
                                                            requestedTotal: requestedAmt,
                                                            financeChanged,
                                                            status: entry.status,
                                                        };
                                                    }),
                                                ];

                                                return (
                                                    <Stack spacing={2}>
                                                        {expendBlocks.map((block) => (
                                                            <Box key={block.key} sx={{ border: `1px solid ${block.borderColor}`, borderRadius: 2, overflow: 'hidden' }}>
                                                                {/* Block header */}
                                                                <Box sx={{ px: 2, py: 0.75, bgcolor: block.headerBg, borderBottom: `1px solid ${block.borderColor}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: block.headerColor }}>
                                                                        {block.header}
                                                                    </Typography>
                                                                    {block.status && block.status !== 'approved' && (
                                                                        <Chip size="small" label={formatStatusLabel(block.status)} sx={{ ...getStatusChipSx(block.status), fontWeight: 700, fontSize: 10, height: 18 }} />
                                                                    )}
                                                                    {block.status === 'approved' && (
                                                                        <Chip size="small" label="Approved" sx={{ bgcolor: '#dcfce7', color: '#166534', fontWeight: 700, fontSize: 10, height: 18 }} />
                                                                    )}
                                                                </Box>

                                                                {/* Purpose lines */}
                                                                <Stack spacing={0.5} sx={{ px: 1.5, pt: 1.5, pb: block.financeChanged ? 0.5 : 1.5 }}>
                                                                    {block.lines.map((line, idx) => {
                                                                        // originalAmount stored on line if finance edited it before approval
                                                                        const lineOriginal = line.originalAmount !== undefined ? parseFloat(line.originalAmount) : null;
                                                                        const lineHasChanged = lineOriginal !== null && Math.round(lineOriginal) !== Math.round(parseFloat(line.amount) || 0);
                                                                        return (
                                                                            <Box key={idx} sx={{ px: 0.5, py: 0.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                                <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>
                                                                                    {idx + 1}. {(line.purpose === 'Others' || line.purpose === 'General Advance') ? line.othersDescription : line.purpose}
                                                                                </Typography>
                                                                                <Box sx={{ textAlign: 'right' }}>
                                                                                    {lineHasChanged && (
                                                                                        <Typography sx={{ fontSize: 11, color: '#94a3b8', textDecoration: 'line-through', fontWeight: 600, lineHeight: 1.2 }}>
                                                                                            {formatCurrency(lineOriginal)}
                                                                                        </Typography>
                                                                                    )}
                                                                                    <Typography sx={{ fontSize: 14, fontWeight: 800, color: lineHasChanged ? '#10b981' : '#1d4ed8' }}>
                                                                                        {formatCurrency(line.amount)}
                                                                                    </Typography>
                                                                                </Box>
                                                                            </Box>
                                                                        );
                                                                    })}
                                                                </Stack>

                                                                {/* If finance changed total — show strikethrough row + final cleared amount */}
                                                                {block.financeChanged && block.clearedAmount !== null && (
                                                                    <Box sx={{ mx: 1.5, mb: 1.5, mt: 0.5, px: 1.5, py: 1, bgcolor: '#f0fdf4', borderRadius: 1.5, border: '1px dashed #86efac', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                        <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#166534', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                                            Finance Adjusted
                                                                        </Typography>
                                                                        <Box sx={{ textAlign: 'right' }}>
                                                                            <Typography sx={{ fontSize: 11, color: '#94a3b8', textDecoration: 'line-through', fontWeight: 600, lineHeight: 1.2 }}>
                                                                                {formatCurrency(block.requestedTotal)}
                                                                            </Typography>
                                                                            <Typography sx={{ fontSize: 15, fontWeight: 900, color: '#059669' }}>
                                                                                {formatCurrency(block.clearedAmount)}
                                                                            </Typography>
                                                                        </Box>
                                                                    </Box>
                                                                )}
                                                            </Box>
                                                        ))}
                                                    </Stack>
                                                );
                                            })()
                                        )}
                                    </Stack>
                                </Box>

                                {/* Top-up / Extension Entries */}
                                {Array.isArray(selectedRequest.topUpEntries) && selectedRequest.topUpEntries.length > 0 && (
                                    <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                        <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                            <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>Supplementary Requests</Typography>
                                        </Box>
                                        <Stack spacing={1.5} sx={{ p: 2 }}>
                                            {selectedRequest.topUpEntries.map((entry, idx) => {
                                                const entryLines = parsePurposeLines(entry.purposeLines);
                                                const isExtend = entry.type === 'extend';
                                                const entryStatus = entry.status || 'pending_manager';
                                                return (
                                                    <Box key={idx} sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                                        <Box sx={{ px: 2, py: 1, bgcolor: isExtend ? '#fff7ed' : '#f0f9ff', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <Typography sx={{ fontSize: 12, fontWeight: 700, color: isExtend ? '#c2410c' : '#0085db' }}>
                                                                {isExtend ? 'Trip Extension' : 'Additional Advance (Same Trip)'} #{idx + 1}
                                                            </Typography>
                                                            <Chip
                                                                size="small"
                                                                label={formatStatusLabel(entryStatus)}
                                                                sx={{ ...getStatusChipSx(entryStatus), fontWeight: 700, fontSize: 11, height: 22 }}
                                                            />
                                                        </Box>
                                                        <Box sx={{ p: 1.5 }}>
                                                            {isExtend ? (
                                                                <Typography sx={{ fontSize: 12, color: '#64748b', mb: 1 }}>
                                                                    Trip end date extended: <b>{entry.previousEndDate}</b> → <b>{entry.newEndDate}</b>
                                                                </Typography>
                                                            ) : (
                                                                <Typography sx={{ fontSize: 12, color: '#64748b', mb: 1 }}>
                                                                    In-between dates: <b>{entry.startDate}</b> to <b>{entry.endDate}</b>
                                                                </Typography>
                                                            )}
                                                            {entry.justification && (
                                                                <Typography sx={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic', mb: 1 }}>
                                                                    "{entry.justification}"
                                                                </Typography>
                                                            )}
                                                            <Stack spacing={0.5}>
                                                                {entryLines.map((line, lIdx) => (
                                                                    <Box key={lIdx} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                                        <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>
                                                                            {(line.purpose === 'Others' || line.purpose === 'General Advance') ? line.othersDescription : line.purpose}
                                                                        </Typography>
                                                                        <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                                                                            {formatCurrency(line.amount)}
                                                                        </Typography>
                                                                    </Box>
                                                                ))}
                                                            </Stack>
                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1, pt: 1, borderTop: '1px dashed #e2e8f0' }}>
                                                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>Amount Added</Typography>
                                                                <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1d4ed8' }}>{formatCurrency(entry.amount)}</Typography>
                                                            </Box>
                                                            <Typography sx={{ fontSize: 10, color: '#94a3b8', mt: 0.5 }}>
                                                                Requested on {entry.requestedAt ? new Date(entry.requestedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                                                            </Typography>
                                                        </Box>
                                                    </Box>
                                                );
                                            })}
                                        </Stack>
                                    </Box>
                                )}

                                {/* Financial Summary Section */}
                                <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                    <Box sx={{ px: 2, py: 1.5, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 12, color: '#64748b', textTransform: 'uppercase' }}>Financial Summary</Typography>
                                    </Box>
                                    <Box sx={{ p: 2.5 }}>
                                        {(() => {
                                            const history = safeParse(selectedRequest.paymentHistory) || [];
                                            const topUpEntries = Array.isArray(selectedRequest.topUpEntries) ? selectedRequest.topUpEntries : [];

                                            // ─── Build a true chronological interleaved timeline ───
                                            // Order: InitialAmount → Payment1(base) → Supplementary#1 amount → Payment2 → ExtendTrip amount → Payment3 → ...
                                            // paymentHistory[0] = base payment
                                            // paymentHistory[1] = topUpEntries[0] payment
                                            // paymentHistory[2] = topUpEntries[1] payment  etc.

                                            const financialSteps = [];

                                            // ── Step 1: Initial requested amount (base) ──
                                            const basePurposeLines = parsePurposeLines(selectedRequest.purposeLines);
                                            const baseInitialAmount = basePurposeLines.reduce(
                                                (sum, l) => sum + (parseFloat(l.originalAmount !== undefined ? l.originalAmount : l.amount) || 0), 0
                                            ) || parseFloat(selectedRequest.totalAmount) || 0;

                                            financialSteps.push({
                                                label: 'Initial Amount',
                                                amount: baseInitialAmount,
                                                isRequest: true,
                                                done: true,
                                            });

                                            // ── Step 2: Payment for base request (paymentHistory[0]) ──
                                            const basePayment = history.find(h => h.entryType === 'base' || (h.entryType == null && h.entryIndex == null)) || history[0] || null;
                                            if (basePayment) {
                                                const basePayAmt = parseFloat(basePayment.amount) || 0;
                                                const baseWasChanged = Math.round(basePayAmt) !== Math.round(baseInitialAmount);
                                                financialSteps.push({
                                                    label: 'Payment 1',
                                                    amount: basePayAmt,
                                                    originalAmount: baseWasChanged ? baseInitialAmount : null,
                                                    isPayment: true,
                                                    done: true,
                                                    highlight: topUpEntries.length === 0,
                                                });
                                            }

                                            // ── Steps 3..N: Each topup — its request amount then its payment ──
                                            topUpEntries.forEach((entry, idx) => {
                                                const isExtend = entry.type === 'extend';
                                                const typeLabel = isExtend ? 'Extend Trip' : 'Supplementary';
                                                const entryStatus = entry.status || 'pending_manager';
                                                const isApproved = entryStatus === 'approved';
                                                const requestedAmt = parseFloat(entry.amount) || 0;

                                                // Show the topup's requested amount
                                                financialSteps.push({
                                                    label: `${typeLabel} #${idx + 1} Amount`,
                                                    amount: requestedAmt,
                                                    isRequest: true,
                                                    done: isApproved,
                                                    statusLabel: !isApproved ? formatStatusLabel(entryStatus) : null,
                                                    statusSx: !isApproved ? getStatusChipSx(entryStatus) : null,
                                                    isExtend,
                                                });

                                                // Show the payment for this topup if it has been cleared
                                                if (isApproved) {
                                                    const entryPayment = history.find(h => h.entryIndex === idx)
                                                        || history[idx + 1]
                                                        || null;
                                                    const clearedAmt = entry.finalAmount !== undefined
                                                        ? parseFloat(entry.finalAmount)
                                                        : (entryPayment ? parseFloat(entryPayment.amount) : null);

                                                    if (clearedAmt !== null) {
                                                        const wasChanged = Math.round(clearedAmt) !== Math.round(requestedAmt);
                                                        const isLastTopup = idx === topUpEntries.length - 1;
                                                        financialSteps.push({
                                                            label: `Payment ${idx + 2}`,
                                                            amount: clearedAmt,
                                                            originalAmount: wasChanged ? requestedAmt : null,
                                                            isPayment: true,
                                                            done: true,
                                                            highlight: isLastTopup,
                                                        });
                                                    }
                                                }
                                            });

                                            if (financialSteps.length === 0) return null;

                                            // Determine the final amount = last payment step's amount
                                            const lastPayStep = [...financialSteps].reverse().find(s => s.isPayment);

                                            return (
                                                <Stack spacing={0}>
                                                    {financialSteps.map((step, idx) => {
                                                        const isFinalStep = step.isPayment && step === lastPayStep;
                                                        return (
                                                            <Box key={idx} sx={{ display: 'flex', gap: 1.5, pb: idx < financialSteps.length - 1 ? 2.5 : 0 }}>
                                                                {/* Icon + connector line */}
                                                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                                                    <Box sx={{
                                                                        width: 26, height: 26, borderRadius: '50%',
                                                                        bgcolor: step.isPayment
                                                                            ? (isFinalStep ? '#10b981' : '#2563eb')
                                                                            : (step.done ? (step.isExtend ? '#ea580c' : '#0085db') : '#e5e7eb'),
                                                                        color: '#fff',
                                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                                        flexShrink: 0,
                                                                    }}>
                                                                        {step.isPayment
                                                                            ? <DoneIcon sx={{ fontSize: 15 }} />
                                                                            : step.done
                                                                                ? <DoneIcon sx={{ fontSize: 15 }} />
                                                                                : <Typography sx={{ fontSize: 11, fontWeight: 800, color: '#64748b' }}>{idx + 1}</Typography>
                                                                        }
                                                                    </Box>
                                                                    {idx < financialSteps.length - 1 && (
                                                                        <Box sx={{ width: 2, flex: 1, bgcolor: '#e2e8f0', mt: 0.5, minHeight: 22 }} />
                                                                    )}
                                                                </Box>

                                                                {/* Content */}
                                                                <Box sx={{ flex: 1, pb: 0.5 }}>
                                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#1e293b' }}>{step.label}</Typography>
                                                                        {step.statusLabel && (
                                                                            <Chip size="small" label={step.statusLabel} sx={{ ...step.statusSx, fontWeight: 700, fontSize: 10, height: 18 }} />
                                                                        )}
                                                                        {isFinalStep && (
                                                                            <Chip size="small" label="Final Amount" sx={{ bgcolor: '#dcfce7', color: '#166534', fontWeight: 700, fontSize: 10, height: 18 }} />
                                                                        )}
                                                                    </Box>
                                                                    <Box sx={{
                                                                        mt: 0.5, display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start',
                                                                        px: 1.5, py: 0.5, borderRadius: 1.5,
                                                                        bgcolor: isFinalStep ? '#ecfdf5' : (step.isRequest ? '#f0f9ff' : '#f8fafc'),
                                                                        border: `1px solid ${isFinalStep ? '#10b981' : (step.isRequest ? '#bae6fd' : '#e2e8f0')}`,
                                                                    }}>
                                                                        {/* Show strikethrough requested amount if finance changed payment */}
                                                                        {step.originalAmount !== null && step.originalAmount !== undefined && (
                                                                            <Typography sx={{ fontSize: 11, color: '#94a3b8', textDecoration: 'line-through', fontWeight: 600, lineHeight: 1.2 }}>
                                                                                {formatCurrency(step.originalAmount)}
                                                                            </Typography>
                                                                        )}
                                                                        <Typography sx={{ fontWeight: 800, fontSize: 14, color: isFinalStep ? '#059669' : (step.isRequest ? '#0085db' : '#1e293b') }}>
                                                                            {formatCurrency(step.amount)}
                                                                        </Typography>
                                                                    </Box>
                                                                </Box>
                                                            </Box>
                                                        );
                                                    })}
                                                </Stack>
                                            );
                                        })()}
                                    </Box>
                                </Box>


                                {/* Show Adjustment Reason (from Finance Staff) if exists */}
                                {(financeApproval?.reason || selectedRequest.financeUpdateReason) && (
                                    <Box sx={{ p: 2, bgcolor: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 3 }}>
                                        <Typography variant="caption" sx={{ color: '#92400e', fontWeight: 700, textTransform: 'uppercase' }}>Finance Adjustment Reason</Typography>
                                        <Typography sx={{ fontSize: 13, color: '#78350f', mt: 0.5, fontWeight: 500 }}>
                                            "{financeApproval?.reason || selectedRequest.financeUpdateReason}"
                                        </Typography>
                                    </Box>
                                )}

                                {/* Show Payment Description (from Finance Manager) if exists */}
                                {paymentCleared?.description && (
                                    <Box sx={{ p: 2, bgcolor: '#eff6ff', border: '1px solid #3b82f6', borderRadius: 3 }}>
                                        <Typography variant="caption" sx={{ color: '#1d4ed8', fontWeight: 700, textTransform: 'uppercase' }}>Payment Comments / Remarks</Typography>
                                        <Typography sx={{ fontSize: 13, color: '#1e40af', mt: 0.5, fontWeight: 500 }}>
                                            "{paymentCleared.description}"
                                        </Typography>
                                    </Box>
                                )}


                                {/* ── Approval Timeline (Vertical Stepper) ── */}
                                {(() => {
                                    const req = selectedRequest;
                                    const creatorName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
                                    const fmtDate = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;

                                    const rejData = safeParse(req.approvalComments);
                                    const retData = safeParse(req.returnComments);
                                    const isRejected = req.status === 'rejected';
                                    const hasBeenReturned = !!(req.returnedAt || retData?.date || (typeof req.returnComments === 'string' && req.returnComments.length > 5));

                                    let steps = [
                                        { label: 'Request Created', name: creatorName, date: fmtDate(req.createdAt), status: 'done', color: '#10b981' },
                                    ];

                                    // If it was historically returned, add a correction step
                                    if (hasBeenReturned) {
                                        steps.push({
                                            label: 'Returned for Correction',
                                            name: retData?.approverName || 'Manager',
                                            date: fmtDate(req.returnedAt || retData?.date),
                                            reason: retData?.reason || (typeof req.returnComments === 'string' && !req.returnComments.includes('{') ? req.returnComments : 'Please update the details as requested'),
                                            status: 'done',
                                            color: '#f59e0b'
                                        });
                                    }

                                    // Regular workflow steps
                                    // Determine if CEO approval is required
                                    const moduleSetting = (approvalSettings || []).find(s => String(s.module || '').toLowerCase() === 'advance');
                                    const computeAmountForReq = () => {
                                        try {
                                            const baseLines = parsePurposeLines(req.purposeLines);
                                            const topUp = Array.isArray(req.topUpEntries) ? [...req.topUpEntries].reverse().find(e => e && e.status && e.status !== 'approved' && e.status !== 'rejected') : null;
                                            if (topUp && typeof topUp.amount !== 'undefined') return Number(topUp.amount) || 0;
                                            const sum = baseLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0);
                                            return sum || Number(req.totalAmount) || 0;
                                        } catch (e) { return Number(req.totalAmount) || 0; }
                                    };
                                    const amountForDecision = computeAmountForReq();
                                    const shouldRequireCeo = moduleSetting ? (Boolean(moduleSetting.ceoApprovalEnabled) && Number(amountForDecision || 0) >= Number(moduleSetting.ceoAmountThreshold || 0)) : true;

                                    const workflowSteps = [
                                        { id: 'pending_manager', label: 'Dept Manager Approval', name: req.managerApproval?.approverName, date: fmtDate(req.managerApproval?.date), status: req.managerApproval ? 'done' : (req.status === 'pending_manager' ? 'active' : 'waiting'), color: req.managerApproval ? '#10b981' : '#f59e0b' },
                                        ...(shouldRequireCeo ? [{ id: 'pending_ceo', label: 'CEO Approval', name: req.ceoApproval?.approverName, date: fmtDate(req.ceoApproval?.date), status: req.ceoApproval ? 'done' : (req.status === 'pending_ceo' ? 'active' : 'waiting'), color: req.ceoApproval ? '#10b981' : '#f59e0b' }] : []),
                                        { id: 'pending_payment', label: 'Payment Clearance', name: req.paymentCleared?.approverName, date: fmtDate(req.paymentCleared?.date), status: req.status === 'approved' ? 'done' : (req.status === 'pending_payment' ? 'active' : 'waiting'), color: req.status === 'approved' ? '#10b981' : '#6366f1' },
                                    ];

                                    steps = [...steps, ...workflowSteps];

                                    // If rejected, mark the active/first waiting step as rejected and cut the rest
                                    if (isRejected) {
                                        const activeIdx = steps.findIndex(s => s.status === 'active' || s.status === 'waiting');
                                        if (activeIdx !== -1) {
                                            steps[activeIdx] = {
                                                label: 'Request Rejected',
                                                name: rejData?.approverName || (typeof req.approvalComments === 'string' ? req.approvalComments.split(' by ')[1] : 'Decision Maker'),
                                                date: fmtDate(req.rejectedAt || rejData?.date),
                                                reason: rejData?.reason || (typeof req.approvalComments === 'string' && !req.approvalComments.includes('{') ? req.approvalComments : 'No reason provided'),
                                                status: 'error',
                                                color: '#ef4444'
                                            };
                                            steps = steps.slice(0, activeIdx + 1);
                                        }
                                    }

                                    // If currently in 'returned' status (not resubmitted yet)
                                    if (req.status === 'returned') {
                                        const activeIdx = steps.findIndex(s => s.label === 'Returned for Correction');
                                        if (activeIdx !== -1) {
                                            steps[activeIdx].status = 'error';
                                            steps = steps.slice(0, activeIdx + 1);
                                        }
                                    }

                                    const isCancelled = req.status === 'cancelled';

                                    if (isCancelled) {
                                        const activeIdx = steps.findIndex(s => s.status === 'active' || s.status === 'waiting');
                                        const cancelStep = {
                                            label: 'Request Cancelled',
                                            name: creatorName,
                                            date: fmtDate(req.cancelledAt),
                                            reason: req.cancelReason || 'No reason provided',
                                            status: 'error',
                                            color: '#ef4444'
                                        };
                                        if (activeIdx !== -1) {
                                            steps[activeIdx] = cancelStep;
                                            steps = steps.slice(0, activeIdx + 1);
                                        } else {
                                            steps.push(cancelStep);
                                        }
                                    }

                                    return (
                                        <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                            <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                                <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>Approval Progress</Typography>
                                            </Box>
                                            <Box sx={{ p: 2.5 }}>
                                                <Stepper orientation="vertical" sx={{ '& .MuiStepConnector-line': { minHeight: 20 } }}>
                                                    {steps.map((step, i) => (
                                                        <Step key={i} active={step.status === 'active'} completed={step.status === 'done' || step.status === 'error'}>
                                                            <StepLabel
                                                                StepIconProps={{ sx: { color: `${step.color} !important` } }}
                                                                error={step.status === 'error'}
                                                            >
                                                                <Typography sx={{ fontWeight: 700, fontSize: 13, color: step.status === 'error' ? '#ef4444' : 'inherit' }}>{step.label}</Typography>
                                                                {step.name && <Typography variant="caption" display="block" sx={{ fontWeight: 600 }}>{step.name}</Typography>}
                                                                {step.date && <Typography variant="caption" sx={{ color: '#94a3b8' }}>{step.date}</Typography>}
                                                                {step.reason && (
                                                                    <Typography variant="caption" display="block" sx={{ mt: 0.5, color: '#ef4444', fontStyle: 'italic', fontWeight: 500 }}>
                                                                        Reason: {step.reason}
                                                                    </Typography>
                                                                )}
                                                            </StepLabel>
                                                        </Step>
                                                    ))}
                                                </Stepper>
                                            </Box>
                                        </Box>
                                    );
                                })()}

                                {(() => {
                                    const history = safeParse(selectedRequest.paymentHistory) || [];
                                    // Exclude the latest entry once the request is fully approved —
                                    // it's already shown in the "Final Payment Proof" section below.
                                    // Only show *earlier* payments here (true "previous" proofs).
                                    const items = selectedRequest.status === 'approved'
                                        ? history.slice(0, -1)
                                        : [...history];

                                    // If no history but it has legacy originalPaymentImage
                                    if (items.length === 0 && selectedRequest.originalPaymentImage && selectedRequest.status !== 'approved') {
                                        items.push({
                                            requestCode: selectedRequest.originalRequestCode,
                                            amount: selectedRequest.originalAmount,
                                            image: selectedRequest.originalPaymentImage
                                        });
                                    }

                                    if (items.length === 0) return null;

                                    return (
                                        <Box sx={{ border: '1px solid #3b82f6', borderRadius: 3, overflow: 'hidden' }}>
                                            <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#eff6ff', borderBottom: '1px solid #3b82f6' }}>
                                                <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#1e40af' }}>Previous Payment Proofs History</Typography>
                                            </Box>
                                            <Box sx={{ p: 2.5 }}>
                                                <Grid container spacing={2}>
                                                    {items.map((h, idx) => (
                                                        <Grid item xs={12} sm={6} key={idx}>
                                                            <Box sx={{ p: 1.5, bgcolor: '#f8fafc', borderRadius: 2, border: '1px solid #e2e8f0', height: '100%', display: 'flex', flexDirection: 'column' }}>
                                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                                                    <Typography sx={{ fontWeight: 700, fontSize: 12, color: '#1e293b' }}>
                                                                        Payment {idx + 1} ({h.requestCode})
                                                                    </Typography>
                                                                    <Typography sx={{ fontWeight: 800, fontSize: 12, color: '#2563eb' }}>
                                                                        {formatCurrency(h.amount)}
                                                                    </Typography>
                                                                </Box>

                                                                {h.image ? (
                                                                    <Box sx={{ textAlign: 'center', mb: 1, bgcolor: '#ffffff', borderRadius: 1, border: '1px solid #f1f5f9', p: 0.5 }}>
                                                                        <img
                                                                            src={`${API_BASE}/${h.image}`}
                                                                            alt={`Proof ${h.requestCode}`}
                                                                            style={{ maxWidth: '100%', maxHeight: 150, cursor: 'zoom-in', borderRadius: 4 }}
                                                                            onClick={() => window.open(`${API_BASE}/${h.image}`, '_blank')}
                                                                        />
                                                                    </Box>
                                                                ) : (
                                                                    <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2 }}>
                                                                        <Typography sx={{ fontSize: 11, color: '#94a3b8', fontStyle: 'italic' }}>No screenshot</Typography>
                                                                    </Box>
                                                                )}

                                                                <Box sx={{ mt: 'auto', p: 1, bgcolor: '#f1f5f9', borderRadius: 1.5 }}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', fontSize: 10, textTransform: 'uppercase' }}>Remark:</Typography>
                                                                    <Typography sx={{ fontSize: 11, color: '#334155', fontStyle: 'italic', lineHeight: 1.2 }}>
                                                                        "{h.description || 'N/A'}"
                                                                    </Typography>
                                                                </Box>
                                                            </Box>
                                                        </Grid>
                                                    ))}
                                                </Grid>
                                            </Box>
                                        </Box>
                                    );
                                })()}

                                {/* Payment Screenshot Section */}
                                {isFinanceManagerStage && (
                                    <Box sx={{ p: 3, border: '2px dashed #3b82f6', borderRadius: 4, bgcolor: '#eff6ff' }}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5, color: '#1e40af', display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <CloudUploadIcon /> Clear Payment & Finalize
                                        </Typography>
                                        <Typography variant="caption" sx={{ display: 'block', mb: 2, color: '#1e40af', fontWeight: 600 }}>
                                            {activeLabel}
                                        </Typography>
                                        <Stack spacing={2.5}>
                                            <Box>
                                                <Typography variant="caption" sx={{ fontWeight: 700, mb: 0.5, display: 'block' }}>Payment Proof (Compulsory)</Typography>
                                                <input type="file" accept="image/*" onChange={e => setPaymentFile(e.target.files[0])} style={{ fontSize: 13 }} />
                                            </Box>
                                            <TextField
                                                fullWidth
                                                label="Final Approved Amount"
                                                type="number"
                                                value={finalPaidAmount}
                                                onChange={e => setFinalPaidAmount(e.target.value)}
                                                placeholder={String(activeAmount)}
                                                helperText={pendingTopUpEntry ? `Clearing supplementary amount — defaults to ${formatCurrency(activeAmount)}` : 'Defaults to requested amount if left empty'}
                                            />
                                            <TextField
                                                fullWidth
                                                multiline
                                                rows={2}
                                                label="Payment Notes"
                                                value={paymentDesc}
                                                onChange={e => setPaymentDesc(e.target.value)}
                                            />
                                            <Stack direction="row" spacing={1.5}>
                                                <Button
                                                    variant="contained"
                                                    fullWidth
                                                    onClick={handleClearPayment}
                                                    disabled={isProcessing || !paymentFile}
                                                    sx={{ py: 1.5, borderRadius: 2, fontWeight: 700, fontSize: 15 }}
                                                >
                                                    {isProcessing ? 'Finalizing...' : 'Final Approve & Clear Payment'}
                                                </Button>
                                                <Button
                                                    variant="contained"
                                                    color="error"
                                                    onClick={() => setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id })}
                                                    sx={{ fontWeight: 700, px: 4 }}
                                                >
                                                    Reject
                                                </Button>
                                                <Button
                                                    variant="outlined"
                                                    color="warning"
                                                    onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })}
                                                    sx={{ fontWeight: 700, px: 4 }}
                                                >
                                                    Return
                                                </Button>
                                            </Stack>
                                        </Stack>
                                    </Box>
                                )}

                                {/* Show Final Proof if Approved */}
                                {selectedRequest.status === 'approved' && selectedRequest.paymentCleared && (
                                    <Box sx={{ border: '1px solid #10b981', borderRadius: 3, overflow: 'hidden' }}>
                                        <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#ecfdf5', borderBottom: '1px solid #10b981' }}>
                                            <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#065f46' }}>Final Payment Proof</Typography>
                                        </Box>
                                        <Box sx={{ p: 2.5, textAlign: 'center' }}>
                                            {(() => {
                                                const history = Array.isArray(selectedRequest.paymentHistory) ? selectedRequest.paymentHistory : [];
                                                const prevTotal = history.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0);
                                                const currentFinal = (parseFloat(paymentCleared.finalAmount) || parseFloat(selectedRequest.totalAmount));

                                                return (
                                                    <>
                                                        <Typography variant="caption" sx={{ color: '#64748b', display: 'block', mb: 2 }}>
                                                            Total Advance Paid (Chain of {history.length} payments): <b>{formatCurrency(history.reduce((s, h) => s + (parseFloat(h.amount) || 0), 0))}</b>
                                                        </Typography>

                                                        {(() => {
                                                            const latest = history[history.length - 1];
                                                            if (!latest) return null;
                                                            return (
                                                                <Box sx={{ border: '1px solid #10b981', borderRadius: 3, overflow: 'hidden', bgcolor: '#ecfdf5' }}>
                                                                    <Box sx={{ px: 2, py: 1, bgcolor: '#d1fae5', borderBottom: '1px solid #10b981', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                        <Typography sx={{ fontWeight: 700, fontSize: 12, color: '#065f46' }}>
                                                                            Latest Payment: {latest.label || `Payment ${history.length}`} — {latest.requestCode}
                                                                        </Typography>
                                                                        <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#065f46' }}>
                                                                            {formatCurrency(latest.amount)}
                                                                        </Typography>
                                                                    </Box>
                                                                    <Box sx={{ p: 1.5, textAlign: 'center' }}>
                                                                        {latest.image ? (
                                                                            <img
                                                                                src={`${API_BASE}/${latest.image}`}
                                                                                alt={latest.label}
                                                                                style={{ maxWidth: '100%', maxHeight: 250, cursor: 'zoom-in', borderRadius: 6 }}
                                                                                onClick={() => window.open(`${API_BASE}/${latest.image}`, '_blank')}
                                                                            />
                                                                        ) : (
                                                                            <Typography sx={{ color: '#94a3b8', fontSize: 11, fontStyle: 'italic' }}>No screenshot available</Typography>
                                                                        )}
                                                                        {latest.description && (
                                                                            <Typography sx={{ mt: 1, fontSize: 12, color: '#065f46', fontStyle: 'italic' }}>
                                                                                "{latest.description}"
                                                                            </Typography>
                                                                        )}
                                                                    </Box>
                                                                </Box>
                                                            );
                                                        })()}
                                                    </>
                                                );
                                            })()}
                                        </Box>
                                    </Box>
                                )}
                            </Stack>
                        );
                    })()}
                </DialogContent>

                <DialogActions sx={{ px: 3, py: 2.5, borderTop: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                    <Box sx={{ mr: 'auto', display: 'flex', gap: 1 }}>
                        <Button
                            variant="outlined"
                            startIcon={<ReceiptLongIcon />}
                            onClick={handleDownloadPDF}
                            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, color: '#475569', borderColor: '#cbd5e1' }}
                        >
                            PDF Export
                        </Button>

                        {selectedRequest?.status === 'approved' && Number(selectedRequest?.userId) === Number(user?.id) && (
                            <Button
                                variant="contained"
                                startIcon={<AddIcon />}
                                onClick={() => {
                                    navigate('/advance_request', {
                                        state: {
                                            isTopUp: true,
                                            originalRequest: selectedRequest
                                        }
                                    });
                                    setViewOpen(false);
                                }}
                                sx={{
                                    borderRadius: 2,
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    bgcolor: '#0085db',
                                    '&:hover': { bgcolor: '#006bbd' }
                                }}
                            >
                                Request More Advance
                            </Button>
                        )}
                    </Box>

                    {selectedRequest && (() => {
                        const role = (user?.role || '').toUpperCase();
                        const dept = (user?.department || '').toLowerCase();
                        const isFinance = dept === 'accounts' || dept === 'finance';
                        const isFinanceStaff = isFinance && role !== 'MANAGER';
                        const isFinanceManager = isFinance && role === 'MANAGER';

                        const isFinanceManagerStage = selectedRequest.status === 'pending_payment' && isFinanceManager;

                        const isMyDeptManager = role === 'MANAGER' && dept === (selectedRequest.department || '').toLowerCase();
                        const canApproveStandard = (selectedRequest.status === 'pending_manager' && isMyDeptManager) ||
                            (selectedRequest.status === 'pending_ceo' && role === 'CEO');

                        // If any custom finance stage is active, we don't show the generic bottom buttons
                        if (isFinanceManagerStage) return null;

                        if (!canApproveStandard || ['approved', 'rejected'].includes(selectedRequest.status)) return null;

                        return (
                            <Stack direction="row" spacing={1.5}>
                                <Button
                                    variant="contained"
                                    color="success"
                                    onClick={() => handleApprove(selectedRequest.id, selectedRequest.status)}
                                    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, px: 3 }}
                                >
                                    Approve
                                </Button>
                                <Button
                                    variant="contained"
                                    color="error"
                                    onClick={() => setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id })}
                                    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, px: 3 }}
                                >
                                    Reject
                                </Button>
                                <Button
                                    variant="outlined"
                                    color="warning"
                                    onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })}
                                    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, px: 3 }}
                                >
                                    Return
                                </Button>


                            </Stack>
                        );
                    })()}
                    <Button onClick={() => setViewOpen(false)} sx={{ fontWeight: 700, textTransform: 'none', color: '#64748b' }}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Internal Rejection/Return Reason Dialog */}
            <Dialog open={reasonModal.open} onClose={() => setReasonModal({ open: false, type: '', id: null })} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, borderBottom: '1px solid #e2e8f0' }}>{reasonModal.type} Request</DialogTitle>
                <DialogContent sx={{ mt: 2 }}>
                    <Typography variant="body2" sx={{ mb: 2, color: '#64748b' }}>Please provide a specific reason for this action. This will be sent to the requester.</Typography>
                    <TextField fullWidth multiline rows={3} placeholder="Enter reason here..." value={reason} onChange={e => setReason(e.target.value)} />
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setReasonModal({ open: false, type: '', id: null })}>Cancel</Button>
                    <Button
                        variant="contained"
                        color={reasonModal.type === 'REJECT' ? 'error' : 'warning'}
                        onClick={handleActionSubmit}
                        disabled={isProcessing}
                        sx={{ fontWeight: 700 }}
                    >
                        Confirm {reasonModal.type}
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle>Delete Advance Request</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to delete this request
                        {selectedRequest?.requestCode ? ` (${selectedRequest.requestCode})` : ''}?
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteOpen(false)} disabled={isDeleting}>Cancel</Button>
                    <Button color="error" variant="contained" onClick={handleConfirmDelete} disabled={isDeleting}>
                        {isDeleting ? 'Deleting...' : 'Delete'}
                    </Button>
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
                <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar((p) => ({ ...p, open: false }))}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>

    );
};

export default AdvanceReqDetail;
