import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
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
    Typography,
    CircularProgress,
    IconButton,
    Tooltip, Divider,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Grid,
    Collapse,
    Stepper,
    Step,
    StepLabel,
    Menu,
    Pagination,
    PaginationItem,
    useMediaQuery,
} from '@mui/material';
import jsPDF from 'jspdf';
import {
    Search as SearchIcon,
    Add as AddIcon,
    Visibility as EyeIcon,
    AccountTree as FlowIcon,
    Edit as EditIcon,
    Close as CloseIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
    Share as ShareIcon,
    WhatsApp as WhatsAppIcon,
    Email as EmailIcon,
    CheckCircle as CheckCircleIcon,
    Delete as DeleteIcon,
    Done as DoneIcon,
    ReceiptLong as ReceiptLongIcon,
    ArrowBack as ArrowBackIcon,
    ArrowForward as ArrowForwardIcon,
    Cancel as CancelIcon,
} from '@mui/icons-material';
import { accommodationRequestAPI, userAPI, expensesDashboardAPI, approvalFlowSettingsAPI } from '../../services/api';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend, ResponsiveContainer,
    PieChart, Pie, Cell, Tooltip as RechartsTooltip
} from 'recharts';
import { useSelector } from 'react-redux';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { CalendarMonth as CalendarIcon } from '@mui/icons-material';
import { Popover as MuiPopover } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { DateRange } from 'react-date-range';
import 'react-date-range/dist/styles.css';
import 'react-date-range/dist/theme/default.css';

// --- Helpers ------------------------------------------------------------------

