import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Tab, Tabs, Typography, Card, CardContent, CircularProgress,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Chip, Stack, IconButton, Tooltip, Paper, Collapse,
    Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
    Snackbar, Alert, Menu, MenuItem, Grid, Divider, Stepper, Step, StepLabel, useTheme, useMediaQuery,
    InputAdornment,
} from '@mui/material';
import {
    Visibility as EyeIcon,
    ReceiptLong,
    ReceiptLong as ReceiptLongIcon,
    FlightTakeoff as FlightIcon,
    Hotel as HotelIcon,
    ArrowForward as ArrowIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Cancel as CancelIcon,
    Share as ShareIcon,
    AccountTree as FlowIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
    WhatsApp as WhatsAppIcon,
    Email as EmailIcon,
    Close as CloseIcon,
    Add as AddIcon,
    CloudUpload as CloudUploadIcon,
    Done as DoneIcon,
    Visibility as VisibilityIcon,
    CalendarMonth as CalendarIcon,
    SwapVert as SwapVertIcon,
    Check as CheckIcon,
} from '@mui/icons-material';
import { advanceRequestAPI, travelRequestAPI, accommodationRequestAPI, approvalFlowSettingsAPI } from '../../services/api';
import { useSelector } from 'react-redux';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const SECONDARY_TABS = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'returned', label: 'Returned' },
    { key: 'cancelled', label: 'Cancelled' },
];

const getModuleMeta = (moduleTab) => {
    switch (moduleTab) {
        case 1: return { label: 'Travel', color: '#0ea5e9', bg: '#f0f9ff' };
        case 2: return { label: 'Accommodation', color: '#f59e0b', bg: '#fffbeb' };
        default: return { label: 'Advance', color: '#6366f1', bg: '#eef2ff' };
    }
};

const getRequestModuleTab = (req, fallback = 0) => {
    if (req && typeof req._moduleTab === 'number') return req._moduleTab;
    if (req && typeof req.moduleTab === 'number') return req.moduleTab;
    if (req && req._module === 'travel') return 1;
    if (req && req._module === 'accommodation') return 2;
    if (req && req._module === 'advance') return 0;

    if (req && req.requestCode) {
        if (String(req.requestCode).startsWith('ADV')) return 0;
        if (String(req.requestCode).startsWith('TR')) return 1;
        if (String(req.requestCode).startsWith('AC')) return 2;
    }

    if (req && (req.lineItems || req.transportMode || req.TRnumber || req.ticketDetailsPath)) return 1;
    if (req && (req.accomLines || req.accImageDetail || req.ACnumber || req.fromLocation || req.toLocation)) return 2;
    if (req && (req.purposeLines || req.paymentHistory)) return 0;

    if (fallback === 1) return 0; // UI 'Advance' matched to internal 'Advance'
    if (fallback === 2) return 1; // UI 'Travel' matched to internal 'Travel'
    if (fallback === 3) return 2; // UI 'Accommodation' matched to internal 'Accommodation'

    return 0; // Everything else defaults to Advance
};

