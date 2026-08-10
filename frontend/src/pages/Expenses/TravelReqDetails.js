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
	StepContent,
	Menu,
	Popover,
	Pagination,
	PaginationItem,
	useMediaQuery,
} from '@mui/material';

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
	Done as DoneIcon,
	ArrowBack as ArrowBackIcon,
	ArrowForward as ArrowForwardIcon,
	Cancel as CancelIcon,
} from '@mui/icons-material';
import { travelRequestAPI, userAPI, expensesDashboardAPI, approvalFlowSettingsAPI } from '../../services/api';
import {
	BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend, ResponsiveContainer,
	PieChart, Pie, Cell, Tooltip as RechartsTooltip
} from 'recharts';
import axios from 'axios';
import { useSelector } from 'react-redux';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DeleteIcon from '@mui/icons-material/Delete';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import ReceiptIcon from '@mui/icons-material/Receipt';
import jsPDF from 'jspdf';
import { format } from 'date-fns';
import { CalendarMonth as CalendarIcon } from '@mui/icons-material';
import { DateRange } from 'react-date-range';
import 'react-date-range/dist/styles.css';
import 'react-date-range/dist/theme/default.css';

// --- Helpers ------------------------------------------------------------------

const getStatusChipSx = (status) => {
	const v = String(status || '').toLowerCase();
	if (v === 'approved') return { bgcolor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' };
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
// 	if (!filePath) return '';
// 	if (/^https?:\/\//i.test(filePath)) return filePath;

// 	// Force the correct folder name even if older records use the old name
// 	const correctedPath = filePath.replace('TravelReqTicket', 'TravelRequestImg');

// 	// Static files are served from the root, not from /api
// 	const staticBase = backendOrigin.replace(/\/api$/, '');
// 	const normalized = correctedPath.startsWith('/') ? correctedPath : `/${correctedPath}`;
// 	return `${staticBase}${normalized}`;
// };

const isImageFile = (filePath) => /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(String(filePath || ''));

const getLineTicketPath = (item, requestTicketPath, index) => {
	const itemTicketPath =
		item?.ticketDetailsPath ||
		item?.ticket_details_path ||
		item?.ticketPath ||
		item?.ticket_path ||
		'';

	if (itemTicketPath) return itemTicketPath;
	// Backward compatibility: older records stored one shared ticket at request level.
	return index === 0 ? requestTicketPath : '';
};

const parseLineItems = (lineItems) => {
	if (!lineItems) return [];
	if (Array.isArray(lineItems)) return lineItems;
	try {
		const parsed = JSON.parse(lineItems);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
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
	const moduleSetting = (approvalSettings || []).find(s => String(s.module || '').toLowerCase() === 'travel');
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

const Row = ({ req, index, user, handleView, handleEdit, handleAskDelete, handleCancelReq, handleApprove, setReasonModal, setTicketModal, handleShareTicket, approvalSettings }) => {
	const [open, setOpen] = useState(false);
	const isMidRange = useMediaQuery('(min-width: 900px) and (max-width: 1899px)');
	const isIphoneCompact = useMediaQuery('(max-width:301px)');
	const lineItems = parseLineItems(req.lineItems);
	const bookingType = lineItems[0]?.category || 'N/A';
	const trNumber = req.TRnumber || req.requestCode || '-';
	const isRejected = req.status === 'rejected';
	const isReturned = req.status === 'returned';
	const isCancelled = req.status === 'cancelled';
	const isTicketStage = ['pending_ticket_send', 'approved', 'confirmed'].includes(req.status);
	const isCeoStage = ['pending_ceo', 'pending_ticket_send', 'approved', 'confirmed', 'rejected', 'returned'].includes(req.status);
	const isFinanceStage = ['price_checking'].includes(req.status);

	const creatorName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
	const fmtDate = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;

	// Always start with Request Created, then show all steps in order, with approvers and status
	const creatorRole = (req.requester?.role || '').toUpperCase();

	const rejecterName = req.rejecter ? `${req.rejecter.firstName} ${req.rejecter.lastName}` : (req.ceoApproval?.approverName || req.financeApproval?.approverName || req.managerApproval?.approverName || 'Approver');
	const returnerName = req.returner ? `${req.returner.firstName} ${req.returner.lastName}` : (req.ceoApproval?.approverName || req.financeApproval?.approverName || req.managerApproval?.approverName || 'Approver');
	const actionName = isRejected ? rejecterName : returnerName;
	const actionDate = formatDateDisplay(req.rejected_at || req.returned_at || req.updatedAt || req.updated_at);
	const actionReason = req.rejected_comments || req.return_comments || req.approvalComments || 'No reason provided';

	const flowSteps = buildApprovalFlowSteps(req, approvalSettings);

	const canAct = (
		user?.role === 'ADMIN' ||
		(req.status === 'pending_manager' && user?.role === 'MANAGER') ||
		(req.status === 'pending_ceo' && user?.role === 'CEO') ||
		(req.status === 'price_checking' && (user?.department === 'Accounts' || user?.department === 'Finance'))
	);
	const isFinanceStaff = (user?.department === 'Accounts' || user?.department === 'Finance') && user?.role !== 'MANAGER';
	const canSendTicket = req.status === 'pending_ticket_send' && (isFinanceStaff || user?.role === 'ADMIN' || (user?.department === 'Accounts' && user?.role === 'MANAGER'));

	const actions = (
		<Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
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

			{((user?.id === req.userId && !['approved', 'confirmed', 'rejected'].includes(req.status)) ||
				((user?.department === 'Accounts' || user?.department === 'Finance') && (req.status === 'rejected' || req.status === 'returned'))) && (
					<Tooltip title="Edit">
						<IconButton size="small" onClick={() => handleEdit(req)} sx={{ color: '#f59e0b', '&:hover': { color: '#ffa200' } }}>
							<EditIcon sx={{ fontSize: 18 }} />
						</IconButton>
					</Tooltip>
				)}


			{canAct && (
				<>
					<Tooltip title="Return">
						<IconButton size="small" onClick={() => setReasonModal({ open: true, type: 'RETURN', id: req.id })} sx={{ color: '#f59e0b', '&:hover': { color: '#d97706' } }}>
							<KeyboardArrowUpIcon sx={{ fontSize: 18 }} />
						</IconButton>
					</Tooltip>
				</>
			)}

			{/* Show Send Ticket button only when pending_ticket_send (now handled in dialog) */}
			{canSendTicket && (
				<Tooltip title="Upload & Send Ticket">
					<IconButton size="small" onClick={() => handleView(req)} sx={{ color: '#6366f1', '&:hover': { color: '#4f46e5' } }}>
						<AddIcon sx={{ fontSize: 18 }} />
					</IconButton>
				</Tooltip>
			)}

			{/* Share Ticket button — only when approved and ticket exists */}
			{req.status === 'approved' && req.ticketDetailsPath && (
				<Tooltip title="Share Ticket">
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

			{(user?.role === 'CEO' || user?.role === 'ADMIN' || (user?.department === 'Accounts' && user?.role === 'MANAGER')) && (
				<Tooltip title="Delete">
					<IconButton size="small" onClick={() => handleAskDelete(req)} sx={{ color: '#9ca3af', '&:hover': { color: '#ef4444' } }}>
						<DeleteIcon sx={{ fontSize: 18 }} />
					</IconButton>
				</Tooltip>
			)}
		</Stack>
	);



	return (
		<React.Fragment>
			<TableRow>
				{/* Main columns: S.No, TR.No, Purpose, Type (always visible at 900px+) */}
				<TableCell sx={{ fontSize: 13 }}>{index + 1}</TableCell>
				<TableCell sx={{ fontWeight: 700, color: '#1d4ed8', fontSize: 13 }}>{trNumber}</TableCell>
				<TableCell sx={{ maxWidth: { xs: 120, md: 220 }, fontSize: 13, display: isIphoneCompact ? 'none' : 'table-cell', }}>
					<Typography noWrap sx={{ fontSize: 13 }}>{req.tripPurpose}</Typography>
				</TableCell>
				<TableCell sx={{ fontSize: 13 }}>{bookingType}</TableCell>

				{/* Route — hidden at mid-range, shown at 1900px+ */}
				<TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontSize: 13 }}>
					{lineItems[0]?.from || 'N/A'} → {lineItems[0]?.to || 'N/A'}
				</TableCell>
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
				<TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' } }}>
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
				<TableCell style={{ paddingBottom: 0, paddingTop: 0, borderBottom: open ? '1px solid #e2e8f0' : 'none' }} colSpan={11}>
					<Collapse in={open} timeout="auto" unmountOnExit>
						<Box sx={{ m: 1.5, p: 2, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>

							{/* Mid-range only: show hidden column details (Route, Dates, Priority, Actions) */}
							{isMidRange && (
								<Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 3, mb: 2, pb: 2, borderBottom: '1px solid #e2e8f0' }}>
									<Box>
										<Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', mb: 0.3 }}>Route</Typography>
										<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{lineItems[0]?.from || 'N/A'} → {lineItems[0]?.to || 'N/A'}</Typography>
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

							<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
								<Typography sx={{ fontWeight: 800, fontSize: 13, color: '#334155' }}>Approval Flow</Typography>
								{(isRejected || isReturned || isCancelled) && (
									<Chip
										size="small"
										label={isRejected ? 'Rejected' : isReturned ? 'Returned' : 'Cancelled'}
										sx={{ bgcolor: isRejected ? '#fee2e2' : isReturned ? '#fffbeb' : '#fef2f2', color: isRejected ? '#b91c1c' : isReturned ? '#b45309' : '#dc2626', fontWeight: 700 }}
									/>
								)}
							</Box>

							<Stepper orientation="horizontal" alternativeLabel sx={{ '& .MuiStepLabel-label': { fontSize: 11, fontWeight: 700 } }}>
								{flowSteps.map((step, stepIndex) => (
									<Step key={`${step.label}-${stepIndex}`} active={step.active} completed={step.done} error={step.isError}>
										<StepLabel error={step.isError} StepIconProps={{ sx: { color: `${step.color} !important` } }}>
											{step.label}
											{step.name && <Typography sx={{ fontSize: 10, color: '#64748b', mt: 0.4 }}>{step.name}</Typography>}
											{step.date && <Typography sx={{ fontSize: 10, color: '#94a3b8' }}>{step.date}</Typography>}
										</StepLabel>
									</Step>
								))}
							</Stepper>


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
								<Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>City</Typography>
								<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{lineItems[0]?.from || 'N/A'} → {lineItems[0]?.to || 'N/A'}</Typography>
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
								{(isRejected || isReturned) && req.approvalComments && (
									<Alert sx={{ mt: 1 }} severity={isRejected ? 'error' : 'warning'}>
										{req.approvalComments}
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

// --- Component ----------------------------------------------------------------

const TravelReqDetails = () => {
	const navigate = useNavigate();
	const isUltraCompact = useMediaQuery('(max-width:400px)');
	const isMidRange = useMediaQuery('(min-width: 900px) and (max-width: 1899px)');
	const isIphoneCompact = useMediaQuery('(max-width:301px)');

	const [activeTab, setActiveTab] = useState('all');
	const [search, setSearch] = useState('');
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

	const user = useSelector((state) => state.auth.user);


	// Approval / Ticket state
	const [reasonModal, setReasonModal] = useState({ open: false, type: '', id: null });
	const [reason, setReason] = useState('');
	const [isProcessing, setIsProcessing] = useState(false);
	const [ticketModal, setTicketModal] = useState({ open: false, id: null, index: null });
	const [ticketFile, setTicketFile] = useState({});
	const [ticketDesc, setTicketDesc] = useState({});
	const [ticketAmounts, setTicketAmounts] = useState({});
	const [mmtDialogError, setMmtDialogError] = useState('');
	const [priceCheckData, setPriceCheckData] = useState(null); // { lineItems: [], totalAmount: 0 }

	// Analytics State
	const [analyticsData, setAnalyticsData] = useState(null);
	const [analyticsLoading, setAnalyticsLoading] = useState(false);
	const [pieUserFilter, setPieUserFilter] = useState('all');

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
		if (!analyticsData?.monthlyUserTrend) return [];
		const users = new Set();
		Object.values(analyticsData.monthlyUserTrend).forEach(monthData => {
			Object.keys(monthData).forEach(u => users.add(u));
		});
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

	// Share Menu State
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

		const lineItems = parseLineItems(shareRequest.lineItems);
		const tickets = lineItems
			.map((item, idx) => getLineTicketPath(item, shareRequest.ticketDetailsPath, idx))
			.filter(path => !!path)
			.map(path => `${API_BASE}/${path}`);

		if (tickets.length === 0) {
			setSnackbar({ open: true, message: 'No tickets available to share', severity: 'info' });
			handleShareClose();
			return;
		}

		// 1. Detect if it's a mobile device
		const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

		// 2. Try Native File Share ONLY on Mobile
		if (isMobile && navigator.share && navigator.canShare) {
			try {
				const files = await Promise.all(tickets.map(async (url, idx) => {
					const response = await fetch(url);
					const blob = await response.blob();
					const fileName = `Ticket_${idx + 1}_${shareRequest.TRnumber}.${blob.type.split('/')[1]}`;
					return new File([blob], fileName, { type: blob.type });
				}));

				if (navigator.canShare({ files })) {
					await navigator.share({
						files: files,
						title: `Travel Tickets - ${shareRequest.TRnumber}`,
						text: `Please find the travel tickets for request ${shareRequest.TRnumber}`,
					});
					handleShareClose();
					return;
				}
			} catch (error) {
				console.warn('Native share failed:', error);
			}
		}

		// 3. Fallback for Desktop (Multiple links if necessary)
		const routeSummary = lineItems.map(l => `${l.from || '?'} → ${l.to || '?'}`).join(', ') || '-';
		const ticketLinks = tickets.map((url, i) => `Ticket ${i + 1}: ${url}`).join('\n');
		let message = `*Travel Request - ${shareRequest.TRnumber}*\n`;
		message += `Purpose: ${shareRequest.tripPurpose || '-'}\n`;
		message += `Route: ${routeSummary}\n`;
		message += `Travel Dates: ${formatDateDisplay(shareRequest.startDate)} - ${formatDateDisplay(shareRequest.endDate)}\n`;
		message += `Total Amount: ${formatCurrency(shareRequest.totalAmount)}\n`;
		message += `\nTickets:\n${ticketLinks}`;
		const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
		window.open(waUrl, '_blank');
		handleShareClose();
	};

	const handleEmailShare = () => {
		if (!shareRequest) return;
		const lineItems = parseLineItems(shareRequest.lineItems);
		const tickets = lineItems
			.map((item, idx) => getLineTicketPath(item, shareRequest.ticketDetailsPath, idx))
			.filter(path => !!path)
			.map(path => `${API_BASE}/${path}`);

		if (tickets.length === 0) {
			setSnackbar({ open: true, message: 'No tickets available to share', severity: 'info' });
			handleShareClose();
			return;
		}

		const emailLineItems = parseLineItems(shareRequest.lineItems);
		const emailRoute = emailLineItems.map(l => `${l.from || '?'} → ${l.to || '?'}`).join(', ') || '-';
		const subject = `Travel Tickets - ${shareRequest.TRnumber}`;
		const ticketLinks = tickets.map((url, i) => `Ticket ${i + 1}: ${url}`).join('\n');
		const body = `Hi,\n\nPlease find the travel details for request ${shareRequest.TRnumber}:\n\nPurpose: ${shareRequest.tripPurpose || '-'}\nRoute: ${emailRoute}\nTravel Dates: ${formatDateDisplay(shareRequest.startDate)} - ${formatDateDisplay(shareRequest.endDate)}\nTotal Amount: ${formatCurrency(shareRequest.totalAmount)}\n\nTickets:\n${ticketLinks}\n\nRegards.`;
		window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
		handleShareClose();
	};

	const [page, setPage] = useState(1);
	const rowsPerPage = 5;

	// New Filters State
	const [userFilter, setUserFilter] = useState('all');
	const [statusFilter, setStatusFilter] = useState('all');
	const [categoryFilter, setCategoryFilter] = useState('all');
	const [fromDate, setFromDate] = useState(null);
	const [toDate, setToDate] = useState(null);
	const [anchorElDate, setAnchorElDate] = useState(null);
	const [availableUsers, setAvailableUsers] = useState([]);
	const [approvalSettings, setApprovalSettings] = useState([]);

	const selectedDateRange = useMemo(() => ({
		startDate: fromDate || new Date(),
		endDate: toDate || fromDate || new Date(),
		key: 'selection'
	}), [fromDate, toDate]);

	const categoryOptions = [
		'Air Travel',
		'Train Travel',
		'Cab',
		'Auto Rickshaw',
		'Bus',
		'Hotel',
		'Food',
		'Internet Charges',
		'Courier',
		'Petrol',
		'Toll',
		'Parking',
		'Other',
	];

	const statusOptions = [
		{ value: 'all', label: 'All Status' },
		{ value: 'pending', label: 'Pending' },
		{ value: 'approved', label: 'Approved' },
		{ value: 'rejected', label: 'Rejected' },
		{ value: 'draft', label: 'Draft' },
		{ value: 'returned', label: 'Returned' },
		{ value: 'pending_manager', label: 'Pending Manager' },
		{ value: 'price_checking', label: 'Price Checking' },
		{ value: 'pending_ceo', label: 'Pending CEO' },
		{ value: 'pending_ticket_send', label: 'Pending Booking' },
		{ value: 'pending_payment', label: 'Pending Payment' }
	];

	const isPrivilegedUser = useMemo(() => {
		if (!user) return false;
		const isCEO = user.role === 'CEO';
		const isAccounts = user.department === 'Accounts';
		const isManager = user.role === 'MANAGER';
		return isCEO || isAccounts || isManager;
	}, [user]);

	const canFilterByUsers = useMemo(() => {
		if (!user) return false;
		const isCEO = user.role === 'CEO';
		const isAccounts = user.department === 'Accounts';
		const isManager = user.role === 'MANAGER';
		return isCEO || isAccounts || isManager;
	}, [user]);

	// -- Fetch travel requests and users --
	useEffect(() => {
		const fetchData = async () => {
			try {
				setLoading(true);

				// 1. Fetch Requests
				let response;
				if (isPrivilegedUser) {
					response = await travelRequestAPI.getAllRequests();
				} else {
					response = await travelRequestAPI.getMyRequests();
				}

				if (response.data.success) {
					setRequests(response.data.data);
				}

				// 2. Fetch Users if applicable
				if (canFilterByUsers) {
					const userRes = await userAPI.getUsers({ limit: 1000 });
					if (userRes.data.success) {
						setAvailableUsers(userRes.data.data.users || []);
					}
				}

				// 3. Fetch Analytics
				setAnalyticsLoading(true);
				const params = {
					managerMode: !isPrivilegedUser && user?.role === 'MANAGER' ? 'true' : 'false',
					adminMode: user?.role === 'ADMIN' || user?.role === 'CEO' || user?.department === 'Accounts' ? 'true' : 'false'
				};
				const analyticsRes = await expensesDashboardAPI.getTravelAnalytics(params);
				if (analyticsRes.data.success) {
					setAnalyticsData(analyticsRes.data.data);
				}

				// 4. Fetch approval flow settings
				try {
					const settingsRes = await approvalFlowSettingsAPI.getSettings().catch(() => null);
					if (settingsRes?.data?.success) setApprovalSettings(settingsRes.data.data || []);
				} catch (e) {
					// ignore
				}
			} catch (error) {
				console.error('? Error fetching data:', error);
				setSnackbar({
					open: true,
					message: 'Failed to fetch data',
					severity: 'error',
				});
			} finally {
				setLoading(false);
				setAnalyticsLoading(false);
			}
		};

		fetchData();
	}, [isPrivilegedUser, canFilterByUsers, user]);

	const tabCounts = useMemo(() => ({
		all: requests.length,
		pending: requests.filter((r) => String(r.status).includes('pending')).length,
		approved: requests.filter((r) => r.status === 'approved').length,
		rejected: requests.filter((r) => r.status === 'rejected').length,
		returned: requests.filter((r) => r.status === 'returned').length,
		cancelled: requests.filter((r) => r.status === 'cancelled').length,
	}), [requests]);

	const filteredRequests = useMemo(() => {
		return requests.filter((req) => {
			// Tab Filter
			const matchesTab =
				activeTab === 'all' ||
				(activeTab === 'pending' && String(req.status).includes('pending')) ||
				(activeTab === 'approved' && req.status === 'approved') ||
				(activeTab === 'rejected' && req.status === 'rejected') ||
				(activeTab === 'returned' && req.status === 'returned') ||
				(activeTab === 'cancelled' && req.status === 'cancelled');

			// Search Filter
			const q = search.toLowerCase();
			const trNumber = String(req.TRnumber || req.requestCode || '').toLowerCase();
			const tripPurpose = String(req.tripPurpose || '').toLowerCase();
			const fromText = String(req.from || '').toLowerCase();
			const toText = String(req.to || '').toLowerCase();
			const requesterName = `${req.requester?.firstName || ''} ${req.requester?.lastName || ''}`.toLowerCase();

			const matchesSearch =
				!q ||
				trNumber.includes(q) ||
				tripPurpose.includes(q) ||
				fromText.includes(q) ||
				toText.includes(q) ||
				requesterName.includes(q);

			// User Filter
			const matchesUser = userFilter === 'all' || String(req.userId) === String(userFilter);

			// Status Filter (Dropdown)
			const matchesStatus = statusFilter === 'all' ||
				(statusFilter === 'pending' ? String(req.status).includes('pending') : req.status === statusFilter);

			// Category Filter
			const lineItems = parseLineItems(req.lineItems);
			const matchesCategory = categoryFilter === 'all' ||
				lineItems.some(item => item.category === categoryFilter);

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

			return matchesTab && matchesSearch && matchesUser && matchesStatus && matchesCategory && matchesDate;
		});
	}, [activeTab, search, requests, userFilter, statusFilter, categoryFilter, fromDate, toDate]);

	const paginatedRequests = useMemo(() => {
		return filteredRequests.slice((page - 1) * rowsPerPage, page * rowsPerPage);
	}, [filteredRequests, page]);

	const totalPages = Math.ceil(filteredRequests.length / rowsPerPage);

	const handlePageChange = (event, value) => {
		setPage(value);
	};

	const handleView = (request) => {
		setSelectedRequest(request);
		const lineItems = parseLineItems(request.lineItems);
		const amounts = {};
		lineItems.forEach((item, idx) => {
			amounts[idx] = item.amount || 0;
		});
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
		setViewOpen(true);
	};
	const handleEdit = (request) => {
		navigate('/travel_expenses_req', { state: { requestId: request.id, isEditing: true } });
	};

	const handleAskDelete = (request) => {
		setSelectedRequest(request);
		setDeleteOpen(true);
	};

	const handleCancelReq = (request) => {
		setCancelOpen(true);
		setSelectedRequest(request);
	}


	const handleConfirmDelete = async () => {
		if (!selectedRequest?.id) return;

		setIsDeleting(true);
		try {
			await travelRequestAPI.deleteRequest(selectedRequest.id, 'Deleted from travel request list');
			setRequests((prev) => prev.filter((item) => item.id !== selectedRequest.id));
			setSnackbar({ open: true, message: 'Travel request deleted successfully', severity: 'success' });
			setDeleteOpen(false);
			setSelectedRequest(null);
		} catch (error) {
			setSnackbar({
				open: true,
				message: error.response?.data?.message || 'Failed to delete travel request',
				severity: 'error',
			});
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
			await travelRequestAPI.cancelRequest(selectedRequest.id, cancelReason.trim());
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

	const handleApprove = async (id, currentStatus) => {
		const isFinance = user?.department === 'Accounts' || user?.department === 'Finance';
		if (currentStatus === 'price_checking' && isFinance) {
			setReasonModal({ open: true, type: 'APPROVE', id });
		} else {
			setIsProcessing(true);
			try {
				await travelRequestAPI.approveRequest(id, '');
				setSnackbar({ open: true, message: 'Request approved successfully', severity: 'success' });
				fetchRequests();
				setViewOpen(false);
			} catch (err) {
				setSnackbar({ open: true, message: err.response?.data?.message || 'Error approving request', severity: 'error' });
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
				await travelRequestAPI.approveRequest(reasonModal.id, reason);
			} else if (reasonModal.type === 'REJECT') {
				await travelRequestAPI.rejectRequest(reasonModal.id, reason);
			} else if (reasonModal.type === 'RETURN') {
				await travelRequestAPI.returnRequest(reasonModal.id, reason);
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
			const newItems = [...prev.lineItems];
			newItems[idx] = { ...newItems[idx], [field]: value };

			let newTotal = prev.totalAmount;
			if (field === 'amount') {
				newTotal = newItems.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
			}

			return { ...prev, lineItems: newItems, totalAmount: newTotal };
		});
	};

	const handlePriceCheck = async () => {
		if (!selectedRequest || !priceCheckData) return;

		// Validate that every line item has Amount and Departure Time filled in
		for (let i = 0; i < priceCheckData.lineItems.length; i++) {
			const item = priceCheckData.lineItems[i];
			if (!item.amount || parseFloat(item.amount) <= 0) {
				setSnackbar({ open: true, message: `Line ${i + 1}: Amount is required and must be greater than 0.`, severity: 'warning' });
				return;
			}
			if (!item.ticketTime || String(item.ticketTime).trim() === '') {
				setSnackbar({ open: true, message: `Line ${i + 1}: Departure Time is required.`, severity: 'warning' });
				return;
			}
		}

		setIsProcessing(true);
		try {
			await travelRequestAPI.priceCheck(selectedRequest.id, {
				lineItems: priceCheckData.lineItems,
				totalAmount: priceCheckData.totalAmount,
				startDate: priceCheckData.startDate,
				endDate: priceCheckData.endDate,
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
			setSnackbar({ open: true, message: 'Ticket file and description are compulsory', severity: 'warning' });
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
			await travelRequestAPI.sendTicket(ticketModal.id, formData);
			setMmtDialogError('');
			setSnackbar({ open: true, message: 'Ticket uploaded successfully!', severity: 'success' });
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
			setSnackbar({ open: true, message: err.response?.data?.message || 'Error uploading ticket', severity: 'error' });
		} finally {
			setIsProcessing(false);
		}
	};

	const fetchRequests = async () => {
		try {
			setLoading(true);
			let response;
			if (isPrivilegedUser) {
				response = await travelRequestAPI.getAllRequests();
			} else {
				response = await travelRequestAPI.getMyRequests();
			}
			if (response.data.success) {
				setRequests(response.data.data);
			}
		} catch (error) {
			console.error('Error fetching data:', error);
		} finally {
			setLoading(false);
		}
	};


	const handleDownloadPDF = () => {
		const doc = new jsPDF({ unit: 'pt', format: 'a4' });
		const pageW = doc.internal.pageSize.getWidth();
		const pageH = doc.internal.pageSize.getHeight();
		const margin = 40;
		const contentW = pageW - margin * 2;
		const PAD = 12; // internal padding inside every box
		let y = 40;

		// ── Helpers ──────────────────────────────────────────────
		const LINE_H = 14;
		const SECTION_GAP = 18;

		const checkPage = (needed = 20) => {
			if (y + needed > pageH - 50) {
				doc.addPage();
				y = 40;
			}
		};

		const drawSectionHeader = (title, subtitle = '') => {
			const boxH = subtitle ? 38 : 28;
			checkPage(boxH + 10);
			doc.setFillColor(248, 250, 252);
			doc.setDrawColor(226, 232, 240);
			doc.setLineWidth(0.5);
			doc.roundedRect(margin, y, contentW, boxH, 3, 3, 'FD');
			doc.setFont('helvetica', 'bold');
			doc.setFontSize(10);
			doc.setTextColor(55, 65, 81);
			doc.text(title, margin + PAD, y + PAD + 4);
			if (subtitle) {
				doc.setFont('helvetica', 'normal');
				doc.setFontSize(8);
				doc.setTextColor(107, 114, 128);
				doc.text(subtitle, margin + PAD, y + PAD + 4 + 13);
			}
			y += boxH;
		};

		// Draw a full content box (Trip Details fields, etc.)
		const drawContentBox = (renderFn) => {
			// Measure height by dry-running (we'll just give fixed padding)
			const startY = y;
			doc.setDrawColor(226, 232, 240);
			doc.setLineWidth(0.5);
			// We draw the border after content so we know height
			renderFn();
			const endY = y;
			doc.roundedRect(margin, startY, contentW, endY - startY, 3, 3, 'S');
		};

		const drawLabelValue = (label, value, x, colW) => {
			doc.setFont('helvetica', 'normal');
			doc.setFontSize(7.5);
			doc.setTextColor(107, 114, 128);
			doc.text(label, x, y);
			doc.setFont('helvetica', 'bold');
			doc.setFontSize(9);
			doc.setTextColor(17, 24, 39);
			const lines = doc.splitTextToSize(String(value || '-'), colW - 8);
			doc.text(lines, x, y + LINE_H);
			return lines.length * LINE_H + LINE_H;
		};

		const drawFieldRow = (fields) => {
			checkPage(44);
			const colW = contentW / fields.length;
			let maxH = 0;
			fields.forEach((f, i) => {
				const h = drawLabelValue(f.label, f.value, margin + PAD + i * colW, colW);
				if (h > maxH) maxH = h;
			});
			y += maxH + PAD;
		};

		// ── Title / Header Bar ───────────────────────────────────
		doc.setFillColor(29, 78, 216);
		doc.rect(0, 0, pageW, 58, 'F');

		doc.setFont('helvetica', 'bold');
		doc.setFontSize(16);
		doc.setTextColor(255, 255, 255);
		doc.text('Travel Request Details', margin, 28);

		doc.setFont('helvetica', 'normal');
		doc.setFontSize(9);
		doc.setTextColor(186, 210, 255);
		const trnumber = selectedRequest.TRnumber || selectedRequest.requestCode || '-';
		doc.text(trnumber, margin, 44);

		doc.setFont('helvetica', 'bold');
		doc.setFontSize(9);
		doc.setTextColor(255, 255, 255);
		const status = formatStatusLabel(selectedRequest.status);
		const priority = selectedRequest.priority || '-';
		doc.text(`Status: ${status}    Priority: ${priority}`, pageW - margin, 36, { align: 'right' });

		y = 76;

		// ── Trip Details ─────────────────────────────────────────
		// Section header (top half of box, gray bg)
		const tripBoxStartY = y;
		checkPage(110);

		// Header part
		doc.setFillColor(248, 250, 252);
		doc.setDrawColor(226, 232, 240);
		doc.setLineWidth(0.5);
		doc.roundedRect(margin, tripBoxStartY, contentW, 38, 3, 3, 'FD');
		doc.setFont('helvetica', 'bold');
		doc.setFontSize(10);
		doc.setTextColor(55, 65, 81);
		doc.text('Trip Details', margin + PAD, tripBoxStartY + PAD + 4);
		doc.setFont('helvetica', 'normal');
		doc.setFontSize(8);
		doc.setTextColor(107, 114, 128);
		doc.text('Common trip information for all sets', margin + PAD, tripBoxStartY + PAD + 17);

		// Border line between header and content
		doc.setDrawColor(226, 232, 240);
		doc.line(margin, tripBoxStartY + 38, margin + contentW, tripBoxStartY + 38);

		y = tripBoxStartY + 38 + PAD; // content starts with top padding

		// Fields inside
		const tripFields = [
			{ label: 'Trip Purpose', value: selectedRequest.tripPurpose },
			{ label: 'Trip Start Date', value: formatDateDisplay(selectedRequest.startDate) },
			{ label: 'Trip End Date', value: formatDateDisplay(selectedRequest.endDate) },
		];
		const colW3 = contentW / 3;
		let maxH = 0;
		tripFields.forEach((f, i) => {
			const h = drawLabelValue(f.label, f.value, margin + PAD + i * colW3, colW3);
			if (h > maxH) maxH = h;
		});
		y += maxH + PAD; // bottom padding

		// Outer border for whole trip box
		doc.setDrawColor(226, 232, 240);
		doc.setLineWidth(0.5);
		doc.roundedRect(margin, tripBoxStartY, contentW, y - tripBoxStartY, 3, 3, 'S');

		y += SECTION_GAP;

		// ── Expense Request Sets ─────────────────────────────────
		const lineItems = parseLineItems(selectedRequest.lineItems);

		// Expense header box
		const expHeaderY = y;
		checkPage(44);
		doc.setFillColor(248, 250, 252);
		doc.setDrawColor(226, 232, 240);
		doc.setLineWidth(0.5);
		doc.roundedRect(margin, expHeaderY, contentW, 38, 3, 3, 'FD');
		doc.setFont('helvetica', 'bold');
		doc.setFontSize(10);
		doc.setTextColor(55, 65, 81);
		doc.text('Expense Request Sets', margin + PAD, expHeaderY + PAD + 4);
		doc.setFont('helvetica', 'normal');
		doc.setFontSize(8);
		doc.setTextColor(107, 114, 128);
		doc.text(`Total: ${lineItems.length}`, margin + PAD, expHeaderY + PAD + 17);
		doc.setDrawColor(226, 232, 240);
		doc.roundedRect(margin, expHeaderY, contentW, 38, 3, 3, 'S');
		y = expHeaderY + 38 + 10;

		// ── Each Expense Line Card ────────────────────────────────
		lineItems.forEach((item, idx) => {
			checkPage(160);
			const cardStartY = y;

			// "N — EXPENSE LINE" label with top + left padding
			y += PAD;
			doc.setFont('helvetica', 'bold');
			doc.setFontSize(8);
			doc.setTextColor(29, 78, 216);
			doc.text(`${idx + 1} — EXPENSE LINE`, margin + PAD, y + 10);
			y += 22;

			// Divider under label
			doc.setDrawColor(226, 232, 240);
			doc.line(margin, y, margin + contentW, y);
			y += PAD;

			// Row 1: Type | Amount | Ticket Type | Departure Time
			drawFieldRow([
				{ label: 'Type', value: item.category },
				{ label: 'Amount', value: formatCurrency(item.amount) },
				{ label: 'Ticket Type', value: item.ticketType },
				{ label: 'Departure Time', value: item.ticketTime },
			]);

			// Divider
			doc.setDrawColor(241, 245, 249);
			doc.line(margin + PAD, y, margin + contentW - PAD, y);
			y += PAD;

			// Row 2: From | To | Priority | Required By
			drawFieldRow([
				{ label: 'From', value: item.from },
				{ label: 'To', value: item.to },
				{ label: 'Priority', value: item.reqPriority || selectedRequest.priority },
				{ label: 'Required By', value: formatDateDisplay(item.reqRequiredDate || selectedRequest.requiredDate) },
			]);

			// Divider
			doc.setDrawColor(241, 245, 249);
			doc.line(margin + PAD, y, margin + contentW - PAD, y);
			y += PAD;

			// Row 3: Specification (full width)
			checkPage(40);
			doc.setFont('helvetica', 'normal');
			doc.setFontSize(7.5);
			doc.setTextColor(107, 114, 128);
			doc.text('Specification', margin + PAD, y);
			doc.setFont('helvetica', 'bold');
			doc.setFontSize(9);
			doc.setTextColor(17, 24, 39);
			const specText = item.reqSpecification || selectedRequest.specification || '-';
			const specLines = doc.splitTextToSize(specText, contentW - PAD * 2);
			doc.text(specLines, margin + PAD, y + LINE_H);
			y += LINE_H + specLines.length * LINE_H + PAD; // bottom padding

			// Card outer border
			doc.setDrawColor(203, 213, 225);
			doc.setLineWidth(0.6);
			doc.roundedRect(margin, cardStartY, contentW, y - cardStartY, 3, 3, 'S');

			y += 10; // gap between cards

			// --- Ticket Link ---
			const lineTicket = getLineTicketPath(item, selectedRequest.ticketDetailsPath, idx);
			if (lineTicket) {
				checkPage(30);
				const ticketUrl = `${API_BASE}/${lineTicket}`;
				doc.setFont('helvetica', 'bold');
				doc.setFontSize(8.5);
				doc.setTextColor(0, 0, 255);
				doc.text('View Ticket Document', margin + PAD, y + 5);
				doc.link(margin + PAD, y - 3, 100, 10, { url: ticketUrl });
				y += 10;
				doc.setDrawColor(0, 0, 255);
				doc.line(margin + PAD, y - 3, margin + PAD + 90, y - 3);
				y += 15;
			}
		});

		// ── Footer on every page ─────────────────────────────────
		const pageCount = doc.internal.getNumberOfPages();
		for (let p = 1; p <= pageCount; p++) {
			doc.setPage(p);
			doc.setFontSize(7.5);
			doc.setFont('helvetica', 'normal');
			doc.setTextColor(156, 163, 175);
			doc.text(
				`Page ${p} of ${pageCount}  •  Generated ${new Date().toLocaleString()}`,
				pageW / 2,
				pageH - 20,
				{ align: 'center' }
			);
		}

		doc.save(`TravelRequest_${trnumber}.pdf`);
	};

	return (

		<>
			<Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pb: 4, pt: 2, px: 2 }}>

				{/* -- Header -------------------------------------------------- */}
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
								src={process.env.PUBLIC_URL + '/assets/PurchaseRequest.svg'}
								sx={{
									width: { xs: 60, md: 100 },
									height: { xs: 60, md: 100 },
									objectFit: 'contain',
								}}
							/>
							<Typography variant="h4" sx={{
								fontWeight: 700,
								color: '#1a335e',
								lineHeight: 1.2,
								fontSize: { xs: '1.5rem', md: '2.125rem' },
							}}>
								Travel Requests
							</Typography>
						</Box>

						<Box sx={{ display: { xs: 'none', md: 'block' } }}>
							<Button
								variant="contained"
								startIcon={<AddIcon />}
								onClick={() => navigate('/travel_expenses_req')}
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
						<Typography variant="body1" sx={{
							color: '#5A6A85',
							fontWeight: 400,
							fontSize: { xs: '0.875rem', md: '1rem' },
						}}>
							Manage and monitor all your travel expense requests in one place
						</Typography>

						<Box sx={{ display: { xs: 'block', md: 'none' } }}>
							<Button
								variant="contained"
								fullWidth
								startIcon={<AddIcon />}
								onClick={() => navigate('/travel_expenses_req')}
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

				{/* -- Tabs -------------------------------------------------- */}
				<Box sx={{ borderBottom: '1px solid #e2e8f0', pb: isUltraCompact ? 1 : 2, overflowX: 'auto' }}>
					<Stack
						direction="row"
						spacing={isUltraCompact ? 0 : 1.5}
						sx={{
							flexWrap: isUltraCompact ? 'wrap' : 'nowrap',
							gap: isUltraCompact ? 0.5 : 0,
							justifyContent: isUltraCompact ? 'center' : 'flex-start',
						}}
					>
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

				{/* -- Search & Filters -------------------------------------------------- */}
				<Grid container spacing={2} alignItems="center">
					<Grid item xs={12} md={3}>
						<TextField
							fullWidth
							placeholder="Search by request code, purpose, or city..."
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
							sx={{
								'& .MuiOutlinedInput-root': { borderRadius: 2 },
							}}
						/>
					</Grid>

					{canFilterByUsers && (
						<Grid item xs={6} md={2.5}>
							<FormControl size="small" fullWidth>
								<InputLabel id="user-filter-label">Filter by User</InputLabel>
								<Select
									labelId="user-filter-label"
									value={userFilter}
									label="Filter by User"
									onChange={(e) => setUserFilter(e.target.value)}
									sx={{ borderRadius: 2 }}
								>
									<MenuItem value="all">All Users</MenuItem>
									{availableUsers.map((u) => (
										<MenuItem key={u.id} value={u.id}>
											{u.firstName} {u.lastName}
										</MenuItem>
									))}
								</Select>
							</FormControl>
						</Grid>
					)}

					<Grid item xs={6} md={2.5}>
						<FormControl size="small" fullWidth>
							<InputLabel id="status-filter-label">Filter by Status</InputLabel>
							<Select
								labelId="status-filter-label"
								value={statusFilter}
								label="Filter by Status"
								onChange={(e) => setStatusFilter(e.target.value)}
								sx={{ borderRadius: 2 }}
							>
								{statusOptions.map((opt) => (
									<MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
								))}
							</Select>
						</FormControl>
					</Grid>

					<Grid item xs={12} md={4}>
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
									TRAVEL PERIOD
								</Typography>
								<Typography sx={{ fontSize: 13, fontWeight: 600, color: (fromDate || toDate) ? '#1e293b' : '#94a3b8' }}>
									{fromDate && toDate
										? `${format(fromDate, 'MM/dd/yyyy')} — ${format(toDate, 'MM/dd/yyyy')}`
										: fromDate
											? `${format(fromDate, 'MM/dd/yyyy')} — ...`
											: 'Select Travel Dates'}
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

				{/* -- Table -------------------------------------------------- */}
				<Box sx={{ borderRadius: 2, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
					<TableContainer>
						<Table>
							<TableHead sx={{ bgcolor: '#0085db' }}>
								<TableRow>
									<TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12 }}>S.NO</TableCell>
									<TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12 }}>TR NO.</TableCell>
									<TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12, display: isIphoneCompact ? 'none' : 'table-cell' }}>PURPOSE</TableCell>
									<TableCell sx={{ fontWeight: 700, color: '#fff', fontSize: 12 }}>TYPE</TableCell>
									<TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>ROUTE</TableCell>
									<TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>DATES</TableCell>
									<TableCell sx={{ display: isMidRange ? 'none' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>PRIORITY</TableCell>
									{/* Amount — main col at mid-range */}
									<TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>AMOUNT</TableCell>
									{/* Status — main col at mid-range */}
									<TableCell sx={{ display: isMidRange ? 'table-cell' : { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#fff', fontSize: 12 }}>STATUS</TableCell>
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
									paginatedRequests.map((req, idx) => (
										<Row
											key={req.id}
											req={req}
											index={(page - 1) * rowsPerPage + idx}
											user={user}
											handleView={handleView}
											handleEdit={handleEdit}
											handleAskDelete={handleAskDelete}
											handleCancelReq={handleCancelReq}
											handleApprove={handleApprove}
											setReasonModal={setReasonModal}
											setTicketModal={setTicketModal}
											handleShareTicket={handleShareTicket}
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
							alignItems: 'center',
							justifyContent: isUltraCompact ? 'center' : 'space-between',
							flexDirection: isUltraCompact ? 'column' : 'row',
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
											border: item.type === 'page' ? 'none' : '1px solid #e2e8f0',
											mx: 0.5
										}}
									/>
								)}
							/>
						</Box>
					)}
				</Box>

				<Dialog
					open={viewOpen}
					onClose={() => setViewOpen(false)}
					maxWidth="md"
					fullWidth
				>
					<DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
						<Box>
							<Typography sx={{ fontWeight: 700, fontSize: 16 }}>Travel Request Details</Typography>
							<Typography variant="caption" color="text.secondary">{selectedRequest?.TRnumber || selectedRequest?.requestCode || '-'}</Typography>
						</Box>
						<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
							{selectedRequest && <Chip label={formatStatusLabel(selectedRequest.status)} sx={getStatusChipSx(selectedRequest.status)} size="small" />}
							{selectedRequest && <Chip label={selectedRequest.priority || '-'} sx={getPriorityColor(selectedRequest.priority)} size="small" />}
							<IconButton onClick={() => setViewOpen(false)} size="small">
								<CloseIcon fontSize="small" />
							</IconButton>
						</Box>
					</DialogTitle>

					<DialogContent dividers sx={{ p: 2.5 }}>
						{selectedRequest && (() => {
							const selectedLineItems = parseLineItems(selectedRequest.lineItems);
							const ticketPath = selectedRequest.ticketDetailsPath || selectedRequest.ticket_details_path || '';
							return (
								<Stack spacing={2}>

									<Box sx={{ p: 2, border: '1px solid #e2e8f0', borderRadius: 2, bgcolor: '#f8fafc' }}>
										<Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', mx: -2, mt: -2, mb: 2 }}>
											<Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Trip Details</Typography>
											<Typography variant="caption" color="text.secondary">Common trip information for this request</Typography>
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
													<Typography sx={{ fontWeight: 900, fontSize: 18, color: '#10b981' }}>
														{formatCurrency(priceCheckData.totalAmount)}
													</Typography>
												) : (
													(() => {
														const lineItems = parseLineItems(selectedRequest.lineItems);
														const requestedTotal = lineItems.reduce((sum, item) => sum + (parseFloat(item.originalAmount || item.amount) || 0), 0);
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

									{/* ── Expense Request Sets ── */}
									<Box sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
										<Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
											<Box>
												<Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Expense Request Sets</Typography>
											</Box>
											<Typography variant="caption" color="text.secondary">Total: {selectedLineItems.length}</Typography>
										</Box>

										<Stack spacing={1.5} sx={{ p: 1.5 }}>
											{selectedLineItems.length === 0 ? (
												<Box sx={{ p: 2 }}>
													<Typography color="text.secondary" fontSize={13}>No line items</Typography>
												</Box>
											) : (
												selectedLineItems.map((item, idx) => (
													<Box
														key={`${idx}-${item.category || 'line'}`}
														sx={{
															p: 2,
															border: '1px solid #cbd5e1',
															borderRadius: 1.5,
															bgcolor: '#ffffff',
														}}
													>

														{/* ── Expense Line ── */}
														<Typography sx={{ fontWeight: 700, fontSize: 12, color: '#1d4ed8', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>
															{idx + 1} — Expense Line
														</Typography>

														{/* Row: Type | Amount | Ticket Type | Departure Time */}
														<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={1.5}>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" color="text.secondary">Type</Typography>
																<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.category || '-'}</Typography>
															</Box>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" color="text.secondary">Amount</Typography>
																{priceCheckData ? (
																	<TextField
																		size="small"
																		type="number"
																		value={priceCheckData.lineItems[idx].amount}
																		onChange={(e) => updatePriceCheckItem(idx, 'amount', e.target.value)}
																		sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 700, color: '#10b981' } }}
																	/>
																) : (
																	(() => {
																		const origItem = selectedRequest.originalData?.lineItems?.[idx];
																		if (origItem && parseFloat(origItem.amount) !== parseFloat(item.amount)) {
																			return (
																				<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
																					<Typography sx={{ fontSize: 12, fontWeight: 500, color: 'text.secondary', textDecoration: 'line-through' }}>
																						{formatCurrency(origItem.amount)}
																					</Typography>
																					<Typography sx={{ fontSize: 16, fontWeight: 800, color: '#10b981' }}>
																						{formatCurrency(item.amount)}
																					</Typography>
																				</Box>
																			);
																		}
																		return (
																			<Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1d4ed8' }}>
																				{formatCurrency(item.amount)}
																			</Typography>
																		);
																	})()
																)}
															</Box>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" color="text.secondary">Ticket Type</Typography>
																<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.ticketType || '-'}</Typography>
															</Box>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" color="text.secondary">Departure Time</Typography>
																{priceCheckData ? (
																	<TextField
																		size="small"
																		value={priceCheckData.lineItems[idx].ticketTime}
																		onChange={(e) => updatePriceCheckItem(idx, 'ticketTime', e.target.value)}
																		sx={{ '& .MuiOutlinedInput-input': { py: 0.5, fontSize: 13, fontWeight: 600 } }}
																	/>
																) : (
																	<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.ticketTime || '-'}</Typography>
																)}
															</Box>
														</Stack>

														{/* Row: From | To */}
														<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={1.5}>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" color="text.secondary">From</Typography>
																<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.from || '-'}</Typography>
															</Box>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" color="text.secondary">To</Typography>
																<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.to || '-'}</Typography>
															</Box>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" color="text.secondary">Priority</Typography>
																<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{item.reqPriority || selectedRequest.priority || '-'}</Typography>
															</Box>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" color="text.secondary">Required By</Typography>
																<Typography sx={{ fontSize: 13, fontWeight: 600 }}>{formatDateDisplay(item.reqRequiredDate || selectedRequest.requiredDate)}</Typography>
															</Box>
														</Stack>

														{/* Ticket File / Upload */}
														<Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={1.5}>
															<Box sx={{ flex: 1 }}>
																{(() => {
																	const lineTicketPath = getLineTicketPath(item, ticketPath, idx);
																	const isFinance = user?.department === 'Accounts' || user?.department === 'Finance';
																	const isFinanceStaff = isFinance && user?.role !== 'MANAGER';
																	const canUpload = (selectedRequest.status === 'pending_ticket_send' || (selectedRequest.status === 'pending_finance' && isFinanceStaff)) && (isFinanceStaff || user?.role === 'ADMIN');

																	return (
																		<Box mb={1.5}>
																			<Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
																				<Typography variant="caption" color="text.secondary">Ticket Details</Typography>
																				{/* Individual upload button removed as per user request */}
																			</Box>
																			<Box mt={0.5}>
																				{lineTicketPath ? (
																					<Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
																						{lineTicketPath.split(',').filter(p => !!p).map((path, pIdx) => (
																							<Box key={pIdx}>
																								{isImageFile(path) ? (
																									<Tooltip
																										arrow
																										placement="right"
																										title={
																											<Box
																												component="img"
																												src={`${API_BASE}/${path}`}
																												alt="Ticket Preview"
																												sx={{ width: 360, maxWidth: '60vw', borderRadius: 1 }}
																											/>
																										}
																									>
																										<Box
																											component="img"
																											src={`${API_BASE}/${path}`}
																											alt="Ticket"
																											sx={{
																												height: 100,
																												objectFit: 'contain',
																												border: '1px solid #e2e8f0',
																												borderRadius: 1.5,
																												cursor: 'zoom-in',
																												transition: 'transform 0.15s ease',
																												'&:hover': { transform: 'scale(1.03)' },
																											}}
																											onClick={() => window.open(`${API_BASE}/${path}`, '_blank')}
																										/>
																									</Tooltip>
																								) : (
																									<Button variant="outlined" size="small" href={`${API_BASE}/${path}`} target="_blank" rel="noreferrer" sx={{ textTransform: 'none', fontSize: 12 }}>
																										Doc {pIdx + 1}
																									</Button>
																								)}
																							</Box>
																						))}
																					</Box>
																				) : (
																					<Typography variant="body2" color="text.disabled" sx={{ fontStyle: 'italic', fontSize: 12 }}>
																						No ticket uploaded yet
																					</Typography>
																				)}
																			</Box>
																		</Box>
																	);
																})()}
															</Box>
															<Box sx={{ flex: 1 }}>
																{/* Specification */}
																<Box>
																	<Typography variant="caption" color="text.secondary">Specification, If Any</Typography>
																	<Typography sx={{ fontSize: 13 }}>
																		{item.reqSpecification || selectedRequest.specification || '-'}
																	</Typography>
																</Box>
															</Box>
														</Stack>

													</Box>
												))
											)}
										</Stack>
									</Box>

									{/* ── Approval Timeline ── */}
									{(() => {
										const req = selectedRequest;
										const creatorName = req.requester ? `${req.requester.firstName} ${req.requester.lastName}` : 'Unknown';
										const fmtDate = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;

										const creatorRole = (req.requester?.role || '').toUpperCase();
										const isRejected = req.status === 'rejected';
										const isReturned = req.status === 'returned';
										const isCancelled = req.status === 'cancelled';

										const rejecterName = req.rejecter ? `${req.rejecter.firstName} ${req.rejecter.lastName}` : (req.ceoApproval?.approverName || req.financeApproval?.approverName || req.managerApproval?.approverName || 'Approver');
										const returnerName = req.returner ? `${req.returner.firstName} ${req.returner.lastName}` : (req.ceoApproval?.approverName || req.financeApproval?.approverName || req.managerApproval?.approverName || 'Approver');

										const steps = buildApprovalFlowSteps(req, approvalSettings);

										return (
											<Box sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
												<Box sx={{ px: 2, py: 1, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
													<Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Approval Progress</Typography>
													{(isRejected || isReturned || isCancelled) && (
														<Chip size="small" label={isRejected ? 'Rejected' : isReturned ? 'Returned' : 'Cancelled'}
															sx={{ bgcolor: isRejected ? '#fee2e2' : isReturned ? '#fffbeb' : '#fef2f2', color: isRejected ? '#b91c1c' : isReturned ? '#b45309' : '#dc2626', fontWeight: 700 }} />
													)}
												</Box>
												<Box sx={{ p: 2 }}>
													<Stepper orientation="vertical" sx={{ '& .MuiStepConnector-line': { minHeight: 16 } }}>
														{steps.filter(s => s.status !== 'hidden' && s.status !== 'waiting').map((step, i) => (
															<Step key={i} active={step.status === 'active'} completed={step.status === 'done'}>
																<StepLabel StepIconProps={{ sx: { color: `${step.color} !important`, '&.Mui-completed': { color: `${step.color} !important` }, '&.Mui-active': { color: `${step.color} !important` } } }}>
																	<Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
																		<Typography sx={{ fontWeight: 700, fontSize: 12, color: ['rejected', 'returned', 'cancelled'].includes(step.status) ? step.color : '#374151' }}>{step.label}</Typography>
																		{step.status === 'active' && <Chip label="Pending" size="small" sx={{ bgcolor: '#fffbeb', color: '#d97706', fontWeight: 700, fontSize: 10, height: 18 }} />}
																		{step.status === 'rejected' && <Chip label="Rejected Here" size="small" sx={{ bgcolor: '#fef2f2', color: '#dc2626', fontWeight: 700, fontSize: 10, height: 18 }} />}
																		{step.status === 'returned' && <Chip label="Returned Here" size="small" sx={{ bgcolor: '#fffbeb', color: '#d97706', fontWeight: 700, fontSize: 10, height: 18 }} />}
																		{step.status === 'cancelled' && <Chip label="Cancelled Here" size="small" sx={{ bgcolor: '#fef2f2', color: '#dc2626', fontWeight: 700, fontSize: 10, height: 18 }} />}
																	</Box>
																	{step.name && <Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>{step.name}</Typography>}
																	{step.date && <Typography variant="caption" sx={{ color: '#9ca3af', fontSize: 10 }}>{step.date}</Typography>}
																	{step.reason && (
																		<Box sx={{ mt: 0.5, p: 1, bgcolor: ['rejected', 'cancelled'].includes(step.status) ? '#fef2f2' : '#fffbeb', borderRadius: 1, border: `1px solid ${['rejected', 'cancelled'].includes(step.status) ? '#fca5a5' : '#fde68a'}` }}>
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

									{/* ── Final Ticket Total Amount Section ── */}
									{selectedRequest && (selectedRequest.status === 'approved' || selectedRequest.status === 'confirmed') && (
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
														const lineItems = parseLineItems(selectedRequest.lineItems);
														const requestedTotal = lineItems.reduce((sum, item) => sum + (parseFloat(item.originalAmount || item.amount) || 0), 0);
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

												{selectedRequest.ticketDetailsPath && (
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
															startIcon={<EyeIcon />}
															href={`${API_BASE}/${selectedRequest.ticketDetailsPath}`}
															target="_blank"
															sx={{ textTransform: 'none', borderRadius: '8px' }}
														>
															Open Booked Ticket (PDF)
														</Button>

													</Box>
												)}
											</Box>
										</Box>
									)}

									{/* ── Finance Ticket Upload Section (Bulk Set-Wise) ── */}
									{selectedRequest && selectedRequest.status === 'pending_ticket_send' && ((user?.department === 'Accounts' || user?.department === 'Finance') || user?.role === 'ADMIN') && (() => {
										const lineItems = parseLineItems(selectedRequest.lineItems);
										const uploadedCount = lineItems.filter((item, idx) => !!getLineTicketPath(item, selectedRequest.ticketDetailsPath, idx)).length;

										return (
											<Box sx={{ p: 2.5, border: '1px solid #6366f1', borderRadius: 3, bgcolor: '#f5f3ff' }}>
												{mmtDialogError && (
													<Alert severity="error" sx={{ mb: 2 }}>
														{mmtDialogError}
													</Alert>
												)}
												<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
													<Typography sx={{ fontWeight: 800, fontSize: 14, color: '#4338ca' }}>Upload Booked Tickets (Set-Wise)</Typography>
													<Chip
														label={`${uploadedCount}/${lineItems.length} Uploaded`}
														size="small"
														sx={{ bgcolor: uploadedCount === lineItems.length ? '#dcfce7' : '#e0e7ff', color: uploadedCount === lineItems.length ? '#16a34a' : '#4338ca', fontWeight: 800, fontSize: 11 }}
													/>
												</Box>

												<Stack spacing={3}>
													{lineItems.map((m, realIdx) => {
														const existingTicket = getLineTicketPath(m, selectedRequest.ticketDetailsPath, realIdx);
														return (
															<Box key={realIdx} sx={{ p: 2, bgcolor: existingTicket ? '#f0fdf4' : '#fff', borderRadius: 2, border: `1px solid ${existingTicket ? '#86efac' : '#e0e7ff'}` }}>
																<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
																	<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
																		<Typography variant="caption" sx={{ fontWeight: 800, color: '#6366f1', textTransform: 'uppercase' }}>
																			SET {realIdx + 1}: {m.category} ({m.from} to {m.to})
																		</Typography>
																		{existingTicket && <Chip label="Uploaded" size="small" sx={{ bgcolor: '#dcfce7', color: '#16a34a', fontWeight: 700, fontSize: 10, height: 18 }} />}
																	</Box>

																	<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
																		<Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>Old Amount:</Typography>
																		<Typography sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary', textDecoration: 'line-through' }}>
																			{formatCurrency(m.amount)}
																		</Typography>
																	</Box>
																	<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
																		<Typography variant="caption" sx={{ color: '#1d4ed8', fontWeight: 800 }}>Updated:</Typography>
																		<TextField
																			size="small"
																			type="number"
																			value={ticketAmounts[realIdx] || ''}
																			onChange={(e) => setTicketAmounts(prev => ({ ...prev, [realIdx]: e.target.value }))}
																			sx={{
																				width: 120,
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
																				: 'Select Ticket(s)'}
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
																			placeholder="Enter PNR or specific notes for this set..."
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
														{formatCurrency(Object.values(ticketAmounts).reduce((sum, val) => sum + (parseFloat(val) || 0), 0))}
													</Typography>
												</Box>
											</Box>
										);
									})()}

								</Stack>
							);
						})()}
					</DialogContent>

					<DialogActions sx={{ p: 2, gap: 1 }}>
						<Button
							variant="contained"
							color="primary"
							onClick={handleDownloadPDF}
							sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, mr: 'auto' }}
						>
							Download PDF
						</Button>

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
												await travelRequestAPI.sendTicket(selectedRequest.id, formData);
												setMmtDialogError('');
												setSnackbar({ open: true, message: 'All tickets uploaded and request approved!', severity: 'success' });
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
												setSnackbar({ open: true, message: err.response?.data?.message || 'Error uploading tickets', severity: 'error' });
											} finally {
												setIsProcessing(false);
											}
										}}
										sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, bgcolor: '#6366f1' }}
									>
										Book & Send Ticket
									</Button>
								);
							}

							return (
								<>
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
										variant="contained"
										color="warning"
										disabled={isProcessing}
										onClick={() => {
											setReasonModal({ open: true, type: 'RETURN', id: selectedRequest.id });
										}}
										sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
									>
										Return
									</Button>
								</>
							);
						})()}

						<Button onClick={() => setViewOpen(false)} variant="outlined" sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>Close</Button>
					</DialogActions>
				</Dialog >

				<Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} maxWidth="xs" fullWidth>
					<DialogTitle>Delete Travel Request</DialogTitle>
					<DialogContent>
						<Typography>
							Are you sure you want to delete this request{selectedRequest?.TRnumber ? ` (${selectedRequest.TRnumber})` : ''}?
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

				{/* Reason Modal (Approve/Reject/Return) */}
				<Dialog open={reasonModal.open} onClose={() => setReasonModal({ ...reasonModal, open: false })} maxWidth="xs" fullWidth>
					<DialogTitle sx={{ fontWeight: 700 }}>{reasonModal.type} Request</DialogTitle>
					<DialogContent>
						<Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
							Please provide a reason for this action.
						</Typography>
						<TextField
							fullWidth
							multiline
							rows={3}
							placeholder="Enter reason..."
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							variant="outlined"
						/>
					</DialogContent>
					<DialogActions sx={{ p: 2, pt: 0 }}>
						<Button onClick={() => setReasonModal({ ...reasonModal, open: false })} disabled={isProcessing}>Cancel</Button>
						<Button
							variant="contained"
							color={reasonModal.type === 'REJECT' ? 'error' : reasonModal.type === 'RETURN' ? 'warning' : 'success'}
							onClick={handleActionSubmit}
							disabled={isProcessing}
						>
							{isProcessing ? 'Processing...' : 'Confirm'}
						</Button>
					</DialogActions>
				</Dialog>




				{/* Ticket Upload Modal */}
				<Dialog open={ticketModal.open} onClose={() => setTicketModal({ ...ticketModal, open: false })} maxWidth="sm" fullWidth>
					<DialogTitle sx={{ fontWeight: 700 }}>Upload Travel Ticket</DialogTitle>
					<DialogContent dividers>
						<Stack spacing={3} sx={{ py: 1 }}>
							{mmtDialogError && (
								<Alert severity="error">
									{mmtDialogError}
								</Alert>
							)}
							<Box>
								<Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', mb: 1, display: 'block' }}>
									UPLOAD TICKET FILE (IMAGE OR PDF)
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
											: 'Click to select or drag and drop ticket document(s)'}
									</Typography>
								</Box>
							</Box>

							<Box>
								<Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', mb: 1, display: 'block' }}>
									TICKET DESCRIPTION
								</Typography>
								<TextField
									fullWidth
									multiline
									rows={3}
									placeholder="Enter PNR, flight details, or booking notes..."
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
							{isProcessing ? 'Uploading...' : 'Upload Ticket'}
						</Button>
					</DialogActions>
				</Dialog>

				{/* ── Analytics Row ── */}
				<Box sx={{ mt: 3, mb: 4 }}>
					{analyticsLoading ? (
						<Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}>
							<CircularProgress size={32} thickness={5} sx={{ color: '#0085db' }} />
						</Box>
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
											<Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>APPROVED TRAVEL TREND</Typography>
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
											<Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>BOOKING CATEGORIES</Typography>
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
					PaperProps={{
						sx: {
							mt: 1,
							borderRadius: 2,
							boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
							minWidth: 160
						}
					}}
				>
					<MenuItem onClick={handleWhatsAppShare} sx={{ fontSize: 13, gap: 1.5, py: 1 }}>
						<WhatsAppIcon sx={{ fontSize: 18, color: '#25D366' }} />
						Share on WhatsApp
					</MenuItem>
					<MenuItem onClick={handleEmailShare} sx={{ fontSize: 13, gap: 1.5, py: 1 }}>
						<EmailIcon sx={{ fontSize: 18, color: '#EA4335' }} />
						Share via Email
					</MenuItem>
				</Menu>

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
			</Box >
		</>

	);
};

export default TravelReqDetails;