const getStatusChipSx = (status) => {
    const v = String(status || '').toLowerCase();
    if (v === 'approved' || v === 'confirmed') return { bgcolor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' };
    if (v === 'rejected') return { bgcolor: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' };
    if (v === 'cancelled') return { bgcolor: '#fef2f2', color: '#dc2626', border: '1px solid #fecdd3' };
    if (v.includes('pending')) return { bgcolor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' };
    if (v === 'draft') return { bgcolor: '#e2e8f0', color: '#334155', border: '1px solid #cbd5e1' };
    return { bgcolor: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' };
};

const formatStatusLabel = (status) =>
    String(status || 'draft').replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

const getPriorityColor = (priority) => {
    switch ((priority || '').toLowerCase()) {
        case 'urgent': return { color: '#991b1b', bgcolor: '#fee2e2' };
        case 'high': return { color: '#9a3412', bgcolor: '#ffedd5' };
        case 'medium': return { color: '#854d0e', bgcolor: '#fef9c3' };
        default: return { color: '#166534', bgcolor: '#dcfce7' };
    }
};

const CHART_COLORS = [
    '#6366f1', // Indigo
    '#0ea5e9', // Sky Blue
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ef4444', // Red
    '#8b5cf6', // Violet
    '#ec4899', // Pink
    '#f97316', // Orange
];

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

const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

// const toPublicUploadUrl = (filePath) => {
//     if (!filePath) return '';
//     if (/^https?:\/\//i.test(filePath)) return filePath;
//     const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`;
//     return `${backendOrigin}${normalized}`;
// };

const isImageFile = (filePath) => /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(String(filePath || ''));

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
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'returned', label: 'Returned' },
    { key: 'cancelled', label: 'Cancelled' },
];

const buildApprovalFlowSteps = (req, approvalSettings = []) => {
	const creatorName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
	const creatorRole = (req.requester?.role || '').toUpperCase();
	const creatorDept = (req.requester?.department || '').toLowerCase();
	const creatorIsAccounts = creatorDept === 'accounts' || creatorDept === 'finance';

	const isRejected = req.status === 'rejected';
	const isReturned = req.status === 'returned';
	const isCancelled = req.status === 'cancelled';

	const rejecterName = req.rejecter ? `${req.rejecter.firstName} ${req.rejecter.lastName}` : (req.ceoApproval?.approverName || req.financeApproval?.approverName || req.managerApproval?.approverName || 'Approver');
	const returnerName = req.returner ? `${req.returner.firstName} ${req.returner.lastName}` : (req.ceoApproval?.approverName || req.financeApproval?.approverName || req.managerApproval?.approverName || 'Approver');

	const actionName = isRejected ? rejecterName : returnerName;
	const actionReason = req.rejected_comments || req.return_comments || req.approvalComments || 'No reason provided';

	const fmtDate = (d) => {
		if (!d) return null;
		const parsed = new Date(d);
		if (Number.isNaN(parsed.getTime())) return String(d);
		return parsed.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
	};

	const actionDate = fmtDate(req.rejected_at || req.returned_at || req.updatedAt || req.updated_at);

	const createdNode = {
		label: 'Request Created',
		name: creatorName,
		date: fmtDate(req.createdAt || req.created_at),
		done: true,
		active: false,
		status: 'done',
		color: '#10b981',
		reason: null
	};

	const managerNode = {
		id: 'manager',
		label: 'Manager Approval',
		name: req.managerApproval?.approverName || null,
		date: fmtDate(req.managerApproval?.date),
		done: !!req.managerApproval,
		active: req.status === 'pending_manager',
		status: req.managerApproval ? 'done' : (req.status === 'pending_manager' ? 'active' : 'waiting'),
		color: req.managerApproval ? '#10b981' : (req.status === 'pending_manager' ? '#f59e0b' : '#9ca3af'),
		reason: null
	};

	const priceNode = {
		id: 'price',
		label: 'Price Check',
		name: req.financeApproval?.approverName || null,
		date: fmtDate(req.financeApproval?.date),
		done: !!req.financeApproval,
		active: req.status === 'price_checking',
		status: req.financeApproval ? 'done' : (req.status === 'price_checking' ? 'active' : 'waiting'),
		color: req.financeApproval ? '#10b981' : (req.status === 'price_checking' ? '#f59e0b' : '#9ca3af'),
		reason: null
	};

	const ceoNode = {
		id: 'ceo',
		label: 'CEO Approval',
		name: req.ceoApproval?.approverName || null,
		date: fmtDate(req.ceoApproval?.date),
		done: !!req.ceoApproval,
		active: req.status === 'pending_ceo',
		status: req.ceoApproval ? 'done' : (req.status === 'pending_ceo' ? 'active' : 'waiting'),
		color: req.ceoApproval ? '#10b981' : (req.status === 'pending_ceo' ? '#f59e0b' : '#9ca3af'),
		reason: null
	};

	const ticketNode = {
		id: 'ticket',
		label: 'Ticket Booked',
		name: ['approved', 'confirmed'].includes(req.status) ? (req.financeApproval?.approverName || 'Finance') : null,
		date: ['approved', 'confirmed'].includes(req.status) ? fmtDate(req.updatedAt || req.updated_at) : null,
		done: ['approved', 'confirmed'].includes(req.status),
		active: req.status === 'pending_ticket_send',
		status: ['approved', 'confirmed'].includes(req.status) ? 'done' : (req.status === 'pending_ticket_send' ? 'active' : 'waiting'),
		color: ['approved', 'confirmed'].includes(req.status) ? '#10b981' : (req.status === 'pending_ticket_send' ? '#6366f1' : '#9ca3af'),
		reason: null
	};

    // Determine if CEO approval is required using admin settings
    const moduleSetting = (approvalSettings || []).find(s => String(s.module || '').toLowerCase() === 'accommodation');
    const amountForDecision = Number(req.totalAmount) || 0;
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

    let flow = [createdNode];

    if (creatorRole === 'STAFF' && !creatorIsAccounts) {
        flow.push(priceNode, managerNode, ...(shouldRequireCeo ? [ceoNode] : []), ticketNode);
	} else if (creatorRole === 'MANAGER' && !creatorIsAccounts) {
        flow.push(priceNode, ...(shouldRequireCeo ? [ceoNode] : []), ticketNode);
	} else if (creatorRole === 'CEO') {
		flow.push(ticketNode);
	} else if (creatorRole === 'ADMIN') {
        flow.push(priceNode, ...(shouldRequireCeo ? [ceoNode] : []), ticketNode);
	} else if (creatorIsAccounts && creatorRole !== 'MANAGER') {
        flow.push(managerNode, priceNode, ...(shouldRequireCeo ? [ceoNode] : []), ticketNode);
	} else if (creatorIsAccounts && creatorRole === 'MANAGER') {
        flow.push(priceNode, ...(shouldRequireCeo ? [ceoNode] : []), ticketNode);
	} else {
        flow.push(managerNode, priceNode, ...(shouldRequireCeo ? [ceoNode] : []), ticketNode);
	}

	if (isRejected || isReturned) {
		const rejectionActionLabel = isRejected ? 'Rejected' : 'Returned';
		const rejectionColor = isRejected ? '#dc2626' : '#d97706';
		let cutIdx = -1;
		if (req.status === 'pending_manager') {
			cutIdx = flow.findIndex(n => n.id === 'manager');
		} else if (req.status === 'price_checking') {
			cutIdx = flow.findIndex(n => n.id === 'price');
		} else if (req.status === 'pending_ceo') {
			cutIdx = flow.findIndex(n => n.id === 'ceo');
		} else if (req.status === 'pending_ticket_send') {
			cutIdx = flow.findIndex(n => n.id === 'ticket');
		}
		if (cutIdx === -1) {
			cutIdx = flow.findIndex((n, idx) => idx > 0 && !n.done);
		}
		if (cutIdx !== -1) {
			flow[cutIdx] = {
				...flow[cutIdx],
				label: `${flow[cutIdx].label} — ${rejectionActionLabel}`,
				name: actionName,
				date: actionDate,
				reason: actionReason,
				done: false,
				active: false,
				status: isRejected ? 'rejected' : 'returned',
				isError: true,
				color: rejectionColor
			};
			flow = flow.slice(0, cutIdx + 1);
		}
	}

	if (isCancelled) {
		const activeIdx = flow.findIndex((n, idx) => idx > 0 && !n.done);
		const cancelStep = {
			label: 'Request Cancelled',
			name: creatorName,
			date: fmtDate(req.cancelledAt),
			reason: req.cancelReason || 'No reason provided',
			done: false,
			active: false,
			status: 'cancelled',
			isError: true,
			color: '#dc2626'
		};
		if (activeIdx !== -1) {
			flow[activeIdx] = cancelStep;
			flow = flow.slice(0, activeIdx + 1);
		} else {
			flow.push(cancelStep);
		}
	}

	return flow;
};

// --- Row Component for Collapsible Table --------------------------------------

const Row = ({ req, index, user, handleView, handleEdit, handleAskDelete, handleCancelReq, handleApprove, setReasonModal, handleShareTicket, approvalSettings }) => {
    const [open, setOpen] = useState(false);
    const isMidRange = useMediaQuery('(min-width: 900px) and (max-width: 1899px)');
    const isIphoneCompact = useMediaQuery('(max-width:301px)');
    const requestCode = req.requestCode || `ACM-${req.id}`;

    const canAct = (
        user?.role === 'ADMIN' ||
        (req.status === 'pending_manager' && user?.role === 'MANAGER') ||
        (req.status === 'pending_ceo' && user?.role === 'CEO') ||
        (req.status === 'price_checking' && (user?.department?.toLowerCase() === 'accounts' || user?.department?.toLowerCase() === 'finance'))
    );

    const isFinanceStaff = (user?.department?.toLowerCase() === 'accounts' || user?.department?.toLowerCase() === 'finance') && user?.role !== 'MANAGER';
    const canSendTicket = req.status === 'pending_ticket_send' && (isFinanceStaff || user?.role === 'ADMIN' || (user?.department?.toLowerCase() === 'accounts' && user?.role === 'MANAGER'));

    const actions = (
        <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
            <Tooltip title="View">
                <IconButton size="small" onClick={() => handleView(req)} sx={{ color: '#1d4ed8', '&:hover': { color: '#083dcf' } }}>
                    <EyeIcon sx={{ fontSize: 18 }} />
                </IconButton>
            </Tooltip>

            {/* Flow Icon — desktop only */}
            <Tooltip title="Flow">
                <IconButton size="small" onClick={() => setOpen((prev) => !prev)} sx={{ display: { xs: 'none', md: 'inline-flex' } }}>
                    <FlowIcon sx={{ fontSize: 18 }} />
                </IconButton>
            </Tooltip>

            {((user?.id === req.userId && !['approved', 'confirmed', 'rejected'].includes(req.status)) ||
                ((user?.department?.toLowerCase() === 'accounts' || user?.department?.toLowerCase() === 'finance') && (req.status === 'rejected' || req.status === 'returned'))) && (
                    <Tooltip title="Edit">
                        <IconButton size="small" onClick={() => handleEdit(req)} sx={{ color: '#f59e0b', '&:hover': { color: '#ffa200' } }}>
                            <EditIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                    </Tooltip>
                )}

            {/* {canAct && !(isFinanceStaff && req.status === 'pending_finance') && (
                <>
                    <Tooltip title="Return">
                        <IconButton size="small" onClick={() => setReasonModal({ open: true, type: 'RETURN', id: req.id })} sx={{ color: '#f59e0b', '&:hover': { color: '#d97706' } }}>
                            <KeyboardArrowUpIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                    </Tooltip>
                </>
            )} */}

            {canSendTicket && (
                <Tooltip title="Upload & Send Booking">
                    <IconButton size="small" onClick={() => handleView(req)} sx={{ color: '#6366f1', '&:hover': { color: '#4f46e5' } }}>
                        <AddIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Tooltip>
            )}

            {(req.status === 'approved' || req.status === 'confirmed') && req.accImageDetail && (
                <Tooltip title="Share Booking">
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

            {(user?.role === 'CEO' || user?.role === 'ADMIN') && (
                <Tooltip title="Delete">
                    <IconButton size="small" onClick={() => handleAskDelete(req)} sx={{ color: '#9ca3af', '&:hover': { color: '#ef4444' } }}>
                        <DeleteIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Tooltip>

            )}
        </Stack>
    );

    const isRejected = req.status === 'rejected';
    const isReturned = req.status === 'returned';
    const isCancelled = req.status === 'cancelled';
    const flowSteps = buildApprovalFlowSteps(req, approvalSettings);

    return (
        <React.Fragment>
            <TableRow hover sx={{ '& > *': { borderBottom: 'unset' } }}>
                <TableCell sx={{ fontSize: 13 }}>{index + 1}</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#1d4ed8', fontSize: 13 }}>{requestCode}</TableCell>
                <TableCell sx={{ maxWidth: { xs: 120, md: 220 }, fontSize: 13, display: isIphoneCompact ? 'none' : 'table-cell' }}>
                    <Typography noWrap sx={{ fontSize: 13 }}>{req.tripPurpose}</Typography>
                </TableCell>
                {/* Route — hidden at mid-range, shown at 1900px+ */}
                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontSize: 13 }}>{req.from || '-'} → {req.to || '-'}</TableCell>
                {/* Dates — hidden at mid-range, shown at 1900px+ */}
                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontSize: 13, whiteSpace: 'nowrap' }}>
                    {formatDateDisplay(req.startDate)} - {formatDateDisplay(req.endDate)}
                </TableCell>
                {/* Priority — hidden at mid-range, shown at 1900px+ */}
                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' } }}>
                    <Chip size="small" label={req.priority} sx={{ ...getPriorityColor(req.priority), fontWeight: 700, fontSize: 12, height: 24 }} />
                </TableCell>
                {/* Amount — main column: always visible at 900px+ */}
                <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, fontSize: 13 }}>
                    {formatCurrency(req.totalAmount)}
                </TableCell>
                {/* Status — main column: always visible at 900px+ */}
                <TableCell sx={{ display: isMidRange ? 'table-cell' : 'table-cell' }}>
                    <Chip
                        size="small"
                        label={formatStatusLabel(req.status)}
                        sx={{
                            ...getStatusChipSx(req.status),
                            fontWeight: 700,
                            fontSize: 12,
                            height: 24,
                            '& .MuiChip-label': { px: 1 },
                        }}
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
                <TableCell colSpan={11} sx={{ p: 0, border: 0, bgcolor: open ? '#f8fafc' : 'inherit' }}>
                    <Collapse in={open} timeout="auto" unmountOnExit>
                        <Box sx={{ px: 4, py: 2, borderTop: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                            {/* Purpose — only in expand for isIphoneCompact */}

                            {/* Mid-range only: show hidden column details (Route, Dates, Priority, Actions) */}
                            {isMidRange && (
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 3, mb: 2, pb: 2, borderBottom: '1px solid #e2e8f0' }}>
                                    <Box>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', mb: 0.3 }}>Route</Typography>
                                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{req.from || '-'} → {req.to || '-'}</Typography>
                                    </Box>
                                    <Box>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', mb: 0.3 }}>Dates</Typography>
                                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDateDisplay(req.startDate)} - {formatDateDisplay(req.endDate)}</Typography>
                                    </Box>
                                    <Box>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', mb: 0.3 }}>Priority</Typography>
                                        <Chip size="small" label={req.priority} sx={{ ...getPriorityColor(req.priority), fontWeight: 700, fontSize: 12, height: 24 }} />
                                    </Box>
                                    <Box sx={{ ml: 'auto' }}>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', mb: 0.3 }}>Actions</Typography>
                                        {actions}
                                    </Box>
                                </Box>
                            )}

                            <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#334155', mb: 1 }}>Approval Flow</Typography>
                            <Box sx={{ width: '100%', py: 2, overflowX: 'auto' }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, minWidth: 'max-content', mx: 'auto' }}>
                                    {flowSteps.map((step, idx) => (
                                        <React.Fragment key={idx}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 120 }}>
                                                <Box sx={{
                                                    width: 36, height: 36, borderRadius: '50%',
                                                    bgcolor: step.status === 'done' ? '#2563eb' : (step.status === 'cancelled' || step.status === 'rejected' ? '#dc2626' : (step.status === 'active' ? '#fff' : '#e5e7eb')),
                                                    color: step.status === 'done' ? '#fff' : (step.status === 'cancelled' || step.status === 'rejected' ? '#fff' : (step.status === 'active' ? '#2563eb' : '#64748b')),
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 18, mb: 1,
                                                    border: step.status === 'active' ? '3px solid #2563eb' : '3px solid transparent',
                                                    boxShadow: step.status === 'active' ? '0 0 0 2px #c7d2fe' : 'none',
                                                    transition: 'all 0.2s',
                                                }}>
                                                    {step.status === 'done' ? (
                                                        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                            <circle cx="11" cy="11" r="11" fill="#2563eb" />
                                                            <path d="M7 11.5L10 14.5L15 9.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                        </svg>
                                                    ) : (
                                                        <span>{idx + 1}</span>
                                                    )}
                                                </Box>
                                                <Typography sx={{ fontWeight: 800, fontSize: 13, color: step.status === 'cancelled' ? '#dc2626' : '#2563eb', mb: 0.5, textAlign: 'center' }}>{step.label}</Typography>                                                <Typography sx={{ fontSize: 12, color: '#64748b', fontWeight: 700, textAlign: 'center' }}>{step.name || '-'}</Typography>
                                                <Typography sx={{ fontSize: 11, color: '#9ca3af', textAlign: 'center' }}>{step.date || '-'}</Typography>
                                            </Box>
                                            {idx < flowSteps.length - 1 && (
                                                <Box sx={{ flex: 1, height: 2, bgcolor: '#e5e7eb', mx: 2 }} />
                                            )}
                                        </React.Fragment>
                                    ))}
                                </Box>
                            </Box>
                        </Box>
                    </Collapse>
                </TableCell>
            </TableRow>

            {/* Expandable Mobile Content */}
            <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                <TableCell style={{ paddingBottom: 0, paddingTop: 0, borderBottom: open ? '1px solid #e2e8f0' : 'none' }} colSpan={11}>
                    <Collapse in={open} timeout="auto" unmountOnExit>
                        <Box sx={{ margin: 1, py: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {isIphoneCompact && (
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Purpose</Typography>
                                    <Typography sx={{ fontSize: 13, fontWeight: 600, maxWidth: '60%', textAlign: 'right' }}>
                                        {req.tripPurpose || '-'}
                                    </Typography>
                                </Box>
                            )}
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Created By</Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'N/A'}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Location</Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{req.from || '-'} → {req.to || '-'}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Dates</Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDateDisplay(req.startDate)} - {formatDateDisplay(req.endDate)}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Priority</Typography>
                                <Chip size="small" label={req.priority} sx={{ ...getPriorityColor(req.priority), fontWeight: 700, fontSize: 12, height: 24 }} />
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Amount</Typography>
                                <Typography sx={{ fontSize: 14, fontWeight: 800, color: '#1d4ed8' }}>{formatCurrency(req.totalAmount)}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Status</Typography>
                                <Chip size="small" label={formatStatusLabel(req.status)} sx={{ ...getStatusChipSx(req.status), fontWeight: 700, fontSize: 12, height: 24, '& .MuiChip-label': { px: 1 } }} />
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Actions</Typography>
                                {actions}
                            </Box>
                            {/* Mobile Approval Flow */}
                            <Box sx={{ mt: 1 }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase', display: 'block', mb: 1 }}>Approval Flow</Typography>
                                <Stepper orientation="vertical" sx={{ '& .MuiStepLabel-label': { fontSize: 11, fontWeight: 700 } }}>
                                    {flowSteps.map((step, stepIndex) => (
                                        <Step key={`mob-flow-${step.label}-${stepIndex}`} active={step.status === 'active'} completed={step.status === 'done'}>
                                            <StepLabel>
                                                {step.label}
                                                {step.name && <Typography sx={{ fontSize: 10, color: '#64748b' }}>{step.name}</Typography>}
                                                {step.date && <Typography sx={{ fontSize: 10, color: '#94a3b8' }}>{step.date}</Typography>}
                                            </StepLabel>
                                        </Step>
                                    ))}
                                </Stepper>
                                {(isRejected || isReturned || isCancelled) && (req.approvalComments || req.cancelReason) && (
                                    <Alert sx={{ mt: 1 }} severity={isRejected || isCancelled ? 'error' : 'warning'}>
                                        {isCancelled ? req.cancelReason : req.approvalComments}
                                    </Alert>
                                )}
                            </Box>
                        </Box>
                    </Collapse>
                </TableCell>
            </TableRow>
        </React.Fragment>
    );
};