const getStatusChipSx = (status) => {
    const v = String(status || '').toLowerCase();
    if (v === 'approved' || v === 'confirmed') return { bgcolor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' };
    if (v === 'rejected') return { bgcolor: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' };
    if (v === 'cancelled') return { bgcolor: '#fef2f2', color: '#dc2626', border: '1px solid #fecdd3' };
    if (v === 'returned') return { bgcolor: '#fff7ed', color: '#b45309', border: '1px solid #fcd34d' };
    if (v.includes('pending')) return { bgcolor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' };
    if (v === 'draft') return { bgcolor: '#e2e8f0', color: '#334155', border: '1px solid #cbd5e1' };
    return { bgcolor: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' };
};

const formatStatusLabel = (status) => {
    const v = String(status || 'draft').toLowerCase();
    if (v === 'pending_ceo') return 'Pending CEO';
    if (v === 'pending_manager') return 'Pending Manager';
    if (v === 'pending_finance') return 'Pending Finance';
    if (v === 'pending_payment') return 'Pending Payment';
    if (v === 'pending_ticket_send') return 'Ticket Pending';
    if (v === 'price_checking') return 'Price Check';
    return v.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
};

const formatDate = (dStr) => {
    if (!dStr) return '-';
    const raw = String(dStr).trim();
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
    try { return new Date(raw).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
    catch { return raw; }
};
const formatDateDisplay = formatDate;

const formatCurrency = (amount) => `Rs.${(parseFloat(amount) || 0).toLocaleString('en-IN')}`;

const parseLineItems = (lineItems) => {
    if (!lineItems) return [];
    if (Array.isArray(lineItems)) return lineItems;
    try { const p = JSON.parse(lineItems); return Array.isArray(p) ? p : []; } catch { return []; }
};

const parseAccomLines = (accomLines) => {
    if (!accomLines) return [];
    if (Array.isArray(accomLines)) return accomLines;
    try { const p = JSON.parse(accomLines); return Array.isArray(p) ? p : []; } catch { return []; }
};

const parsePurposeLines = (purposeLines) => {
    if (!purposeLines) return [];
    if (Array.isArray(purposeLines)) return purposeLines;
    try { const p = typeof purposeLines === 'string' ? JSON.parse(purposeLines) : purposeLines; return Array.isArray(p) ? p : []; } catch { return []; }
};

const safeParse = (data) => {
    if (!data) return null;
    if (typeof data === 'object') return data;
    try { return JSON.parse(data); } catch { return null; }
};

const formatActionReason = (raw) => {
    if (!raw) return null;
    const parsed = safeParse(raw);
    if (parsed && typeof parsed === 'object') {
        const approver = parsed.approverName || parsed.approvedByName || '';
        const reasonText = String(parsed.reason || '').replace(/\\n/g, ' ').replace(/\n/g, ' ').trim();
        if (reasonText && approver) return `${reasonText} — by ${approver}`;
        if (reasonText) return reasonText;
        if (approver) return `No reason provided by ${approver}`;
        return null;
    }
    // Already a plain string
    return String(raw).replace(/\\n/g, ' ').replace(/\n/g, ' ').trim();
};

const getPriorityColor = (priority) => {
    switch ((priority || '').toLowerCase()) {
        case 'urgent': return { color: '#991b1b', bgcolor: '#fee2e2' };
        case 'high': return { color: '#9a3412', bgcolor: '#ffedd5' };
        case 'medium': return { color: '#854d0e', bgcolor: '#fef9c3' };
        default: return { color: '#166534', bgcolor: '#dcfce7' };
    }
};

const isImageFile = (filePath) => /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(String(filePath || ''));

const getLineTicketPath = (item, requestTicketPath, index) => {
    const itemTicketPath = item?.ticketDetailsPath || item?.ticket_details_path || item?.ticketPath || item?.ticket_path || '';
    if (itemTicketPath) return itemTicketPath;
    return index === 0 ? requestTicketPath : '';
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const DateRangePickerButton = ({ label, icon, value, onChange }) => {
    const [anchorEl, setAnchorEl] = useState(null);
    const [viewDate, setViewDate] = useState(value?.start || new Date());
    const [tempStart, setTempStart] = useState(value?.start || null);
    const [tempEnd, setTempEnd] = useState(value?.end || null);
    const open = Boolean(anchorEl);

    const handleOpen = (e) => {
        setAnchorEl(e.currentTarget);
        setTempStart(value?.start || null);
        setTempEnd(value?.end || null);
        setViewDate(value?.start || new Date());
    };
    const handleClose = () => setAnchorEl(null);

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const buildGrid = () => {
        const firstDay = new Date(year, month, 1).getDay();
        const totalDays = new Date(year, month + 1, 0).getDate();
        const prevTotal = new Date(year, month, 0).getDate();
        const cells = [];
        for (let i = firstDay - 1; i >= 0; i--) cells.push({ day: prevTotal - i, current: false, date: new Date(year, month - 1, prevTotal - i) });
        for (let d = 1; d <= totalDays; d++) cells.push({ day: d, current: true, date: new Date(year, month, d) });
        let nextDay = 1;
        while (cells.length % 7 !== 0) cells.push({ day: nextDay, current: false, date: new Date(year, month + 1, nextDay++) });
        return cells;
    };
    const cells = buildGrid();

    const isSameDay = (a, b) => a && b && a.toDateString() === b.toDateString();
    const isInRange = (d) => tempStart && tempEnd && d > tempStart && d < tempEnd;

    const handleDayClick = (date) => {
        if (!tempStart || (tempStart && tempEnd)) { setTempStart(date); setTempEnd(null); }
        else if (date < tempStart) { setTempStart(date); setTempEnd(null); }
        else setTempEnd(date);
    };

    const handleReset = () => { setTempStart(null); setTempEnd(null); onChange({ start: null, end: null }); handleClose(); };
    const handleDone = () => { onChange({ start: tempStart, end: tempEnd || tempStart }); handleClose(); };

    const fmt = (d) => d ? d.toLocaleDateString('en-GB') : '';
    const displayText = value?.start && value?.end ? `${fmt(value.start)} – ${fmt(value.end)}` : `Select ${label}`;

    return (
        <>
            <TextField
                fullWidth
                size="small"
                label={label}
                placeholder={`Select ${label}`}
                value={value?.start && value?.end ? `${fmt(value.start)} – ${fmt(value.end)}` : ''}
                onClick={handleOpen}
                InputProps={{
                    readOnly: true,
                    startAdornment: (
                        <InputAdornment position="start">
                            <Box sx={{ color: '#6366f1', display: 'flex' }}>{icon}</Box>
                        </InputAdornment>
                    ),
                    endAdornment: value?.start ? (
                        <InputAdornment position="end">
                            <IconButton
                                size="small"
                                onClick={(e) => { e.stopPropagation(); onChange({ start: null, end: null }); }}
                            >
                                <CloseIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                        </InputAdornment>
                    ) : null,
                    sx: { cursor: 'pointer', borderRadius: 2 },
                }}
                sx={{ '& .MuiInputBase-input': { cursor: 'pointer' } }}
            />

            <Dialog open={open} onClose={handleClose} PaperProps={{ sx: { borderRadius: 3, p: 2, width: 340 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                    <IconButton size="small" onClick={() => setViewDate(new Date(year, month - 1, 1))}>‹</IconButton>
                    <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{viewDate.toLocaleString('en-US', { month: 'long' })} {year}</Typography>
                    <IconButton size="small" onClick={() => setViewDate(new Date(year, month + 1, 1))}>›</IconButton>
                </Box>
                <Grid container columns={7} sx={{ mb: 0.5 }}>
                    {DAY_LABELS.map(d => (
                        <Grid item xs={1} key={d}><Typography sx={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textAlign: 'center' }}>{d}</Typography></Grid>
                    ))}
                </Grid>
                <Grid container columns={7}>
                    {cells.map((c, idx) => {
                        const isStart = isSameDay(c.date, tempStart);
                        const isEnd = isSameDay(c.date, tempEnd);
                        const inRange = isInRange(c.date);
                        return (
                            <Grid item xs={1} key={idx} sx={{ py: 0.3 }}>
                                <Box onClick={() => c.current && handleDayClick(c.date)}
                                    sx={{
                                        width: 30, height: 30, mx: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        borderRadius: (isStart || isEnd) ? '50%' : (inRange ? 0 : '50%'),
                                        bgcolor: (isStart || isEnd) ? '#4f46e5' : (inRange ? '#e0e7ff' : 'transparent'),
                                        color: (isStart || isEnd) ? '#fff' : (c.current ? '#1e293b' : '#cbd5e1'),
                                        fontWeight: (isStart || isEnd) ? 800 : 600, fontSize: 13,
                                        cursor: c.current ? 'pointer' : 'default',
                                    }}>
                                    {c.day}
                                </Box>
                            </Grid>
                        );
                    })}
                </Grid>
                <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
                    <Button fullWidth variant="outlined" onClick={handleReset} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Reset</Button>
                    <Button fullWidth variant="contained" onClick={handleDone} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, bgcolor: '#4f46e5' }}>Done</Button>
                </Stack>
            </Dialog>
        </>
    );
};


// ─── Approval Flow builder (works for all 3 tabs)
// Accepts `approvalSettings` (array) as third argument to decide whether CEO step is required
const buildApprovalFlowSteps = (req, primaryTab, approvalSettings = []) => {
    const creatorName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : (req.user ? `${req.user.firstName} ${req.user.lastName}` : 'Unknown');
    const fmtDate = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;
    const isRejected = req.status === 'rejected';
    const isReturned = req.status === 'returned';
    const isCancelled = req.status === 'cancelled';

    let steps = [
        { label: 'Request Created', name: creatorName, date: fmtDate(req.createdAt), done: true, status: 'done', color: '#10b981' },
    ];

    // Determine if CEO approval is required for this module + amount
    const moduleName = primaryTab === 0 ? 'Advance' : (primaryTab === 1 ? 'Travel' : 'Accommodation');
    const moduleSetting = (approvalSettings || []).find(s => String(s.module || '').toLowerCase() === String(moduleName).toLowerCase());

    // Compute a sensible amount for comparison (Advance may have topUpEntries / purposeLines)
    const computeAmountForReq = () => {
        try {
            if (primaryTab === 0) {
                const baseLines = parsePurposeLines(req.purposeLines);
                const topUp = Array.isArray(req.topUpEntries) ? [...req.topUpEntries].reverse().find(e => e && e.status && e.status !== 'approved' && e.status !== 'rejected') : null;
                if (topUp && typeof topUp.amount !== 'undefined') return Number(topUp.amount) || 0;
                const sum = baseLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0);
                return sum || Number(req.totalAmount) || 0;
            }
            if (primaryTab === 1) return Number(req.totalAmount) || 0;
            if (primaryTab === 2) return Number(req.totalAmount) || 0;
            return Number(req.totalAmount) || 0;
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

    if (primaryTab === 0) {
        steps.push(

            { id: 'manager', label: 'Manager Approval', name: req.managerApproval?.approverName, date: fmtDate(req.managerApproval?.date), done: !!req.managerApproval, status: req.managerApproval ? 'done' : (req.status === 'pending_manager' ? 'active' : 'waiting'), color: req.managerApproval ? '#10b981' : '#f59e0b' },
            // CEO step: include only when configured + threshold applies
            ...(shouldRequireCeo ? [{ id: 'ceo', label: 'CEO Approval', name: req.ceoApproval?.approverName, date: fmtDate(req.ceoApproval?.date), done: !!req.ceoApproval, status: req.ceoApproval ? 'done' : (req.status === 'pending_ceo' ? 'active' : 'waiting'), color: req.ceoApproval ? '#10b981' : '#f59e0b' }] : []),
            { id: 'payment', label: 'Payment Clearance', name: req.paymentCleared?.approverName, date: fmtDate(req.paymentCleared?.date), done: req.status === 'approved', status: req.status === 'approved' ? 'done' : (req.status === 'pending_payment' ? 'active' : 'waiting'), color: req.status === 'approved' ? '#10b981' : '#6366f1' }
        );
    } else {
        // Determine creator's role/department to know the real step order
        const creator = req.requester || req.user || null;
        const creatorRole = (creator?.role || '').toUpperCase();
        const creatorDept = (creator?.department || '').toLowerCase();
        const creatorIsAccounts = creatorDept === 'accounts' || creatorDept === 'finance';

        const priceCheckApplicable = primaryTab === 2 || parseLineItems(req.lineItems).some(item => String(item.category || '').toLowerCase() === 'air travel');

        // Manager step only exists for: Staff (non-accounts) creators, and Accounts-staff (non-manager) creators
        const includeManager = (creatorRole === 'STAFF' && !creatorIsAccounts) || (creatorIsAccounts && creatorRole !== 'MANAGER');
        // Manager-before-Price only for Accounts-staff creators; everyone else (plain Staff) does Price-before-Manager
        const managerBeforePrice = creatorIsAccounts && creatorRole !== 'MANAGER';

        const managerStep = { id: 'manager', label: 'Manager Approval', name: req.managerApproval?.approverName, date: fmtDate(req.managerApproval?.date), done: !!req.managerApproval, status: req.managerApproval ? 'done' : (req.status === 'pending_manager' ? 'active' : 'waiting'), color: req.managerApproval ? '#10b981' : '#f59e0b' };
        const priceStep = { id: 'price', label: 'Price Check', name: req.financeApproval?.approverName, date: fmtDate(req.financeApproval?.date), done: !!req.financeApproval, status: req.financeApproval ? 'done' : (req.status === 'price_checking' ? 'active' : 'waiting'), color: req.financeApproval ? '#10b981' : '#f59e0b' };
        const ceoStep = { id: 'ceo', label: 'CEO Approval', name: req.ceoApproval?.approverName, date: fmtDate(req.ceoApproval?.date), done: !!req.ceoApproval, status: req.ceoApproval ? 'done' : (req.status === 'pending_ceo' ? 'active' : 'waiting'), color: req.ceoApproval ? '#10b981' : '#f59e0b' };
        const ticketStep = { id: 'ticket', label: primaryTab === 1 ? 'Ticket Booked' : 'Booking Confirmed', name: ['approved', 'confirmed'].includes(req.status) ? 'Finance' : null, date: ['approved', 'confirmed'].includes(req.status) ? fmtDate(req.updatedAt) : null, done: ['approved', 'confirmed'].includes(req.status), status: ['approved', 'confirmed'].includes(req.status) ? 'done' : (req.status === 'pending_ticket_send' ? 'active' : 'waiting'), color: ['approved', 'confirmed'].includes(req.status) ? '#10b981' : '#6366f1' };

        const middleSteps = [];
        if (includeManager && priceCheckApplicable) {
            if (managerBeforePrice) { middleSteps.push(managerStep, priceStep); }
            else { middleSteps.push(priceStep, managerStep); }
        } else if (includeManager) {
            middleSteps.push(managerStep);
        } else if (priceCheckApplicable) {
            middleSteps.push(priceStep);
        }

        steps.push(...middleSteps, ...(shouldRequireCeo ? [ceoStep] : []), ticketStep);
    }

    if (isRejected || isReturned) {
        const actionLabel = isRejected ? 'Rejected' : 'Returned';
        const actionColor = isRejected ? '#dc2626' : '#d97706';
        let cutIdx = steps.findIndex((n, idx) => idx > 0 && !n.done);
        if (cutIdx !== -1) {
            steps[cutIdx] = {
                ...steps[cutIdx],
                label: `${steps[cutIdx].label} — ${actionLabel}`,
                date: fmtDate(req.rejectedAt || req.returnedAt || req.updatedAt),
                reason: formatActionReason(req.approvalComments || req.returnComments) || 'No reason provided',
                done: false, status: isRejected ? 'rejected' : 'returned', color: actionColor
            };
            steps = steps.slice(0, cutIdx + 1);
        }
    }

    if (isCancelled) {
        const activeIdx = steps.findIndex((n, idx) => idx > 0 && !n.done);
        const cancelStep = { label: 'Request Cancelled', name: creatorName, date: fmtDate(req.cancelledAt), reason: req.cancelReason || 'No reason provided', done: false, status: 'cancelled', color: '#dc2626' };
        if (activeIdx !== -1) { steps[activeIdx] = cancelStep; steps = steps.slice(0, activeIdx + 1); }
        else steps.push(cancelStep);
    }

    return steps;
};

// ─── Row Component ──────────────────────────────────────────────────────────
const Row = ({ req, moduleTab, user, handleView, handleEdit, handleAskDelete, handleCancelReq, handleShareTicket, approvalSettings, isMobile, isXXS, groupIndex }) => {
    const [open, setOpen] = useState(false);
    const activeModuleTab = moduleTab ?? getRequestModuleTab(req, 0);
    const refId = req.requestCode || req.TRnumber || req.ACnumber || req.ADnumber || `#${req.id}`;
    const requesterName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : (req.user ? `${req.user.firstName} ${req.user.lastName}` : '-');
    const flowSteps = buildApprovalFlowSteps(req, activeModuleTab, approvalSettings);
    const isRejected = req.status === 'rejected';
    const isReturned = req.status === 'returned';
    const isCancelled = req.status === 'cancelled';

    const getAdvanceDisplayAmount = (r) => {
        const history = safeParse(r.paymentHistory) || [];
        if (history.length > 0) return history.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0);
        return parseFloat(r.totalAmount) || 0;
    };

    const displayAmount = activeModuleTab === 0 ? getAdvanceDisplayAmount(req) : parseFloat(req.totalAmount || 0);
    const requestTypeLabel = activeModuleTab === 0 ? 'Advance' : activeModuleTab === 1 ? 'Travel' : 'Accommodation';

    const getTravelRoute = () => {
        const items = parseLineItems(req.lineItems);
        const first = items[0];
        return `${first?.from || first?.fromLocation || '-'} → ${first?.to || first?.toLocation || '-'}`;
    };
    const getTravelMode = () => {
        const items = parseLineItems(req.lineItems);
        return items[0]?.category || items[0]?.mode || req.transportMode || '-';
    };
    const getAccomCity = () => req.to || req.toLocation || '-';
    const getAccomHotel = () => {
        const lines = parseAccomLines(req.accomLines);
        return lines[0]?.hotelPreference || lines[0]?.hotel || lines[0]?.hotel_name || '-';
    };

    const role = (user?.role || '').toUpperCase();
    const dept = (user?.department || '').toLowerCase();
    const isFinanceDept = dept === 'accounts' || dept === 'finance';
    const statusUpper = String(req.status || '').toUpperCase();
    const isOwner = user?.id === req.userId;

    let canEdit = false, canShare = false, canCancel = false, canDelete = false;
    // All users (owner or privileged) can delete (soft-delete); CEO permanently deletes
    const isSoftDeleted = req.isDeleted === true;

    if (activeModuleTab === 0) {
        canEdit = isOwner && !['approved', 'rejected'].includes(req.status) && !isSoftDeleted;
        canShare = req.status === 'approved' && !isSoftDeleted;
        canCancel = isOwner && !['APPROVED', 'REJECTED', 'CANCELLED'].includes(statusUpper) && !isSoftDeleted;
        canDelete = !isSoftDeleted && (isOwner || role === 'CEO' || role === 'ADMIN');
    } else if (activeModuleTab === 1) {
        canEdit = !isSoftDeleted && ((isOwner && !['approved', 'confirmed', 'rejected'].includes(req.status)) ||
            (isFinanceDept && (req.status === 'rejected' || req.status === 'returned')));
        canShare = req.status === 'approved' && !!req.ticketDetailsPath && !isSoftDeleted;
        canCancel = isOwner && !['APPROVED', 'REJECTED', 'CANCELLED'].includes(statusUpper) && !isSoftDeleted;
        canDelete = !isSoftDeleted && (isOwner || role === 'CEO' || role === 'ADMIN' || (dept === 'accounts' && role === 'MANAGER'));
    } else if (activeModuleTab === 2) {
        canEdit = !isSoftDeleted && ((isOwner && !['approved', 'confirmed', 'rejected'].includes(req.status)) ||
            (isFinanceDept && (req.status === 'rejected' || req.status === 'returned')));
        canShare = (req.status === 'approved' || req.status === 'confirmed') && !!req.accImageDetail && !isSoftDeleted;
        canCancel = isOwner && !['APPROVED', 'REJECTED', 'CANCELLED'].includes(statusUpper) && !isSoftDeleted;
        canDelete = !isSoftDeleted && (isOwner || role === 'CEO' || role === 'ADMIN');
    }

    // Tab-specific "extra" field — always lives in the expand panel now
    const extraField = activeModuleTab === 0
        ? { label: 'Location', value: req.location || '-' }
        : activeModuleTab === 1
            ? { label: 'Mode / Route', value: `${getTravelMode()} · ${getTravelRoute()}` }
            : { label: 'From → To / Hotel', value: `${req.from || req.fromLocation || '-'} → ${getAccomCity()} · ${getAccomHotel()}` };

    // Which fields are hidden from the visible row at this breakpoint (shown in expand instead)
    const hiddenFields = [];
    if (isXXS) {
        hiddenFields.push({ label: getRefLabelStandalone(activeModuleTab), value: refId });
        hiddenFields.push({ label: 'Date Range', value: `${formatDate(req.startDate)} – ${formatDate(req.endDate)}` });
        hiddenFields.push({ label: 'Amount', value: formatCurrency(displayAmount) });
        hiddenFields.push({ label: 'Requested By', value: requesterName });
    } else if (isMobile) {
        hiddenFields.push({ label: 'Date Range', value: `${formatDate(req.startDate)} – ${formatDate(req.endDate)}` });
        hiddenFields.push({ label: 'Amount', value: formatCurrency(displayAmount) });
        hiddenFields.push({ label: 'Requested By', value: requesterName });
    }
    hiddenFields.push(extraField); // always hidden from main row, always in expand

    return (
        <React.Fragment>
            <TableRow
                hover
                sx={{ cursor: 'pointer', opacity: isSoftDeleted ? 0.7 : 1, bgcolor: isSoftDeleted ? '#fff5f5' : (groupIndex % 2 === 0 ? '#ffffff' : '#f8fbff'), '&:hover': { bgcolor: isSoftDeleted ? '#fee2e2' : '#f1f5ff' }, '& td': { borderBottom: open ? 'none' : '1px solid #f1f5f9', py: 1.5, textDecoration: isSoftDeleted ? 'line-through' : 'none' } }}
                onClick={() => handleView(req)}
            >
                {isXXS ? (
                    <>
                        <TableCell sx={{ maxWidth: 160 }}>
                            <Typography noWrap sx={{ fontSize: 12, fontWeight: 700, color: isSoftDeleted ? '#991b1b' : '#1e293b' }}>{req.tripPurpose || '-'}</Typography>
                        </TableCell>
                        <TableCell>
                            <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
                                <Chip size="small" label={requestTypeLabel} sx={{ bgcolor: activeModuleTab === 0 ? '#e0e7ff' : activeModuleTab === 1 ? '#eef2ff' : '#fffbeb', color: activeModuleTab === 0 ? '#1d4ed8' : activeModuleTab === 1 ? '#0f172a' : '#92400e', fontWeight: 700, fontSize: 10, height: 20, borderRadius: 999 }} />
                                <Chip size="small" label={isSoftDeleted ? 'Deleted' : formatStatusLabel(req.status)} sx={{ ...(isSoftDeleted ? { bgcolor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' } : getStatusChipSx(req.status)), fontWeight: 700, fontSize: 10, height: 20, '& .MuiChip-label': { px: 0.75 } }} />
                            </Stack>
                        </TableCell>
                    </>
                ) : isMobile ? (
                    <>
                        <TableCell sx={{ maxWidth: 160 }}>
                            <Stack spacing={0.5}>
                                <Typography noWrap sx={{ fontSize: 12, fontWeight: 700, color: isSoftDeleted ? '#991b1b' : '#1e293b' }}>{req.tripPurpose || '-'}</Typography>
                                <Chip size="small" label={requestTypeLabel} sx={{ bgcolor: activeModuleTab === 0 ? '#e0e7ff' : activeModuleTab === 1 ? '#eef2ff' : '#fffbeb', color: activeModuleTab === 0 ? '#1d4ed8' : activeModuleTab === 1 ? '#0f172a' : '#92400e', fontWeight: 700, fontSize: 10, height: 20, borderRadius: 999 }} />
                            </Stack>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700, color: '#1d4ed8', fontSize: 12, whiteSpace: 'nowrap' }}>{refId}</TableCell>
                        <TableCell>
                            <Chip size="small" label={isSoftDeleted ? 'Deleted' : formatStatusLabel(req.status)} sx={{ ...(isSoftDeleted ? { bgcolor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' } : getStatusChipSx(req.status)), fontWeight: 700, fontSize: 10, height: 20, '& .MuiChip-label': { px: 0.75 } }} />
                        </TableCell>
                    </>
                ) : (
                    <>
                        <TableCell sx={{ fontWeight: 700, color: '#1d4ed8', fontSize: 13, whiteSpace: 'nowrap' }}>{refId}</TableCell>
                        <TableCell sx={{ maxWidth: 200 }}>
                            <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: isSoftDeleted ? '#991b1b' : '#1e293b' }}>{req.tripPurpose || '-'}</Typography>
                        </TableCell>
                        <TableCell>
                            <Chip size="small" label={isSoftDeleted ? 'Deleted' : formatStatusLabel(req.status)} sx={{ ...(isSoftDeleted ? { bgcolor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' } : getStatusChipSx(req.status)), fontWeight: 700, fontSize: 11, height: 22, '& .MuiChip-label': { px: 1 } }} />
                        </TableCell>
                        <TableCell sx={{ fontSize: 12, whiteSpace: 'nowrap', color: '#475569' }}>
                            {formatDate(req.startDate)} – {formatDate(req.endDate)}
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{formatCurrency(displayAmount)}</TableCell>
                        <TableCell sx={{ fontSize: 12, color: '#64748b' }}>{requesterName}</TableCell>
                    </>
                )}

                <TableCell align="center" onClick={e => e.stopPropagation()}>
                    <Tooltip title={open ? 'Hide details' : 'View details & actions'}>
                        <IconButton size="small" onClick={() => setOpen(prev => !prev)} sx={{ color: open ? '#6366f1' : '#64748b' }}>
                            {open ? <KeyboardArrowUpIcon sx={{ fontSize: 18 }} /> : <KeyboardArrowDownIcon sx={{ fontSize: 18 }} />}
                        </IconButton>
                    </Tooltip>
                </TableCell>
            </TableRow>

            <TableRow>
                <TableCell colSpan={12} sx={{ p: 0, borderBottom: open ? '1px solid #f1f5f9' : 'none' }}>
                    <Collapse in={open} timeout="auto" unmountOnExit>
                        <Box sx={{ p: { xs: 1.5, md: 3 }, bgcolor: isSoftDeleted ? '#fff5f5' : '#f8fafc', borderTop: `1px solid ${isSoftDeleted ? '#fecaca' : '#e2e8f0'}` }}>

                            {/* Soft-deleted info banner visible only to CEO */}
                            {isSoftDeleted && (
                                <Box sx={{ mb: 2, p: 2, bgcolor: '#fee2e2', borderRadius: 2, border: '1.5px solid #fca5a5' }}>
                                    <Typography sx={{ fontWeight: 800, fontSize: 12, color: '#991b1b', textTransform: 'uppercase', mb: 1 }}>⛔ This record has been soft deleted</Typography>
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                                        {req.deletedAt && (
                                            <Box><Typography sx={{ fontSize: 10, fontWeight: 700, color: '#b91c1c', textTransform: 'uppercase' }}>Deleted At</Typography>
                                                <Typography sx={{ fontSize: 12, color: '#7f1d1d', fontWeight: 600 }}>{new Date(req.deletedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Typography></Box>
                                        )}
                                        {req.deletedReason && (
                                            <Box><Typography sx={{ fontSize: 10, fontWeight: 700, color: '#b91c1c', textTransform: 'uppercase' }}>Deleted Reason</Typography>
                                                <Typography sx={{ fontSize: 12, color: '#7f1d1d', fontWeight: 600 }}>{req.deletedReason}</Typography></Box>
                                        )}
                                        {req.deletedBy && (
                                            <Box>
                                                <Typography sx={{ fontSize: 10, fontWeight: 700, color: '#b91c1c', textTransform: 'uppercase' }}>Deleted By</Typography>
                                                <Typography sx={{ fontSize: 12, color: '#7f1d1d', fontWeight: 600 }}>
                                                    {req.deleter ? `${req.deleter.firstName} ${req.deleter.lastName}` : req.deletedBy}
                                                </Typography>
                                            </Box>
                                        )}
                                    </Box>
                                    {role === 'CEO' && (
                                        <Button size="small" variant="contained" color="error" startIcon={<DeleteIcon sx={{ fontSize: 14 }} />}
                                            onClick={(e) => { e.stopPropagation(); handleAskDelete(req); }}
                                            sx={{ mt: 1.5, fontSize: 11, fontWeight: 800, textTransform: 'none', borderRadius: 1.5, bgcolor: '#dc2626', '&:hover': { bgcolor: '#b91c1c' } }}>
                                            Permanently Delete
                                        </Button>
                                    )}
                                </Box>
                            )}

                            {/* Balance columns hidden from the row at this breakpoint */}
                            <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
                                {hiddenFields.map((f, i) => (
                                    <Grid item xs={6} sm={4} md={3} key={i}>
                                        <Typography sx={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>{f.label}</Typography>
                                        <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{f.value}</Typography>
                                    </Grid>
                                ))}
                            </Grid>

                            {/* All actions live — hidden when soft-deleted */}
                            {!isSoftDeleted && (
                                <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 2.5 }}>
                                    <Button size="small" variant="contained" startIcon={<EyeIcon sx={{ fontSize: 16 }} />}
                                        onClick={() => handleView(req)} sx={{ bgcolor: '#0ea5e9', '&:hover': { bgcolor: '#0284c7' }, textTransform: 'none', fontWeight: 700, borderRadius: 1.5 }}>
                                        View
                                    </Button>
                                    {canEdit && req.status !== 'cancelled' && (
                                        <Button size="small" variant="outlined" startIcon={<EditIcon sx={{ fontSize: 16 }} />}
                                            onClick={() => handleEdit(req)} sx={{ color: '#f59e0b', borderColor: '#f59e0b', textTransform: 'none', fontWeight: 700, borderRadius: 1.5 }}>
                                            Edit
                                        </Button>
                                    )}
                                    {canShare && (
                                        <Button size="small" variant="outlined" startIcon={<ShareIcon sx={{ fontSize: 16 }} />}
                                            onClick={(e) => handleShareTicket(e, req)} sx={{ color: '#0ea5e9', borderColor: '#0ea5e9', textTransform: 'none', fontWeight: 700, borderRadius: 1.5 }}>
                                            Share
                                        </Button>
                                    )}
                                    {canCancel && (
                                        <Button size="small" variant="outlined" startIcon={<CancelIcon sx={{ fontSize: 16 }} />}
                                            onClick={() => handleCancelReq(req)} sx={{ color: '#f59e0b', borderColor: '#f59e0b', textTransform: 'none', fontWeight: 700, borderRadius: 1.5 }}>
                                            Cancel
                                        </Button>
                                    )}
                                    {canDelete && (
                                        <Button size="small" variant="outlined" color="error" startIcon={<DeleteIcon sx={{ fontSize: 16 }} />}
                                            onClick={() => handleAskDelete(req)} sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 1.5 }}>
                                            Delete
                                        </Button>
                                    )}
                                </Stack>
                            )}

                            <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#334155', mb: 2 }}>Approval Flow</Typography>
                            <Box sx={{ width: '100%', py: 1, overflowX: 'auto' }}>
                                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: { xs: 'flex-start', md: 'center' }, minWidth: 'max-content', mx: 'auto' }}>
                                    {flowSteps.map((step, idx) => (
                                        <React.Fragment key={idx}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 130 }}>
                                                <Box sx={{
                                                    width: 32, height: 32, borderRadius: '50%',
                                                    bgcolor: step.status === 'done' ? '#2563eb' : (['cancelled', 'rejected', 'returned'].includes(step.status) ? step.color : (step.status === 'active' ? '#fff' : '#f1f5f9')),
                                                    color: step.status === 'done' ? '#fff' : (['cancelled', 'rejected', 'returned'].includes(step.status) ? '#fff' : (step.status === 'active' ? '#2563eb' : '#94a3b8')),
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 14, mb: 1,
                                                    border: step.status === 'active' ? '2.5px solid #2563eb' : '2.5px solid transparent',
                                                    boxShadow: step.status === 'active' ? '0 0 0 3px #e0e7ff' : 'none',
                                                }}>
                                                    {step.status === 'done' ? '✓' : idx + 1}
                                                </Box>
                                                <Typography sx={{ fontWeight: 800, fontSize: 11, color: ['cancelled', 'rejected', 'returned'].includes(step.status) ? step.color : '#334155', textAlign: 'center' }}>{step.label}</Typography>
                                                <Typography sx={{ fontSize: 10, color: '#64748b', fontWeight: 700, textAlign: 'center' }}>{step.name || '-'}</Typography>
                                                <Typography sx={{ fontSize: 9, color: '#94a3b8', textAlign: 'center' }}>{step.date || '-'}</Typography>
                                            </Box>
                                            {idx < flowSteps.length - 1 && (<Box sx={{ flex: 1, minWidth: 40, height: 2, bgcolor: '#e2e8f0', mt: 2 }} />)}
                                        </React.Fragment>
                                    ))}
                                </Box>
                            </Box>
                            {/* {(isRejected || isReturned || isCancelled) && (
                                <Alert severity={isRejected || isCancelled ? 'error' : 'warning'} sx={{ mt: 2, borderRadius: 2 }}>
                                    {flowSteps[flowSteps.length - 1]?.reason || 'No reason provided'}
                                </Alert>
                            )} */}
                        </Box>
                    </Collapse>
                </TableCell>
            </TableRow>
        </React.Fragment>
    );
};

// small helper used above (define once, near buildApprovalFlowSteps)
const getRefLabelStandalone = (primaryTab) => primaryTab === 0 ? 'Adv No' : primaryTab === 1 ? 'TR No' : 'AC No';

const getRequestDisplayAmount = (req) => {
    const moduleTab = getRequestModuleTab(req, 0);
    if (moduleTab === 0) {
        const history = safeParse(req.paymentHistory) || [];
        if (history.length > 0) return history.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0);
    }
    return parseFloat(req.totalAmount || 0);
};

const getTripRouteSummary = (req) => {
    const moduleTab = getRequestModuleTab(req, 0);
    if (moduleTab === 0) {
        return req.location || '-';   // Advance: "Chennai -> kolkata"  (uses "->" from buildAdvancePayload)
    }
    if (moduleTab === 1) {
        const items = parseLineItems(req.lineItems);
        const first = items[0] || {};
        const from = first.from || first.fromLocation || '';
        const to = first.to || first.toLocation || '';
        return from || to ? `${from} → ${to}` : '-';
    }
    const from = req.from || req.fromLocation || '';
    const to = req.to || req.toLocation || '';
    return from || to ? `${from} → ${to}` : '-';
};

// ─── Main Component ────────────────────────────────────────────────────────────
const ExpenseReqDetails = () => {
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);

    const [extendTripOnly, setExtendTripOnly] = useState(false);

    const [primaryTab, setPrimaryTab] = useState(0);
    const [secondaryTab, setSecondaryTab] = useState('all');

    const [loading, setLoading] = useState(true);
    const [advanceReqs, setAdvanceReqs] = useState([]);
    const [travelReqs, setTravelReqs] = useState([]);
    const [accomReqs, setAccomReqs] = useState([]);

    const [sortBy, setSortBy] = useState('date');      // 'name' | 'date' | 'amount'
    const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'
    const [groupBy, setGroupBy] = useState('trip');    // 'trip' | 'user'
    const [sortMenuAnchor, setSortMenuAnchor] = useState(null);

    const theme = useTheme();
    const isXXS = useMediaQuery('(max-width:320px)');   // ≤320px → Purpose + Status only
    const isMobile = useMediaQuery(theme.breakpoints.down('sm')); // <600px → mobile tier

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

    // ── View Dialog states (one per tab) ──
    const [advViewOpen, setAdvViewOpen] = useState(false);
    const [travelViewOpen, setTravelViewOpen] = useState(false);
    const [accViewOpen, setAccViewOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState(null);

    // ── Shared dialog-internal state ──
    const [ticketAmounts, setTicketAmounts] = useState({});
    const [priceCheckData, setPriceCheckData] = useState(null);
    const [approvalSettings, setApprovalSettings] = useState([]);
    const [ticketFile, setTicketFile] = useState({});
    const [ticketDesc, setTicketDesc] = useState({});
    const [mmtDialogError, setMmtDialogError] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [reasonModal, setReasonModal] = useState({ open: false, type: '', id: null });
    const [reason, setReason] = useState('');
    const [isEditingLines, setIsEditingLines] = useState(false);
    const [editingPurposeLines, setEditingPurposeLines] = useState([]);
    const [financeUpdateReason, setFinanceUpdateReason] = useState('');
    const [paymentFile, setPaymentFile] = useState(null);
    const [paymentDesc, setPaymentDesc] = useState('');
    const [finalPaidAmount, setFinalPaidAmount] = useState('');

    // Delete dialog
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletingReq, setDeletingReq] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteReason, setDeleteReason] = useState('');

    // Cancel dialog
    const [cancelOpen, setCancelOpen] = useState(false);
    const [cancelingReq, setCancelingReq] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [isCanceling, setIsCanceling] = useState(false);

    const [statusUserFilter, setStatusUserFilter] = useState('all');

    // Share menu
    const [anchorElShare, setAnchorElShare] = useState(null);
    const [shareRequest, setShareRequest] = useState(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [filterUser, setFilterUser] = useState('all');
    const [filterType, setFilterType] = useState('all'); // travel ticket type
    const [tripDateRange, setTripDateRange] = useState({ start: null, end: null });
    const [accomDateRange, setAccomDateRange] = useState({ start: null, end: null }); // check-in/check-out

    const getAdvanceDisplayAmount = (req) => {
        const history = safeParse(req.paymentHistory) || [];
        if (history.length > 0) {
            return history.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0);
        }
        // No payments cleared yet — fall back to the requested amount.
        return parseFloat(req.totalAmount) || 0;
    };

    const isPrivileged = useMemo(() => {
        if (!user) return false;
        const role = (user.role || '').toUpperCase();
        const dept = (user.department || '').toLowerCase();
        return role === 'CEO' || role === 'ADMIN' || role === 'SUPERADMIN' || role === 'MANAGER' || dept === 'accounts' || dept === 'finance';
    }, [user]);

    const hasExtendTopUp = (req) => (
        Array.isArray(req.topUpEntries) && req.topUpEntries.some(e => e && e.type === 'extend')
    );


    const fetchAll = async () => {
        setLoading(true);
        try {
            const [advRes, trvRes, accRes, settingsRes] = await Promise.all([
                (isPrivileged ? advanceRequestAPI.getAllRequests() : advanceRequestAPI.getMyRequests()).catch(() => null),
                (isPrivileged ? travelRequestAPI.getAllRequests() : travelRequestAPI.getMyRequests()).catch(() => null),
                (isPrivileged ? accommodationRequestAPI.getAllRequests() : accommodationRequestAPI.getMyRequests()).catch(() => null),
                approvalFlowSettingsAPI.getSettings().catch(() => null),
            ]);
            setAdvanceReqs(advRes?.data?.data || []);
            setTravelReqs(trvRes?.data?.data || []);
            setAccomReqs(accRes?.data?.data || []);
            setApprovalSettings(settingsRes?.data?.data || settingsRes?.data || []);
        } catch (err) {
            console.error('Error fetching requests:', err);
        } finally {
            setLoading(false);
        }
    };

    const USER_COLORS = ['#6366f1', '#0ea5e9', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#14b8a6'];

    // Add these filtered arrays before userAnalytics
    const approvedAdvanceReqs = useMemo(
        () => advanceReqs.filter(r => r.status === 'approved'),
        [advanceReqs]
    );
    const approvedTravelReqs = useMemo(
        () => travelReqs.filter(r => ['approved', 'confirmed'].includes(r.status)),
        [travelReqs]
    );
    const approvedAccomReqs = useMemo(
        () => accomReqs.filter(r => ['approved', 'confirmed'].includes(r.status)),
        [accomReqs]
    );


    const userAnalytics = useMemo(() => {
        const userMap = {};
        const getUserName = (req) => {
            const u = req.requester || req.user;
            return u ? (`${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || 'Unknown') : 'Unknown';
        };

        const bump = (req, key, amtKey, amount) => {
            const name = getUserName(req);
            if (!userMap[name]) userMap[name] = { advanceTrips: 0, travelTrips: 0, accomTrips: 0, advanceAmount: 0, travelAmount: 0, accomAmount: 0 };
            userMap[name][key] += 1;
            userMap[name][amtKey] += amount;
        };

        approvedAdvanceReqs.forEach(r => bump(r, 'advanceTrips', 'advanceAmount', getAdvanceDisplayAmount(r)));
        approvedTravelReqs.forEach(r => bump(r, 'travelTrips', 'travelAmount'));
        approvedAccomReqs.forEach(r => bump(r, 'accomTrips', 'accomAmount'));

        const rows = Object.entries(userMap).map(([name, v]) => ({
            name,
            totalTrips: v.advanceTrips + v.travelTrips + v.accomTrips,
            ...v
        })).sort((a, b) => b.totalTrips - a.totalTrips);

        const moduleTotals = [
            { name: 'Advance', value: approvedAdvanceReqs.reduce((s, r) => s + getAdvanceDisplayAmount(r), 0), color: '#6366f1' },
            { name: 'Travel', value: approvedTravelReqs.reduce((s, r) => s + (parseFloat(r.totalAmount) || 0), 0), color: '#0ea5e9' },
            { name: 'Accommodation', value: approvedAccomReqs.reduce((s, r) => s + (parseFloat(r.totalAmount) || 0), 0), color: '#f59e0b' },
        ];

        return { rows, moduleTotals, grandTotal: moduleTotals.reduce((s, m) => s + m.value, 0) };
    }, [approvedAdvanceReqs, approvedTravelReqs, approvedAccomReqs]);

    const STATUS_BUCKETS = [
        { key: 'pending', label: 'Pending', color: '#f59e0b' },
        { key: 'approved', label: 'Approved', color: '#10b981' },
        { key: 'rejected', label: 'Rejected', color: '#ef4444' },
        { key: 'returned', label: 'Returned', color: '#d97706' },
        { key: 'cancelled', label: 'Cancelled', color: '#dc2626' },
    ];

    const classifyStatus = (status) => {
        const s = String(status || '').toLowerCase();
        if (s.includes('pending') || s === 'draft' || s === 'price_checking') return 'pending';
        if (s === 'approved' || s === 'confirmed') return 'approved';
        if (s === 'rejected') return 'rejected';
        if (s === 'returned') return 'returned';
        if (s === 'cancelled') return 'cancelled';
        return 'pending';
    };

    const getReqUserName = (req) => {
        const u = req.requester || req.user;
        return u ? (`${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || 'Unknown') : 'Unknown';
    };

    const emptyModuleStats = () => ({
        pending: { count: 0, amount: 0 }, approved: { count: 0, amount: 0 },
        rejected: { count: 0, amount: 0 }, returned: { count: 0, amount: 0 },
        cancelled: { count: 0, amount: 0 }, totalCount: 0, totalAmount: 0,
    });

    const bumpModuleStats = (stats, req, moduleKey) => {
        const bucket = classifyStatus(req.status);
        const amt = moduleKey === 'advance' ? getAdvanceDisplayAmount(req) : (parseFloat(req.totalAmount) || 0);
        stats[bucket].count += 1;
        stats[bucket].amount += amt;
        stats.totalCount += 1;
        stats.totalAmount += amt;
    };

    // Per-user status analytics: { all: {advance, travel, accommodation}, byUser: { [name]: {advance, travel, accommodation} } }
    const statusAnalyticsByUser = useMemo(() => {
        const all = { advance: emptyModuleStats(), travel: emptyModuleStats(), accommodation: emptyModuleStats() };
        const byUser = {};

        const process = (reqs, moduleKey) => {
            reqs.forEach(r => {
                bumpModuleStats(all[moduleKey], r, moduleKey);
                const name = getReqUserName(r);
                if (!byUser[name]) byUser[name] = { advance: emptyModuleStats(), travel: emptyModuleStats(), accommodation: emptyModuleStats() };
                bumpModuleStats(byUser[name][moduleKey], r, moduleKey);
            });
        };

        process(advanceReqs, 'advance');
        process(travelReqs, 'travel');
        process(accomReqs, 'accommodation');

        const userNames = Object.keys(byUser).sort();

        return { all, byUser, userNames };
    }, [advanceReqs, travelReqs, accomReqs]);

    // The stats currently being displayed, based on the dropdown selection
    const activeStatusStats = useMemo(() => {
        if (statusUserFilter === 'all') return statusAnalyticsByUser.all;
        return statusAnalyticsByUser.byUser[statusUserFilter] || { advance: emptyModuleStats(), travel: emptyModuleStats(), accommodation: emptyModuleStats() };
    }, [statusUserFilter, statusAnalyticsByUser]);

    const calcNights = (checkIn, checkOut) => {
        if (!checkIn || !checkOut) return 0;
        const start = new Date(checkIn);
        const end = new Date(checkOut);
        const diffMs = end - start;
        const nights = Math.round(diffMs / (1000 * 60 * 60 * 24));
        return nights > 0 ? nights : 0;
    };


    useEffect(() => {
        fetchAll();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isPrivileged]);

    const allCurrentList = useMemo(() => [
        ...advanceReqs.map(req => ({ ...req, _moduleTab: 0 })),
        ...travelReqs.map(req => ({ ...req, _moduleTab: 1 })),
        ...accomReqs.map(req => ({ ...req, _moduleTab: 2 })),
    ], [advanceReqs, travelReqs, accomReqs]);

    const currentList = useMemo(() => {
        if (primaryTab === 0) return allCurrentList;
        if (primaryTab === 1) return advanceReqs;
        if (primaryTab === 2) return travelReqs;
        if (primaryTab === 3) return accomReqs;
        return [];
    }, [primaryTab, advanceReqs, travelReqs, accomReqs, allCurrentList]);

    const filteredList = useMemo(() => {
        return currentList.filter(req => {
            const moduleTab = getRequestModuleTab(req, primaryTab);
            if (moduleTab === 0 && extendTripOnly && !hasExtendTopUp(req)) return false;

            if (secondaryTab !== 'all') {
                const s = String(req.status).toLowerCase();
                const matchesSecondary = secondaryTab === 'pending'
                    ? (s.includes('pending') || s === 'draft' || s === 'price_checking')
                    : s === secondaryTab;
                if (!matchesSecondary) return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.trim().toLowerCase();
                const refId = String(req.requestCode || req.TRnumber || req.ACnumber || req.ADnumber || `#${req.id}`).toLowerCase();
                const purpose = String(req.tripPurpose || '').toLowerCase();
                if (!refId.includes(q) && !purpose.includes(q)) return false;
            }

            if (filterUser !== 'all') {
                const u = req.requester || req.user;
                const name = u ? (`${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username) : '';
                if (name !== filterUser) return false;
            }

            if (moduleTab === 1 && filterType !== 'all') {
                const items = parseLineItems(req.lineItems);
                const hasType = items.some(item => String(item.category || '').toLowerCase() === filterType.toLowerCase());
                if (!hasType) return false;
            }

            if (tripDateRange.start && tripDateRange.end) {
                const reqStart = req.startDate ? new Date(req.startDate) : null;
                const reqEnd = req.endDate ? new Date(req.endDate) : null;
                if (!reqStart || !reqEnd) return false;
                if (reqEnd < tripDateRange.start || reqStart > tripDateRange.end) return false;
            }

            if (moduleTab === 2 && accomDateRange.start && accomDateRange.end) {
                const lines = parseAccomLines(req.accomLines);
                const matches = lines.some(line => {
                    const ci = line.checkIn ? new Date(line.checkIn) : null;
                    const co = line.checkOut ? new Date(line.checkOut) : null;
                    if (!ci || !co) return false;
                    return !(co < accomDateRange.start || ci > accomDateRange.end);
                });
                if (!matches) return false;
            }

            return true;
        });
    }, [currentList, secondaryTab, primaryTab, extendTripOnly, searchQuery, filterUser, filterType, tripDateRange, accomDateRange]);

    const tripGroups = useMemo(() => {
        const groups = new Map();

        filteredList.forEach(req => {
            const requester = req.requester || req.user || {};
            const requesterName = requester.firstName || requester.lastName
                ? `${requester.firstName || ''} ${requester.lastName || ''}`.trim()
                : (requester.username || '-');
            const routeValue = getTripRouteSummary(req);

            // ✅ Route removed from the key — it's formatted differently per module
            // (Advance uses "A -> B", Travel/Accommodation use "A → B"), so including it
            // was splitting the SAME trip into separate groups.
            const key = `${String(req.tripPurpose || '').trim().toLowerCase()}|${String(req.startDate || '').trim()}|${String(req.endDate || '').trim()}|${String(requester.id || requester.username || '')}`;

            if (!groups.has(key)) {
                groups.set(key, {
                    key,
                    tripPurpose: req.tripPurpose || '-',
                    startDate: req.startDate,
                    endDate: req.endDate,
                    requestedBy: requesterName,
                    amount: 0,
                    routeLabel: routeValue || '-',
                    requests: [],
                    counts: { advance: 0, travel: 0, accommodation: 0 },
                });
            }

            const group = groups.get(key);
            group.requests.push(req);
            group.amount += getRequestDisplayAmount(req);

            // ✅ Prefer a "real" route (Travel/Accommodation's from→to) over Advance's
            // combined location string for the group's displayed route label, so the
            // header shows a consistent, more informative route once available.
            if ((group.routeLabel === '-' || !group.routeLabel) && routeValue && routeValue !== '-') {
                group.routeLabel = routeValue;
            }

            const moduleTab = getRequestModuleTab(req, 0);
            if (moduleTab === 0) group.counts.advance += 1;
            if (moduleTab === 1) group.counts.travel += 1;
            if (moduleTab === 2) group.counts.accommodation += 1;
        });

        return Array.from(groups.values())
            .map(group => ({
                ...group,
                requests: [...group.requests].sort((a, b) => {
                    const moduleDiff = getRequestModuleTab(a, 0) - getRequestModuleTab(b, 0);
                    if (moduleDiff !== 0) return moduleDiff;
                    return String(a.requestCode || a.TRnumber || a.ACnumber || a.id).localeCompare(String(b.requestCode || b.TRnumber || b.ACnumber || b.id));
                }),
            }))
            .sort((a, b) => {
                let cmp = 0;
                if (sortBy === 'name') {
                    cmp = String(a.tripPurpose || '').localeCompare(String(b.tripPurpose || ''));
                } else if (sortBy === 'amount') {
                    cmp = a.amount - b.amount;
                } else { // 'date'
                    cmp = new Date(a.startDate || 0) - new Date(b.startDate || 0);
                }
                return sortOrder === 'asc' ? cmp : -cmp;
            });
    }, [filteredList, sortBy, sortOrder]);

    const displayGroups = useMemo(() => {
        if (groupBy !== 'user') {
            return [{ key: 'all', label: null, trips: tripGroups }];
        }
        const byUser = new Map();
        tripGroups.forEach(g => {
            const key = g.requestedBy || 'Unknown';
            if (!byUser.has(key)) byUser.set(key, []);
            byUser.get(key).push(g);
        });
        return Array.from(byUser.entries()).map(([userName, trips]) => ({
            key: userName,
            label: userName,
            trips,
        }));
    }, [tripGroups, groupBy]);

    const uniqueUsers = useMemo(() => {
        const names = new Set();
        currentList.forEach(req => {
            const u = req.requester || req.user;
            const name = u ? (`${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username) : null;
            if (name) names.add(name);
        });
        return Array.from(names).sort();
    }, [currentList]);

    const uniqueTicketTypes = useMemo(() => {
        if (primaryTab !== 1) return [];
        const types = new Set();
        travelReqs.forEach(req => {
            parseLineItems(req.lineItems).forEach(item => {
                if (item.category) types.add(item.category);
            });
        });
        return Array.from(types).sort();
    }, [travelReqs, primaryTab]);

    const tabCounts = useMemo(() => {
        const counts = { all: currentList.length, pending: 0, approved: 0, rejected: 0, returned: 0, cancelled: 0 };
        currentList.forEach(req => {
            const s = String(req.status || '').toLowerCase();
            if (s.includes('pending') || s === 'draft' || s === 'price_checking') counts.pending++;
            if (s === 'approved' || s === 'confirmed') counts.approved++;
            if (s === 'rejected') counts.rejected++;
            if (s === 'returned') counts.returned++;
            if (s === 'cancelled') counts.cancelled++;
        });
        return counts;
    }, [currentList]);

    const requiresPriceCheck = (req, primaryTab) => {
        if (primaryTab !== 1) return true; // Accommodation unchanged
        const items = parseLineItems(req.lineItems);
        return items.some(item => String(item.category || '').toLowerCase() === 'air travel');
    };


    const handlePrimaryChange = (_, newValue) => {
        setPrimaryTab(newValue);
        setSecondaryTab('all');
        if (newValue !== 1) setExtendTripOnly(false);
        setFilterType('all');
        setFilterUser('all');
        setSearchQuery('');
        setTripDateRange({ start: null, end: null });
        setAccomDateRange({ start: null, end: null });
    };
    const handleSecondaryChange = (_, newValue) => setSecondaryTab(newValue);

    // ── Get the correct API for the active tab ──
    const getApi = (reqOrModule) => {
        const moduleTab = typeof reqOrModule === 'number' ? reqOrModule : getRequestModuleTab(reqOrModule, primaryTab);
        return moduleTab === 0 ? advanceRequestAPI : moduleTab === 1 ? travelRequestAPI : accommodationRequestAPI;
    };

    // ── VIEW handlers (per tab) ──
    const handleAdvView = (request) => {
        setSelectedRequest(request);
        setAdvViewOpen(true);
    };

    const handleTravelView = (request) => {
        setSelectedRequest(request);
        const lineItems = parseLineItems(request.lineItems);
        const amounts = {};
        lineItems.forEach((item, idx) => { amounts[idx] = item.amount || 0; });
        setTicketAmounts(amounts);

        const isFinance = user?.department === 'Accounts' || user?.department === 'Finance';
        if (request.status === 'price_checking' && isFinance) {
            setPriceCheckData({
                lineItems: [...lineItems],
                totalAmount: request.totalAmount,
                startDate: request.startDate,
                endDate: request.endDate
            });
        } else {
            setPriceCheckData(null);
        }
        setTravelViewOpen(true);
    };

    const handleAccView = (request) => {
        setSelectedRequest(request);
        const lines = parseAccomLines(request.accomLines);
        const amounts = {};
        lines.forEach((line, idx) => { amounts[idx] = line.costPerDay || 0; });
        setTicketAmounts(amounts);

        const dept = (user?.department || '').toLowerCase();
        const isFinance = dept === 'accounts' || dept === 'finance';
        if (request.status === 'price_checking' && isFinance) {
            setPriceCheckData({
                accomLines: [...lines],
                totalAmount: request.totalAmount,
                startDate: request.startDate,
                endDate: request.endDate,
                from: request.from,
                to: request.to
            });
        } else {
            setPriceCheckData(null);
        }
        setAccViewOpen(true);
    };

    // ── Unified dispatcher passed to Row ──
    const handleView = (req) => {
        const moduleTab = getRequestModuleTab(req, primaryTab);
        if (moduleTab === 0) handleAdvView(req);
        if (moduleTab === 1) handleTravelView(req);
        if (moduleTab === 2) handleAccView(req);
    };

    // ── Edit ──
    const handleEdit = (req) => {
        const moduleTab = getRequestModuleTab(req, primaryTab);
        navigate('/expense_request', {
            state: {
                isEditing: true,
                requestId: req.id,
                tab: moduleTab === 0 ? 'advance' : moduleTab === 1 ? 'travel' : 'accommodation',
            }
        });
    };

    // ── Delete ──
    const isCeoUser = (user?.role || '').toUpperCase() === 'CEO';
    const handleAskDelete = (req) => { setDeletingReq(req); setDeleteReason(''); setDeleteOpen(true); };

    const handleConfirmDelete = async () => {
        if (!deletingReq) return;
        const role = (user?.role || '').toUpperCase();
        // For non-CEO, reason is required
        if (role !== 'CEO' && !deleteReason.trim()) {
            setSnackbar({ open: true, message: 'Please provide a reason for deletion', severity: 'warning' });
            return;
        }
        setIsDeleting(true);
        try {
            const reason = deleteReason.trim() || 'Deleted from list';
            await getApi(deletingReq).deleteRequest(deletingReq.id, reason);
            const isCeo = role === 'CEO';
            setSnackbar({ open: true, message: isCeo ? 'Request permanently deleted' : 'Request deleted successfully', severity: 'success' });
            setDeleteOpen(false);
            setDeletingReq(null);
            setDeleteReason('');
            fetchAll();
        } catch (error) {
            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to delete request', severity: 'error' });
        } finally {
            setIsDeleting(false);
        }
    };

    // ── Cancel ──
    const handleCancelReq = (req) => { setCancelingReq(req); setCancelReason(''); setCancelOpen(true); };

    const handleConfirmCancel = async () => {
        if (!cancelingReq || !cancelReason.trim()) return;
        setIsCanceling(true);
        try {
            await getApi(cancelingReq).cancelRequest(cancelingReq.id, cancelReason.trim());
            setSnackbar({ open: true, message: 'Request cancelled successfully', severity: 'success' });
            setCancelOpen(false);
            setCancelingReq(null);
            setCancelReason('');
            fetchAll();
        } catch (error) {
            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to cancel request', severity: 'error' });
        } finally {
            setIsCanceling(false);
        }
    };

    // ── Share ──
    const handleShareTicket = (event, req) => { setAnchorElShare(event.currentTarget); setShareRequest(req); };
    const handleShareClose = () => { setAnchorElShare(null); setShareRequest(null); };

    const getShareImagePath = (req) => {
        const moduleTab = getRequestModuleTab(req, primaryTab);
        if (moduleTab === 0) {
            const paymentData = safeParse(req.paymentCleared);
            return paymentData?.screenshot || req.paymentScreenshot || '';
        }
        if (moduleTab === 1) return req.ticketDetailsPath || '';
        if (moduleTab === 2) return req.accImageDetail || '';
        return '';
    };

    const handleWhatsAppShare = () => {
        if (!shareRequest) return;
        const refId = shareRequest.requestCode || shareRequest.TRnumber || shareRequest.ACnumber || `#${shareRequest.id}`;
        const imagePath = getShareImagePath(shareRequest);
        let message = `*Request Details (${refId})*\n\n`;
        message += `Purpose: ${shareRequest.tripPurpose || '-'}\n`;
        message += `Amount: ₹${parseFloat(shareRequest.totalAmount || 0).toLocaleString('en-IN')}\n`;
        if (imagePath) message += `Document: ${API_BASE}/${imagePath}\n`;
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, '_blank');
        handleShareClose();
    };

    const handleEmailShare = () => {
        if (!shareRequest) return;
        const refId = shareRequest.requestCode || shareRequest.TRnumber || shareRequest.ACnumber || `#${shareRequest.id}`;
        const imagePath = getShareImagePath(shareRequest);
        const subject = `Request Details - ${refId}`;
        let body = `Hi,\n\nPlease find the request details below:\n\n`;
        body += `Purpose: ${shareRequest.tripPurpose || '-'}\n`;
        body += `Amount: ₹${parseFloat(shareRequest.totalAmount || 0).toLocaleString('en-IN')}\n`;
        if (imagePath) body += `Document: ${API_BASE}/${imagePath}\n`;
        body += `\nRegards.`;
        window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
        handleShareClose();
    };

    // ── Approve / Reject / Return (used inside dialogs) ──
    const handleApprove = async (id, currentStatus) => {
        const isFinance = user?.department === 'Accounts' || user?.department === 'Finance' || (user?.department || '').toLowerCase() === 'accounts';
        const activeModule = getRequestModuleTab(selectedRequest, primaryTab);
        if (activeModule !== 0 && currentStatus === 'price_checking' && isFinance) {
            setReasonModal({ open: true, type: 'APPROVE', id });
            return;
        }
        setIsProcessing(true);
        try {
            await getApi(selectedRequest).approveRequest(id, 'Approved through dashboard');
            setSnackbar({ open: true, message: 'Request approved successfully', severity: 'success' });
            setAdvViewOpen(false); setTravelViewOpen(false); setAccViewOpen(false);
            fetchAll();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Approval failed', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleActionSubmit = async () => {
        if (!reason && reasonModal.type !== 'APPROVE') {
            setSnackbar({ open: true, message: 'Please provide a reason', severity: 'warning' });
            return;
        }
        setIsProcessing(true);
        try {
            const api = getApi(selectedRequest);
            if (reasonModal.type === 'APPROVE') await api.approveRequest(reasonModal.id, reason);
            else if (reasonModal.type === 'REJECT') await api.rejectRequest(reasonModal.id, reason);
            else if (reasonModal.type === 'RETURN') await api.returnRequest(reasonModal.id, reason);

            setSnackbar({ open: true, message: `Request ${reasonModal.type.toLowerCase()}d successfully`, severity: 'success' });
            setReasonModal({ open: false, type: '', id: null });
            setReason('');
            setAdvViewOpen(false); setTravelViewOpen(false); setAccViewOpen(false);
            fetchAll();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Action failed', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    // ── Advance-specific: Clear payment ──
    const handleClearPayment = async () => {
        if (!paymentFile) {
            setSnackbar({ open: true, message: 'Payment screenshot is required', severity: 'error' });
            return;
        }
        setIsProcessing(true);
        try {
            const formData = new FormData();
            formData.append('paymentFile', paymentFile);
            formData.append('description', paymentDesc);
            const adjustedTotal = editingPurposeLines.length > 0 ? editingPurposeLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0) : 0;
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
            setAdvViewOpen(false);
            setPaymentFile(null); setPaymentDesc(''); setFinalPaidAmount('');
            setEditingPurposeLines([]); setIsEditingLines(false);
            fetchAll();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Clearing payment failed', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleUpdateLinesAndApprove = async () => {
        if (!financeUpdateReason) {
            setSnackbar({ open: true, message: 'Please provide a reason for the adjustment', severity: 'warning' });
            return;
        }
        try {
            setIsProcessing(true);
            const totalAmount = editingPurposeLines.reduce((sum, line) => sum + (parseFloat(line.amount) || 0), 0);
            await advanceRequestAPI.updateRequest(selectedRequest.id, { purposeLines: editingPurposeLines, totalAmount, financeUpdateReason });
            if (selectedRequest.status !== 'pending_payment') {
                await advanceRequestAPI.approveRequest(selectedRequest.id, financeUpdateReason);
                setSnackbar({ open: true, message: 'Updated and Approved successfully', severity: 'success' });
            } else {
                setSnackbar({ open: true, message: 'Adjustments saved successfully', severity: 'success' });
            }
            setIsEditingLines(false);
            setFinanceUpdateReason('');
            fetchAll();
            setAdvViewOpen(false);
        } catch (err) {
            setSnackbar({ open: true, message: 'Failed to update request', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    // ── Travel/Accom: Price check line update ──
    const updatePriceCheckItem = (idx, field, value) => {
        setPriceCheckData(prev => {
            if (getRequestModuleTab(selectedRequest, primaryTab) === 1) {
                const newItems = [...prev.lineItems];
                newItems[idx] = { ...newItems[idx], [field]: value };
                let newTotal = prev.totalAmount;
                if (field === 'amount') newTotal = newItems.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
                return { ...prev, lineItems: newItems, totalAmount: newTotal };
            } else {
                const newItems = [...prev.accomLines];
                newItems[idx] = { ...newItems[idx], [field]: value };
                let newTotal = prev.totalAmount;
                if (field === 'costPerDay') {
                    newTotal = newItems.reduce((sum, item) => {
                        const start = new Date(item.checkIn);
                        const end = new Date(item.checkOut);
                        const days = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
                        return sum + (parseFloat(item.costPerDay) * days || 0);
                    }, 0);
                }
                return { ...prev, accomLines: newItems, totalAmount: newTotal };
            }
        });
    };

    const handlePriceCheck = async () => {
        if (!selectedRequest || !priceCheckData) return;
        setIsProcessing(true);
        try {
            if (getRequestModuleTab(selectedRequest, primaryTab) === 1) {
                await travelRequestAPI.priceCheck(selectedRequest.id, {
                    lineItems: priceCheckData.lineItems,
                    totalAmount: priceCheckData.totalAmount,
                    startDate: priceCheckData.startDate,
                    endDate: priceCheckData.endDate,
                    reason: reason || 'Price checked and updated by Finance'
                });
            } else {
                await accommodationRequestAPI.priceCheck(selectedRequest.id, {
                    accomLines: priceCheckData.accomLines,
                    totalAmount: priceCheckData.totalAmount,
                    startDate: priceCheckData.startDate,
                    endDate: priceCheckData.endDate,
                    from: priceCheckData.from,
                    to: priceCheckData.to,
                    reason: reason || 'Price checked and updated by Finance'
                });
            }
            setSnackbar({ open: true, message: 'Price check completed and sent to CEO', severity: 'success' });
            setTravelViewOpen(false); setAccViewOpen(false);
            setReason('');
            fetchAll();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Error in price check', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    // ── Header Columns — unchanged ──
    // const commonHeaders = (
    //     <>
    //         <TableCell>Ref ID</TableCell>
    //         <TableCell>Trip Purpose</TableCell>
    //         <TableCell>Date Range</TableCell>
    //         <TableCell>Status</TableCell>
    //         <TableCell>Requested By</TableCell>
    //     </>
    // );

    const getRefLabel = () => primaryTab === 1 ? 'Adv No' : primaryTab === 2 ? 'TR No' : primaryTab === 3 ? 'AC No' : 'Ref No';

    const responsiveHeaders = (
        <TableRow sx={{ '& .MuiTableCell-root': { bgcolor: '#f8fafc', fontWeight: 800, fontSize: 11, color: '#475569', letterSpacing: '0.5px', textTransform: 'uppercase', borderBottom: '2px solid #e2e8f0', py: 1.5 } }}>
            {isXXS ? (
                <>
                    <TableCell>Trip Purpose</TableCell>
                    <TableCell>Status</TableCell>
                </>
            ) : isMobile ? (
                <>
                    <TableCell>Trip Purpose</TableCell>
                    <TableCell>{getRefLabel()}</TableCell>
                    <TableCell>Status</TableCell>
                </>
            ) : (
                <>
                    <TableCell>{getRefLabel()}</TableCell>
                    <TableCell>Trip Purpose</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Date Range</TableCell>
                    <TableCell>Amount</TableCell>
                    <TableCell>Requested By</TableCell>
                </>
            )}
            <TableCell align="center" width={44} />
        </TableRow>
    );

    const specificHeaders = () => {
        if (primaryTab === 1) return (<><TableCell>Amount</TableCell><TableCell>Location</TableCell></>);
        if (primaryTab === 2) return (<><TableCell>Mode</TableCell><TableCell>Route</TableCell><TableCell>Est. Amount</TableCell></>);
        if (primaryTab === 3) return (<><TableCell>From → To</TableCell><TableCell>Hotel Preference</TableCell><TableCell>Amount</TableCell></>);
        return null;
    };

    const selectedModuleTab = selectedRequest ? getRequestModuleTab(selectedRequest, primaryTab) : null;

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, minHeight: '100vh', bgcolor: '#f8fafc' }}>
            <Box sx={{ maxWidth: 1400, mx: 'auto' }}>

                <Box mb={3}>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#0f172a', mb: 0.5, letterSpacing: '-0.3px' }}>Booking Details</Typography>
                    <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 500 }}>View and manage all Advance, Travel, and Accommodation requests in one place.</Typography>
                </Box>

                <Box sx={{ mb: 3, p: 2, borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#fff' }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Trip-wise structure
                    </Typography>
                    <Typography sx={{ fontSize: 13, color: '#64748b', mt: 0.5 }}>
                        Each trip is shown with its advance, travel, and accommodation requests grouped underneath it.
                    </Typography>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 2 }}>
                        {[
                            { label: 'All', value: 0 },
                            { label: 'Advance', value: 1 },
                            { label: 'Travel', value: 2 },
                            { label: 'Accommodation', value: 3 },
                        ].map(option => (
                            <Button
                                key={option.value}
                                size="small"
                                variant={primaryTab === option.value ? 'contained' : 'outlined'}
                                onClick={() => {
                                    setPrimaryTab(option.value);
                                    setSecondaryTab('all');
                                }}
                                sx={{
                                    textTransform: 'none', fontWeight: 700,
                                    bgcolor: primaryTab === option.value ? '#0f172a' : '#fff',
                                    color: primaryTab === option.value ? '#fff' : '#0f172a',
                                    borderColor: '#d1d5db',
                                    '&:hover': { bgcolor: primaryTab === option.value ? '#0f172a' : '#f8fafc' },
                                }}
                            >
                                {option.label}
                            </Button>
                        ))}
                    </Stack>
                </Box>

                <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                    <Box sx={{ p: 2.5, borderBottom: '1px solid #e2e8f0', bgcolor: '#fff' }}>
                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={6} md={3}>
                                <TextField
                                    fullWidth size="small" placeholder="Search by request code, purpose"
                                    value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                                />
                            </Grid>

                            <Grid item xs={12} sm={6} md={3}>
                                <TextField
                                    select fullWidth size="small" label="Filter by User"
                                    value={filterUser} onChange={(e) => setFilterUser(e.target.value)}
                                >
                                    <MenuItem value="all">All Users</MenuItem>
                                    {uniqueUsers.map(name => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                                </TextField>
                            </Grid>

                            {primaryTab === 2 && (
                                <Grid item xs={12} sm={6} md={3}>
                                    <TextField
                                        select fullWidth size="small" label="Filter by Type"
                                        value={filterType} onChange={(e) => setFilterType(e.target.value)}
                                    >
                                        <MenuItem value="all">All Types</MenuItem>
                                        {uniqueTicketTypes.map(type => <MenuItem key={type} value={type}>{type}</MenuItem>)}
                                    </TextField>
                                </Grid>
                            )}

                            <Grid item xs={12} sm={6} md={3}>
                                <DateRangePickerButton
                                    label="Trip Period"
                                    icon={<CalendarIcon sx={{ fontSize: 18 }} />}
                                    value={tripDateRange}
                                    onChange={setTripDateRange}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <Box
                                    onClick={() => setExtendTripOnly(prev => !prev)}
                                    sx={{
                                        height: 40,
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        cursor: 'pointer', px: 1.75, borderRadius: 2,
                                        bgcolor: extendTripOnly ? '#fff7ed' : '#fff',
                                        border: `1px solid ${extendTripOnly ? '#f59e0b' : '#e2e8f0'}`,
                                        transition: 'all 0.15s',
                                    }}
                                >
                                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: extendTripOnly ? '#b45309' : '#64748b' }}>
                                        Extend Trip Only
                                    </Typography>
                                    <Box sx={{
                                        width: 34, height: 18, borderRadius: 10, position: 'relative', flexShrink: 0,
                                        bgcolor: extendTripOnly ? '#f59e0b' : '#cbd5e1', transition: 'background-color 0.2s',
                                    }}>
                                        <Box sx={{
                                            position: 'absolute', top: 2, left: extendTripOnly ? 18 : 2,
                                            width: 14, height: 14, borderRadius: '50%', bgcolor: '#fff',
                                            boxShadow: '0 1px 2px rgba(0,0,0,0.3)', transition: 'left 0.2s',
                                        }} />
                                    </Box>
                                </Box>
                            </Grid>

                            {primaryTab === 3 && (
                                <Grid item xs={12} sm={6} md={3}>
                                    <DateRangePickerButton
                                        label="Check-in / Check-out"
                                        icon={<HotelIcon sx={{ fontSize: 18 }} />}
                                        value={accomDateRange}
                                        onChange={setAccomDateRange}
                                    />
                                </Grid>
                            )}
                        </Grid>
                    </Box>
                    <Box sx={{ bgcolor: '#f8fafc', px: 2, py: 0.75, borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                        <Tabs
                            value={secondaryTab} onChange={handleSecondaryChange} variant="scrollable" scrollButtons="auto"
                            sx={{
                                minHeight: 38,
                                '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: 12, minHeight: 38, py: 0, px: 1.5, borderRadius: 6, mr: 0.5, color: '#64748b', '&:hover': { bgcolor: '#e2e8f0' } },
                                '& .Mui-selected': { color: '#0f172a !important', bgcolor: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
                                '& .MuiTabs-indicator': { display: 'none' },
                            }}
                        >
                            {SECONDARY_TABS.map(tab => (
                                <Tab
                                    key={tab.key} value={tab.key}
                                    label={
                                        <Stack direction="row" alignItems="center" spacing={0.75}>
                                            <span>{tab.label}</span>
                                            {tabCounts[tab.key] > 0 && (
                                                <Box component="span" sx={{
                                                    fontSize: 10, fontWeight: 800, bgcolor: tab.key === secondaryTab ? '#0f172a' : '#e2e8f0', color: tab.key === secondaryTab ? '#fff' : '#475569',
                                                    borderRadius: 10, px: 0.75, py: 0.15, lineHeight: 1.6, minWidth: 18, textAlign: 'center'
                                                }}>
                                                    {tabCounts[tab.key]}
                                                </Box>
                                            )}
                                        </Stack>
                                    }
                                />
                            ))}
                        </Tabs>

                        {/* ✅ NEW: Sort / Group-by control */}
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<SwapVertIcon sx={{ fontSize: 16 }} />}
                            endIcon={<KeyboardArrowDownIcon sx={{ fontSize: 16 }} />}
                            onClick={(e) => setSortMenuAnchor(e.currentTarget)}
                            sx={{
                                textTransform: 'none', fontWeight: 700, fontSize: 12,
                                borderColor: '#d1d5db', color: '#334155', borderRadius: 2,
                                '&:hover': { borderColor: '#94a3b8', bgcolor: '#f1f5f9' },
                            }}
                        >
                            Sort
                        </Button>

                        <Menu
                            anchorEl={sortMenuAnchor}
                            open={Boolean(sortMenuAnchor)}
                            onClose={() => setSortMenuAnchor(null)}
                            PaperProps={{ sx: { minWidth: 220, borderRadius: 2, mt: 0.5 } }}
                        >
                            <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: 10, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Sort by
                            </Typography>
                            {[
                                { key: 'name', label: 'Trip Purpose (Name)' },
                                { key: 'date', label: 'Trip Date' },
                                { key: 'amount', label: 'Total Amount' },
                            ].map(opt => (
                                <MenuItem
                                    key={opt.key}
                                    onClick={() => { setSortBy(opt.key); setSortMenuAnchor(null); }}
                                    sx={{ fontSize: 13, fontWeight: sortBy === opt.key ? 700 : 500, display: 'flex', gap: 1 }}
                                >
                                    <Box sx={{ width: 18, display: 'flex', justifyContent: 'center' }}>
                                        {sortBy === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0b79ff' }} />}
                                    </Box>
                                    {opt.label}
                                </MenuItem>
                            ))}

                            <Divider sx={{ my: 0.5 }} />

                            {[
                                { key: 'asc', label: 'Ascending' },
                                { key: 'desc', label: 'Descending' },
                            ].map(opt => (
                                <MenuItem
                                    key={opt.key}
                                    onClick={() => { setSortOrder(opt.key); setSortMenuAnchor(null); }}
                                    sx={{ fontSize: 13, fontWeight: sortOrder === opt.key ? 700 : 500, display: 'flex', gap: 1 }}
                                >
                                    <Box sx={{ width: 18, display: 'flex', justifyContent: 'center' }}>
                                        {sortOrder === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0b79ff' }} />}
                                    </Box>
                                    {opt.label}
                                </MenuItem>
                            ))}

                            <Divider sx={{ my: 0.5 }} />

                            <Typography sx={{ px: 2, pt: 0.5, pb: 0.5, fontSize: 10, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Group by
                            </Typography>
                            {[
                                { key: 'trip', label: 'Trip' },
                                { key: 'user', label: 'Requested By' },
                            ].map(opt => (
                                <MenuItem
                                    key={opt.key}
                                    onClick={() => { setGroupBy(opt.key); setSortMenuAnchor(null); }}
                                    sx={{ fontSize: 13, fontWeight: groupBy === opt.key ? 700 : 500, display: 'flex', gap: 1 }}
                                >
                                    <Box sx={{ width: 18, display: 'flex', justifyContent: 'center' }}>
                                        {groupBy === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0b79ff' }} />}
                                    </Box>
                                    {opt.label}
                                </MenuItem>
                            ))}
                        </Menu>

                    </Box>

                    <CardContent sx={{ p: 0 }}>
                        {loading ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', p: 10, gap: 2 }}>
                                <CircularProgress size={28} thickness={4} sx={{ color: '#0ea5e9' }} />
                                <Typography sx={{ color: '#94a3b8', fontSize: 14, fontWeight: 600 }}>Loading requests…</Typography>
                            </Box>
                        ) : filteredList.length === 0 ? (
                            <Box sx={{ p: 10, textAlign: 'center' }}>
                                <Typography sx={{ fontSize: 32, mb: 1 }}>📭</Typography>
                                <Typography sx={{ fontSize: 14, color: '#64748b', fontWeight: 700 }}>No {SECONDARY_TABS.find(t => t.key === secondaryTab)?.label || ''} requests found.</Typography>
                                <Typography sx={{ fontSize: 13, color: '#94a3b8', mt: 0.5 }}>Try switching to a different filter above.</Typography>
                            </Box>
                        ) : (
                            <TableContainer sx={{ maxHeight: 560, overflowY: 'auto' }}>
                                <Table stickyHeader size="small">
                                    <TableHead>
                                        {responsiveHeaders}
                                    </TableHead>
                                    <TableBody>
                                        {displayGroups.map((dGroup) => (
                                            <React.Fragment key={dGroup.key}>
                                                {dGroup.label && (
                                                    <TableRow sx={{ bgcolor: '#0f172a' }}>
                                                        <TableCell colSpan={isXXS ? 3 : isMobile ? 4 : 8} sx={{ py: 1, borderBottom: 'none' }}>
                                                            <Typography sx={{ fontWeight: 800, fontSize: 12, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                                                👤 {dGroup.label}
                                                            </Typography>
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                                {dGroup.trips.map((group, groupIndex) => (
                                                    <React.Fragment key={group.key}>
                                                        <TableRow sx={{ bgcolor: '#ebf4ff' }}>
                                                            <TableCell colSpan={isXXS ? 3 : isMobile ? 4 : 8} sx={{ py: 1.5 }}>
                                                                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
                                                                    <Box>
                                                                        <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#0f172a' }}>
                                                                            {group.tripPurpose}
                                                                        </Typography>
                                                                        <Typography sx={{ fontSize: 11, color: '#64748b', mt: 0.25 }}>
                                                                            {formatDate(group.startDate)} – {formatDate(group.endDate)}
                                                                        </Typography>
                                                                    </Box>
                                                                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'flex-start', sm: 'center' }}>
                                                                        <Chip label={`Total: ${formatCurrency(group.amount)}`} size="small" sx={{ bgcolor: '#dbeafe', color: '#1d4ed8', fontWeight: 800, borderRadius: 999 }} />
                                                                        <Chip label={`Route: ${group.routeLabel}`} size="small" sx={{ bgcolor: '#fef3c7', color: '#92400e', fontWeight: 700, borderRadius: 999 }} />
                                                                        <Chip label={`By: ${group.requestedBy}`} size="small" sx={{ bgcolor: '#ecfdf5', color: '#047857', fontWeight: 700, borderRadius: 999 }} />
                                                                        <Chip label={`Adv: ${group.counts.advance} · Travel: ${group.counts.travel} · Acc: ${group.counts.accommodation}`} size="small" sx={{ bgcolor: '#eef2ff', color: '#1d4ed8', fontWeight: 700, borderRadius: 999 }} />
                                                                    </Stack>
                                                                </Box>
                                                            </TableCell>
                                                        </TableRow>
                                                        {['advance', 'travel', 'accommodation'].map((sectionKey, sectionIndex) => {
                                                            const sectionRequests = group.requests.filter(req => getRequestModuleTab(req, 0) === sectionIndex);
                                                            if (!sectionRequests.length) return null;
                                                            const sectionLabel = sectionIndex === 0 ? 'Advance Requests' : sectionIndex === 1 ? 'Travel Requests' : 'Accommodation Requests';
                                                            const sectionColor = sectionIndex === 0 ? '#6366f1' : sectionIndex === 1 ? '#0ea5e9' : '#f59e0b';
                                                            return (
                                                                <React.Fragment key={`${group.key}-${sectionKey}`}>
                                                                    <TableRow sx={{ bgcolor: `${sectionColor}0A` }}>
                                                                        <TableCell colSpan={isXXS ? 3 : isMobile ? 4 : 8} sx={{ py: 1.1 }}>
                                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                                                                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: sectionColor }} />
                                                                                <Typography sx={{ fontWeight: 800, fontSize: 11, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                                                    {sectionLabel}
                                                                                </Typography>
                                                                            </Box>
                                                                        </TableCell>
                                                                    </TableRow>
                                                                    {sectionRequests.map(req => (
                                                                        <Row
                                                                            key={`${req.id}-${group.key}-${sectionKey}`} req={req} moduleTab={getRequestModuleTab(req, 0)} user={user}
                                                                            handleView={handleView} handleEdit={handleEdit} handleAskDelete={handleAskDelete}
                                                                            handleCancelReq={handleCancelReq} handleShareTicket={handleShareTicket}
                                                                            approvalSettings={approvalSettings}
                                                                            isMobile={isMobile} isXXS={isXXS} groupIndex={groupIndex}
                                                                        />
                                                                    ))}
                                                                </React.Fragment>
                                                            );
                                                        })}
                                                    </React.Fragment>
                                                ))}
                                            </React.Fragment>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}

                        {!loading && filteredList.length > 0 && (
                            <Box sx={{ px: 3, py: 1.5, borderTop: '1px solid #f1f5f9', bgcolor: '#f8fafc' }}>
                                <Typography sx={{ fontSize: 12, color: '#94a3b8', fontWeight: 600 }}>Showing {filteredList.length} of {currentList.length} records</Typography>
                            </Box>
                        )}
                    </CardContent>
                </Card>

                <Grid container spacing={3} sx={{ mt: 3 }}>
                    {/* User-wise Trips Chart */}
                    <Grid item xs={12} md={7}>
                        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', p: 3, height: '100%' }}>
                            <Typography sx={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>User-wise Trips</Typography>
                            <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#0f172a', mb: 2 }}>
                                {userAnalytics.rows.reduce((s, r) => s + r.totalTrips, 0)} Trips
                            </Typography>
                            <Box sx={{ height: 280 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={userAnalytics.rows} margin={{ top: 4, right: 4, left: -15, bottom: 0 }} barSize={18}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                                        <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                        <YAxis tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} axisLine={false} tickLine={false} allowDecimals={false} />
                                        <ReTooltip />
                                        <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                                        <Bar dataKey="advanceTrips" name="Advance" stackId="a" fill="#6366f1" radius={[0, 0, 0, 0]} />
                                        <Bar dataKey="travelTrips" name="Travel" stackId="a" fill="#0ea5e9" radius={[0, 0, 0, 0]} />
                                        <Bar dataKey="accomTrips" name="Accommodation" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </Box>
                        </Card>
                    </Grid>

                    {/* Module-wise Amount Donut */}
                    <Grid item xs={12} md={5}>
                        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', p: 3, height: '100%' }}>
                            <Typography sx={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Amount By Module</Typography>
                            <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#0f172a', mb: 1 }}>
                                {formatCurrency(userAnalytics.grandTotal)}
                            </Typography>
                            <Box sx={{ height: 180 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={userAnalytics.moduleTotals} dataKey="value" innerRadius={55} outerRadius={80} paddingAngle={2}>
                                            {userAnalytics.moduleTotals.map((m) => <Cell key={m.name} fill={m.color} />)}
                                        </Pie>
                                        <ReTooltip formatter={(v) => formatCurrency(v)} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </Box>
                            <Stack spacing={1} sx={{ mt: 1 }}>
                                {userAnalytics.moduleTotals.map((m) => (
                                    <Box key={m.name} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: m.color }} />
                                            <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>{m.name}</Typography>
                                        </Box>
                                        <Typography sx={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>{formatCurrency(m.value)}</Typography>
                                    </Box>
                                ))}
                            </Stack>
                        </Card>
                    </Grid>

                    {/* Detailed user-wise table */}
                    <Grid item xs={12}>
                        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
                            <Box sx={{ px: 3, py: 2, borderBottom: '1px solid #e2e8f0' }}>
                                <Typography sx={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>User-wise Breakdown</Typography>
                            </Box>
                            <TableContainer>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow sx={{ '& .MuiTableCell-root': { bgcolor: '#f8fafc', fontWeight: 800, fontSize: 11, color: '#475569', textTransform: 'uppercase' } }}>
                                            <TableCell>User</TableCell>
                                            <TableCell align="center">Advance Trips</TableCell>
                                            <TableCell align="right">Advance Amount</TableCell>
                                            <TableCell align="center">Travel Trips</TableCell>
                                            <TableCell align="right">Travel Amount</TableCell>
                                            <TableCell align="center">Accom Trips</TableCell>
                                            <TableCell align="right">Accom Amount</TableCell>
                                            <TableCell align="center">Total Trips</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {userAnalytics.rows.map((row) => (
                                            <TableRow key={row.name}>
                                                <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>{row.name}</TableCell>
                                                <TableCell align="center">{row.advanceTrips}</TableCell>
                                                <TableCell align="right" sx={{ fontWeight: 700, color: '#6366f1' }}>{formatCurrency(row.advanceAmount)}</TableCell>
                                                <TableCell align="center">{row.travelTrips}</TableCell>
                                                <TableCell align="right" sx={{ fontWeight: 700, color: '#0ea5e9' }}>{formatCurrency(row.travelAmount)}</TableCell>
                                                <TableCell align="center">{row.accomTrips}</TableCell>
                                                <TableCell align="right" sx={{ fontWeight: 700, color: '#f59e0b' }}>{formatCurrency(row.accomAmount)}</TableCell>
                                                <TableCell align="center" sx={{ fontWeight: 800 }}>{row.totalTrips}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Card>
                    </Grid>

                    {/* Status-wise Summary (Pending / Approved / Rejected / Returned / Cancelled) — user filterable */}
                    <Grid item xs={12}>
                        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
                            <Box sx={{ px: 3, py: 2, borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between' }}>
                                <Box>
                                    <Typography sx={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>Status-wise Summary</Typography>
                                    <Typography sx={{ fontSize: 12, color: '#64748b', mt: 0.5 }}>Count and amount by status, across Advance, Travel, and Accommodation.</Typography>
                                </Box>
                                <TextField
                                    select size="small" label="User" value={statusUserFilter}
                                    onChange={(e) => setStatusUserFilter(e.target.value)}
                                    sx={{ minWidth: 220 }}
                                >
                                    <MenuItem value="all">All Users</MenuItem>
                                    {statusAnalyticsByUser.userNames.map(name => (
                                        <MenuItem key={name} value={name}>{name}</MenuItem>
                                    ))}
                                </TextField>
                            </Box>
                            <TableContainer>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow sx={{ '& .MuiTableCell-root': { bgcolor: '#f8fafc', fontWeight: 800, fontSize: 11, color: '#475569', textTransform: 'uppercase' } }}>
                                            <TableCell>Module</TableCell>
                                            {STATUS_BUCKETS.map(b => (
                                                <TableCell key={b.key} align="center">{b.label}</TableCell>
                                            ))}
                                            <TableCell align="center">Total</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {[
                                            { key: 'advance', label: 'Advance', color: '#6366f1' },
                                            { key: 'travel', label: 'Travel', color: '#0ea5e9' },
                                            { key: 'accommodation', label: 'Accommodation', color: '#f59e0b' },
                                        ].map(mod => {
                                            const stats = activeStatusStats[mod.key];
                                            return (
                                                <TableRow key={mod.key}>
                                                    <TableCell sx={{ fontWeight: 700, fontSize: 13, color: mod.color }}>{mod.label}</TableCell>
                                                    {STATUS_BUCKETS.map(b => (
                                                        <TableCell key={b.key} align="center">
                                                            <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#0f172a' }}>{stats[b.key].count}</Typography>
                                                            <Typography sx={{ fontSize: 11, color: b.color, fontWeight: 600 }}>{formatCurrency(stats[b.key].amount)}</Typography>
                                                        </TableCell>
                                                    ))}
                                                    <TableCell align="center">
                                                        <Typography sx={{ fontWeight: 900, fontSize: 13, color: '#0f172a' }}>{stats.totalCount}</Typography>
                                                        <Typography sx={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>{formatCurrency(stats.totalAmount)}</Typography>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                        {/* Grand total row across modules for the current filter (All or selected user) */}
                                        <TableRow sx={{ bgcolor: '#f8fafc' }}>
                                            <TableCell sx={{ fontWeight: 800, fontSize: 13, color: '#0f172a' }}>
                                                {statusUserFilter === 'all' ? 'All Modules' : `${statusUserFilter} — All Modules`}
                                            </TableCell>
                                            {STATUS_BUCKETS.map(b => {
                                                const count = activeStatusStats.advance[b.key].count + activeStatusStats.travel[b.key].count + activeStatusStats.accommodation[b.key].count;
                                                const amount = activeStatusStats.advance[b.key].amount + activeStatusStats.travel[b.key].amount + activeStatusStats.accommodation[b.key].amount;
                                                return (
                                                    <TableCell key={b.key} align="center">
                                                        <Typography sx={{ fontWeight: 900, fontSize: 13, color: '#0f172a' }}>{count}</Typography>
                                                        <Typography sx={{ fontSize: 11, color: b.color, fontWeight: 700 }}>{formatCurrency(amount)}</Typography>
                                                    </TableCell>
                                                );
                                            })}
                                            <TableCell align="center">
                                                <Typography sx={{ fontWeight: 900, fontSize: 14, color: '#0f172a' }}>
                                                    {activeStatusStats.advance.totalCount + activeStatusStats.travel.totalCount + activeStatusStats.accommodation.totalCount}
                                                </Typography>
                                                <Typography sx={{ fontSize: 11, color: '#0f172a', fontWeight: 800 }}>
                                                    {formatCurrency(activeStatusStats.advance.totalAmount + activeStatusStats.travel.totalAmount + activeStatusStats.accommodation.totalAmount)}
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Card>
                    </Grid>
                </Grid>
            </Box>

            {/* ═══════════════ ADVANCE VIEW DIALOG ═══════════════ */}
            <Dialog open={advViewOpen} onClose={() => setAdvViewOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1, borderBottom: '1px solid #e2e8f0' }}>
                    <Box>
                        <Typography sx={{ fontWeight: 700, fontSize: 18, color: '#1a335e' }}>Advance Request Details</Typography>
                        <Typography variant="caption" sx={{ color: '#6b7280', fontWeight: 500 }}>
                            {selectedRequest?.requestCode || (selectedRequest?.id ? `ADV-${selectedRequest.id}` : '-')}
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        {selectedRequest && <Chip label={formatStatusLabel(selectedRequest.status)} sx={{ ...getStatusChipSx(selectedRequest.status), fontWeight: 700, fontSize: 11, height: 24 }} size="small" />}
                        <IconButton onClick={() => setAdvViewOpen(false)} size="small" sx={{ color: '#94a3b8' }}>
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </Box>
                </DialogTitle>

                <DialogContent dividers sx={{ p: 2.5 }}>
                    {selectedRequest && selectedModuleTab === 0 && (() => {
                        const selectedPurposeLines = parsePurposeLines(selectedRequest.purposeLines);
                        const financeApproval = safeParse(selectedRequest.financeApproval);
                        const paymentCleared = safeParse(selectedRequest.paymentCleared);
                        const isFinanceManagerStage = selectedRequest.status === 'pending_payment' && (user?.department?.toLowerCase() === 'accounts' || user?.department?.toLowerCase() === 'finance') && user?.role === 'MANAGER';

                        const pendingTopUpEntry = Array.isArray(selectedRequest.topUpEntries)
                            ? [...selectedRequest.topUpEntries].reverse().find(e => e.status && e.status !== 'approved' && e.status !== 'rejected')
                            : null;
                        const activePurposeLines = pendingTopUpEntry ? parsePurposeLines(pendingTopUpEntry.purposeLines) : selectedPurposeLines;
                        const activeAmount = pendingTopUpEntry ? pendingTopUpEntry.amount : selectedRequest.totalAmount;
                        const activeLabel = pendingTopUpEntry
                            ? `Supplementary (${pendingTopUpEntry.type === 'extend' ? 'Trip Extension' : 'Same Trip'}) — ${formatCurrency(pendingTopUpEntry.amount)}`
                            : `Current Request: ${selectedRequest.requestCode}`;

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
                                                <Typography sx={{ fontWeight: 600, fontSize: 14, color: '#0f172a' }}>{formatDate(selectedRequest.startDate)} to {formatDate(selectedRequest.endDate)}</Typography>
                                            </Grid>
                                            <Grid item xs={6} md={4}>
                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', mb: 0.5, display: 'block' }}>Total Advance</Typography>
                                                {(() => {
                                                    const historyPayments = safeParse(selectedRequest.paymentHistory) || [];
                                                    const totalAdvance = historyPayments.length > 0
                                                        ? historyPayments.reduce((sum, h) => sum + (parseFloat(h.amount) || 0), 0)
                                                        : parsePurposeLines(selectedRequest.purposeLines).reduce((sum, l) => sum + (parseFloat(l.amount) || 0), 0) || parseFloat(selectedRequest.totalAmount) || 0;
                                                    return <Typography sx={{ fontWeight: 800, fontSize: 16, color: '#1d4ed8' }}>{formatCurrency(totalAdvance)}</Typography>;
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
                                            <Button size="small" variant="outlined" startIcon={<EditIcon sx={{ fontSize: 14 }} />}
                                                onClick={() => { setEditingPurposeLines([...activePurposeLines]); setIsEditingLines(true); }}
                                                sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 700 }}>
                                                Edit Lines
                                            </Button>
                                        )}
                                    </Box>
                                    <Stack spacing={1.5} sx={{ p: 2, bgcolor: '#ffffff' }}>
                                        {isEditingLines ? (
                                            <Stack spacing={2}>
                                                {editingPurposeLines.map((line, idx) => (
                                                    <Box key={idx} sx={{ p: 2, border: '1px solid #e2e8f0', borderRadius: 2, position: 'relative' }}>
                                                        <IconButton size="small" onClick={() => setEditingPurposeLines(p => p.filter((_, i) => i !== idx))} sx={{ position: 'absolute', top: 8, right: 8, color: '#ef4444' }}>
                                                            <DeleteIcon sx={{ fontSize: 18 }} />
                                                        </IconButton>
                                                        <Grid container spacing={2}>
                                                            <Grid item xs={12} sm={8}>
                                                                <TextField fullWidth label="Purpose" size="small"
                                                                    value={line.purpose === 'Others' ? (line.othersDescription || '') : line.purpose}
                                                                    onChange={e => {
                                                                        const newLines = [...editingPurposeLines];
                                                                        if (newLines[idx].purpose === 'Others') newLines[idx].othersDescription = e.target.value;
                                                                        else newLines[idx].purpose = e.target.value;
                                                                        setEditingPurposeLines(newLines);
                                                                    }}
                                                                />
                                                            </Grid>
                                                            <Grid item xs={12} sm={4}>
                                                                <TextField fullWidth label="Amount" type="number" size="small" value={line.amount}
                                                                    onChange={e => {
                                                                        const newLines = [...editingPurposeLines];
                                                                        const val = parseFloat(e.target.value) || 0;
                                                                        if (newLines[idx].originalAmount === undefined) newLines[idx].originalAmount = newLines[idx].amount;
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
                                                    <TextField fullWidth multiline rows={2} placeholder="Explain why you are changing the amounts..." value={financeUpdateReason} onChange={e => setFinanceUpdateReason(e.target.value)} />
                                                </Box>
                                                <Stack direction="row" spacing={1.5} sx={{ mt: 1 }} flexWrap="wrap">
                                                    {!isFinanceManagerStage && (
                                                        <Button variant="contained" onClick={handleUpdateLinesAndApprove} disabled={isProcessing} sx={{ bgcolor: '#10b981', '&:hover': { bgcolor: '#059669' }, fontWeight: 700 }}>
                                                            {isProcessing ? 'Saving...' : 'Save & Approve'}
                                                        </Button>
                                                    )}
                                                    {isFinanceManagerStage && (
                                                        <Button variant="contained" color="primary"
                                                            onClick={() => { const total = editingPurposeLines.reduce((sum, l) => sum + (parseFloat(l.amount) || 0), 0); setFinalPaidAmount(total); setIsEditingLines(false); }}
                                                            sx={{ fontWeight: 700 }}>
                                                            Confirm Adjustments Locally
                                                        </Button>
                                                    )}
                                                    <Button variant="contained" color="error" onClick={() => setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id })} sx={{ fontWeight: 700 }}>Reject</Button>
                                                    <Button variant="outlined" color="warning" onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })} sx={{ fontWeight: 700 }}>Return</Button>
                                                    <Button variant="outlined" color="inherit" onClick={() => setIsEditingLines(false)}>Cancel</Button>
                                                </Stack>
                                            </Stack>
                                        ) : (
                                            (() => {
                                                const history = safeParse(selectedRequest.paymentHistory) || [];
                                                const topUps = Array.isArray(selectedRequest.topUpEntries) ? selectedRequest.topUpEntries : [];

                                                const baseHistEntry = history.find(h => h.entryType === 'base' || (!h.entryType && h.entryIndex == null));
                                                const baseLines = parsePurposeLines(selectedRequest.purposeLines);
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
                                                        const entryHistEntry = history.find(h => h.entryIndex === idx);
                                                        const requestedAmt = parseFloat(entry.amount) || entryLinesSum;
                                                        const clearedAmt = entry.finalAmount !== undefined ? parseFloat(entry.finalAmount) : (entryHistEntry ? parseFloat(entryHistEntry.amount) : null);
                                                        const financeChanged = clearedAmt !== null && Math.round(clearedAmt) !== Math.round(requestedAmt);
                                                        return {
                                                            key: `topup-${idx}`,
                                                            header: isExtend ? `Extend Trip #${idx + 1}` : `Supplementary #${idx + 1} (Same Trip)`,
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
                                                                <Box sx={{ px: 2, py: 0.75, bgcolor: block.headerBg, borderBottom: `1px solid ${block.borderColor}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: block.headerColor }}>{block.header}</Typography>
                                                                    {block.status && block.status !== 'approved' && (
                                                                        <Chip size="small" label={formatStatusLabel(block.status)} sx={{ ...getStatusChipSx(block.status), fontWeight: 700, fontSize: 10, height: 18 }} />
                                                                    )}
                                                                    {block.status === 'approved' && (
                                                                        <Chip size="small" label="Approved" sx={{ bgcolor: '#dcfce7', color: '#166534', fontWeight: 700, fontSize: 10, height: 18 }} />
                                                                    )}
                                                                </Box>

                                                                <Stack spacing={0.5} sx={{ px: 1.5, pt: 1.5, pb: block.financeChanged ? 0.5 : 1.5 }}>
                                                                    {block.lines.map((line, idx) => {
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

                                {/* Adjustment / Payment comments */}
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
                                                            <Chip size="small" label={formatStatusLabel(entryStatus)} sx={{ ...getStatusChipSx(entryStatus), fontWeight: 700, fontSize: 11, height: 22 }} />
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
                                            const financialSteps = [];

                                            const basePurposeLines = parsePurposeLines(selectedRequest.purposeLines);
                                            const baseInitialAmount = basePurposeLines.reduce(
                                                (sum, l) => sum + (parseFloat(l.originalAmount !== undefined ? l.originalAmount : l.amount) || 0), 0
                                            ) || parseFloat(selectedRequest.totalAmount) || 0;

                                            financialSteps.push({ label: 'Initial Amount', amount: baseInitialAmount, isRequest: true, done: true });

                                            const basePayment = history.find(h => h.entryType === 'base' || (h.entryType == null && h.entryIndex == null)) || history[0] || null;
                                            if (basePayment) {
                                                const basePayAmt = parseFloat(basePayment.amount) || 0;
                                                const baseWasChanged = Math.round(basePayAmt) !== Math.round(baseInitialAmount);
                                                financialSteps.push({
                                                    label: 'Payment 1', amount: basePayAmt,
                                                    originalAmount: baseWasChanged ? baseInitialAmount : null,
                                                    isPayment: true, done: true, highlight: topUpEntries.length === 0,
                                                });
                                            }

                                            topUpEntries.forEach((entry, idx) => {
                                                const isExtend = entry.type === 'extend';
                                                const typeLabel = isExtend ? 'Extend Trip' : 'Supplementary';
                                                const entryStatus = entry.status || 'pending_manager';
                                                const isApproved = entryStatus === 'approved';
                                                const requestedAmt = parseFloat(entry.amount) || 0;

                                                financialSteps.push({
                                                    label: `${typeLabel} #${idx + 1} Amount`, amount: requestedAmt, isRequest: true,
                                                    done: isApproved,
                                                    statusLabel: !isApproved ? formatStatusLabel(entryStatus) : null,
                                                    statusSx: !isApproved ? getStatusChipSx(entryStatus) : null,
                                                    isExtend,
                                                });

                                                if (isApproved) {
                                                    const entryPayment = history.find(h => h.entryIndex === idx) || history[idx + 1] || null;
                                                    const clearedAmt = entry.finalAmount !== undefined ? parseFloat(entry.finalAmount) : (entryPayment ? parseFloat(entryPayment.amount) : null);
                                                    if (clearedAmt !== null) {
                                                        const wasChanged = Math.round(clearedAmt) !== Math.round(requestedAmt);
                                                        const isLastTopup = idx === topUpEntries.length - 1;
                                                        financialSteps.push({
                                                            label: `Payment ${idx + 2}`, amount: clearedAmt,
                                                            originalAmount: wasChanged ? requestedAmt : null,
                                                            isPayment: true, done: true, highlight: isLastTopup,
                                                        });
                                                    }
                                                }
                                            });

                                            if (financialSteps.length === 0) return null;
                                            const lastPayStep = [...financialSteps].reverse().find(s => s.isPayment);

                                            return (
                                                <Stack spacing={0}>
                                                    {financialSteps.map((step, idx) => {
                                                        const isFinalStep = step.isPayment && step === lastPayStep;
                                                        return (
                                                            <Box key={idx} sx={{ display: 'flex', gap: 1.5, pb: idx < financialSteps.length - 1 ? 2.5 : 0 }}>
                                                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                                                    <Box sx={{
                                                                        width: 26, height: 26, borderRadius: '50%',
                                                                        bgcolor: step.isPayment ? (isFinalStep ? '#10b981' : '#2563eb') : (step.done ? (step.isExtend ? '#ea580c' : '#0085db') : '#e5e7eb'),
                                                                        color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                                                    }}>
                                                                        {step.isPayment ? <DoneIcon sx={{ fontSize: 15 }} /> : step.done ? <DoneIcon sx={{ fontSize: 15 }} /> : <Typography sx={{ fontSize: 11, fontWeight: 800, color: '#64748b' }}>{idx + 1}</Typography>}
                                                                    </Box>
                                                                    {idx < financialSteps.length - 1 && <Box sx={{ width: 2, flex: 1, bgcolor: '#e2e8f0', mt: 0.5, minHeight: 22 }} />}
                                                                </Box>
                                                                <Box sx={{ flex: 1, pb: 0.5 }}>
                                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#1e293b' }}>{step.label}</Typography>
                                                                        {step.statusLabel && <Chip size="small" label={step.statusLabel} sx={{ ...step.statusSx, fontWeight: 700, fontSize: 10, height: 18 }} />}
                                                                        {isFinalStep && <Chip size="small" label="Final Amount" sx={{ bgcolor: '#dcfce7', color: '#166534', fontWeight: 700, fontSize: 10, height: 18 }} />}
                                                                    </Box>
                                                                    <Box sx={{
                                                                        mt: 0.5, display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start',
                                                                        px: 1.5, py: 0.5, borderRadius: 1.5,
                                                                        bgcolor: isFinalStep ? '#ecfdf5' : (step.isRequest ? '#f0f9ff' : '#f8fafc'),
                                                                        border: `1px solid ${isFinalStep ? '#10b981' : (step.isRequest ? '#bae6fd' : '#e2e8f0')}`,
                                                                    }}>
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
                                {paymentCleared?.description && (
                                    <Box sx={{ p: 2, bgcolor: '#eff6ff', border: '1px solid #3b82f6', borderRadius: 3 }}>
                                        <Typography variant="caption" sx={{ color: '#1d4ed8', fontWeight: 700, textTransform: 'uppercase' }}>Payment Comments / Remarks</Typography>
                                        <Typography sx={{ fontSize: 13, color: '#1e40af', mt: 0.5, fontWeight: 500 }}>"{paymentCleared.description}"</Typography>
                                    </Box>
                                )}

                                {/* Approval Timeline */}
                                <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                    <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>Approval Progress</Typography>
                                    </Box>
                                    <Box sx={{ p: 2.5 }}>
                                        <Stepper orientation="vertical" sx={{ '& .MuiStepConnector-line': { minHeight: 20 } }}>
                                            {buildApprovalFlowSteps(selectedRequest, selectedModuleTab, approvalSettings).map((step, i) => (
                                                <Step key={i} active={step.status === 'active'} completed={step.status === 'done'}>
                                                    <StepLabel StepIconProps={{ sx: { color: `${step.color} !important` } }} error={['rejected', 'returned', 'cancelled'].includes(step.status)}>
                                                        <Typography sx={{ fontWeight: 700, fontSize: 13 }}>{step.label}</Typography>
                                                        {step.name && <Typography variant="caption" display="block" sx={{ fontWeight: 600 }}>{step.name}</Typography>}
                                                        {step.date && <Typography variant="caption" sx={{ color: '#94a3b8' }}>{step.date}</Typography>}
                                                        {step.reason && <Typography variant="caption" display="block" sx={{ mt: 0.5, color: '#ef4444', fontStyle: 'italic', fontWeight: 500 }}>Reason: {step.reason}</Typography>}
                                                    </StepLabel>
                                                </Step>
                                            ))}
                                        </Stepper>
                                    </Box>
                                </Box>

                                {/* Payment Clearance Section */}
                                {(() => {
                                    const history = safeParse(selectedRequest.paymentHistory) || [];
                                    const items = selectedRequest.status === 'approved' ? history.slice(0, -1) : [...history];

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

                                {selectedRequest.status === 'approved' && safeParse(selectedRequest.paymentHistory)?.length > 0 && (
                                    <Box sx={{ border: '1px solid #10b981', borderRadius: 3, overflow: 'hidden' }}>
                                        <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#ecfdf5', borderBottom: '1px solid #10b981' }}>
                                            <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#065f46' }}>Final Payment Proof</Typography>
                                        </Box>
                                        <Box sx={{ p: 2.5, textAlign: 'center' }}>
                                            {(() => {
                                                const history = safeParse(selectedRequest.paymentHistory) || [];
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

                                {isFinanceManagerStage && (
                                    <Box sx={{ p: 3, border: '2px dashed #3b82f6', borderRadius: 4, bgcolor: '#eff6ff' }}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5, color: '#1e40af', display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <CloudUploadIcon /> Clear Payment & Finalize
                                        </Typography>
                                        <Typography variant="caption" sx={{ display: 'block', mb: 2, color: '#1e40af', fontWeight: 600 }}>{activeLabel}</Typography>
                                        <Stack spacing={2.5}>
                                            <Box>
                                                <Typography variant="caption" sx={{ fontWeight: 700, mb: 0.5, display: 'block' }}>Payment Proof (Compulsory)</Typography>
                                                <input type="file" accept="image/*" onChange={e => setPaymentFile(e.target.files[0])} style={{ fontSize: 13 }} />
                                            </Box>
                                            <TextField fullWidth label="Final Approved Amount" type="number" value={finalPaidAmount} onChange={e => setFinalPaidAmount(e.target.value)} placeholder={String(activeAmount)} />
                                            <TextField fullWidth multiline rows={2} label="Payment Notes" value={paymentDesc} onChange={e => setPaymentDesc(e.target.value)} />
                                            <Stack direction="row" spacing={1.5} flexWrap="wrap">
                                                <Button variant="contained" onClick={handleClearPayment} disabled={isProcessing || !paymentFile} sx={{ py: 1.5, borderRadius: 2, fontWeight: 700, fontSize: 15 }}>
                                                    {isProcessing ? 'Finalizing...' : 'Final Approve & Clear Payment'}
                                                </Button>
                                                <Button variant="contained" color="error" onClick={() => setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id })} sx={{ fontWeight: 700, px: 4 }}>Reject</Button>
                                                <Button variant="outlined" color="warning" onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })} sx={{ fontWeight: 700, px: 4 }}>Return</Button>
                                            </Stack>
                                        </Stack>
                                    </Box>
                                )}
                            </Stack>
                        );
                    })()}
                </DialogContent>

                <DialogActions sx={{ px: 3, py: 2.5, borderTop: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                    {selectedRequest && (() => {
                        const role = (user?.role || '').toUpperCase();
                        const dept = (user?.department || '').toLowerCase();
                        const isFinanceManager = (dept === 'accounts' || dept === 'finance') && role === 'MANAGER';
                        const isFinanceManagerStage = selectedRequest.status === 'pending_payment' && isFinanceManager;

                        // Mirror backend rule: only the creator's actual reporting manager (managerId) may approve
                        // at the pending_manager stage — NOT just any manager in the same department.
                        const creatorManagerId = selectedRequest.requester?.managerId;
                        const isCreatorsManagerApprover = creatorManagerId != null && String(creatorManagerId) === String(user?.id);

                        const canApproveStandard =
                            (selectedRequest.status === 'pending_manager' && isCreatorsManagerApprover) ||
                            (selectedRequest.status === 'pending_ceo' && role === 'CEO');

                        if (isFinanceManagerStage) return null;
                        if (!canApproveStandard || ['approved', 'rejected'].includes(selectedRequest.status)) return null;
                        return (
                            <Stack direction="row" spacing={1.5}>
                                <Button variant="contained" color="success" onClick={() => handleApprove(selectedRequest.id, selectedRequest.status)} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, px: 3 }}>Approve</Button>
                                <Button variant="contained" color="error" onClick={() => setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id })} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, px: 3 }}>Reject</Button>
                                <Button variant="outlined" color="warning" onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, px: 3 }}>Return</Button>
                            </Stack>
                        );
                    })()}
                    {selectedRequest?.status === 'approved' && (Number(selectedRequest?.userId) === Number(user?.id) || Number(selectedRequest?.requesterId) === Number(user?.id) || Number(selectedRequest?.requester?.id) === Number(user?.id) || Number(selectedRequest?.user?.id) === Number(user?.id)) && (
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => {
                                navigate('/expense_request', {
                                    state: {
                                        isTopUp: true,
                                        originalRequest: selectedRequest,
                                        tab: 'advance',
                                    }
                                });
                                setAdvViewOpen(false);
                            }}
                            sx={{
                                borderRadius: 2, textTransform: 'none', fontWeight: 700,
                                bgcolor: '#0085db', '&:hover': { bgcolor: '#006bbd' }, mr: 'auto'
                            }}
                        >
                            Request More Advance
                        </Button>
                    )}
                    <Button onClick={() => setAdvViewOpen(false)} sx={{ fontWeight: 700, textTransform: 'none', color: '#64748b', ml: 'auto' }}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* ═══════════════ TRAVEL VIEW DIALOG ═══════════════ */}
            <Dialog open={travelViewOpen} onClose={() => setTravelViewOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
                    <Box>
                        <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Travel Request Details</Typography>
                        <Typography variant="caption" color="text.secondary">{selectedRequest?.TRnumber || selectedRequest?.requestCode || '-'}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {selectedRequest && <Chip label={formatStatusLabel(selectedRequest.status)} sx={getStatusChipSx(selectedRequest.status)} size="small" />}
                        {selectedRequest && <Chip label={selectedRequest.priority || '-'} sx={getPriorityColor(selectedRequest.priority)} size="small" />}
                        <IconButton onClick={() => setTravelViewOpen(false)} size="small"><CloseIcon fontSize="small" /></IconButton>
                    </Box>
                </DialogTitle>

                <DialogContent dividers sx={{ p: 2.5 }}>
                    {selectedRequest && selectedModuleTab === 1 && (() => {
                        const selectedLineItems = parseLineItems(selectedRequest.lineItems);
                        const ticketPath = selectedRequest.ticketDetailsPath || '';
                        return (
                            <Stack spacing={2}>
                                <Box sx={{ p: 2, border: '1px solid #e2e8f0', borderRadius: 2, bgcolor: '#f8fafc' }}>
                                    <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', mx: -2, mt: -2, mb: 2 }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Trip Details</Typography>
                                    </Box>
                                    <Grid container spacing={2}>
                                        <Grid item xs={12} sm={6} md={8}>
                                            <Typography variant="caption" color="text.secondary">Trip Purpose</Typography>
                                            <Typography sx={{ fontWeight: 600, fontSize: 13 }}>{selectedRequest.tripPurpose || '-'}</Typography>
                                        </Grid>
                                        <Grid item xs={6} sm={6} md={4}>
                                            <Typography variant="caption" color="text.secondary">Priority</Typography>
                                            <Box><Chip size="small" label={selectedRequest.priority} sx={{ ...getPriorityColor(selectedRequest.priority), fontWeight: 700, fontSize: 11, height: 20 }} /></Box>
                                        </Grid>
                                        <Grid item xs={12} sm={6} md={4}>
                                            <Typography variant="caption" color="text.secondary">Total Amount</Typography>
                                            {priceCheckData ? (
                                                <Typography sx={{ fontWeight: 900, fontSize: 18, color: '#10b981' }}>{formatCurrency(priceCheckData.totalAmount)}</Typography>
                                            ) : (
                                                <Typography sx={{ fontWeight: 800, fontSize: 14, color: '#1d4ed8' }}>{formatCurrency(selectedRequest.totalAmount)}</Typography>
                                            )}
                                        </Grid>
                                    </Grid>
                                </Box>

                                <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                    <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Expense Request Sets</Typography>
                                        <Typography variant="caption" color="text.secondary">Total: {selectedLineItems.length}</Typography>
                                    </Box>
                                    <Stack spacing={1.5} sx={{ p: 1.5 }}>
                                        {selectedLineItems.map((item, idx) => (
                                            <Box key={idx} sx={{ p: 2, border: '1px solid #cbd5e1', borderRadius: 1.5, bgcolor: '#ffffff' }}>
                                                <Typography sx={{ fontWeight: 700, fontSize: 12, color: '#1d4ed8', mb: 1, textTransform: 'uppercase' }}>{idx + 1} — Expense Line</Typography>
                                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={1.5}>
                                                    <Box sx={{ flex: 1 }}><Typography variant="caption" color="text.secondary">Type</Typography><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.category || '-'}</Typography></Box>
                                                    <Box sx={{ flex: 1 }}>
                                                        <Typography variant="caption" color="text.secondary">Amount</Typography>
                                                        {priceCheckData ? (
                                                            <TextField size="small" type="number" value={priceCheckData.lineItems[idx].amount} onChange={(e) => updatePriceCheckItem(idx, 'amount', e.target.value)} sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 700, color: '#10b981' } }} />
                                                        ) : (
                                                            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1d4ed8' }}>{formatCurrency(item.amount)}</Typography>
                                                        )}
                                                    </Box>
                                                    <Box sx={{ flex: 1 }}><Typography variant="caption" color="text.secondary">Ticket Type</Typography><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.ticketType || '-'}</Typography></Box>
                                                    <Box sx={{ flex: 1 }}>
                                                        <Typography variant="caption" color="text.secondary">Departure Time</Typography>
                                                        {priceCheckData ? (
                                                            <TextField size="small" value={priceCheckData.lineItems[idx].ticketTime} onChange={(e) => updatePriceCheckItem(idx, 'ticketTime', e.target.value)} sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 600 } }} />
                                                        ) : (
                                                            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.ticketTime || '-'}</Typography>
                                                        )}
                                                    </Box>
                                                </Stack>
                                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={1.5}>
                                                    <Box sx={{ flex: 1 }}><Typography variant="caption" color="text.secondary">From</Typography><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.from || '-'}</Typography></Box>
                                                    <Box sx={{ flex: 1 }}><Typography variant="caption" color="text.secondary">To</Typography><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.to || '-'}</Typography></Box>
                                                    <Box sx={{ flex: 1 }}><Typography variant="caption" color="text.secondary">Priority</Typography><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.reqPriority || selectedRequest.priority || '-'}</Typography></Box>
                                                    <Box sx={{ flex: 1 }}><Typography variant="caption" color="text.secondary">Required By</Typography><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDateDisplay(item.reqRequiredDate)}</Typography></Box>
                                                </Stack>
                                                <Box>
                                                    <Typography variant="caption" color="text.secondary">Ticket Details</Typography>
                                                    {(() => {
                                                        const lineTicketPath = getLineTicketPath(item, ticketPath, idx);
                                                        return lineTicketPath ? (
                                                            <Box sx={{ mt: 0.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                                                {lineTicketPath.split(',').filter(p => !!p).map((path, pIdx) => (
                                                                    isImageFile(path) ? (
                                                                        <Box key={pIdx} component="img" src={`${API_BASE}/${path}`} alt="Ticket"
                                                                            sx={{ height: 90, objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: 1.5, cursor: 'zoom-in' }}
                                                                            onClick={() => window.open(`${API_BASE}/${path}`, '_blank')} />
                                                                    ) : (
                                                                        <Button key={pIdx} variant="outlined" size="small" href={`${API_BASE}/${path}`} target="_blank" sx={{ textTransform: 'none', fontSize: 12 }}>Doc {pIdx + 1}</Button>
                                                                    )
                                                                ))}
                                                            </Box>
                                                        ) : (
                                                            <Typography variant="body2" color="text.disabled" sx={{ fontStyle: 'italic', fontSize: 12 }}>No ticket uploaded yet</Typography>
                                                        );
                                                    })()}
                                                </Box>
                                            </Box>
                                        ))}
                                    </Stack>
                                </Box>

                                <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                    <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Approval Progress</Typography>
                                    </Box>
                                    <Box sx={{ p: 2 }}>
                                        <Stepper orientation="vertical" sx={{ '& .MuiStepConnector-line': { minHeight: 16 } }}>
                                            {buildApprovalFlowSteps(selectedRequest, 1, approvalSettings).map((step, i) => (
                                                <Step key={i} active={step.status === 'active'} completed={step.status === 'done'}>
                                                    <StepLabel StepIconProps={{ sx: { color: `${step.color} !important` } }}>
                                                        <Typography sx={{ fontWeight: 700, fontSize: 12 }}>{step.label}</Typography>
                                                        {step.name && <Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>{step.name}</Typography>}
                                                        {step.date && <Typography variant="caption" sx={{ color: '#9ca3af', fontSize: 10 }}>{step.date}</Typography>}
                                                        {step.reason && <Typography sx={{ fontSize: 11, color: step.color, fontWeight: 600, mt: 0.5 }}>Reason: {step.reason}</Typography>}
                                                    </StepLabel>
                                                </Step>
                                            ))}
                                        </Stepper>
                                    </Box>
                                </Box>

                                {['approved', 'confirmed'].includes(selectedRequest.status) && (
                                    <Box sx={{ border: '2px solid #10b981', borderRadius: 2, overflow: 'hidden', bgcolor: '#f0fdf4' }}>
                                        <Box sx={{ px: 2, py: 1, bgcolor: '#10b981' }}>
                                            <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#fff' }}>Final Ticket Total Amount</Typography>
                                        </Box>
                                        <Box sx={{ p: 2 }}>
                                            <Typography sx={{ fontWeight: 900, fontSize: 24, color: '#059669' }}>{formatCurrency(selectedRequest.totalAmount)}</Typography>
                                            {selectedRequest.ticketDetailsPath && (
                                                <Button variant="contained" startIcon={<EyeIcon />} href={`${API_BASE}/${selectedRequest.ticketDetailsPath}`} target="_blank" sx={{ mt: 2, textTransform: 'none', borderRadius: '8px' }}>
                                                    Open Booked Ticket
                                                </Button>
                                            )}
                                        </Box>
                                    </Box>
                                )}

                                {selectedRequest.status === 'pending_ticket_send' && ((user?.department === 'Accounts' || user?.department === 'Finance') || user?.role === 'ADMIN') && (() => {
                                    const lineItems = parseLineItems(selectedRequest.lineItems);
                                    return (
                                        <Box sx={{ p: 2.5, border: '1px solid #6366f1', borderRadius: 3, bgcolor: '#f5f3ff' }}>
                                            <Typography sx={{ fontWeight: 800, fontSize: 14, color: '#4338ca', mb: 2 }}>Upload Booked Tickets (Set-Wise)</Typography>
                                            <Stack spacing={3}>
                                                {lineItems.map((m, realIdx) => (
                                                    <Box key={realIdx} sx={{ p: 2, bgcolor: '#fff', borderRadius: 2, border: '1px solid #e0e7ff' }}>
                                                        <Typography variant="caption" sx={{ fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', display: 'block', mb: 1.5 }}>
                                                            SET {realIdx + 1}: {m.category} ({m.from} to {m.to})
                                                        </Typography>
                                                        <Grid container spacing={2} alignItems="center">
                                                            <Grid item xs={12} sm={5}>
                                                                <Button variant="outlined" component="label" fullWidth startIcon={<AddIcon />} sx={{ height: 48, textTransform: 'none', fontSize: 12, border: '1px dashed #6366f1' }}>
                                                                    {ticketFile[realIdx]?.length > 0 ? `${ticketFile[realIdx].length} file(s) selected` : 'Select Ticket(s)'}
                                                                    <input type="file" hidden multiple accept=".pdf,image/*" onChange={(e) => setTicketFile(prev => ({ ...prev, [realIdx]: Array.from(e.target.files) }))} />
                                                                </Button>
                                                            </Grid>
                                                            <Grid item xs={12} sm={7}>
                                                                <TextField fullWidth size="small" placeholder="Enter PNR or notes..." value={ticketDesc[realIdx] || ''} onChange={(e) => setTicketDesc(prev => ({ ...prev, [realIdx]: e.target.value }))} />
                                                            </Grid>
                                                        </Grid>
                                                    </Box>
                                                ))}
                                            </Stack>
                                        </Box>
                                    );
                                })()}
                            </Stack>
                        );
                    })()}
                </DialogContent>

                <DialogActions sx={{ p: 2, gap: 1 }}>
                    {selectedRequest && (() => {
                        const isFinance = user?.department === 'Accounts' || user?.department === 'Finance';
                        const isFinanceStaff = isFinance && user?.role !== 'MANAGER';
                        const canAct = (
                            user?.role === 'ADMIN' ||
                            (selectedRequest.status === 'pending_manager' && user?.role === 'MANAGER') ||
                            (selectedRequest.status === 'pending_ceo' && user?.role === 'CEO') ||
                            (selectedRequest.status === 'price_checking' && isFinance) ||
                            (selectedRequest.status === 'pending_ticket_send' && (isFinanceStaff || user?.role === 'ADMIN'))
                        );
                        if (!canAct) return null;

                        if (selectedRequest.status === 'price_checking' && isFinance) {
                            return <Button variant="contained" color="success" disabled={isProcessing} onClick={handlePriceCheck} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#10b981' }}>Price Checked</Button>;
                        }

                        if (selectedRequest.status === 'pending_ticket_send' && (isFinanceStaff || user?.role === 'ADMIN')) {
                            return (
                                <Button variant="contained" color="primary" disabled={isProcessing || Object.keys(ticketFile).length === 0}
                                    onClick={async () => {
                                        const formData = new FormData();
                                        const mapping = {};
                                        let fileCounter = 0;
                                        Object.keys(ticketFile).forEach(lineIdx => {
                                            const files = ticketFile[lineIdx];
                                            if (files?.length > 0) files.forEach(f => { formData.append('ticketFile', f); mapping[fileCounter] = parseInt(lineIdx); fileCounter++; });
                                        });
                                        formData.append('description', Object.values(ticketDesc).join(' | ') || 'Bulk upload');
                                        formData.append('lineItemMapping', JSON.stringify(mapping));
                                        setIsProcessing(true);
                                        try {
                                            await travelRequestAPI.sendTicket(selectedRequest.id, formData);
                                            setSnackbar({ open: true, message: 'Tickets uploaded and approved!', severity: 'success' });
                                            setTicketFile({}); setTicketDesc({}); setTravelViewOpen(false); fetchAll();
                                        } catch (err) {
                                            setSnackbar({ open: true, message: err.response?.data?.message || 'Error uploading tickets', severity: 'error' });
                                        } finally { setIsProcessing(false); }
                                    }}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#6366f1' }}>
                                    Book & Send Ticket
                                </Button>
                            );
                        }

                        return (
                            <>
                                <Button variant="contained" color="success" disabled={isProcessing} onClick={() => handleApprove(selectedRequest.id, selectedRequest.status)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#10b981' }}>Approve</Button>
                                <Button variant="contained" color="error" disabled={isProcessing} onClick={() => setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id })} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>Reject</Button>
                                <Button variant="contained" color="warning" disabled={isProcessing} onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>Return</Button>
                            </>
                        );
                    })()}
                    <Button onClick={() => setTravelViewOpen(false)} variant="outlined" sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, ml: 'auto' }}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* ═══════════════ ACCOMMODATION VIEW DIALOG ═══════════════ */}
            <Dialog open={accViewOpen} onClose={() => setAccViewOpen(false)} maxWidth="md" fullWidth sx={{ '& .MuiDialog-paper': { borderRadius: 4 } }}>
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 3 }}>
                    <Box>
                        <Typography variant="h6" sx={{ fontWeight: 800 }}>Accommodation Details</Typography>
                        <Typography variant="caption" color="text.secondary">{selectedRequest?.requestCode || '-'}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {selectedRequest && <Chip label={formatStatusLabel(selectedRequest.status)} sx={getStatusChipSx(selectedRequest.status)} size="small" />}
                        <IconButton onClick={() => setAccViewOpen(false)}><CloseIcon /></IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent dividers sx={{ p: 3 }}>
                    {selectedRequest && selectedModuleTab === 2 && (
                        <Stack spacing={3}>
                            <Box sx={{ p: 2, border: '1px solid #e2e8f0', borderRadius: 2, bgcolor: '#f8fafc' }}>
                                <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', mx: -2, mt: -2, mb: 2 }}>
                                    <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Trip Details</Typography>
                                </Box>
                                <Grid container spacing={2}>
                                    <Grid item xs={12} sm={6} md={8}><Typography variant="caption" color="text.secondary">Trip Purpose</Typography><Typography sx={{ fontWeight: 600, fontSize: 13 }}>{selectedRequest.tripPurpose}</Typography></Grid>
                                    <Grid item xs={6} sm={6} md={4}><Typography variant="caption" color="text.secondary">Priority</Typography><Box><Chip size="small" label={selectedRequest.priority} sx={{ ...getPriorityColor(selectedRequest.priority), fontWeight: 700, fontSize: 11, height: 20 }} /></Box></Grid>
                                    <Grid item xs={6} sm={6} md={4}><Typography variant="caption" color="text.secondary">From</Typography><Typography sx={{ fontWeight: 600, fontSize: 13 }}>{selectedRequest.from}</Typography></Grid>
                                    <Grid item xs={6} sm={6} md={4}><Typography variant="caption" color="text.secondary">To</Typography><Typography sx={{ fontWeight: 600, fontSize: 13 }}>{selectedRequest.to}</Typography></Grid>
                                    <Grid item xs={6} sm={6} md={4}><Typography variant="caption" color="text.secondary">Start Date</Typography><Typography sx={{ fontWeight: 600, fontSize: 13 }}>{formatDateDisplay(selectedRequest.startDate)}</Typography></Grid>
                                    <Grid item xs={6} sm={6} md={4}><Typography variant="caption" color="text.secondary">End Date</Typography><Typography sx={{ fontWeight: 600, fontSize: 13 }}>{formatDateDisplay(selectedRequest.endDate)}</Typography></Grid>
                                    <Grid item xs={12} sm={6} md={4}>
                                        <Typography variant="caption" color="text.secondary">Total Amount</Typography>
                                        {priceCheckData ? (
                                            <Typography sx={{ fontWeight: 900, fontSize: 18, color: '#10b981' }}>{formatCurrency(priceCheckData.totalAmount)}</Typography>
                                        ) : (
                                            <Typography sx={{ fontWeight: 800, fontSize: 14, color: '#1d4ed8' }}>{formatCurrency(selectedRequest.totalAmount)}</Typography>
                                        )}
                                    </Grid>
                                </Grid>
                            </Box>

                            <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between' }}>
                                    <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Accommodation Lines</Typography>
                                    <Typography variant="caption" color="text.secondary">Total: {parseAccomLines(selectedRequest.accomLines).length}</Typography>
                                </Box>
                                <Stack spacing={1.5} sx={{ p: 1.5 }}>
                                    {parseAccomLines(selectedRequest.accomLines).map((line, idx) => {
                                        // Use live edited values if in price-check/edit mode, else original line values
                                        const checkIn = priceCheckData ? priceCheckData.accomLines[idx].checkIn : line.checkIn;
                                        const checkOut = priceCheckData ? priceCheckData.accomLines[idx].checkOut : line.checkOut;
                                        const costPerDay = priceCheckData
                                            ? parseFloat(priceCheckData.accomLines[idx].costPerDay) || 0
                                            : parseFloat(line.costPerDay) || 0;

                                        const nights = calcNights(checkIn, checkOut);
                                        const totalAmount = nights * costPerDay;

                                        return (
                                            <Box key={idx} sx={{ p: 2, border: '1px solid #cbd5e1', borderRadius: 1.5, bgcolor: '#ffffff' }}>
                                                <Typography sx={{ fontWeight: 700, fontSize: 12, color: '#1d4ed8', mb: 1, textTransform: 'uppercase' }}>{idx + 1} — Accommodation Line</Typography>
                                                <Grid container spacing={2}>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Hotel Name</Typography>
                                                        {priceCheckData ? (
                                                            <TextField size="small" value={priceCheckData.accomLines[idx].hotel_name} onChange={(e) => updatePriceCheckItem(idx, 'hotel_name', e.target.value)} sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 600 } }} />
                                                        ) : (
                                                            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{line.hotel_name}</Typography>
                                                        )}
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Location</Typography>
                                                        {priceCheckData ? (
                                                            <TextField size="small" value={priceCheckData.accomLines[idx].location} onChange={(e) => updatePriceCheckItem(idx, 'location', e.target.value)} sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 600 } }} />
                                                        ) : (
                                                            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{line.location}</Typography>
                                                        )}
                                                    </Grid>
                                                    <Grid item xs={6} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Check-in</Typography>
                                                        {priceCheckData ? (
                                                            <TextField size="small" type="date" value={priceCheckData.accomLines[idx].checkIn ? String(priceCheckData.accomLines[idx].checkIn).slice(0, 10) : ''} onChange={(e) => updatePriceCheckItem(idx, 'checkIn', e.target.value)} InputLabelProps={{ shrink: true }} sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 600 } }} />
                                                        ) : (
                                                            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDateDisplay(line.checkIn)}</Typography>
                                                        )}
                                                    </Grid>
                                                    <Grid item xs={6} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Check-out</Typography>
                                                        {priceCheckData ? (
                                                            <TextField size="small" type="date" value={priceCheckData.accomLines[idx].checkOut ? String(priceCheckData.accomLines[idx].checkOut).slice(0, 10) : ''} onChange={(e) => updatePriceCheckItem(idx, 'checkOut', e.target.value)} InputLabelProps={{ shrink: true }} sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 600 } }} />
                                                        ) : (
                                                            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDateDisplay(line.checkOut)}</Typography>
                                                        )}
                                                    </Grid>
                                                    <Grid item xs={6} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Nights</Typography>
                                                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{nights}</Typography>
                                                    </Grid>
                                                    <Grid item xs={6} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Cost / Day</Typography>
                                                        {priceCheckData ? (
                                                            <TextField size="small" type="number" value={priceCheckData.accomLines[idx].costPerDay} onChange={(e) => updatePriceCheckItem(idx, 'costPerDay', e.target.value)} sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 700, color: '#10b981' } }} />
                                                        ) : (
                                                            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1d4ed8' }}>{formatCurrency(line.costPerDay)}</Typography>
                                                        )}
                                                    </Grid>
                                                    <Grid item xs={6} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Total Amount</Typography>
                                                        <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#059669' }}>{formatCurrency(totalAmount)}</Typography>
                                                    </Grid>
                                                </Grid>
                                                <Box sx={{ mt: 2, pt: 2, borderTop: '1px dotted #e2e8f0' }}>
                                                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>BOOKING PROOF</Typography>
                                                    {line.ticketDetailsPath ? (
                                                        <Box sx={{ mt: 0.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                                            {line.ticketDetailsPath.split(',').filter(p => !!p).map((path, pIdx) => (
                                                                isImageFile(path) ? (
                                                                    <Box key={pIdx} component="img" src={`${API_BASE}/${path}`} alt="Proof" sx={{ height: 80, objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: 1.5, cursor: 'zoom-in' }} onClick={() => window.open(`${API_BASE}/${path}`, '_blank')} />
                                                                ) : (
                                                                    <Button key={pIdx} variant="outlined" size="small" href={`${API_BASE}/${path}`} target="_blank" sx={{ textTransform: 'none', fontSize: 12 }}>Doc {pIdx + 1}</Button>
                                                                )
                                                            ))}
                                                        </Box>
                                                    ) : (
                                                        <Typography variant="body2" color="text.disabled" sx={{ fontStyle: 'italic', fontSize: 11 }}>No booking proof uploaded yet.</Typography>
                                                    )}
                                                </Box>
                                                {line.specification && (
                                                    <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px dotted #e2e8f0' }}>
                                                        <Typography variant="caption" color="text.secondary">Specification</Typography>
                                                        <Typography sx={{ fontSize: 13 }}>{line.specification}</Typography>
                                                    </Box>
                                                )}
                                            </Box>
                                        );
                                    })}
                                </Stack>
                            </Box>

                            <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                    <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Approval Progress</Typography>
                                </Box>
                                <Box sx={{ p: 2 }}>
                                    <Stepper orientation="vertical" sx={{ '& .MuiStepConnector-line': { minHeight: 16 } }}>
                                        {buildApprovalFlowSteps(selectedRequest, 2, approvalSettings).map((step, i) => (
                                            <Step key={i} active={step.status === 'active'} completed={step.status === 'done'}>
                                                <StepLabel StepIconProps={{ sx: { color: `${step.color} !important` } }}>
                                                    <Typography sx={{ fontWeight: 700, fontSize: 12 }}>{step.label}</Typography>
                                                    {step.name && <Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>{step.name}</Typography>}
                                                    {step.date && <Typography variant="caption" sx={{ color: '#9ca3af', fontSize: 10 }}>{step.date}</Typography>}
                                                    {step.reason && <Typography sx={{ fontSize: 11, color: step.color, fontWeight: 600, mt: 0.5 }}>Reason: {step.reason}</Typography>}
                                                </StepLabel>
                                            </Step>
                                        ))}
                                    </Stepper>
                                </Box>
                            </Box>

                            {(selectedRequest.status === 'approved' || selectedRequest.status === 'confirmed') && (
                                <Box sx={{ border: '2px solid #10b981', borderRadius: 2, overflow: 'hidden', bgcolor: '#f0fdf4' }}>
                                    <Box sx={{ px: 2, py: 1, bgcolor: '#10b981' }}>
                                        <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#fff' }}>Final Ticket Total Amount</Typography>
                                    </Box>
                                    <Box sx={{ p: 2 }}>
                                        <Typography sx={{ fontWeight: 900, fontSize: 24, color: '#059669' }}>{formatCurrency(selectedRequest.totalAmount)}</Typography>
                                        {selectedRequest.accImageDetail && (
                                            <Button variant="contained" startIcon={<VisibilityIcon />} onClick={() => window.open(`${API_BASE}/${selectedRequest.accImageDetail.split(',')[0]}`, '_blank')} sx={{ mt: 2, bgcolor: '#10b981', '&:hover': { bgcolor: '#059669' }, textTransform: 'none', fontWeight: 700, borderRadius: 1.5 }}>
                                                Open Booked Ticket
                                            </Button>
                                        )}
                                    </Box>
                                </Box>
                            )}

                            {['pending_ticket_send', 'pending_finance'].includes(selectedRequest.status) && (((user?.department?.toLowerCase() === 'accounts' || user?.department?.toLowerCase() === 'finance') && user?.role !== 'MANAGER') || user?.role === 'ADMIN') && (() => {
                                const accomLines = parseAccomLines(selectedRequest.accomLines);
                                return (
                                    <Box sx={{ p: 2.5, border: '1px solid #6366f1', borderRadius: 3, bgcolor: '#f5f3ff' }}>
                                        <Typography sx={{ fontWeight: 800, fontSize: 14, color: '#4338ca', mb: 2 }}>Upload Final Booking Proofs (Stay-Wise)</Typography>
                                        <Stack spacing={3}>
                                            {accomLines.map((m, realIdx) => (
                                                <Box key={realIdx} sx={{ p: 2, bgcolor: '#fff', borderRadius: 2, border: '1px solid #e0e7ff' }}>
                                                    <Typography variant="caption" sx={{ fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', display: 'block', mb: 1.5 }}>STAY {realIdx + 1}: {m.location}</Typography>
                                                    <Grid container spacing={2} alignItems="center">
                                                        <Grid item xs={12} sm={5}>
                                                            <Button variant="outlined" component="label" fullWidth startIcon={<AddIcon />} sx={{ height: 48, textTransform: 'none', fontSize: 12, border: '1px dashed #6366f1' }}>
                                                                {ticketFile[realIdx]?.length > 0 ? `${ticketFile[realIdx].length} file(s) selected` : 'Select Proof(s)'}
                                                                <input type="file" hidden multiple accept=".pdf,image/*" onChange={(e) => setTicketFile(prev => ({ ...prev, [realIdx]: Array.from(e.target.files) }))} />
                                                            </Button>
                                                        </Grid>
                                                        <Grid item xs={12} sm={7}>
                                                            <TextField fullWidth size="small" placeholder="Enter notes for this stay..." value={ticketDesc[realIdx] || ''} onChange={(e) => setTicketDesc(prev => ({ ...prev, [realIdx]: e.target.value }))} />
                                                        </Grid>
                                                    </Grid>
                                                </Box>
                                            ))}
                                        </Stack>
                                    </Box>
                                );
                            })()}
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    {selectedRequest && (() => {
                        const dept = (user?.department || '').toLowerCase();
                        const isFinance = dept === 'accounts' || dept === 'finance';
                        const isFinanceStaff = isFinance && user?.role !== 'MANAGER';
                        const canAct = (
                            user?.role === 'ADMIN' ||
                            (selectedRequest.status === 'pending_manager' && user?.role === 'MANAGER') ||
                            (selectedRequest.status === 'pending_ceo' && user?.role === 'CEO') ||
                            (selectedRequest.status === 'price_checking' && isFinance) ||
                            (selectedRequest.status === 'pending_ticket_send' && (isFinanceStaff || user?.role === 'ADMIN'))
                        );
                        if (!canAct || ['approved', 'confirmed', 'rejected'].includes(selectedRequest.status)) return null;

                        if (selectedRequest.status === 'price_checking' && isFinance) {
                            return <Button variant="contained" color="success" disabled={isProcessing} onClick={handlePriceCheck} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#10b981' }}>Price Checked</Button>;
                        }

                        if (selectedRequest.status === 'pending_ticket_send' && (isFinanceStaff || user?.role === 'ADMIN')) {
                            return (
                                <Button variant="contained" color="primary" disabled={isProcessing || Object.keys(ticketFile).length === 0}
                                    onClick={async () => {
                                        const formData = new FormData();
                                        const mapping = {};
                                        let fileCounter = 0;
                                        Object.keys(ticketFile).forEach(lineIdx => {
                                            const files = ticketFile[lineIdx];
                                            if (files?.length > 0) files.forEach(f => { formData.append('ticketFile', f); mapping[fileCounter] = parseInt(lineIdx); fileCounter++; });
                                        });
                                        formData.append('description', Object.values(ticketDesc).join(' | ') || 'Bulk upload');
                                        formData.append('lineItemMapping', JSON.stringify(mapping));
                                        setIsProcessing(true);
                                        try {
                                            await accommodationRequestAPI.sendTicket(selectedRequest.id, formData);
                                            setSnackbar({ open: true, message: 'Proofs uploaded and approved!', severity: 'success' });
                                            setTicketFile({}); setTicketDesc({}); setAccViewOpen(false); fetchAll();
                                        } catch (err) {
                                            setSnackbar({ open: true, message: err.response?.data?.message || 'Error uploading proofs', severity: 'error' });
                                        } finally { setIsProcessing(false); }
                                    }}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#6366f1' }}>
                                    Book & Send Proofs
                                </Button>
                            );
                        }

                        return (
                            <Stack direction="row" spacing={1}>
                                <Button variant="contained" color="success" disabled={isProcessing} onClick={() => handleApprove(selectedRequest.id, selectedRequest.status)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#10b981' }}>Approve</Button>
                                <Button variant="contained" color="error" disabled={isProcessing} onClick={() => setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id })} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>Reject</Button>
                                <Button variant="outlined" color="warning" onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })} sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '10px' }}>Return</Button>
                            </Stack>
                        );
                    })()}
                    <Button onClick={() => setAccViewOpen(false)} variant="outlined" sx={{ fontWeight: 700, ml: 'auto' }}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Share Menu */}
            <Menu anchorEl={anchorElShare} open={Boolean(anchorElShare)} onClose={handleShareClose}>
                <MenuItem onClick={handleWhatsAppShare}><WhatsAppIcon sx={{ mr: 1, color: '#25D366' }} /> WhatsApp</MenuItem>
                <MenuItem onClick={handleEmailShare}><EmailIcon sx={{ mr: 1, color: '#EA4335' }} /> Email</MenuItem>
            </Menu>

            {/* Reject / Return Reason Modal */}
            <Dialog open={reasonModal.open} onClose={() => setReasonModal({ open: false, type: '', id: null })} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>{reasonModal.type} Request</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ mb: 2, color: '#64748b' }}>Please provide a reason for this action.</Typography>
                    <TextField fullWidth multiline rows={3} placeholder="Enter reason..." value={reason} onChange={e => setReason(e.target.value)} />
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setReasonModal({ open: false, type: '', id: null })}>Cancel</Button>
                    <Button variant="contained" color={reasonModal.type === 'REJECT' ? 'error' : reasonModal.type === 'RETURN' ? 'warning' : 'success'} onClick={handleActionSubmit} disabled={isProcessing} sx={{ fontWeight: 700 }}>
                        {isProcessing ? 'Processing...' : `Confirm ${reasonModal.type}`}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Delete Dialog */}
            <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} PaperProps={{ sx: { borderRadius: 3, minWidth: 320 } }}>
                <DialogTitle sx={{ fontWeight: 800, color: '#0f172a' }}>Delete Request</DialogTitle>
                <DialogContent>
                    <Typography sx={{ color: '#475569', fontSize: 14, mb: 2 }}>
                        Are you sure want to delete this request ah ?
                        {isCeoUser && deletingReq?._forcePermDelete && <strong style={{ color: '#dc2626', display: 'block', mt: 10 }}>Note: This will PERMANENTLY delete the request.</strong>}
                        {isCeoUser && !deletingReq?._forcePermDelete && <strong style={{ color: '#dc2626', display: 'block', mt: 10 }}>Note: As CEO, this will PERMANENTLY delete the record!</strong>}
                    </Typography>

                    {!deletingReq?._forcePermDelete && (
                        <TextField
                            fullWidth
                            size="small"
                            label={isCeoUser ? "Deletion Reason (Optional for CEO)" : "Deletion Reason (Required)"}
                            placeholder="Why are you deleting this?"
                            value={deleteReason}
                            onChange={(e) => setDeleteReason(e.target.value)}
                            error={!isCeoUser && !deleteReason.trim()}
                            helperText={!isCeoUser && !deleteReason.trim() ? "Reason is required to delete" : ""}
                            sx={{ mt: 1 }}
                        />
                    )}
                </DialogContent>
                <DialogActions sx={{ p: 2, pt: 0 }}>
                    <Button onClick={() => setDeleteOpen(false)} sx={{ color: '#64748b', fontWeight: 600 }}>Cancel</Button>
                    <Button
                        onClick={handleConfirmDelete}
                        disabled={isDeleting || (!isCeoUser && !deleteReason.trim())}
                        variant="contained"
                        sx={{ bgcolor: '#ef4444', '&:hover': { bgcolor: '#dc2626' }, fontWeight: 700, borderRadius: 2 }}
                    >
                        {isDeleting ? <CircularProgress size={20} color="inherit" /> : (isCeoUser ? 'Permanently Delete' : 'Delete')}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Cancel Dialog */}
            <Dialog open={cancelOpen} onClose={() => setCancelOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ fontWeight: 800, color: '#0f172a' }}>Cancel Request</DialogTitle>
                <DialogContent>
                    <Typography sx={{ color: '#475569', fontSize: 14, mb: 2 }}>Please provide a reason for cancelling this request.</Typography>
                    <TextField autoFocus fullWidth multiline rows={3} placeholder="Cancellation reason..." value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} InputProps={{ sx: { borderRadius: 2 } }} />
                </DialogContent>
                <DialogActions sx={{ p: 2, pt: 0 }}>
                    <Button onClick={() => setCancelOpen(false)} sx={{ color: '#64748b', fontWeight: 600 }}>Back</Button>
                    <Button onClick={handleConfirmCancel} disabled={isCanceling || !cancelReason.trim()} variant="contained" sx={{ bgcolor: '#f59e0b', '&:hover': { bgcolor: '#d97706' }, fontWeight: 700, borderRadius: 2 }}>
                        {isCanceling ? <CircularProgress size={20} color="inherit" /> : 'Confirm Cancel'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={snackbar.open} autoHideDuration={3500} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
                <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar((p) => ({ ...p, open: false }))}>{snackbar.message}</Alert>
            </Snackbar>
        </Box>
    );
};

export default ExpenseReqDetails;