// --- Main Component -----------------------------------------------------------

const AccommodationReqDetail = () => {
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const isMidRange = useMediaQuery('(min-width: 900px) and (max-width: 1899px)');
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    const [activeTab, setActiveTab] = useState('all');
    const [search, setSearch] = useState('');
    const [userFilter, setUserFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [fromDate, setFromDate] = useState(null);
    const [toDate, setToDate] = useState(null);
    const [anchorElDate, setAnchorElDate] = useState(null);
    const [page, setPage] = useState(1);
    const rowsPerPage = 5;

    const [availableUsers, setAvailableUsers] = useState([]);
    const [approvalSettings, setApprovalSettings] = useState([]);

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isCanceling, setIsCanceling] = useState(false);

    const [cancelReason, setCancelReason] = useState('');

    // Workflow state
    const [reasonModal, setReasonModal] = useState({ open: false, type: '', id: null });
    const [reason, setReason] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [ticketModal, setTicketModal] = useState({ open: false, id: null, index: null });
    const [ticketFile, setTicketFile] = useState({});
    const [ticketDesc, setTicketDesc] = useState({});
    const [ticketAmounts, setTicketAmounts] = useState({});
    const [mmtDialogError, setMmtDialogError] = useState('');
    const [priceCheckData, setPriceCheckData] = useState(null); // { accomLines: [], totalAmount: 0 }

    // Analytics State
    const [analyticsData, setAnalyticsData] = useState(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(false);
    const [pieUserFilter, setPieUserFilter] = useState('all');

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

    const uniqueUsers = useMemo(() => {
        if (!analyticsData?.monthlyUserTrend && !analyticsData?.statusDistribution) return [];
        const users = new Set();
        if (analyticsData?.monthlyUserTrend) {
            Object.values(analyticsData.monthlyUserTrend).forEach(monthData => {
                Object.keys(monthData).forEach(u => users.add(u));
            });
        }
        if (analyticsData?.statusDistribution) {
            Object.keys(analyticsData.statusDistribution).forEach(u => users.add(u));
        }
        return Array.from(users).sort();
    }, [analyticsData]);

    useEffect(() => {
        if (!ticketModal.open) {
            setMmtDialogError('');
        }
    }, [ticketModal.open]);

    useEffect(() => {
        if (!viewOpen) {
            setMmtDialogError('');
        }
    }, [viewOpen]);

    const pieChartData = useMemo(() => {
        if (!analyticsData?.statusDistribution) return [];
        const statusMap = {};

        const usersToProcess = pieUserFilter === 'all' ? Object.keys(analyticsData.statusDistribution) : [pieUserFilter];

        usersToProcess.forEach(userName => {
            const userStatusData = analyticsData.statusDistribution[userName] || {};
            Object.entries(userStatusData).forEach(([status, amount]) => {
                statusMap[status] = (statusMap[status] || 0) + amount;
            });
        });

        return Object.entries(statusMap)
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
            const percent = total > 0 ? ((data.value / total) * 100).toFixed(1) : 0;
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

    // Share state
    const [anchorElShare, setAnchorElShare] = useState(null);
    const [shareRequest, setShareRequest] = useState(null);

    const isPrivileged = useMemo(() => {
        if (!user) return false;
        const role = (user.role || '').toUpperCase();
        const dept = (user.department || '').toLowerCase();
        return role === 'CEO' || role === 'ADMIN' || dept === 'accounts' || dept === 'finance' || role === 'MANAGER';
    }, [user]);

    const fetchRequests = async () => {
        try {
            setLoading(true);
            let response;
            if (isPrivileged) {
                response = await accommodationRequestAPI.getAllRequests();
            } else {
                response = await accommodationRequestAPI.getMyRequests();
            }
            if (response?.data?.success) {
                setRequests(response.data.data || []);
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                let response;
                if (isPrivileged) {
                    response = await accommodationRequestAPI.getAllRequests();
                } else {
                    response = await accommodationRequestAPI.getMyRequests();
                }
                if (response?.data?.success) {
                    setRequests(response.data.data || []);
                }

                // Fetch Analytics
                setAnalyticsLoading(true);
                const params = {
                    managerMode: !isPrivileged && user?.role === 'MANAGER' ? 'true' : 'false',
                    adminMode: user?.role === 'ADMIN' || user?.role === 'CEO' || (user?.department || '').toLowerCase() === 'accounts' ? 'true' : 'false'
                };
                const analyticsRes = await expensesDashboardAPI.getAccommodationAnalytics(params);
                if (analyticsRes.data.success) {
                    setAnalyticsData(analyticsRes.data.data);
                }
                // Fetch approval flow settings
                try {
                    const settingsRes = await approvalFlowSettingsAPI.getSettings().catch(() => null);
                    if (settingsRes?.data?.success) setApprovalSettings(settingsRes.data.data || []);
                } catch (e) {}
            } catch (error) {
                console.error('Error fetching data:', error);
            } finally {
                setLoading(false);
                setAnalyticsLoading(false);
            }
        };

        fetchData();
        if (isPrivileged) {
            userAPI.getUsers({ limit: 1000 }).then(res => {
                if (res.data.success) setAvailableUsers(res.data.data.users || []);
            });
        }
    }, [isPrivileged, user]);

    const tabCounts = useMemo(() => ({
        all: requests.length,
        pending: requests.filter((r) => String(r.status).includes('pending')).length,
        approved: requests.filter((r) => r.status === 'approved' || r.status === 'confirmed').length,
        rejected: requests.filter((r) => r.status === 'rejected').length,
        returned: requests.filter((r) => r.status === 'returned').length,
        cancelled: requests.filter((r) => r.status === 'cancelled').length,
    }), [requests]);

    const filteredRequests = useMemo(() => {
        return requests.filter((req) => {
            const matchesTab = activeTab === 'all' ||
                (activeTab === 'pending' && String(req.status).includes('pending')) ||
                (activeTab === 'approved' && (req.status === 'approved' || req.status === 'confirmed')) ||
                (activeTab === 'rejected' && req.status === 'rejected') || (activeTab === 'returned' && req.status === 'returned') ||
                (activeTab === 'cancelled' && req.status === 'cancelled');


            const q = search.toLowerCase();
            const trNumber = String(req.requestCode || req.id || '').toLowerCase();
            const tripPurpose = String(req.tripPurpose || '').toLowerCase();
            const matchesSearch = !q || trNumber.includes(q) || tripPurpose.includes(q) || getLocationSummary(req).toLowerCase().includes(q);
            const matchesUser = userFilter === 'all' || String(req.userId) === String(userFilter);
            const matchesStatus = statusFilter === 'all' || (statusFilter === 'pending' ? String(req.status).includes('pending') : req.status === statusFilter);

            // Date Range Filter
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

            return matchesTab && matchesSearch && matchesUser && matchesStatus && matchesDate;
        });
    }, [activeTab, requests, search, userFilter, statusFilter, fromDate, toDate]);

    const paginatedRequests = useMemo(() => {
        return filteredRequests.slice((page - 1) * rowsPerPage, page * rowsPerPage);
    }, [filteredRequests, page]);

    const totalPages = Math.ceil(filteredRequests.length / rowsPerPage);

    const handlePageChange = (event, value) => {
        setPage(value);
    };

    const handleView = (request) => {
        setSelectedRequest(request);
        const lines = parseAccomLines(request.accomLines);
        const amounts = {};
        lines.forEach((line, idx) => {
            amounts[idx] = line.costPerDay || 0;
        });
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
        setViewOpen(true);
    };

    const handleEdit = (request) => {
        navigate('/create_accommodation_req', { state: { requestId: request.id, isEditing: true } });
    };

    const handleAskDelete = (request) => {
        setSelectedRequest(request);
        setDeleteOpen(true);
    }; 

    const handleCancelReq = (request) => {
        setCancelOpen(true);
        setSelectedRequest(request);
    }

    const handleApprove = async (id, currentStatus) => {
        const dept = (user?.department || '').toLowerCase();
        const isFinance = dept === 'accounts' || dept === 'finance';
        if (currentStatus === 'price_checking' && isFinance) {
            setReasonModal({ open: true, type: 'APPROVE', id });
        } else {
            setIsProcessing(true);
            try {
                await accommodationRequestAPI.approveRequest(id, '');
                setSnackbar({ open: true, message: 'Request approved successfully', severity: 'success' });
                fetchRequests();
                setViewOpen(false);
            } catch (err) {
                setSnackbar({ open: true, message: err.response?.data?.message || 'Error', severity: 'error' });
            } finally {
                setIsProcessing(false);
            }
        }
    };

    const handleActionSubmit = async () => {
        if (!reason && reasonModal.type !== 'APPROVE') {
            setSnackbar({ open: true, message: 'Reason is required', severity: 'warning' });
            return;
        }
        setIsProcessing(true);
        try {
            if (reasonModal.type === 'APPROVE') {
                await accommodationRequestAPI.approveRequest(reasonModal.id, reason);
            } else if (reasonModal.type === 'REJECT') {
                await accommodationRequestAPI.rejectRequest(reasonModal.id, reason);
            } else if (reasonModal.type === 'RETURN') {
                await accommodationRequestAPI.returnRequest(reasonModal.id, reason);
            }
            setSnackbar({ open: true, message: `Request ${reasonModal.type.toLowerCase()}d successfully`, severity: 'success' });
            setReasonModal({ open: false, type: '', id: null });
            setReason('');
            setViewOpen(false);
            fetchRequests();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Error', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    const updatePriceCheckItem = (idx, field, value) => {
        setPriceCheckData(prev => {
            const newItems = [...prev.accomLines];
            newItems[idx] = { ...newItems[idx], [field]: value };

            let newTotal = prev.totalAmount;
            if (field === 'costPerDay') {
                // Recalculate based on costPerDay * duration
                newTotal = newItems.reduce((sum, item) => {
                    const start = new Date(item.checkIn);
                    const end = new Date(item.checkOut);
                    const days = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
                    return sum + (parseFloat(item.costPerDay) * days || 0);
                }, 0);
            }

            return { ...prev, accomLines: newItems, totalAmount: newTotal };
        });
    };

    const handlePriceCheck = async () => {
        if (!selectedRequest || !priceCheckData) return;

        // Validate that every accommodation line has Amount (Cost/Day) and Location filled in
        for (let i = 0; i < priceCheckData.accomLines.length; i++) {
            const line = priceCheckData.accomLines[i];
            if (!line.costPerDay || parseFloat(line.costPerDay) <= 0) {
                setSnackbar({ open: true, message: `Line ${i + 1}: Amount (Cost/Day) is required and must be greater than 0.`, severity: 'warning' });
                return;
            }
            if (!line.location || String(line.location).trim() === '') {
                setSnackbar({ open: true, message: `Line ${i + 1}: Location is required.`, severity: 'warning' });
                return;
            }
        }

        setIsProcessing(true);
        try {
            await accommodationRequestAPI.priceCheck(selectedRequest.id, {
                accomLines: priceCheckData.accomLines,
                totalAmount: priceCheckData.totalAmount,
                startDate: priceCheckData.startDate,
                endDate: priceCheckData.endDate,
                from: priceCheckData.from,
                to: priceCheckData.to,
                reason: reason || 'Price checked and updated by Finance'
            });

            setSnackbar({ open: true, message: 'Price check completed and sent to CEO', severity: 'success' });
            setViewOpen(false);
            setReason('');
            fetchRequests();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Error in price check', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleSendTicket = async () => {
        if (!ticketFile || ticketFile.length === 0 || !ticketDesc) {
            setSnackbar({ open: true, message: 'File and description are required', severity: 'warning' });
            return;
        }
        setMmtDialogError('');
        setIsProcessing(true);
        const formData = new FormData();
        // Append multiple files
        ticketFile.forEach(file => {
            formData.append('ticketFile', file);
        });
        formData.append('description', ticketDesc);
        if (ticketModal.index !== null) {
            formData.append('lineItemIndex', ticketModal.index);
        }

        try {
            await accommodationRequestAPI.sendTicket(ticketModal.id, formData);
            setMmtDialogError('');
            setSnackbar({ open: true, message: 'Booking proof uploaded successfully!', severity: 'success' });
            setTicketModal({ open: false, id: null, index: null });
            setTicketFile(null);
            setTicketDesc('');
            fetchRequests();
        } catch (err) {
            const apiMessage = err?.response?.data?.message || '';
            const apiCode = err?.response?.data?.code;
            if (apiCode === 'MMT_INSUFFICIENT_BALANCE' || /makemytrip account balance is insufficient/i.test(apiMessage)) {
                setMmtDialogError(apiMessage);
            }
            setSnackbar({ open: true, message: err.response?.data?.message || 'Error uploading booking proof', severity: 'error' });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleShareTicket = (event, req) => {
        setAnchorElShare(event.currentTarget);
        setShareRequest(req);
    };

    const handleWhatsAppShare = async () => {
        if (!shareRequest) return;

        const lines = parseAccomLines(shareRequest.accomLines);
        const tickets = lines
            .map(line => line.ticketDetailsPath)
            .filter(path => !!path)
            .map(path => `${API_BASE}/${path}`);

        // Fallback to main field if no line tickets
        if (tickets.length === 0 && shareRequest.accImageDetail) {
            tickets.push(`${API_BASE}/${shareRequest.accImageDetail}`);
        }

        if (tickets.length === 0) {
            setSnackbar({ open: true, message: 'No booking proofs available to share', severity: 'info' });
            setAnchorElShare(null);
            return;
        }

        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

        if (isMobile && navigator.share) {
            try {
                const files = await Promise.all(tickets.map(async (url, idx) => {
                    const response = await fetch(url);
                    const blob = await response.blob();
                    const fileName = `Booking_${idx + 1}_${shareRequest.requestCode}.${blob.type.split('/')[1]}`;
                    return new File([blob], fileName, { type: blob.type });
                }));

                if (navigator.canShare({ files })) {
                    await navigator.share({
                        files,
                        title: 'Accommodation Booking Proofs',
                        text: `Booking proofs for request ${shareRequest.requestCode}`
                    });
                    setAnchorElShare(null);
                    return;
                }
            } catch (e) { console.warn(e); }
        }

        const lines2 = parseAccomLines(shareRequest.accomLines);
        const hotelNameSummary = [...new Set(lines2.map(l => l.hotel_name).filter(Boolean))].join(', ') || '-';
        const locationSummary = [...new Set(lines2.map(l => l.location).filter(Boolean))].join(', ') || '-';
        const checkInSummary = lines2.map(l => formatDateDisplay(l.checkIn)).filter(Boolean).join(', ') || '-';
        const checkOutSummary = lines2.map(l => formatDateDisplay(l.checkOut)).filter(Boolean).join(', ') || '-';

        const proofLinks = tickets.map((url, i) => `Proof ${i + 1}: ${url}`).join('\n');
        let message = `*Accommodation Request - ${shareRequest.requestCode}*\n`;
        message += `Purpose: ${shareRequest.purpose || '-'}\n`;
        message += `Hotel name: ${hotelNameSummary || '-'}\n`;
        message += `Location: ${locationSummary}\n`;
        message += `Check-in: ${checkInSummary}\n`;
        message += `Check-out: ${checkOutSummary}\n`;
        message += `Total Amount: ${formatCurrency(shareRequest.totalAmount)}\n`;
        message += `\nBooking Proofs:\n${proofLinks}`;
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, '_blank');
        setAnchorElShare(null);
    };

    const handleEmailShare = () => {
        if (!shareRequest) return;
        const lines = parseAccomLines(shareRequest.accomLines);
        const tickets = lines
            .map(line => line.ticketDetailsPath)
            .filter(path => !!path)
            .map(path => `${API_BASE}/${path}`);

        if (tickets.length === 0 && shareRequest.accImageDetail) {
            tickets.push(`${API_BASE}/${shareRequest.accImageDetail}`);
        }

        if (tickets.length === 0) {
            setSnackbar({ open: true, message: 'No booking proofs available to share', severity: 'info' });
            setAnchorElShare(null);
            return;
        }

        const emailLines = parseAccomLines(shareRequest.accomLines);
        const emailHotelNameSummary = [...new Set(emailLines.map(l => l.hotel_name).filter(Boolean))].join(', ') || '-';
        const emailLocation = [...new Set(emailLines.map(l => l.location).filter(Boolean))].join(', ') || '-';
        const emailCheckIn = emailLines.map(l => formatDateDisplay(l.checkIn)).filter(Boolean).join(', ') || '-';
        const emailCheckOut = emailLines.map(l => formatDateDisplay(l.checkOut)).filter(Boolean).join(', ') || '-';
        const links = tickets.map((url, i) => `Proof ${i + 1}: ${url}`).join('\n');
        const subject = `Accommodation Booking Proofs - ${shareRequest.requestCode}`;
        const body = `Hi,\n\nPlease find the accommodation booking details for request ${shareRequest.requestCode}:\n\nPurpose: ${shareRequest.purpose || '-'}\nHotel Name: ${emailHotelNameSummary}\nLocation: ${emailLocation}\nCheck-in: ${emailCheckIn}\nCheck-out: ${emailCheckOut}\nTotal Amount: ${formatCurrency(shareRequest.totalAmount)}\n\nBooking Proofs:\n${links}\n\nRegards.`;
        window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
        setAnchorElShare(null);
    };

    const handleDownloadPDF = (request) => {
        const req = request || selectedRequest;
        if (!req) return;

        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();

        // Header
        doc.setFillColor(29, 78, 216); // Blue
        doc.rect(0, 0, pageWidth, 60, 'F');
        doc.setFontSize(18);
        doc.setTextColor(255, 255, 255);
        doc.text('Accommodation Request Details', 40, 38);
        doc.setFontSize(10);
        doc.text(`Request Code: ${req.requestCode || req.id}  |  Generated on: ${new Date().toLocaleDateString()}`, 40, 52);

        let currentY = 80;

        // 1. Trip Details Section
        doc.setFontSize(12);
        doc.setTextColor(29, 78, 216);
        doc.text('1. Trip Summary', 40, currentY);
        currentY += 10;

        autoTable(doc, {
            startY: currentY,
            theme: 'grid',
            head: [['Field', 'Information']],
            body: [
                ['Trip Purpose', req.tripPurpose || '-'],
                ['Priority', req.priority || '-'],
                ['Location', `${req.from || '-'} to ${req.to || '-'}`],
                ['Duration', `${formatDateDisplay(req.startDate)} to ${formatDateDisplay(req.endDate)}`],
                ['Total Amount', formatCurrency(req.totalAmount)],
                ['Status', formatStatusLabel(req.status)],
                ['Requested By', req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : '-']
            ],
            styles: { fontSize: 10, cellPadding: 5 },
            headStyles: { fillGray: true, textColor: 0, fontStyle: 'bold' },
            columnStyles: { 0: { cellWidth: 150, fontStyle: 'bold' } },
        });

        currentY = doc.lastAutoTable.finalY + 30;

        // 2. Accommodation Entries
        doc.setFontSize(12);
        doc.setTextColor(29, 78, 216);
        doc.text('2. Accommodation Entries', 40, currentY);
        currentY += 10;

        const accomLines = parseAccomLines(req.accomLines);
        autoTable(doc, {
            startY: currentY,
            theme: 'striped',
            head: [['#', 'Location', 'Check-in', 'Check-out', 'Cost/Day']],
            body: accomLines.map((line, i) => [
                i + 1,
                line.location || '-',
                formatDateDisplay(line.checkIn),
                formatDateDisplay(line.checkOut),
                formatCurrency(line.costPerDay)
            ]),
            styles: { fontSize: 9 },
            headStyles: { fillGray: true, textColor: 0 },
        });

        currentY = doc.lastAutoTable.finalY + 30;

        // 3. Booking Proof (if available)
        if (req.accImageDetail) {
            doc.setFontSize(12);
            doc.setTextColor(29, 78, 216);
            doc.text('3. Booking Proof Information', 40, currentY);
            currentY += 20;

            doc.setFontSize(10);
            doc.setTextColor(0, 0, 0);
            doc.text(`Description: ${req.ticketDescription || 'N/A'}`, 40, currentY);
            currentY += 20;

            const ticketUrl = `${API_BASE}/${req.accImageDetail}`;
            doc.setTextColor(0, 0, 255);
            doc.text('Click here to view original Booking Proof Document', 40, currentY);
            doc.link(40, currentY - 10, 250, 15, { url: ticketUrl });
            currentY += 15;
            doc.setDrawColor(0, 0, 255);
            doc.line(40, currentY - 12, 280, currentY - 12);
        }

        // Footer
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(150);
            doc.text(`Page ${i} of ${pageCount} - This is a computer generated document.`, pageWidth / 2, doc.internal.pageSize.getHeight() - 20, { align: 'center' });
        }

        doc.save(`${req.requestCode || 'ACM_Request'}.pdf`);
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
        try {
            await accommodationRequestAPI.deleteRequest(selectedRequest.id);
            setSnackbar({ open: true, severity: 'success', message: 'Deleted successfully' });
            setDeleteOpen(false);
            fetchRequests();
        } catch (err) {
            setSnackbar({ open: true, severity: 'error', message: 'Failed to delete' });
        }
    };

    return (
        <>
            <Box sx={{ p: { xs: 1, md: 3 }, bgcolor: '#f8fafc', minHeight: '100vh' }}>
                {/* Header */}
                <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                    <Box>
                        <Typography variant="h4" sx={{ fontWeight: 800, color: '#1e293b' }}>Accommodation Requests</Typography>
                        <Typography variant="body2" color="text.secondary">Manage and approve accommodation bookings</Typography>
                    </Box>
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/create_accommodation_req')} sx={{ borderRadius: 2.5, px: 3, py: 1, textTransform: 'none', fontWeight: 700, bgcolor: '#1d4ed8' }}>
                        New Request
                    </Button>
                </Box>

                {/* Tabs */}
                <Box sx={{ borderBottom: '1px solid #e2e8f0', mb: 3, pb: isUltraCompact ? 1 : 0.5, overflowX: 'auto' }}>
                    <Stack direction="row" spacing={isUltraCompact ? 0 : 1} sx={{ flexWrap: isUltraCompact ? 'wrap' : 'nowrap', gap: isUltraCompact ? 0.5 : 0 }}>
                        {TABS.map(t => (
                            <Button key={t.key} onClick={() => setActiveTab(t.key)} sx={{ textTransform: 'none', fontWeight: activeTab === t.key ? 800 : 500, fontSize: isUltraCompact ? 11 : 14, color: activeTab === t.key ? '#1d4ed8' : '#64748b', borderBottom: activeTab === t.key ? '3px solid #1d4ed8' : 'none', borderRadius: 0, px: isUltraCompact ? 1 : 2, minWidth: 'unset' }}>
                                {t.label} ({tabCounts[t.key]})
                            </Button>
                        ))}
                    </Stack>
                </Box>

                <Grid container spacing={2} sx={{ mb: 3 }} alignItems="center">
                    <Grid item xs={12} md={3}>
                        <TextField fullWidth placeholder="Search by code, purpose..." value={search} onChange={e => setSearch(e.target.value)} size="small" InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: '#94a3b8' }} /></InputAdornment> }} />
                    </Grid>
                    {isPrivileged && (
                        <Grid item xs={6} md={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>User</InputLabel>
                                <Select value={userFilter} label="User" onChange={e => setUserFilter(e.target.value)}>
                                    <MenuItem value="all">All Users</MenuItem>
                                    {availableUsers.map(u => <MenuItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</MenuItem>)}
                                </Select>
                            </FormControl>
                        </Grid>
                    )}
                    <Grid item xs={6} md={2.3}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Status</InputLabel>
                            <Select value={statusFilter} label="Status" onChange={e => setStatusFilter(e.target.value)} sx={{ borderRadius: 2 }}>
                                <MenuItem value="all">All Status</MenuItem>
                                <MenuItem value="pending">Pending (All)</MenuItem>
                                <MenuItem value="pending_manager">Pending Manager</MenuItem>
                                <MenuItem value="pending_ceo">Pending CEO</MenuItem>
                                <MenuItem value="price_checking">Price Checking</MenuItem>
                                <MenuItem value="pending_ticket_send">Pending Booking</MenuItem>
                                <MenuItem value="approved">Approved</MenuItem>
                                <MenuItem value="rejected">Rejected</MenuItem>
                                <MenuItem value="returned">Returned</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>

                    <Grid item xs={12} md={3.5}>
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
                                    STAY PERIOD
                                </Typography>
                                <Typography sx={{ fontSize: 13, fontWeight: 600, color: (fromDate || toDate) ? '#1e293b' : '#94a3b8' }}>
                                    {fromDate && toDate
                                        ? `${format(fromDate, 'MM/dd/yyyy')} — ${format(toDate, 'MM/dd/yyyy')}`
                                        : fromDate
                                            ? `${format(fromDate, 'MM/dd/yyyy')} — ...`
                                            : 'Select Stay Date Range'}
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

                        <MuiPopover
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
                        </MuiPopover>
                    </Grid>
                </Grid>

                {/* Table */}
                <TableContainer sx={{ borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#fff', boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1)' }}>
                    <Table>
                        <TableHead sx={{ bgcolor: '#0085db' }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12 }}>S.NO</TableCell>
                                <TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12 }}>ACC NO.</TableCell>
                                <TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12, display: isIphoneCompact ? 'none' : 'table-cell' }}>PURPOSE</TableCell>
                                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>ROUTE</TableCell>
                                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>DATES</TableCell>
                                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>PRIORITY</TableCell>
                                {/* Amount — main col at mid-range */}
                                <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>AMOUNT</TableCell>
                                {/* Status — main col at mid-range */}
                                <TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12 }}>STATUS</TableCell>
                                {/* Created By — main col at mid-range */}
                                <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>CREATED BY</TableCell>
                                {/* Actions — hidden at mid-range */}
                                <TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>ACTIONS</TableCell>
                                {/* Expand toggle — visible at mobile AND mid-range */}
                                <TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'table-cell', md: 'none' } }} />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow><TableCell colSpan={11} align="center" sx={{ py: 8 }}><CircularProgress /></TableCell></TableRow>
                            ) : filteredRequests.length === 0 ? (
                                <TableRow><TableCell colSpan={11} align="center" sx={{ py: 8, color: '#94a3b8' }}>No requests found</TableCell></TableRow>
                            ) : (
                                paginatedRequests.map((req, idx) => <Row key={req.id} req={req} index={(page - 1) * rowsPerPage + idx} user={user} handleView={handleView} handleEdit={handleEdit} handleAskDelete={handleAskDelete} handleCancelReq={handleCancelReq} handleApprove={handleApprove} setReasonModal={setReasonModal} handleShareTicket={handleShareTicket} />)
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
                        alignItems: 'center',
                        justifyContent: isUltraCompact ? 'center' : 'space-between',
                        flexDirection: isUltraCompact ? 'column' : 'row',
                        gap: isUltraCompact ? 1.5 : 0,
                        bgcolor: '#fff',
                        borderRadius: '0 0 12px 12px',
                        border: '1px solid #e2e8f0',
                        borderTop: 'none'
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
                                        border: item.type === 'page' ? 'none' : '1px solid #e2e8f0',
                                        mx: 0.5
                                    }}
                                />
                            )}
                        />
                    </Box>
                )}

                {/* View Dialog */}
                <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="md" fullWidth sx={{ '& .MuiDialog-paper': { borderRadius: 4 } }}>
                    <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 3 }}>
                        <Box>
                            <Typography variant="h6" sx={{ fontWeight: 800 }}>Accommodation Details</Typography>
                            <Typography variant="caption" color="text.secondary">{selectedRequest?.requestCode || '-'}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            {selectedRequest && <Chip label={formatStatusLabel(selectedRequest.status)} sx={getStatusChipSx(selectedRequest.status)} size="small" />}
                            <IconButton onClick={() => setViewOpen(false)}><CloseIcon /></IconButton>
                        </Box>
                    </DialogTitle>
                    <DialogContent dividers sx={{ p: 3 }}>
                        {selectedRequest && (
                            <Stack spacing={3}>
                                {/* Trip Summary Grid */}
                                <Box sx={{ p: 2, border: '1px solid #e2e8f0', borderRadius: 2, bgcolor: '#f8fafc' }}>
                                    <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', mx: -2, mt: -2, mb: 2 }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Trip Details</Typography>
                                        <Typography variant="caption" color="text.secondary">Common trip information for this request</Typography>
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
                                                <Typography sx={{ fontWeight: 900, fontSize: 18, color: '#10b981' }}>
                                                    {formatCurrency(priceCheckData.totalAmount)}
                                                </Typography>
                                            ) : (
                                                (() => {
                                                    const lines = parseAccomLines(selectedRequest.accomLines);
                                                    const currentTotal = parseFloat(selectedRequest.totalAmount) || 0;

                                                    if (selectedRequest.originalData) {
                                                        const origTotal = parseFloat(selectedRequest.originalData.totalAmount) || 0;
                                                        if (origTotal !== currentTotal) {
                                                            return (
                                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                    <Typography sx={{ fontWeight: 600, fontSize: 13, color: 'text.secondary', textDecoration: 'line-through' }}>
                                                                        {formatCurrency(origTotal)}
                                                                    </Typography>
                                                                    <Typography sx={{ fontWeight: 900, fontSize: 18, color: '#10b981' }}>
                                                                        {formatCurrency(currentTotal)}
                                                                    </Typography>
                                                                </Box>
                                                            );
                                                        }
                                                    }
                                                    return <Typography sx={{ fontWeight: 800, fontSize: 14, color: '#1d4ed8' }}>{formatCurrency(currentTotal)}</Typography>;
                                                })()
                                            )}
                                        </Grid>
                                    </Grid>
                                </Box>

                                {/* Accommodation Lines */}
                                <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                    <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Accommodation Lines</Typography>
                                        <Typography variant="caption" color="text.secondary">Total: {parseAccomLines(selectedRequest.accomLines).length}</Typography>
                                    </Box>
                                    <Stack spacing={1.5} sx={{ p: 1.5 }}>
                                        {parseAccomLines(selectedRequest.accomLines).map((line, idx) => (
                                            <Box key={idx} sx={{ p: 2, border: '1px solid #cbd5e1', borderRadius: 1.5, bgcolor: '#ffffff' }}>
                                                <Typography sx={{ fontWeight: 700, fontSize: 12, color: '#1d4ed8', mb: 1, textTransform: 'uppercase' }}>{idx + 1} — Accommodation Line</Typography>
                                                <Grid container spacing={2}>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Hotel Name</Typography>
                                                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{line.hotel_name}</Typography>
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Location</Typography>
                                                        {priceCheckData ? (
                                                            <TextField
                                                                size="small"
                                                                value={priceCheckData.accomLines[idx].location}
                                                                onChange={(e) => updatePriceCheckItem(idx, 'location', e.target.value)}
                                                                sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 600 } }}
                                                            />
                                                        ) : (
                                                            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{line.location}</Typography>
                                                        )}
                                                    </Grid>
                                                    <Grid item xs={6} sm={6} md={3}><Typography variant="caption" color="text.secondary">Check-in</Typography><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDateDisplay(line.checkIn)}</Typography></Grid>
                                                    <Grid item xs={6} sm={6} md={3}><Typography variant="caption" color="text.secondary">Check-out</Typography><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDateDisplay(line.checkOut)}</Typography></Grid>
                                                    <Grid item xs={6} sm={6} md={3}>
                                                        <Typography variant="caption" color="text.secondary">Cost / Day</Typography>
                                                        {priceCheckData ? (
                                                            <TextField
                                                                size="small"
                                                                type="number"
                                                                value={priceCheckData.accomLines[idx].costPerDay}
                                                                onChange={(e) => updatePriceCheckItem(idx, 'costPerDay', e.target.value)}
                                                                sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 700, color: '#10b981' } }}
                                                            />
                                                        ) : (
                                                            (() => {
                                                                const origItem = selectedRequest.originalData?.accomLines?.[idx];
                                                                if (origItem && parseFloat(origItem.costPerDay) !== parseFloat(line.costPerDay)) {
                                                                    return (
                                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                            <Typography sx={{ fontSize: 12, fontWeight: 500, color: 'text.secondary', textDecoration: 'line-through' }}>
                                                                                {formatCurrency(origItem.costPerDay)}
                                                                            </Typography>
                                                                            <Typography sx={{ fontSize: 16, fontWeight: 800, color: '#10b981' }}>
                                                                                {formatCurrency(line.costPerDay)}
                                                                            </Typography>
                                                                        </Box>
                                                                    );
                                                                }
                                                                return (
                                                                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1d4ed8' }}>
                                                                        {formatCurrency(line.costPerDay)}
                                                                    </Typography>
                                                                );
                                                            })()
                                                        )}
                                                    </Grid>
                                                </Grid>

                                                {/* Booking Proof Section */}
                                                <Box sx={{ mt: 2, pt: 2, borderTop: '1px dotted #e2e8f0' }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>BOOKING PROOF</Typography>
                                                        {/* Individual upload button removed as per user request */}
                                                    </Box>

                                                    {line.ticketDetailsPath ? (
                                                        <Box sx={{ mt: 0.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                                            {line.ticketDetailsPath.split(',').filter(p => !!p).map((path, pIdx) => (
                                                                <Box key={pIdx}>
                                                                    {isImageFile(path) ? (
                                                                        <Tooltip
                                                                            arrow
                                                                            placement="right"
                                                                            title={
                                                                                <Box
                                                                                    component="img"
                                                                                    src={`${API_BASE}/${path}`}
                                                                                    alt="Proof Preview"
                                                                                    sx={{ width: 360, maxWidth: '60vw', borderRadius: 1 }}
                                                                                />
                                                                            }
                                                                        >
                                                                            <Box
                                                                                component="img"
                                                                                src={`${API_BASE}/${path}`}
                                                                                alt="Proof"
                                                                                sx={{
                                                                                    height: 80,
                                                                                    objectFit: 'contain',
                                                                                    border: '1px solid #e2e8f0',
                                                                                    borderRadius: 1.5,
                                                                                    cursor: 'zoom-in'
                                                                                }}
                                                                                onClick={() => window.open(`${API_BASE}/${path}`, '_blank')}
                                                                            />
                                                                        </Tooltip>
                                                                    ) : (
                                                                        <Button variant="outlined" size="small" href={`${API_BASE}/${path}`} target="_blank" sx={{ textTransform: 'none', fontSize: 12 }}>
                                                                            Doc {pIdx + 1}
                                                                        </Button>
                                                                    )}
                                                                </Box>
                                                            ))}
                                                            {line.ticketDescription && (
                                                                <Typography variant="body2" sx={{ mt: 1, width: '100%', fontSize: 12, color: 'text.secondary', fontStyle: 'italic' }}>
                                                                    Note: {line.ticketDescription}
                                                                </Typography>
                                                            )}
                                                        </Box>
                                                    ) : (
                                                        <Typography variant="body2" color="text.disabled" sx={{ fontStyle: 'italic', fontSize: 11 }}>
                                                            No booking proof uploaded for this stay yet.
                                                        </Typography>
                                                    )}
                                                </Box>

                                                {line.specification && (
                                                    <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px dotted #e2e8f0' }}>
                                                        <Typography variant="caption" color="text.secondary">Specification</Typography>
                                                        <Typography sx={{ fontSize: 13 }}>{line.specification}</Typography>
                                                    </Box>
                                                )}
                                                {line.image && (
                                                    <Box sx={{ mt: 1.5 }}>
                                                        <Typography variant="caption" color="text.secondary">Request Reference Image</Typography>
                                                        <Box sx={{ mt: 0.5 }}>
                                                            <img src={`${API_BASE}/${line.image}`} alt="Line" style={{ height: 100, borderRadius: 8, border: '1px solid #e2e8f0', cursor: 'zoom-in' }} onClick={() => window.open(`${API_BASE}/${line.image}`, '_blank')} />
                                                        </Box>
                                                    </Box>
                                                )}
                                            </Box>
                                        ))}
                                    </Stack>
                                </Box>

                                {/* ── Approval Timeline (Vertical Stepper) ── */}
                                {(() => {

                                    const req = selectedRequest;
                                    const creatorName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
                                    const fmtDate = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;

                                    const isRejected = req.status === 'rejected';
                                    const isReturned = req.status === 'returned';
                                    const isCancelled = req.status === 'cancelled';

                                    // Dedicated fields for rejection/return history
                                    const rejecterName = req.rejecter ? `${req.rejecter.firstName} ${req.rejecter.lastName}` : (req.ceoApproval?.approverName || 'Approver');
                                    const returnerName = req.returner ? `${req.returner.firstName} ${req.returner.lastName}` : (req.ceoApproval?.approverName || 'Approver');

                                    // Detect at which step the rejection/return happened
                                    const rejectedAtManager = (isRejected || isReturned) && !req.managerApproval;
                                    const rejectedAtCeo = (isRejected || isReturned) && req.managerApproval && !req.ceoApproval;
                                    const rejectionActionLabel = isRejected ? 'Rejected' : 'Returned';
                                    const rejectionColor = isRejected ? '#dc2626' : '#d97706';

                                        const steps = buildApprovalFlowSteps(req, approvalSettings);

                                    return (
                                        <Box sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                            <Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Approval Progress</Typography>
                                                {(isRejected || isReturned || isCancelled) && (
                                                    <Chip size="small" label={isRejected ? 'Rejected' : isReturned ? 'Returned' : 'Cancelled'} sx={{ bgcolor: isRejected ? '#fef2f2' : isReturned ? '#fffbeb' : '#fef2f2', color: isRejected ? '#dc2626' : isReturned ? '#d97706' : '#dc2626', fontWeight: 700, fontSize: 11 }} />
                                                )}
                                            </Box>
                                            <Box sx={{ p: 2 }}>
                                                {(isRejected || isReturned || isCancelled) && (req.approvalComments || req.cancelReason) && (
                                                    <Box sx={{ mb: 2, p: 1.5, bgcolor: (isRejected || isCancelled) ? '#fef2f2' : '#fffbeb', borderRadius: 1.5, border: `1px solid ${(isRejected || isCancelled) ? '#fca5a5' : '#fde68a'}` }}>
                                                        <Typography variant="caption" sx={{ fontWeight: 700, color: (isRejected || isCancelled) ? '#dc2626' : '#d97706' }}>
                                                            {isRejected ? 'Rejection' : isCancelled ? 'Cancellation' : 'Return'} Reason:
                                                        </Typography>
                                                        <Typography sx={{ fontSize: 12, mt: 0.3 }}>{isCancelled ? req.cancelReason : req.approvalComments}</Typography>
                                                    </Box>
                                                )}
                                                <Stepper orientation="vertical" sx={{ '& .MuiStepConnector-line': { minHeight: 16 } }}>
                                                    {steps.filter(s => s.status !== 'hidden' && s.status !== 'waiting').map((step, i) => (
                                                        <Step key={i} active={step.status === 'active'} completed={step.status === 'done'}>
                                                            <StepLabel
                                                                StepIconProps={{
                                                                    sx: {
                                                                        color: `${step.color} !important`,
                                                                        '&.Mui-completed': { color: `${step.color} !important` },
                                                                        '&.Mui-active': { color: `${step.color} !important` },
                                                                    },
                                                                }}
                                                            >
                                                                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
                                                                    <Typography sx={{ fontWeight: 700, fontSize: 12, color: (step.status === 'rejected' || step.status === 'returned') ? step.color : '#374151' }}>{step.label}</Typography>
                                                                    {step.status === 'active' && <Chip label="Pending" size="small" sx={{ bgcolor: '#fffbeb', color: '#d97706', fontWeight: 700, fontSize: 10, height: 18 }} />}
                                                                    {step.status === 'rejected' && <Chip label="Rejected Here" size="small" sx={{ bgcolor: '#fef2f2', color: '#dc2626', fontWeight: 700, fontSize: 10, height: 18 }} />}
                                                                    {step.status === 'returned' && <Chip label="Returned Here" size="small" sx={{ bgcolor: '#fffbeb', color: '#d97706', fontWeight: 700, fontSize: 10, height: 18 }} />}
                                                                    {step.status === 'cancelled' && <Chip label="Cancelled Here" size="small" sx={{ bgcolor: '#fef2f2', color: '#dc2626', fontWeight: 700, fontSize: 10, height: 18 }} />}
                                                                </Box>
                                                                {step.name && <Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>{step.name}</Typography>}
                                                                {step.date && <Typography variant="caption" sx={{ color: '#9ca3af', fontSize: 10 }}>{step.date}</Typography>}
                                                                {step.reason && (
                                                                    <Box sx={{ mt: 0.5, p: 1, bgcolor: (step.status === 'rejected' || step.status === 'cancelled') ? '#fef2f2' : '#fffbeb', borderRadius: 1, border: `1px solid ${(step.status === 'rejected' || step.status === 'cancelled') ? '#fca5a5' : '#fde68a'}` }}>
                                                                        <Typography sx={{ fontSize: 11, color: step.color, fontWeight: 600 }}>Reason: {step.reason}</Typography>
                                                                    </Box>
                                                                )}
                                                            </StepLabel>
                                                        </Step>
                                                    ))}
                                                </Stepper>
                                            </Box>
                                        </Box>
                                    );
                                })()}

                                {/* ── Finance Ticket Upload Section (Bulk Set-Wise) ── */}
                                {selectedRequest && (selectedRequest.status === 'pending_ticket_send' || selectedRequest.status === 'pending_finance') && ((user?.department?.toLowerCase() === 'accounts' || user?.department?.toLowerCase() === 'finance') && user?.role !== 'MANAGER' || user?.role === 'ADMIN') && (() => {
                                    const accomLines = parseAccomLines(selectedRequest.accomLines);
                                    const uploadedCount = accomLines.filter(line => !!line.ticketDetailsPath).length;

                                    return (
                                        <Box sx={{ p: 2.5, border: '1px solid #6366f1', borderRadius: 3, bgcolor: '#f5f3ff' }}>
                                            {mmtDialogError && (
                                                <Alert severity="error" sx={{ mb: 2 }}>
                                                    {mmtDialogError}
                                                </Alert>
                                            )}
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                                <Typography sx={{ fontWeight: 800, fontSize: 14, color: '#4338ca' }}>Upload Final Booking Proofs (Stay-Wise)</Typography>
                                                <Chip
                                                    label={`${uploadedCount}/${accomLines.length} Uploaded`}
                                                    size="small"
                                                    sx={{ bgcolor: uploadedCount === accomLines.length ? '#dcfce7' : '#e0e7ff', color: uploadedCount === accomLines.length ? '#16a34a' : '#4338ca', fontWeight: 800, fontSize: 11 }}
                                                />
                                            </Box>

                                            <Stack spacing={3}>
                                                {accomLines.map((m, realIdx) => {
                                                    return (
                                                        <Box key={realIdx} sx={{ p: 2, bgcolor: m.ticketDetailsPath ? '#f0fdf4' : '#fff', borderRadius: 2, border: `1px solid ${m.ticketDetailsPath ? '#86efac' : '#e0e7ff'}` }}>
                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                    <Typography variant="caption" sx={{ fontWeight: 800, color: '#6366f1', textTransform: 'uppercase' }}>
                                                                        STAY {realIdx + 1}: {m.location}
                                                                    </Typography>
                                                                    {m.ticketDetailsPath && <Chip label="Uploaded" size="small" sx={{ bgcolor: '#dcfce7', color: '#16a34a', fontWeight: 700, fontSize: 10, height: 18 }} />}
                                                                </Box>

                                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>Old Cost / Day:</Typography>
                                                                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary', textDecoration: 'line-through' }}>
                                                                        {formatCurrency(m.costPerDay)}
                                                                    </Typography>
                                                                </Box>
                                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                    <Typography variant="caption" sx={{ color: '#6366f1', fontWeight: 800 }}>Updated:</Typography>
                                                                    <TextField
                                                                        size="small"
                                                                        type="number"
                                                                        value={ticketAmounts[realIdx] || ''}
                                                                        onChange={(e) => setTicketAmounts(prev => ({ ...prev, [realIdx]: e.target.value }))}
                                                                        sx={{
                                                                            '& .MuiInputBase-input': { fontWeight: 900, color: '#10b981', fontSize: 13, py: 0.5, px: 1 }
                                                                        }}
                                                                        InputProps={{
                                                                            startAdornment: <Typography sx={{ fontSize: 13, fontWeight: 800, mr: 0.5 }}>₹</Typography>
                                                                        }}
                                                                    />
                                                                </Box>
                                                            </Box>
                                                            <Grid container spacing={2} alignItems="center">
                                                                <Grid item xs={12} sm={5}>
                                                                    <Button
                                                                        variant="outlined"
                                                                        component="label"
                                                                        fullWidth
                                                                        startIcon={<AddIcon />}
                                                                        sx={{
                                                                            height: 48,
                                                                            textTransform: 'none',
                                                                            fontSize: 12,
                                                                            border: '1px dashed #6366f1',
                                                                            borderRadius: 1.5
                                                                        }}
                                                                    >
                                                                        {ticketFile && ticketFile[realIdx] && ticketFile[realIdx].length > 0
                                                                            ? `${ticketFile[realIdx].length} file(s) selected`
                                                                            : 'Select Proof(s)'}
                                                                        <input
                                                                            type="file"
                                                                            hidden
                                                                            multiple
                                                                            onChange={(e) => {
                                                                                const files = Array.from(e.target.files);
                                                                                setTicketFile(prev => ({ ...prev, [realIdx]: files }));
                                                                            }}
                                                                            accept=".pdf,image/*"
                                                                        />
                                                                    </Button>
                                                                </Grid>
                                                                <Grid item xs={12} sm={7}>
                                                                    <TextField
                                                                        fullWidth
                                                                        size="small"
                                                                        placeholder="Enter confirmation or specific notes for this stay..."
                                                                        value={ticketDesc[realIdx] || ''}
                                                                        onChange={(e) => setTicketDesc(prev => ({ ...prev, [realIdx]: e.target.value }))}
                                                                    />
                                                                </Grid>
                                                            </Grid>
                                                        </Box>
                                                    );
                                                })}
                                            </Stack>

                                            <Box sx={{ mt: 3, p: 2, bgcolor: '#eef2ff', borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #c7d2fe' }}>
                                                <Typography sx={{ fontWeight: 800, color: '#374151' }}>Final Total Amount</Typography>
                                                <Typography sx={{ fontWeight: 900, color: '#1d4ed8', fontSize: 18 }}>
                                                    {formatCurrency(accomLines.reduce((sum, item, idx) => {
                                                        const days = Math.max(1, (new Date(item.checkOut) - new Date(item.checkIn)) / (1000 * 60 * 60 * 24));
                                                        return sum + ((parseFloat(ticketAmounts[idx]) || 0) * days);
                                                    }, 0))}
                                                </Typography>
                                            </Box>
                                        </Box>
                                    );
                                })()}

                                {/* ── Final Ticket Total Amount Section ── */}
                                {(selectedRequest.status === 'approved' || selectedRequest.status === 'confirmed') && (
                                    <Box sx={{ border: '2px solid #10b981', borderRadius: 2, overflow: 'hidden', bgcolor: '#f0fdf4' }}>
                                        <Box sx={{ px: 2, py: 1, bgcolor: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#ffffff' }}>Final Ticket Total Amount</Typography>
                                            <Chip label="Approved & Sent" size="small" sx={{ bgcolor: '#ffffff', color: '#10b981', fontWeight: 800, height: 20, fontSize: 10 }} />
                                        </Box>
                                        <Box sx={{ p: 2 }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                                <Box>
                                                    <Typography variant="caption" color="text.secondary">Final Approved Total</Typography>
                                                    <Typography sx={{ fontWeight: 900, fontSize: 24, color: '#059669' }}>
                                                        {formatCurrency(selectedRequest.totalAmount)}
                                                    </Typography>
                                                </Box>
                                                {(() => {
                                                    const accomLines = parseAccomLines(selectedRequest.accomLines);
                                                    const requestedTotal = accomLines.reduce((sum, item) => {
                                                        const days = Math.max(1, (new Date(item.checkOut) - new Date(item.checkIn)) / (1000 * 60 * 60 * 24));
                                                        return sum + ((parseFloat(item.originalCostPerDay || item.costPerDay) || 0) * days);
                                                    }, 0);

                                                    if (requestedTotal !== parseFloat(selectedRequest.totalAmount)) {
                                                        return (
                                                            <Box sx={{ textAlign: 'right' }}>
                                                                <Typography variant="caption" color="text.secondary">Requested Total</Typography>
                                                                <Typography sx={{ fontWeight: 600, fontSize: 14, color: 'text.secondary', textDecoration: 'line-through' }}>
                                                                    {formatCurrency(requestedTotal)}
                                                                </Typography>
                                                            </Box>
                                                        );
                                                    }
                                                    return null;
                                                })()}
                                            </Box>

                                            <Divider sx={{ mb: 2, borderStyle: 'dashed' }} />

                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Finance Description</Typography>
                                            <Typography sx={{ fontSize: 13, mb: 2, color: '#374151', fontStyle: 'italic' }}>
                                                {selectedRequest.ticketDescription || 'No description provided'}
                                            </Typography>

                                            {selectedRequest.accImageDetail && (
                                                <Box
                                                    sx={{
                                                        p: 2,
                                                        border: '1px dashed #10b981',
                                                        borderRadius: 2,
                                                        bgcolor: '#ffffff',
                                                        display: 'flex',
                                                        justifyContent: 'center'
                                                    }}
                                                >
                                                    <Button
                                                        variant="contained"
                                                        startIcon={<VisibilityIcon />}
                                                        onClick={() => window.open(`${API_BASE}/${selectedRequest.accImageDetail.split(',')[0]}`, '_blank')}
                                                        sx={{ bgcolor: '#10b981', '&:hover': { bgcolor: '#059669' }, textTransform: 'none', fontWeight: 700, borderRadius: 1.5 }}
                                                    >
                                                        Open Booked Ticket (PDF)
                                                    </Button>
                                                </Box>
                                            )}
                                        </Box>
                                    </Box>
                                )}
                            </Stack>
                        )}
                    </DialogContent>
                    <DialogActions sx={{ p: 3 }}>
                        <Box sx={{ mr: 'auto' }}>
                            <Button variant="outlined" startIcon={<ReceiptLongIcon />} onClick={() => handleDownloadPDF()}>PDF</Button>
                        </Box>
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
                                return (
                                    <Button
                                        variant="contained"
                                        color="success"
                                        disabled={isProcessing}
                                        onClick={handlePriceCheck}
                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#10b981' }}
                                    >
                                        Price Checked
                                    </Button>
                                );
                            }

                            if (selectedRequest.status === 'pending_ticket_send' && (isFinanceStaff || user?.role === 'ADMIN' || (isFinance && user?.role === 'MANAGER'))) {
                                return (
                                    <Button
                                        variant="contained"
                                        color="primary"
                                        disabled={isProcessing || (!ticketFile || Object.keys(ticketFile).length === 0)}
                                        onClick={async () => {
                                            const formData = new FormData();
                                            const mapping = {};
                                            let fileCounter = 0;

                                            Object.keys(ticketFile).forEach(lineIdx => {
                                                const files = ticketFile[lineIdx];
                                                if (files && files.length > 0) {
                                                    files.forEach(f => {
                                                        formData.append('ticketFile', f);
                                                        mapping[fileCounter] = parseInt(lineIdx);
                                                        fileCounter++;
                                                    });
                                                }
                                            });

                                            const desc = Object.values(ticketDesc).join(' | ') || 'Bulk upload';
                                            formData.append('description', desc);
                                            formData.append('lineItemMapping', JSON.stringify(mapping));
                                            formData.append('updatedAmounts', JSON.stringify(ticketAmounts));

                                            setIsProcessing(true);
                                            setMmtDialogError('');
                                            try {
                                                await accommodationRequestAPI.sendTicket(selectedRequest.id, formData);
                                                setMmtDialogError('');
                                                setSnackbar({ open: true, message: 'All proofs uploaded and request approved!', severity: 'success' });
                                                setTicketFile({});
                                                setTicketDesc({});
                                                setViewOpen(false);
                                                fetchRequests();
                                            } catch (err) {
                                                const apiMessage = err?.response?.data?.message || '';
                                                const apiCode = err?.response?.data?.code;
                                                if (apiCode === 'MMT_INSUFFICIENT_BALANCE' || /makemytrip account balance is insufficient/i.test(apiMessage)) {
                                                    setMmtDialogError(apiMessage);
                                                }
                                                setSnackbar({ open: true, message: err.response?.data?.message || 'Error uploading proofs', severity: 'error' });
                                            } finally {
                                                setIsProcessing(false);
                                            }
                                        }}
                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#6366f1' }}
                                    >
                                        Book & Send Proofs
                                    </Button>
                                );
                            }

                            return (
                                <Stack direction="row" spacing={1}>
                                    <Button
                                        variant="contained"
                                        color="success"
                                        disabled={isProcessing}
                                        onClick={() => handleApprove(selectedRequest.id, selectedRequest.status)}
                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#10b981' }}
                                    >
                                        Approve
                                    </Button>
                                    <Button
                                        variant="contained"
                                        color="error"
                                        disabled={isProcessing}
                                        onClick={() => {
                                            setReasonModal({ open: true, type: 'REJECT', id: selectedRequest.id });
                                        }}
                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                    >
                                        Reject
                                    </Button>
                                    <Button
                                        variant="outlined"
                                        color="warning"
                                        onClick={() => setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id })}
                                        sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '10px' }}
                                    >
                                        Return
                                    </Button>
                                </Stack>
                            );
                        })()}
                        <Button onClick={() => setViewOpen(false)} variant="outlined" sx={{ fontWeight: 700 }}>Close</Button>
                    </DialogActions>
                </Dialog >

                {/* Ticket Upload Modal */}
                < Dialog open={ticketModal.open} onClose={() => setTicketModal({ ...ticketModal, open: false })} maxWidth="sm" fullWidth >
                    <DialogTitle sx={{ fontWeight: 700 }}>Upload Booking Proof</DialogTitle>
                    <DialogContent dividers>
                        <Stack spacing={3} sx={{ py: 1 }}>
                            {mmtDialogError && (
                                <Alert severity="error">
                                    {mmtDialogError}
                                </Alert>
                            )}
                            <Box>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', mb: 1, display: 'block' }}>
                                    UPLOAD CONFIRMATION FILE (IMAGE OR PDF)
                                </Typography>
                                <Box sx={{
                                    p: 3,
                                    border: '2px dashed #e2e8f0',
                                    borderRadius: 2,
                                    textAlign: 'center',
                                    bgcolor: '#f8fafc',
                                    cursor: 'pointer',
                                    display: 'block', // Added display block
                                    '&:hover': { borderColor: '#1d4ed8', bgcolor: '#eff6ff' }
                                }} component="label">
                                    <input
                                        type="file"
                                        hidden
                                        multiple // Added multiple support
                                        accept="image/*,application/pdf"
                                        onChange={(e) => setTicketFile(Array.from(e.target.files))}
                                    />
                                    <AddIcon sx={{ fontSize: 32, color: '#94a3b8', mb: 1 }} />
                                    <Typography variant="body2" color="text.secondary">
                                        {ticketFile && ticketFile.length > 0
                                            ? `${ticketFile.length} file(s) selected`
                                            : 'Click to select or drag and drop confirmation document(s)'}
                                    </Typography>
                                </Box>
                            </Box>

                            <Box>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', mb: 1, display: 'block' }}>
                                    BOOKING DESCRIPTION
                                </Typography>
                                <TextField
                                    fullWidth
                                    multiline
                                    rows={3}
                                    placeholder="Enter hotel booking ID, room details, or additional notes..."
                                    value={ticketDesc}
                                    onChange={(e) => setTicketDesc(e.target.value)}
                                />
                            </Box>
                        </Stack>
                    </DialogContent>
                    <DialogActions sx={{ p: 2.5 }}>
                        <Button onClick={() => setTicketModal({ ...ticketModal, open: false })} disabled={isProcessing}>Cancel</Button>
                        <Button
                            variant="contained"
                            onClick={handleSendTicket}
                            disabled={isProcessing || !ticketFile || !ticketDesc}
                            sx={{ borderRadius: 2, px: 4, fontWeight: 700, textTransform: 'none' }}
                        >
                            {isProcessing ? 'Uploading...' : 'Upload Proof'}
                        </Button>
                    </DialogActions>
                </Dialog >

                {/* ── Analytics Row ── */}
                < Box sx={{ mt: 3, mb: 4 }}>
                    {
                        analyticsLoading ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }} >
                                <CircularProgress size={32} thickness={5} sx={{ color: '#0085db' }} />
                            </Box >
                        ) : (
                            <Grid container spacing={3}>
                                {/* Left: Trend Chart */}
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
                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>APPROVED STAY TREND</Typography>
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
                                                    {uniqueUsers.map((userName, idx) => {
                                                        const isTop = idx === uniqueUsers.length - 1;
                                                        return (
                                                            <Bar
                                                                key={userName}
                                                                dataKey={userName}
                                                                name={userName}
                                                                stackId="a"
                                                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                                                                radius={isTop ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                                                                barSize={24}
                                                            />
                                                        );
                                                    })}
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </Box>
                                    </Box>
                                </Grid>

                                {/* Right: Status Distribution */}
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
                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>REQUEST STATUS OVERVIEW</Typography>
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
                                                        {pieChartData.map((entry, index) => {
                                                            let color = CHART_COLORS[index % CHART_COLORS.length];
                                                            if (entry.name === 'Approved') color = '#10b981';
                                                            else if (entry.name === 'Pending') color = '#f59e0b';
                                                            else if (entry.name === 'Rejected') color = '#ef4444';
                                                            else if (entry.name === 'Returned') color = '#6366f1';
                                                            return <Cell key={`cell-${index}`} fill={color} />;
                                                        })}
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

                                                let color = CHART_COLORS[idx % CHART_COLORS.length];
                                                if (cat.name === 'Approved') color = '#10b981';
                                                else if (cat.name === 'Pending') color = '#f59e0b';
                                                else if (cat.name === 'Rejected') color = '#ef4444';
                                                else if (cat.name === 'Returned') color = '#6366f1';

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
                </Box >

                {/* Share Menu */}
                < Menu anchorEl={anchorElShare} open={Boolean(anchorElShare)} onClose={() => setAnchorElShare(null)}>
                    <MenuItem onClick={handleWhatsAppShare}><WhatsAppIcon sx={{ mr: 1, color: '#25D366' }} /> WhatsApp</MenuItem>
                    <MenuItem onClick={handleEmailShare}><EmailIcon sx={{ mr: 1, color: '#EA4335' }} /> Email</MenuItem>
                </Menu >

                {/* Reason Modal */}
                < Dialog open={reasonModal.open} onClose={() => setReasonModal({ ...reasonModal, open: false })} maxWidth="xs" fullWidth >
                    <DialogTitle sx={{ fontWeight: 700 }}>{reasonModal.type} Request</DialogTitle>
                    <DialogContent>
                        <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>Please provide a reason for this action.</Typography>
                        <TextField fullWidth multiline rows={3} placeholder="Enter reason..." value={reason} onChange={e => setReason(e.target.value)} />
                    </DialogContent>
                    <DialogActions sx={{ p: 2, pt: 0 }}>
                        <Button onClick={() => setReasonModal({ ...reasonModal, open: false })}>Cancel</Button>
                        <Button variant="contained" color={reasonModal.type === 'REJECT' ? 'error' : reasonModal.type === 'RETURN' ? 'warning' : 'success'} onClick={handleActionSubmit} disabled={isProcessing}>{isProcessing ? 'Wait...' : 'Confirm'}</Button>
                    </DialogActions>
                </Dialog >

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

                {/* Delete Dialog */}
                < Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
                    <DialogTitle>Delete Request?</DialogTitle>
                    <DialogContent><Typography>Are you sure you want to delete this request?</Typography></DialogContent>
                    <DialogActions>
                        <Button onClick={() => setDeleteOpen(false)}>Cancel</Button>
                        <Button variant="contained" color="error" onClick={handleConfirmDelete}>Delete</Button>
                    </DialogActions>
                </Dialog >

                <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar(p => ({ ...p, open: false }))} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
                    <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar(p => ({ ...p, open: false }))}>{snackbar.message}</Alert>
                </Snackbar>
            </Box >
        </>
    );
};

export default AccommodationReqDetail;
