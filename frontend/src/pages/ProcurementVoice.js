import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation } from "react-router-dom";
import {
	Alert,
	Avatar,
	Autocomplete,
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
	InputAdornment,
	Accordion,
	AccordionSummary,
	AccordionDetails,
	Collapse,
	useMediaQuery,
	useTheme,
	Pagination,
	Menu
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import SendIcon from '@mui/icons-material/Send';
import EditIcon from '@mui/icons-material/Edit';
import ApproveIcon from '@mui/icons-material/CheckCircle';
import RejectIcon from '@mui/icons-material/Cancel';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/StopCircle';
import VoiceNoteIcon from '@mui/icons-material/GraphicEq';
import PlayIcon from '@mui/icons-material/PlayArrow';
import DownloadIcon from '@mui/icons-material/Download';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import PostAddIcon from '@mui/icons-material/PostAdd';
import CloseIcon from '@mui/icons-material/Close';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import CheckIcon from '@mui/icons-material/Check';
import DescriptionIcon from '@mui/icons-material/Description';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import QuoteEditIcon from '@mui/icons-material/Edit';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
	fetchProcurementData,
	createPurchaseRequest,
	updatePurchaseRequest,
	fetchPurchaseRequestApprovers,
	submitPurchaseRequest,
	approvePurchaseRequest,
	rejectPurchaseRequest,
	approveQuote,
	deleteQuote,
	fetchPurchaseRequests,
	setSuccess,
	setError,
	clearStatus,
} from '../store/slices/procurementSlice';
import api, { procurementAPI } from '../services/api';
import { formatCurrency, formatDate, formatStatusLabel, toTitleCase, normalizeWhitespace, formatPriorityLabel, getInitials, formatDateForInput } from '../utils/formatters';
import { getDefaultQuoteEntryFromRequest } from '../utils/procurementQuoteUtils';
import { getStatusColor, getPriorityColor } from '../utils/colors';
import { DEPARTMENTS, PRIORITIES, WORKFLOW_STEPS, VOICE_NOTE } from '../utils/constants';
import PurchaseOrder from './PurchaseOrder';
import POapprovalDetails from './POapprovalDetails';
import WorkflowStatus from './WorkflowStatus';
import { Visibility as ViewIcon } from '@mui/icons-material';
import NinjaLogo from '../assets/images/Ninja_media_logo.png';
import PRanalytics from './PRanalytics';

// Use imported constants from utils/constants.js
const workflowSteps = [
	'PR Created',
	'PR Approval',
	'Quote',
	'Quote Approval',
	'PO',
	'PO Approval',
	'Product'
];
const departmentOptions = DEPARTMENTS;
const priorityOptions = PRIORITIES;

const defaultItem = {
	itemName: '',
	quantity: '',
	unitPrice: '',
	gstRate: '0',
	specification: '',
	purchaseImage: null,
	imagePreview: null,
	imgUrl: '',
	supplierEmail: '',
	supplierName: '',
	category: '',
	unit: ''
};

const initialFormState = {
	department: '',
	priority: 'Medium',
	justification: '',
	requiredDate: '',
	items: [{ ...defaultItem }],
	approverIds: [],
};



const voiceStatusMessages = {
	idle: '🎤 Voice assistant ready. Click "Start Listening" and speak your request.',
	listening: '👂 Listening... Speak now! Try: "Department IT priority high need 10 laptops"',
	processing: '⚙️ Processing your voice command...',
	applied: '✅ Voice command applied! Check the form fields above.',
	error: '❌ Could not understand. Try: "Department [name] priority [level] need [number] [items]"',
	unsupported: '⚠️ Voice commands not supported in this browser. Try Chrome or Edge.',
};

const MAX_VOICE_NOTES_PER_REQUEST = VOICE_NOTE.MAX_NOTES_PER_REQUEST;

const formatDuration = (milliseconds = 0) => {
	if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
		return '0:00';
	}

	const totalSeconds = Math.max(Math.floor(milliseconds / 1000), 0);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const getSpeechRecognition = () => {
	if (typeof window === 'undefined') {
		return null;
	}
	return window.SpeechRecognition || window.webkitSpeechRecognition || null;
};

const departmentSynonyms = {
	'hr': 'Human Resources',
	'human resource': 'Human Resources',
	'admin': 'Administration',
	'administrative': 'Administration',
	'it': 'IT',
	'info tech': 'IT',
	'information technology': 'IT',
	'ops': 'Operations',
	'mkt': 'Marketing',
	'support tech': 'Support',
};

const prioritySynonyms = {
	'important': 'High',
	'critical': 'Urgent',
	'asap': 'Urgent',
	'at the earliest': 'Urgent',
	'standard': 'Medium',
	'whenever': 'Low',
};

const departmentLookup = {
	'human resources': 'Human Resources',
	'hr': 'Human Resources',
	'administration': 'Administration',
	'admin': 'Administration',
	'it': 'IT',
	'information technology': 'IT',
	'operations': 'Operations',
	'marketing': 'Marketing',
	'support': 'Support',
};

const priorityLookup = {
	'urgent': 'Urgent',
	'high': 'High',
	'medium': 'Medium',
	'low': 'Low',
};

const parseVoiceCommand = (input) => {
	const normalized = normalizeWhitespace(input).toLowerCase();
	if (!normalized) {
		return null;
	}

	const result = {
		department: null,
		priority: null,
		justification: null,
		requiredDateRaw: null,
		approversListRaw: [],
		globalGst: null,
		items: [],
	};

	// --- 1. Department Detection (Fuzzy + Synonyms) ---
	// Priority 1: Check synonyms first (more specific)
	for (const [syn, actual] of Object.entries(departmentSynonyms)) {
		if (normalized.includes(syn)) {
			result.department = actual;
			break;
		}
	}

	// Priority 2: Check actual names if no synonym matched
	if (!result.department) {
		for (const [key, value] of Object.entries(departmentLookup)) {
			if (normalized.includes(key)) {
				result.department = value;
				break;
			}
		}
	}

	// Priority 3: Regex match for "department IT" or "dept Finance"
	if (!result.department) {
		const deptMatch = normalized.match(/(?:department|dept|for)\s+([a-z\s]+?)(?:\s|$)/i);
		if (deptMatch) {
			const candidate = normalizeWhitespace(deptMatch[1]);
			const matchedKey = Object.keys(departmentLookup).find((key) => candidate.includes(key));
			if (matchedKey) result.department = departmentLookup[matchedKey];
		}
	}

	// --- 2. Priority Detection (Fuzzy + Synonyms) ---
	// Priority 1: Check synonyms
	for (const [syn, actual] of Object.entries(prioritySynonyms)) {
		if (normalized.includes(syn)) {
			result.priority = actual;
			break;
		}
	}

	// Priority 2: Check actual names
	if (!result.priority) {
		for (const [key, value] of Object.entries(priorityLookup)) {
			if (normalized.includes(key)) {
				result.priority = value;
				break;
			}
		}
	}

	// Priority 3: Keyword mention logic
	if (!result.priority) {
		if (normalized.includes('urgent') || normalized.includes('immediate')) result.priority = 'Urgent';
		else if (normalized.includes('as soon as')) result.priority = 'Urgent';
	}

	// --- 3. Justification Detection ---
	const justificationPatterns = [
		/(?:because|reason|justification|notes?|why)\s+(?:is\s+)?(.+?)(?:\s+(?:department|priority|item|quantity|add|need|want)|$)/i,
		/(?:we need|needed for|required for|to)\s+(.+?)(?:\s+(?:department|priority|item|quantity|add|need|want)|$)/i,
		/(?:for|to)\s+([a-z\s]+project|[a-z\s]+work|[a-z\s]+purpose)/i
	];

	for (const pattern of justificationPatterns) {
		const match = normalized.match(pattern);
		if (match && match[1]) {
			result.justification = toTitleCase(normalizeWhitespace(match[1]));
			break;
		}
	}

	// --- 3.5 New Fields Detection (Required Date, Approvers, GST) ---
	// GST Detection
	const gstMatch = normalized.match(/(\d+)\s*(?:percent|%)\s*(?:gst|tax)/i) || normalized.match(/(?:gst|tax)\s*(?:is|at)?\s*(\d+)/i);
	if (gstMatch) {
		result.globalGst = gstMatch[1];
	}

	// Required Date Detection
	const dateMatch = normalized.match(/(?:required date|needed by|required by|for date|by date|date is|date)\s+([a-z0-9\s-]+?)(?:\s+(?:department|priority|item|quantity|add|need|want|because|reason)|$)/i);
	if (dateMatch) {
		result.requiredDateRaw = normalizeWhitespace(dateMatch[1]);
	} else if (normalized.includes('tomorrow')) {
		result.requiredDateRaw = 'tomorrow';
	} else if (normalized.includes('today')) {
		result.requiredDateRaw = 'today';
	} else if (normalized.includes('next week')) {
		result.requiredDateRaw = 'next week';
	}

	// Approvers / Send for Approval Detection
	const approverMatch = normalized.match(/(?:send to|approve by|approver is|approval from|send for approval to)\s+([a-z\s]+?)(?:\s+(?:department|priority|item|quantity|add|need|want|because|reason)|$)/i);
	if (approverMatch) {
		result.approversListRaw.push(normalizeWhitespace(approverMatch[1]));
	}

	// --- 4. Item Detection (Flexible Patterns) ---
	const itemPatterns = [
		// Pattern 1: "need 10 laptops", "give me 5 chairs", "add 20 pens"
		/(?:need|want|request|require|get|order|give|buy|purchase|add|send)\s+(\d+)\s+([a-z0-9\s-]+?)(?:\s+(?:with|for|spec|specification|and|need|want|request|quantity|department|priority|because|count|units|pcs)|$)/gi,
		// Pattern 2: "item laptop quantity 10"
		/(?:add\s+)?(?:line\s+)?item\s+([a-z0-9\s-]+?)(?:\s+(?:quantity|qty|count|pcs|units?)\s+(\d+))?(?:\s+(?:spec|specification|description)\s+([a-z0-9\s-]+?))?(?=(?:\s+and\s+item\b)|(?:\s+item\b)|$)/gi,
		// Pattern 3: "10 laptops", "5 chairs" (number followed by item name)
		/(\d+)\s+([a-z0-9\s-]+?)(?:\s+(?:with|for|spec|and|department|priority|because|reason|count|units|pcs)|$)/gi,
		// Pattern 4: "laptop 10 quantity"
		/([a-z0-9\s-]+?)\s+(\d+)\s+(?:quantity|qty|count|pcs|units?)/gi,
	];

	let itemsFound = 0;
	for (const pattern of itemPatterns) {
		let match;
		pattern.lastIndex = 0;

		while ((match = pattern.exec(normalized))) {
			let itemName, quantityValue, specificationValue;

			// Logic to handle different patterns
			// Pattern 1 & 3: [Quantity] [Item]
			if (match[2] && /^\d+$/.test(match[1])) {
				quantityValue = Number.parseInt(match[1], 10);
				itemName = normalizeWhitespace(match[2]);
			}
			// Pattern 2 & 4: [Item] [Quantity?]
			else {
				itemName = normalizeWhitespace(match[1]);
				quantityValue = match[2] ? Number.parseInt(match[2], 10) : undefined;
				specificationValue = match[3] ? toTitleCase(match[3]) : undefined;
			}

			if (!itemName || itemName.length < 2) continue;

			const skipWords = ['and', 'the', 'for', 'with', 'item', 'quantity', 'specification', 'spec', 'line'];
			if (skipWords.includes(itemName.toLowerCase()) ||
				departmentLookup[itemName.toLowerCase()] ||
				priorityLookup[itemName.toLowerCase()]) {
				continue;
			}

			result.items.push({
				itemName: toTitleCase(itemName),
				quantity: Number.isFinite(quantityValue) ? quantityValue : undefined,
				specification: specificationValue,
			});
			itemsFound++;
		}
		if (itemsFound > 0) break;
	}

	return result;
};



const resolveUserName = (userLike) => {
	if (!userLike) {
		return 'Unknown';
	}

	if (typeof userLike === 'string') {
		return userLike;
	}

	if (typeof userLike === 'number') {
		return `User #${userLike}`;
	}

	const { firstName, lastName, email, id } = userLike;
	const nameParts = [firstName, lastName].filter(Boolean);
	if (nameParts.length) {
		return nameParts.join(' ');
	}
	if (email) {
		return email;
	}
	return id ? `User #${id}` : 'Unknown';
};

const getRequesterFilterValue = (request) => {
	const requesterId = request?.requester?.id ?? request?.requesterId ?? request?.requestedBy?.id ?? request?.requestedBy;
	if (requesterId !== null && requesterId !== undefined && requesterId !== '') {
		return `id:${requesterId}`;
	}

	const requesterName = resolveUserName(request?.requester || request?.requestedBy || '').trim();
	if (requesterName && requesterName.toLowerCase() !== 'unknown') {
		return `name:${requesterName.toLowerCase()}`;
	}

	return '';
};



const getActiveStep = (status) => {
	switch ((status || '').toLowerCase()) {
		case 'pending':
			return 0;
		case 'submitted':
		case 'manager_review':
			return 1;
		case 'finance_approval':
			return 2;
		case 'approved':
		case 'in_progress':
			return 3;
		case 'completed':
			return 4;
		default:
			return 0;
	}
};

const TabPanel = ({ children, value, index }) => (
	<div hidden={value !== index}>{value === index ? <Box sx={{ p: 3 }}>{children}</Box> : null}</div>
);

const ProcurementWorkflow = () => {
	const dispatch = useDispatch();
	const { user } = useSelector((state) => state.auth);
	const {
		purchaseRequests = [],
		purchaseOrders = [],
		approvers = [],
		loading = false,
		error = null,
	} = useSelector((state) => state.procurement);
	const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

	const theme = useTheme();
	const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
	const isTablet = useMediaQuery(theme.breakpoints.between('sm', 'lg'));

	const [openPurchaseOrderDialog, setOpenPurchaseOrderDialog] = useState(false);


	const navigate = useNavigate();

	/* 
	const handleNewOrdersClick = () => {
		navigate("/purchaseOrder");
	}; 
	*/

	const isAdmin = user?.role?.toUpperCase() === 'ADMIN';
	const roleUpper = (user?.role || '').toUpperCase();
	const canFilterByUsers = roleUpper === 'CEO' || roleUpper === 'ADMIN' || roleUpper === 'MANAGER';

	const [statusFilter, setStatusFilter] = useState('All');
	const [selectedRequesterFilter, setSelectedRequesterFilter] = useState('');
	const [searchQuery, setSearchQuery] = useState('');
	const [page, setPage] = useState(1);
	const [itemsPerPage, setItemsPerPage] = useState(10);
	const isUltraCompact = useMediaQuery('(max-width:400px)');
	const isIphoneCompact = useMediaQuery('(max-width:301px)');
	const [prSortBy, setPrSortBy] = useState('createdDate');
	const [prSortOrder, setPrSortOrder] = useState('desc');
	const [prSortMenuAnchor, setPrSortMenuAnchor] = useState(null);

	const [permDeleteDialogOpen, setPermDeleteDialogOpen] = useState(false);
	const [permDeleteId, setPermDeleteId] = useState(null);
	const [deleteQuoteDialogOpen, setDeleteQuoteDialogOpen] = useState(false);
	const [quoteToDelete, setQuoteToDelete] = useState(null);

	const [snackbar, setSnackbar] = useState({
		open: false,
		message: '',
		severity: 'success'
	});

	const handleCloseSnackbar = (event, reason) => {
		if (reason === 'clickaway') return;
		setSnackbar(prev => ({ ...prev, open: false }));
	};

	// Filter requests: exclude QUOTE_APPROVED and CONVERTED (they belong to Purchase Approvals/Orders module)
	const safeRequests = useMemo(() => {
		const requests = Array.isArray(purchaseRequests) ? purchaseRequests : [];

		const userRole = (user?.role || '').toUpperCase();

		return requests.filter(req => {
			const status = (req.status || '').toUpperCase();

			// Hide CONVERTED for everyone
			if (status === 'CONVERTED') {
				return false;
			}

			// 🔴 Hide DELETED for everyone except CEO
			if (status === 'DELETED' && userRole !== 'CEO') {
				return false;
			}

			return true;
		});
	}, [purchaseRequests, user]);

	const filteredRequests = useMemo(() => {
		let result = safeRequests;

		if (statusFilter !== 'All') {
			result = result.filter((req) => {
				const status = (req.status || '').toUpperCase();
				if (statusFilter === 'Pending') return status === 'PENDING' || status === 'SUBMITTED' || status === 'QUOTE_PENDING';
				if (statusFilter === 'Approved') return status === 'APPROVED' || status === 'QUOTE_APPROVED';
				if (statusFilter === 'Rejected') return status === 'REJECTED';
				return false;
			});
		}

		if (selectedRequesterFilter) {
			result = result.filter((req) => getRequesterFilterValue(req) === selectedRequesterFilter);
		}

		if (searchQuery.trim()) {
			const lowerQuery = searchQuery.toLowerCase().trim();
			result = result.filter((req) => {
				const prNumber = (req.prNumber || `PR-${req.id}`).toLowerCase();
				return prNumber.includes(lowerQuery);
			});
		}

		return result;
	}, [safeRequests, statusFilter, selectedRequesterFilter, searchQuery]);

	const requesterFilterOptions = useMemo(() => {
		const uniqueMap = new Map();

		safeRequests.forEach((request) => {
			const value = getRequesterFilterValue(request);
			if (!value || uniqueMap.has(value)) return;

			const rawName = resolveUserName(request.requester || request.requestedBy || 'Unknown');
			const label = rawName && rawName.toLowerCase() !== 'unknown'
				? rawName
				: `User ${String(value).replace(/^id:/, '#')}`;

			uniqueMap.set(value, { value, label });
		});

		return Array.from(uniqueMap.values()).sort((a, b) => a.label.localeCompare(b.label));
	}, [safeRequests]);

	// Reset page when filter or search changes
	useEffect(() => {
		setPage(1);
	}, [statusFilter, selectedRequesterFilter, searchQuery]);

	// AFTER
	const getApprovalProgress = (request) => {
		const approvals = request.approvals || [];
		if (approvals.length === 0) return -1;
		// Highest approvalLevel that has status APPROVED — PRs further along rank higher
		const approvedLevels = approvals
			.filter(a => (a.status || '').toUpperCase() === 'APPROVED')
			.map(a => a.approvalLevel || 0);
		return approvedLevels.length ? Math.max(...approvedLevels) : 0;
	};

	const sortedFilteredRequests = useMemo(() => {
		const arr = [...filteredRequests];
		const getVal = (req) => {
			switch (prSortBy) {
				case 'status':
					return (req.status || '').toUpperCase();
				case 'user':
					return resolveUserName(req.requester || req.requestedBy || 'Unknown').toLowerCase();
				case 'approvalLevel':
					return getApprovalProgress(req);
				default: // createdDate
					return req.createdAt || req.created_at ? new Date(req.createdAt || req.created_at).getTime() : 0;
			}
		};
		arr.sort((a, b) => {
			const av = getVal(a), bv = getVal(b);
			let cmp;
			if (typeof av === 'number' && typeof bv === 'number') {
				cmp = av - bv;
			} else {
				cmp = String(av).localeCompare(String(bv));
			}
			return prSortOrder === 'asc' ? cmp : -cmp;
		});
		return arr;
	}, [filteredRequests, prSortBy, prSortOrder]);

	const paginatedRequests = useMemo(() => {
		return sortedFilteredRequests.slice((page - 1) * itemsPerPage, page * itemsPerPage);
	}, [sortedFilteredRequests, page, itemsPerPage]);

	const location = useLocation();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [detailsOpen, setDetailsOpen] = useState(false);
	const [selectedRequest, setSelectedRequest] = useState(null);
	const [poDetailsOpen, setPoDetailsOpen] = useState(false);
	const [selectedPO, setSelectedPO] = useState(null);
	const [quoteDialogOpen, setQuoteDialogOpen] = useState(false);
	const [selectedRequestForQuote, setSelectedRequestForQuote] = useState(null);
	const [quoteEntries, setQuoteEntries] = useState([{ price: '', supplierName: '', document: '', file: null, quote_remark: '' }]);
	const [uploadingQuote, setUploadingQuote] = useState(false);
	const [quoteUploadSuccess, setQuoteUploadSuccess] = useState(false);
	const [inviteSuppliersDialogOpen, setInviteSuppliersDialogOpen] = useState(false);
	const [invitePrId, setInvitePrId] = useState(null);
	const [allSuppliersList, setAllSuppliersList] = useState([]);
	const [selectedSupplierIds, setSelectedSupplierIds] = useState([]);
	const [inviteLoading, setInviteLoading] = useState(false);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [requestToDelete, setRequestToDelete] = useState(null);
	const [deletingRequest, setDeletingRequest] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [formData, setFormData] = useState(initialFormState);
	const [formError, setFormError] = useState(null);
	const [actionError, setActionError] = useState(null);
	const [isListening, setIsListening] = useState(false);
	const [voiceStatus, setVoiceStatus] = useState('idle');
	const [voiceTranscript, setVoiceTranscript] = useState('');
	const [voiceNotes, setVoiceNotes] = useState([]);
	const [isRecordingNote, setIsRecordingNote] = useState(false);
	const [recordingError, setRecordingError] = useState(null);
	const [noteTranscript, setNoteTranscript] = useState('');
	const [recordingDurationMs, setRecordingDurationMs] = useState(0);
	const [loadingVoiceNotes, setLoadingVoiceNotes] = useState({});
	const [voiceNoteAudioCache, setVoiceNoteAudioCache] = useState({});
	const [voiceNotePlaybackErrors, setVoiceNotePlaybackErrors] = useState({});
	const recognitionRef = useRef(null);
	const mediaRecorderRef = useRef(null);
	const recordingStartRef = useRef(null);
	const recordingNoteRef = useRef(false);
	const noteTranscriptRef = useRef('');
	const voiceNotesRef = useRef([]);
	const noteRecognitionRef = useRef(null);
	const voiceNoteAudioCacheRef = useRef({});
	const discardNextVoiceNoteRef = useRef(false);
	const [requestId, setRequest] = useState("");
	const [openQuoteDialog, setOpenQuoteDialog] = useState(false);
	const [selectedQuote, setSelectedQuote] = useState(null);
	const [approvalReasons, setApprovalReasons] = useState({});
	const [isEditMode, setIsEditMode] = useState(false);
	const [editingRequestId, setEditingRequestId] = useState(null);
	const [quoteMode, setQuoteMode] = useState('create');
	const [negotiatedItemPrices, setNegotiatedItemPrices] = useState({});
	// success and error are now managed globally in ProcurementLayout via Redux

	const [openDropdown, setOpenDropdown] = useState(null);
	const [expandedPrId, setExpandedPrId] = useState(null);
	const [isApprovalActionOpen, setIsApprovalActionOpen] = useState(false);
	const [selectedApprovalRequest, setSelectedApprovalRequest] = useState(null);
	const [negotiationDialogOpen, setNegotiationDialogOpen] = useState(false);
	const [negotiationPR, setNegotiationPR] = useState(null);
	const [negotiatedAmount, setNegotiatedAmount] = useState('');
	const [submittingNegotiation, setSubmittingNegotiation] = useState(false);
	const [reasonText, setReasonText] = useState('');
	const [quoteSelectDialogOpen, setQuoteSelectDialogOpen] = useState(false);
	const [quoteSelectedForApproval, setQuoteSelectedForApproval] = useState(null);
	const [quoteApprovalReason, setQuoteApprovalReason] = useState('');
	const [quoteApprovalPrice, setQuoteApprovalPrice] = useState('');
	const [quoteApprovalLoading, setQuoteApprovalLoading] = useState(false);
	const [expandedVendorQuoteIdx, setExpandedVendorQuoteIdx] = useState(null);

	useEffect(() => {
		const handleClickOutside = (event) => {
			if (!event.target.closest('.custom-dropdown')) {
				setOpenDropdown(null);
			}
		};
		// Only run hook effect if document is available
		if (typeof document !== 'undefined') {
			document.addEventListener('mousedown', handleClickOutside);
			return () => document.removeEventListener('mousedown', handleClickOutside);
		}
	}, []);

	// ─── Raise to PR from Supplier Catalog ───────────────────────────────────
	// When the user clicks "Raise to PR" on a catalogue product they are navigated
	// to /procurement with { state: { productForPR: { ... } } }.
	// This effect consumes that state, pre-fills the creation form, and opens the dialog.
	useEffect(() => {
		const productForPR = location.state?.productForPR;
		if (!productForPR) return;

		// Clear the route state so a refresh / back-nav doesn't re-open the dialog
		navigate('/procurement', { replace: true, state: {} });

		// Build the specification string from product details
		const spec = [
			productForPR.specification,
			productForPR.supplierName ? `Supplier: ${productForPR.supplierName}` : '',
			productForPR.sku ? `SKU: ${productForPR.sku}` : ''
		].filter(Boolean).join(' | ');

		// Pre-fill the form with the product data
		setFormData({
			...initialFormState,
			items: [{
				...defaultItem,
				itemName: productForPR.itemName || '',
				specification: spec,
				unitPrice: productForPR.unitPrice || '',
				quantity: productForPR.quantity || '',
				imgUrl: productForPR.imgUrl || '',
				imagePreview: productForPR.imagePreview || null,
				supplierEmail: productForPR.supplierEmail || '',
				supplierName: productForPR.supplierName || '',
				category: productForPR.category || '',
				purchaseImage: null,
				unit: productForPR.unit || '',
			}],
		});

		setFormError(null);
		setVoiceTranscript('');
		setIsListening(false);
		setVoiceStatus(getSpeechRecognition() ? 'idle' : 'unsupported');
		setIsEditMode(false);
		setEditingRequestId(null);
		setDialogOpen(true);
	}, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

	const dropdownPanelStyle = "absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-[8px] flex flex-col shadow-2xl z-[100] overflow-hidden";
	const dropdownTriggerStyle = "w-full flex items-center justify-between px-3.5 py-3.5 border border-[#c4c4c4] hover:border-gray-800 rounded-[4px] bg-transparent text-gray-900 focus:outline-none focus:border-[#1976d2] focus:ring-1 focus:ring-[#1976d2] transition-all duration-100 h-[56px] shadow-sm";
	const dropdownItemStyle = "w-full text-left px-4 py-2.5 text-sm transition-all duration-75 hover:bg-slate-100 hover:text-slate-900 text-gray-700 font-medium";

	const handleOpenEditDialog = useCallback((request) => {
		setIsEditMode(true);
		setEditingRequestId(request.id);

		// Map items to match initialFormState format
		const mappedItems = (request.items || []).map(item => ({
			itemName: item.itemDescription,
			quantity: item.quantity,
			unitPrice: item.unitPrice,
			gstRate: String(item.gstRate || 0),
			specification: item.remarks || '',
			purchaseImage: item.purchaseImage || null, // Keep existing path string if any
			imagePreview: item.purchaseImage ? `${API_BASE}/${item.purchaseImage}` : null,
			imgUrl: item.imgUrl || '',
		}));

		setFormData({
			department: request.department || '',
			priority: toTitleCase(request.priority || 'Medium'),
			justification: request.justification || '',
			requiredDate: formatDateForInput(request.requiredDate),
			items: mappedItems.length ? mappedItems : [{ ...defaultItem }],
			approverIds: (request.approvals || []).map(a => a.approverId),
		});

		setVoiceNotes([]); // Reset voice notes for edit
		setDialogOpen(true);
	}, [API_BASE]);

	useEffect(() => {
		const fetchSuppliers = async () => {
			try {
				const response = await api.get('/suppliers?active=true&limit=100');
				const suppliers = response.data?.data?.suppliers || response.data?.suppliers || [];
				setAllSuppliersList(suppliers);
			} catch (e) {
				console.error('Failed to pre-fetch suppliers list', e);
			}
		};
		fetchSuppliers();
	}, []);

	const handleViewDetails = (request) => {
		setSelectedRequest(request);
		setExpandedVendorQuoteIdx(null);
		setDetailsOpen(true);
	};

	const handleCloseDetails = () => {
		setDetailsOpen(false);
		setSelectedRequest(null);
		setExpandedVendorQuoteIdx(null);
	};

	// const handleLoadVoiceNoteAudio = async (prId, note) => {
	// 	if (!prId || !note || !note.id) return;
	// 	const key = `${prId}-${note.id}`;

	// 	if (voiceNoteAudioCache[key]?.previewUrl || loadingVoiceNotes[key]) return;

	// 	setLoadingVoiceNotes((prev) => ({ ...prev, [key]: true }));
	// 	setVoiceNotePlaybackErrors((prev) => ({ ...prev, [key]: null }));

	// 	try {
	// 		const response = await procurementAPI.get(
	// 			`/purchase-requests/${prId}/voice-notes/${note.id}/audio`,
	// 			{ responseType: 'blob' }
	// 		);

	// 		const audioUrl = URL.createObjectURL(response.data);
	// 		setVoiceNoteAudioCache((prev) => ({ 
	// 			...prev, 
	// 			[key]: { previewUrl: audioUrl }
	// 		}));
	// 	} catch (err) {
	// 		console.error('Failed to load voice note audio:', err);
	// 		setVoiceNotePlaybackErrors((prev) => ({ ...prev, [key]: 'Failed to load audio' }));
	// 	} finally {
	// 		setLoadingVoiceNotes((prev) => ({ ...prev, [key]: false }));
	// 	}
	// };

	const handleViewPDF = async (request) => {
		if (!request) return;

		const formatDate = (date) => {
			if (!date) return "-";
			const d = new Date(date);
			if (isNaN(d)) return "-";
			return d.toLocaleDateString("en-IN", {
				day: "2-digit",
				month: "short",
				year: "numeric",
			});
		};

		try {
			const doc = new jsPDF("p", "mm", "a4");
			const pageWidth = doc.internal.pageSize.getWidth();
			const margin = 15;
			let yPosition = margin;

			/* ---------------- TITLE ---------------- */
			doc.setFontSize(18);
			doc.setFont("helvetica", "bold");
			doc.text("Purchase Request Report", margin, yPosition);
			yPosition += 10;

			doc.setFontSize(11);
			doc.setFont("helvetica", "normal");
			doc.text("Ninja Media Procurement System", margin, yPosition);
			yPosition += 10;

			/* ---------------- BASIC DETAILS ---------------- */
			const leftColumn = [
				["PR Number:", request.prNumber],
				["Department:", request.department],
				["Priority:", request.priority],
				[
					"Requested By:",
					`${request.requester?.firstName || ""} ${request.requester?.lastName || ""}`,
				],
			];

			leftColumn.forEach(([label, value], index) => {
				const y = yPosition + index * 7;
				doc.setFont("helvetica", "bold");
				doc.text(label, margin, y);
				doc.setFont("helvetica", "normal");
				doc.text(String(value || "-"), margin + 40, y);
			});

			yPosition += leftColumn.length * 7 + 10;

			/* ---------------- ITEMS TABLE ---------------- */
			if (request.items && request.items.length > 0) {
				doc.setFont("helvetica", "bold");
				doc.setFontSize(11);
				doc.text("Items Requested", margin, yPosition);
				yPosition += 6;

				// Helper: resolve purchaseImage/imgUrl to a full URL
				const toFullImageUrl = (value) => {
					if (!value) return null;
					if (/^https?:\/\//i.test(value)) return value;
					const cleanPath = String(value).replace(/^\/+/, "");
					return `${API_BASE}/${cleanPath}`;
				};

				// Fetch image as base64 via canvas (handles CORS)
				const fetchBase64 = (url) =>
					new Promise((resolve) => {
						const img = new Image();
						img.crossOrigin = "anonymous";
						img.onload = () => {
							try {
								const canvas = document.createElement("canvas");
								canvas.width = img.naturalWidth || 50;
								canvas.height = img.naturalHeight || 50;
								canvas.getContext("2d").drawImage(img, 0, 0);
								resolve(canvas.toDataURL("image/jpeg"));
							} catch {
								resolve(null);
							}
						};
						img.onerror = () => resolve(null);
						img.src = url;
					});

				// Pre-fetch both purchaseImage and imgUrl for each item
				const itemImageInfo = await Promise.all(
					request.items.map(async (item) => {
						const purchaseImageUrl = toFullImageUrl(item.purchaseImage);
						const imgUrl = toFullImageUrl(item.imgUrl);
						const [purchaseImageData, imgUrlData] = await Promise.all([
							purchaseImageUrl ? fetchBase64(purchaseImageUrl) : Promise.resolve(null),
							imgUrl ? fetchBase64(imgUrl) : Promise.resolve(null),
						]);

						return {
							purchaseImageUrl,
							imgUrl,
							purchaseImageData,
							imgUrlData,
						};
					})
				);

				// imgSizeMm: 50px ≈ 13.2 mm at 96 dpi
				const imgMm = 13.2;
				const imageGapMm = 2;

				const itemRows = request.items.map((item, idx) => [
					idx + 1,
					item.itemName || item.itemDescription || "-",
					item.quantity || "-",
					item.specification || item.specs || "-",
					(() => {
						const info = itemImageInfo[idx];
						const fallbackLines = [];

						if (info.purchaseImageUrl && !info.purchaseImageData) {
							fallbackLines.push(`purchaseImage: ${info.purchaseImageUrl}`);
						}

						if (info.imgUrl && !info.imgUrlData) {
							fallbackLines.push(`imgUrl: ${info.imgUrl}`);
						}

						if (!info.purchaseImageUrl && !info.imgUrl) return "-";
						return fallbackLines.join("\n");
					})(),
				]);

				autoTable(doc, {
					startY: yPosition,
					head: [["S.No", "Item Name / Description", "Qty", "Specification", "Purchase Image"]],
					body: itemRows,
					styles: { fontSize: 8, cellPadding: 2 },
					headStyles: { fillColor: [39, 174, 96] },
					columnStyles: {
						0: { cellWidth: 12 },
						1: { cellWidth: 60 },
						2: { cellWidth: 15 },
						3: { cellWidth: 45 },
						4: { cellWidth: 45 },
					},
					margin: { left: margin, right: margin },
					didParseCell: (data) => {
						if (data.section !== "body" || data.column.index !== 4) return;

						const info = itemImageInfo[data.row.index];
						const hasPurchaseImage = !!info?.purchaseImageData;
						const hasImgUrl = !!info?.imgUrlData;

						if (hasPurchaseImage && hasImgUrl) {
							data.cell.styles.minCellHeight = imgMm * 2 + imageGapMm + 4;
						} else if (hasPurchaseImage || hasImgUrl) {
							data.cell.styles.minCellHeight = imgMm + 4;
						}
					},
					didDrawCell: (data) => {
						if (
							data.section === "body" &&
							data.column.index === 4
						) {
							const info = itemImageInfo[data.row.index];
							if (!info) return;

							const x = data.cell.x + 2;
							let drawY = data.cell.y + 2;

							// Show purchaseImage first, then imgUrl below it
							if (info.purchaseImageData) {
								doc.addImage(info.purchaseImageData, "JPEG", x, drawY, imgMm, imgMm);
								drawY += imgMm + imageGapMm;
							}

							if (info.imgUrlData) {
								doc.addImage(info.imgUrlData, "JPEG", x, drawY, imgMm, imgMm);
							}
						}
					},
				});

				yPosition = doc.lastAutoTable.finalY + 10;
			}

			/* ---------------- STANDARDIZED QUOTE DETAILS ---------------- */
			if (allUploadedQuotes.length > 0) {
				doc.setFont("helvetica", "bold");
				doc.text("Quote Details", margin, yPosition);
				yPosition += 6;

				const quoteRows = allUploadedQuotes.map((q, idx) => {
					const anyQuoteCeoApproved = allUploadedQuotes.some(quote => quote.ceoApprovedBy);
					const thisQuoteSelectedByCeo = !!q.ceoApprovedBy;
					const thisQuoteRejectedByCeo = anyQuoteCeoApproved && !thisQuoteSelectedByCeo;

					const managerStatus = thisQuoteRejectedByCeo ? 'REJECTED'
						: (q.managerApprovedBy || q.approverApprovedBy) ? 'APPROVED'
							: (q.status === "REJECTED" ? 'REJECTED' : 'PENDING');

					const managerReasons = [q.approverApprovalReason, q.managerApprovalReason].filter(Boolean).join(", ");

					const accountsStatus = thisQuoteRejectedByCeo ? 'REJECTED'
						: q.accountsApprovedBy ? 'APPROVED'
							: (q.status === "REJECTED" ? 'REJECTED' : 'PENDING');

					const ceoStatus = thisQuoteSelectedByCeo ? 'APPROVED' : thisQuoteRejectedByCeo ? 'REJECTED' : 'PENDING';

					return [
						q.quoteNumber || `Q${idx + 1}`,
						resolveQuoteSupplierName(q, selectedRequest) || "-",
						`Rs. ${q.price}`,
						managerStatus,
						managerReasons || "-",
						accountsStatus,
						q.accountsApprovalReason || "-",
						ceoStatus
					];
				});

				autoTable(doc, {
					startY: yPosition,
					head: [["Quote No", "Supplier", "Price", "Mngr Stat", "Mngr Reason", "Acc Stat", "Acc Reason", "CEO Stat"]],
					body: quoteRows,
					styles: { fontSize: 7, cellPadding: 1.5 },
					headStyles: { fillColor: [41, 128, 185] },
					margin: { left: margin, right: margin }
				});

				yPosition = doc.lastAutoTable.finalY + 10;
			}

			/* ---------------- APPROVAL WORKFLOW ---------------- */
			doc.setFont("helvetica", "bold");
			doc.text("Approval Workflow", margin, yPosition);
			yPosition += 8;

			const sortedApprovals = [...(request.approvals || [])].sort((a, b) => {
				const levelDiff = (a.approvalLevel || 0) - (b.approvalLevel || 0);
				if (levelDiff !== 0) return levelDiff;
				return new Date(a.decidedAt || 0) - new Date(b.decidedAt || 0);
			});

			sortedApprovals.forEach((approval) => {
				const approverData = approval.approver || {};
				const fullName = `${approverData.firstName || ""} ${approverData.lastName || ""}`.trim() || `Approver ${approval.approverId}`;
				const levelName = getApprovalLevelName(approval.approvalLevel, approverData);

				doc.setFont("helvetica", "bold");
				doc.text(`${levelName} - ${fullName}`, margin, yPosition);
				yPosition += 6;
				doc.setFont("helvetica", "normal");
				doc.text(`Status: ${approval.status} ${approval.decidedAt ? `- ${formatDateTime(approval.decidedAt)}` : ""}`, margin, yPosition);
				yPosition += 6;
			});

			/* ---------------- OPEN PDF IN NEW TAB ---------------- */
			const pdfBlob = doc.output("bloburl"); // generate blob url
			window.open(pdfBlob, "_blank"); // open PDF in browser
		} catch (error) {
			console.error("PDF generation error:", error);
			dispatch(setError("Failed to generate PDF"));
		}
	};

	const handleOpenNegotiation = (request) => {
		// ── Require a quote to be selected first ──────────────────────────────
		if (!selectedQuote) {
			setSnackbar({
				open: true,
				message: 'Please select a quote first before negotiating.',
				severity: 'warning'
			});
			return;
		}

		setNegotiationPR(request);

		// Use the SELECTED quote's price as the negotiation base
		const selectedQuoteEntry = quoteEntries.find(q => q.quoteNumber === selectedQuote);
		const selectedQuotePrice = parseFloat(
			String(
				selectedQuoteEntry?.ceoApprovedPrice ||
				selectedQuoteEntry?.accountsApprovedPrice ||
				selectedQuoteEntry?.managerApprovedPrice ||
				selectedQuoteEntry?.approverApprovedPrice ||
				selectedQuoteEntry?.price || 0
			).replace(/,/g, '')
		);

		// Fallback to latest negotiated or generic quotePrice only if no specific entry found
		const latestPrice = selectedQuotePrice > 0
			? selectedQuotePrice
			: parseFloat(
				request.ceoNegotiatedAmount ||
				request.accountsNegotiatedAmount ||
				request.managerNegotiatedAmount ||
				request.approverNegotiatedAmount ||
				request.quotePrice || 0
			);

		setNegotiatedAmount(latestPrice > 0 ? latestPrice : '');

		// Initialize itemized negotiation prices
		const initialPrices = {};
		if (request.items && Array.isArray(request.items)) {
			const itemCount = request.items.length || 1;
			const quotePricePerItem = latestPrice / itemCount;
			request.items.forEach((item, idx) => {
				const unitPrice = parseFloat(item.unitPrice) || 0;
				const qty = parseFloat(item.quantity) || 1;
				const itemTotal = unitPrice * qty;
				initialPrices[idx] = itemTotal > 0 ? itemTotal.toFixed(2) : quotePricePerItem.toFixed(2);
			});
		}
		setNegotiatedItemPrices(initialPrices);
		setNegotiationDialogOpen(true);
	};


	const handleNegotiationSubmit = async () => {
		if (!negotiationPR || !negotiatedAmount) return;
		setSubmittingNegotiation(true);
		try {
			const res = await api.post(`/procurement/purchase-requests/${negotiationPR.id}/negotiate`, {
				negotiatedAmount: parseFloat(negotiatedAmount),
				itemizedPrices: negotiatedItemPrices
			});
			if (res.data.success) {
				const updatedPR = res.data.data?.purchaseRequest;
				dispatch(setSuccess("Negotiation submitted successfully!"));
				setNegotiationDialogOpen(false);

				// Update local states immediately to reflect new prices/history without closing parent dialog
				if (updatedPR) {
					if (selectedRequest && selectedRequest.id === updatedPR.id) {
						setSelectedRequest(updatedPR);
					}
					if (selectedRequestForQuote && selectedRequestForQuote.id === updatedPR.id) {
						setSelectedRequestForQuote(updatedPR);
					}
					if (negotiationPR && negotiationPR.id === updatedPR.id) {
						setNegotiationPR(updatedPR);
					}
				}

				dispatch(fetchPurchaseRequests());
			}
		} catch (err) {
			console.error('Negotiation failed:', err);
			dispatch(setError("Failed to submit negotiation."));
		} finally {
			setSubmittingNegotiation(false);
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

	const getApprovalLevelName = (level, approver) => {
		// Priority 1: Use specific role if known
		const role = approver?.role?.toUpperCase();

		if (role === 'CEO') return 'CEO';
		if (role === 'ADMIN') return 'Admin';
		if (role === 'MANAGER') {
			const dept = approver?.department || '';
			if (/accounts|finance/i.test(dept)) return 'Finance';
			return 'Manager';
		}
		if (role === 'STAFF') return 'Staff';

		// Priority 2: Fallback map based on level ranges (1-3: PR, 4-6: Quote)
		const levelMap = {
			1: 'Manager',
			2: 'Admin',
			3: 'CEO',
			4: 'Manager',
			5: 'Finance',
			6: 'CEO'
		};
		return levelMap[level] || `Step ${level}`;
	};

	const {
		allUploadedQuotes,
		approvedQuotes,
		approvedQuotePrice,
		approvedQuoteFile,
		approvedByNames,
		managerReason,
		userPendingApproval,
		isUserTurnInDetails
	} = useMemo(() => {
		let allQuotes = [];
		let aQuotes = [];
		let aPrice = null;
		let aFile = null;
		let aNames = [];
		let mReason = null;

		if (selectedRequest?.quoteDocument) {
			try {
				const parsed =
					typeof selectedRequest.quoteDocument === "string"
						? JSON.parse(selectedRequest.quoteDocument)
						: selectedRequest.quoteDocument;

				allQuotes = parsed?.quotes || [];
				aQuotes = parsed?.quotes?.filter((q) => q.status === "ACCOUNTS_APPROVED") || [];
				if (aQuotes.length > 0) {
					aPrice = aQuotes[0].price;
					aFile = aQuotes[0].file;
				}
			} catch (err) {
				console.error("Invalid quoteDocument JSON", err);
			}
		}

		if (selectedRequest?.approvals?.length) {
			aNames = selectedRequest.approvals
				.filter((a) => a.status === "APPROVED")
				.map((a) => a.approver ? `${a.approver.firstName} ${a.approver.lastName}` : null)
				.filter(Boolean);
		}

		// Compute user's pending approval for this request (for quote selection)
		let userPendingApproval = null;
		let isUserTurnInDetails = false;

		if (selectedRequest?.approvals && user) {
			const myApproval = selectedRequest.approvals.find(
				(a) => Number(a.approverId) === Number(user.id) && a.status === 'PENDING'
			);
			if (myApproval) {
				userPendingApproval = myApproval;
				const myLevel = myApproval.approvalLevel || 1;

				// Sequential check: Is anyone with a lower level still pending?
				const previousPending = selectedRequest.approvals.some(
					(a) => a.approvalLevel < myLevel && a.status === 'PENDING'
				);

				// Role check for Level 5 (CEO only)
				const isStrictRoleOk = myLevel < 5 || user.role?.toUpperCase() === 'CEO';

				isUserTurnInDetails = !previousPending && isStrictRoleOk;
			}
		}

		return {
			allUploadedQuotes: allQuotes,
			approvedQuotes: aQuotes,
			approvedQuotePrice: aPrice,
			approvedQuoteFile: aFile,
			approvedByNames: aNames,
			managerReason: mReason,
			userPendingApproval,
			isUserTurnInDetails
		};
	}, [selectedRequest, user]);

	const releaseVoiceNoteResources = useCallback((note) => {
		if (note && typeof note === 'object' && note.previewUrl) {
			URL.revokeObjectURL(note.previewUrl);
		}
	}, []);

	const blobToBase64 = useCallback(
		(blob) =>
			new Promise((resolve, reject) => {
				const reader = new FileReader();
				reader.onloadend = () => {
					if (typeof reader.result === 'string') {
						resolve(reader.result);
					} else {
						reject(new Error('Unable to read audio data'));
					}
				};
				reader.onerror = () => reject(new Error('Unable to read audio data'));
				reader.readAsDataURL(blob);
			}),
		[],
	);

	const approveQuoteAPI = async (prId, quoteNumber, reason) => {
		const token = localStorage.getItem('token');
		const res = await api.post(`/purchase-requests/${prId}/quotes/${quoteNumber}/approve`, { reason });
		return res.data;
	};

	const refreshRequest = async () => {
		try {
			const response = await api.get(
				`/procurement/${requestId}`,
				{
					headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
				}
			);

			setRequest(response.data);
		} catch (error) {
			console.error(error);
		}
	};

	const stopNoteTranscription = useCallback(() => {
		if (!noteRecognitionRef.current) {
			return;
		}

		noteRecognitionRef.current.onresult = null;
		noteRecognitionRef.current.onerror = null;
		noteRecognitionRef.current.onend = null;
		try {
			noteRecognitionRef.current.stop();
		} catch (error) {
			// Ignore shutdown errors
		}
		noteRecognitionRef.current = null;
	}, []);

	const startNoteTranscription = useCallback(() => {
		const SpeechRecognition = getSpeechRecognition();
		if (!SpeechRecognition) {
			return;
		}

		try {
			const recognition = new SpeechRecognition();
			recognition.lang = 'en-IN';
			recognition.interimResults = true;
			recognition.continuous = true;

			recognition.onresult = (event) => {
				let finalTranscript = '';
				let interimTranscript = '';
				for (let index = 0; index < event.results.length; index += 1) {
					const result = event.results[index];
					if (result && result[0]?.transcript) {
						if (result.isFinal) {
							finalTranscript += result[0].transcript + ' ';
						} else {
							interimTranscript += result[0].transcript + ' ';
						}
					}
				}

				const combined = normalizeWhitespace(finalTranscript + interimTranscript);
				setNoteTranscript(combined);
			};

			recognition.onerror = () => {
				noteRecognitionRef.current = null;
			};

			recognition.onend = () => {
				noteRecognitionRef.current = null;
			};

			noteRecognitionRef.current = recognition;
			recognition.start();
		} catch (error) {
			// Speech recognition is optional; ignore failures
			noteRecognitionRef.current = null;
		}
	}, []);

	const resetVoiceNoteCapture = useCallback(() => {
		stopNoteTranscription();
		if (mediaRecorderRef.current) {
			discardNextVoiceNoteRef.current = true;
			try {
				if (mediaRecorderRef.current.recorder?.state === 'recording') {
					mediaRecorderRef.current.recorder.stop();
				}
			} catch (error) {
				// Ignore shutdown errors
			}

			if (mediaRecorderRef.current.stream) {
				mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
			}
			mediaRecorderRef.current = null;
		}

		if (!mediaRecorderRef.current) {
			discardNextVoiceNoteRef.current = false;
		}

		recordingStartRef.current = null;
		recordingNoteRef.current = false;
		setIsRecordingNote(false);
		setRecordingDurationMs(0);
		setNoteTranscript('');
		setRecordingError(null);

		if (isListening && recognitionRef.current) {
			try {
				recognitionRef.current.stop();
			} catch (error) {
				// Ignore stop errors
			}
			setIsListening(false);
			setVoiceStatus((status) => (status === 'unsupported' ? status : 'idle'));
		}
		noteTranscriptRef.current = '';

		voiceNotesRef.current.forEach(releaseVoiceNoteResources);
		voiceNotesRef.current = [];
		setVoiceNotes([]);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [releaseVoiceNoteResources, stopNoteTranscription]);

	const handleCloseDialog = useCallback(() => {
		setDialogOpen(false);
		setFormData(initialFormState);
		setFormError(null);
		setIsEditMode(false);
		setEditingRequestId(null);
		resetVoiceNoteCapture();
	}, [resetVoiceNoteCapture]);

	useEffect(() => {
		const currentStatus = statusFilter === 'All' ? undefined : statusFilter.toUpperCase();
		dispatch(fetchPurchaseRequests({ status: currentStatus }));
		dispatch(fetchPurchaseRequestApprovers());

		// Auto-refresh purchase requests every 30 seconds
		const refreshInterval = setInterval(() => {
			dispatch(fetchPurchaseRequests({ status: currentStatus }));
		}, 30000); // 30 seconds

		return () => clearInterval(refreshInterval);
	}, [dispatch, statusFilter]);

	useEffect(() => {
		if (!getSpeechRecognition()) {
			setVoiceStatus('unsupported');
		}
	}, []);

	useEffect(
		() => () => {
			if (recognitionRef.current) {
				recognitionRef.current.onresult = null;
				recognitionRef.current.onerror = null;
				recognitionRef.current.onend = null;
				recognitionRef.current.stop();
				recognitionRef.current = null;
			}

			if (noteRecognitionRef.current) {
				noteRecognitionRef.current.onresult = null;
				noteRecognitionRef.current.onerror = null;
				noteRecognitionRef.current.onend = null;
				try {
					noteRecognitionRef.current.stop();
				} catch (error) {
					// Ignore shutdown errors
				}
				noteRecognitionRef.current = null;
			}

			if (mediaRecorderRef.current) {
				try {
					if (mediaRecorderRef.current.recorder?.state === 'recording') {
						mediaRecorderRef.current.recorder.stop();
					}
				} catch (error) {
					// Ignore shutdown errors
				}

				if (mediaRecorderRef.current.stream) {
					mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
				}
				mediaRecorderRef.current = null;
			}

			Object.values(voiceNoteAudioCacheRef.current).forEach((entry) => {
				if (!entry) {
					return;
				}

				if (typeof entry === 'string') {
					URL.revokeObjectURL(entry);
				} else if (typeof entry === 'object' && entry.previewUrl) {
					URL.revokeObjectURL(entry.previewUrl);
				}
			});
			voiceNoteAudioCacheRef.current = {};
		},
		[],
	);

	useEffect(() => {
		recordingNoteRef.current = isRecordingNote;
	}, [isRecordingNote]);

	useEffect(() => {
		noteTranscriptRef.current = noteTranscript;
	}, [noteTranscript]);

	useEffect(() => {
		voiceNotesRef.current = voiceNotes;
	}, [voiceNotes]);

	useEffect(() => {
		voiceNoteAudioCacheRef.current = voiceNoteAudioCache;
	}, [voiceNoteAudioCache]);

	useEffect(() => {
		if (!isRecordingNote) {
			setRecordingDurationMs(0);
			return undefined;
		}

		const intervalId = window.setInterval(() => {
			if (recordingStartRef.current) {
				setRecordingDurationMs(Date.now() - recordingStartRef.current);
			}
		}, 200);

		return () => window.clearInterval(intervalId);
	}, [isRecordingNote]);

	useEffect(
		() => () => {
			voiceNotesRef.current.forEach(releaseVoiceNoteResources);
		},
		[releaseVoiceNoteResources],
	);

	const applyParsedVoiceCommand = useCallback((parsed, approversList) => {
		let didUpdate = false;

		setFormData((prev) => {
			const next = {
				...prev,
				items: prev.items.map((item) => ({ ...item })),
			};

			if (parsed.department && parsed.department !== prev.department) {
				next.department = parsed.department;
				didUpdate = true;
			}

			if (parsed.priority && parsed.priority !== prev.priority) {
				next.priority = parsed.priority;
				didUpdate = true;
			}

			if (parsed.justification && parsed.justification !== prev.justification) {
				next.justification = parsed.justification;
				didUpdate = true;
			}

			if (parsed.requiredDateRaw) {
				const today = new Date();
				let dateStr = '';
				const raw = parsed.requiredDateRaw.toLowerCase();
				if (raw.includes('tomorrow')) {
					today.setDate(today.getDate() + 1);
					dateStr = today.toISOString().split('T')[0];
				} else if (raw.includes('today')) {
					dateStr = today.toISOString().split('T')[0];
				} else if (raw.includes('next week')) {
					today.setDate(today.getDate() + 7);
					dateStr = today.toISOString().split('T')[0];
				}
				if (dateStr && dateStr !== prev.requiredDate) {
					next.requiredDate = dateStr;
					didUpdate = true;
				}
			}

			if (parsed.approversListRaw && parsed.approversListRaw.length > 0 && approversList) {
				const matchedIds = [];
				parsed.approversListRaw.forEach(rawName => {
					const nameLower = rawName.toLowerCase();
					const found = approversList.find(a =>
						(a.firstName && a.firstName.toLowerCase().includes(nameLower)) ||
						(a.lastName && a.lastName.toLowerCase().includes(nameLower)) ||
						(a.firstName && nameLower.includes(a.firstName.toLowerCase()))
					);
					if (found) matchedIds.push(found.id);
				});

				if (matchedIds.length > 0) {
					const newApprovers = [...new Set([...prev.approverIds, ...matchedIds])];
					if (newApprovers.length !== prev.approverIds.length) {
						next.approverIds = newApprovers;
						didUpdate = true;
					}
				}
			}

			parsed.items.forEach((itemUpdate) => {
				const normalizedName = itemUpdate.itemName;
				if (!normalizedName) {
					return;
				}

				const quantityText = Number.isFinite(itemUpdate.quantity)
					? String(itemUpdate.quantity)
					: undefined;

				const existingIndex = next.items.findIndex(
					(entry) => entry.itemName.toLowerCase() === normalizedName.toLowerCase(),
				);

				if (existingIndex >= 0) {
					const target = next.items[existingIndex];
					if (target.itemName !== normalizedName) {
						target.itemName = normalizedName;
						didUpdate = true;
					}
					if (quantityText !== undefined && target.quantity !== quantityText) {
						target.quantity = quantityText;
						didUpdate = true;
					}
					if (itemUpdate.specification && target.specification !== itemUpdate.specification) {
						target.specification = itemUpdate.specification;
						didUpdate = true;
					}
					if (parsed.globalGst && target.gstRate !== parsed.globalGst) {
						target.gstRate = parsed.globalGst;
						didUpdate = true;
					}
				} else {
					// Check if we have an empty first row to fill
					const emptyRowIndex = next.items.findIndex(it => !it.itemName && !it.quantity && !it.unitPrice);

					if (emptyRowIndex >= 0) {
						const target = next.items[emptyRowIndex];
						target.itemName = normalizedName;
						target.quantity = quantityText ?? '';
						target.specification = itemUpdate.specification || '';
						if (parsed.globalGst) target.gstRate = parsed.globalGst;
						didUpdate = true;
					} else {
						next.items.push({
							itemName: normalizedName,
							quantity: quantityText ?? '',
							specification: itemUpdate.specification || '',
							gstRate: parsed.globalGst || '0',
						});
						didUpdate = true;
					}
				}
			});

			return didUpdate ? next : prev;
		});

		const hasMatches = !!(
			parsed.department ||
			parsed.priority ||
			parsed.justification ||
			parsed.requiredDateRaw ||
			parsed.globalGst ||
			(parsed.items && parsed.items.length > 0) ||
			(parsed.approversListRaw && parsed.approversListRaw.length > 0)
		);
		return hasMatches;
	}, []);

	const processVoiceTranscript = useCallback(
		(transcript) => {
			const cleaned = normalizeWhitespace(transcript);
			if (!cleaned) {
				return;
			}

			setVoiceTranscript(cleaned);
			setVoiceStatus((status) => (status === 'unsupported' ? status : 'processing'));

			const parsed = parseVoiceCommand(cleaned);
			if (parsed) {
				const updated = applyParsedVoiceCommand(parsed, approvers);
				setVoiceStatus((status) =>
					status === 'unsupported' ? status : updated ? 'applied' : 'error',
				);
			} else {
				setVoiceStatus((status) => (status === 'unsupported' ? status : 'error'));
			}
		},
		[applyParsedVoiceCommand, approvers],
	);

	const initializeRecognition = useCallback(() => {
		const SpeechRecognition = getSpeechRecognition();
		if (!SpeechRecognition) {
			setVoiceStatus('unsupported');
			return null;
		}

		if (recognitionRef.current) {
			return recognitionRef.current;
		}

		const recognition = new SpeechRecognition();
		recognition.lang = 'en-IN';
		recognition.interimResults = false;
		recognition.continuous = true;

		recognition.onresult = (event) => {
			let fullTranscript = '';
			for (let index = 0; index < event.results.length; index += 1) {
				const result = event.results[index];
				if (result && result.isFinal) {
					fullTranscript += result[0].transcript + ' ';
				}
			}

			const cleaned = normalizeWhitespace(fullTranscript);
			if (cleaned) {
				processVoiceTranscript(cleaned);
			}
		};

		recognition.onerror = () => {
			setVoiceStatus((status) => (status === 'unsupported' ? status : 'error'));
			setIsListening(false);
		};

		recognition.onend = () => {
			// Clear the ref so the next Start Listening creates a fresh recognition instance
			// (stale ended instances cause onresult to never fire again)
			recognitionRef.current = null;
			setIsListening(false);
			setVoiceStatus((status) => (status === 'unsupported' ? status : 'idle'));
		};

		recognitionRef.current = recognition;
		return recognition;
	}, [processVoiceTranscript]);

	const handleStartListening = () => {
		if (isListening) {
			return;
		}

		const recognition = initializeRecognition();
		if (!recognition) {
			return;
		}

		try {
			setVoiceTranscript('');
			setVoiceStatus((status) => (status === 'unsupported' ? status : 'listening'));
			setIsListening(true);
			recognition.start();
		} catch (error) {
			setVoiceStatus((status) => (status === 'unsupported' ? status : 'error'));
			setIsListening(false);
		}
	};

	const handleStopListening = () => {
		if (recognitionRef.current) {
			recognitionRef.current.stop();
		}
		setIsListening(false);
		setVoiceStatus((status) => (status === 'unsupported' ? status : 'idle'));
	};

	const startVoiceNoteRecording = useCallback(async () => {
		if (isRecordingNote || recordingNoteRef.current) {
			return;
		}

		if (voiceNotesRef.current.length >= MAX_VOICE_NOTES_PER_REQUEST) {
			setRecordingError(`You can attach up to ${MAX_VOICE_NOTES_PER_REQUEST} voice notes.`);
			return;
		}

		if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
			setRecordingError('Voice note recording is not supported on this device.');
			return;
		}

		if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
			setRecordingError('Voice note recording is not supported in this browser.');
			return;
		}

		setRecordingError(null);

		let stream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch (error) {
			setRecordingError('Microphone access is required to record voice notes.');
			return;
		}

		const preferredMimeTypes = [
			'audio/webm;codecs=opus',
			'audio/ogg;codecs=opus',
			'audio/mp4',
			'audio/webm',
			'audio/ogg',
		];

		let selectedMimeType = '';
		if (typeof window.MediaRecorder.isTypeSupported === 'function') {
			selectedMimeType = preferredMimeTypes.find((candidate) => window.MediaRecorder.isTypeSupported(candidate)) || '';
		}

		const chunks = [];

		let recorder;
		try {
			recorder = selectedMimeType
				? new window.MediaRecorder(stream, { mimeType: selectedMimeType })
				: new window.MediaRecorder(stream);
		} catch (error) {
			stream.getTracks().forEach((track) => track.stop());
			setRecordingError('Unable to start the recorder with the current browser settings.');
			return;
		}

		mediaRecorderRef.current = { recorder, stream, chunks };

		recorder.onstart = () => {
			discardNextVoiceNoteRef.current = false;
			recordingStartRef.current = Date.now();
			recordingNoteRef.current = true;
			setIsRecordingNote(true);
			setRecordingDurationMs(0);
			noteTranscriptRef.current = '';
			setNoteTranscript('');
		};

		recorder.ondataavailable = (event) => {
			if (event.data && event.data.size > 0) {
				chunks.push(event.data);
			}
		};

		recorder.onerror = () => {
			setRecordingError('Unable to capture audio from the microphone.');
			recordingNoteRef.current = false;
			setIsRecordingNote(false);
			stopNoteTranscription();
			if (mediaRecorderRef.current?.stream) {
				mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
			}
			mediaRecorderRef.current = null;
		};

		recorder.onstop = async () => {
			const activeStream = mediaRecorderRef.current?.stream;
			mediaRecorderRef.current = null;
			recordingNoteRef.current = false;
			setIsRecordingNote(false);
			stopNoteTranscription();
			const shouldDiscard = discardNextVoiceNoteRef.current;
			discardNextVoiceNoteRef.current = false;

			if (activeStream) {
				activeStream.getTracks().forEach((track) => track.stop());
			}

			const recordedChunks = chunks.slice();
			if (!recordedChunks.length) {
				setRecordingError('No audio was captured. Please try again.');
				recordingStartRef.current = null;
				setRecordingDurationMs(0);
				return;
			}

			if (shouldDiscard) {
				recordingStartRef.current = null;
				setNoteTranscript('');
				noteTranscriptRef.current = '';
				setRecordingDurationMs(0);
				setRecordingError(null);
				return;
			}

			const mimeType =
				recorder.mimeType ||           // What the recorder actually used
				recordedChunks[0]?.type ||     // Chunk's reported type
				selectedMimeType ||
				'audio/mp4';
			const blob = new Blob(recordedChunks, { type: mimeType });

			let audioContent;
			try {
				const base64DataUrl = await blobToBase64(blob);
				audioContent = base64DataUrl.includes(',') ? base64DataUrl.split(',').pop() : base64DataUrl;
			} catch (error) {
				setRecordingError('Unable to process the recorded audio.');
				recordingStartRef.current = null;
				return;
			}

			const durationMs = recordingStartRef.current ? Date.now() - recordingStartRef.current : null;
			if (durationMs && durationMs < 500) {
				setRecordingError('Recording too short. Please hold and speak for at least 1 second.');
				recordingStartRef.current = null;
				setRecordingDurationMs(0);
				return;
			}
			recordingStartRef.current = null;

			const transcriptValue = normalizeWhitespace(noteTranscriptRef.current || '');
			setNoteTranscript('');
			noteTranscriptRef.current = '';

			const previewUrl = URL.createObjectURL(blob);
			const newVoiceNote = {
				id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
				previewUrl,
				audioBlob: blob,
				audioContent,
				audioMimeType: mimeType,
				audioDuration: Number.isFinite(durationMs) ? durationMs : null,
				transcript: transcriptValue,
				createdAt: new Date().toISOString(),
			};

			setVoiceNotes((previous) => {
				const nextNotes = [newVoiceNote, ...previous];
				return nextNotes.slice(0, MAX_VOICE_NOTES_PER_REQUEST);
			});
			setRecordingError(null);
			setRecordingDurationMs(0);
		};

		try {
			// Use 100ms timeslice so ondataavailable fires regularly and audio is captured even if stop() is delayed
			recorder.start(100);
		} catch (error) {
			stream.getTracks().forEach((track) => track.stop());
			mediaRecorderRef.current = null;
			recordingNoteRef.current = false;
			setRecordingError('Unable to access the microphone stream.');
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [blobToBase64, isRecordingNote, startNoteTranscription, stopNoteTranscription]);

	const stopVoiceNoteRecording = useCallback(() => {
		setRecordingError(null);
		if (!mediaRecorderRef.current?.recorder) {
			stopNoteTranscription();
			return;
		}

		try {
			if (mediaRecorderRef.current.recorder.state === 'recording') {
				mediaRecorderRef.current.recorder.stop();
			} else {
				stopNoteTranscription();
			}
		} catch (error) {
			setRecordingError('Unable to stop the current recording.');
		}
	}, [stopNoteTranscription]);

	const handleRemoveVoiceNote = useCallback(
		(noteId) => {
			setVoiceNotes((previous) => {
				const target = previous.find((note) => note.id === noteId);
				if (target) {
					releaseVoiceNoteResources(target);
				}
				return previous.filter((note) => note.id !== noteId);
			});
		},
		[releaseVoiceNoteResources],
	);

	const handleVoiceNoteTranscriptChange = useCallback((noteId, value) => {
		setVoiceNotes((previous) =>
			previous.map((note) => (note.id === noteId ? { ...note, transcript: value } : note)),
		);
	}, []);

	const handleLoadVoiceNoteAudio = useCallback(
		async (requestId, note) => {
			if (!note?.id) {
				return;
			}

			const key = `${requestId}-${note.id}`;
			if (voiceNoteAudioCacheRef.current[key]?.previewUrl) {
				setVoiceNotePlaybackErrors((previous) => {
					if (!previous[key]) {
						return previous;
					}
					const next = { ...previous };
					delete next[key];
					return next;
				});
				return;
			}

			setVoiceNotePlaybackErrors((previous) => {
				const next = { ...previous };
				delete next[key];
				return next;
			});
			setLoadingVoiceNotes((previous) => ({ ...previous, [key]: true }));

			try {
				const response = await procurementAPI.getPurchaseRequestVoiceNoteAudio(requestId, note.id);
				const contentType = response?.headers?.['content-type'] || note.audioMimeType || 'audio/webm';
				const blob = response?.data instanceof Blob ? response.data : new Blob([response?.data], { type: contentType });
				const previewUrl = URL.createObjectURL(blob);

				setVoiceNoteAudioCache((previous) => {
					const next = { ...previous };
					if (next[key]?.previewUrl) {
						URL.revokeObjectURL(next[key].previewUrl);
					}
					next[key] = { previewUrl, mimeType: contentType };
					return next;
				});
			} catch (error) {
				setVoiceNotePlaybackErrors((previous) => ({
					...previous,
					[key]: 'Unable to load this voice note right now.',
				}));
			} finally {
				setLoadingVoiceNotes((previous) => {
					const next = { ...previous };
					delete next[key];
					return next;
				});
			}
		},
		[setLoadingVoiceNotes, setVoiceNoteAudioCache, setVoiceNotePlaybackErrors],
	);

	/*
	const handleTabChange = (event, newValue) => {
		setTabValue(newValue);
	};
	*/

	const handleOpenDialog = () => {
		resetVoiceNoteCapture();
		setDialogOpen(true);
		setFormError(null);
		setVoiceTranscript('');
		setIsListening(false);
		setVoiceStatus(getSpeechRecognition() ? 'idle' : 'unsupported');
		setIsEditMode(false);
		setEditingRequestId(null);
		setFormData(initialFormState);
	};

	const handleAddItem = () => {
		setFormData((prev) => ({
			...prev,
			items: [...prev.items, { ...defaultItem }],
		}));
	};

	const handleItemChange = (index, field, value) => {
		setFormData((prev) => {
			const nextItems = [...prev.items];
			nextItems[index] = { ...nextItems[index], [field]: value };
			return { ...prev, items: nextItems };
		});
	};

	const handleRemoveItem = (index) => {
		setFormData((prev) => {
			const nextItems = prev.items.filter((_, i) => i !== index);
			return { ...prev, items: nextItems.length ? nextItems : [{ ...defaultItem }] };
		});
	};

	const handleApproverSelection = (event) => {
		const { value } = event.target;
		setFormData((prev) => ({
			...prev,
			approverIds: Array.isArray(value) ? value : [],
		}));
	};

	const handleViewPO = (order) => {
		setSelectedPO(order);
		setPoDetailsOpen(true);
	};

	const handleDownloadPO = (order) => {
		// Generate and download PO as PDF or CSV
		const poData = {
			poNumber: order.poNumber || order.orderNumber || `PO-${String(order.id).padStart(4, '0')}`,
			status: order.status || 'N/A',
			supplier: order.supplier?.name || 'N/A',
			expectedDelivery: formatDate(order.expectedDeliveryDate || order.expectedDate),
			totalAmount: formatCurrency(order.netAmount || order.totalAmount || 0),
			items: order.items || []
		};

		// Create a simple text file for download
		const content = `Purchase Order\n\nPO Number: ${poData.poNumber}\nStatus: ${poData.status}\nSupplier: ${poData.supplier}\nExpected Delivery: ${poData.expectedDelivery}\nTotal Amount: ${poData.totalAmount}\n\nItems:\n${poData.items.map(item => `- ${item.itemDescription}: ${item.quantity} x ${formatCurrency(item.unitPrice || 0)}`).join('\n')}`;

		const blob = new Blob([content], { type: 'text/plain' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `${poData.poNumber}.txt`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	};

	const handleOpenInviteSuppliers = async (prId) => {
		setInvitePrId(prId);
		setInviteLoading(true);
		try {
			// Fetch all active suppliers
			const suppRes = await api.get('/suppliers?active=true&limit=200');
			const suppliers = suppRes.data?.data?.suppliers || suppRes.data?.suppliers || [];
			setAllSuppliersList(suppliers);
			// Fetch already invited suppliers for this PR
			const invRes = await api.get(`/procurement/purchase-requests/${prId}/invited-suppliers`);
			const invited = invRes.data?.data?.suppliers || [];
			setSelectedSupplierIds(invited.map(s => s.id));
		} catch (e) {
			console.error('Failed to load suppliers', e);
		} finally {
			setInviteLoading(false);
			setInviteSuppliersDialogOpen(true);
		}
	};

	const handleConfirmInviteSuppliers = async () => {
		if (!invitePrId) return;
		setInviteLoading(true);
		try {
			await api.post(`/procurement/purchase-requests/${invitePrId}/invite-suppliers`, { supplierIds: selectedSupplierIds });
			setInviteSuppliersDialogOpen(false);
		} catch (e) {
			console.error('Failed to invite suppliers', e);
		} finally {
			setInviteLoading(false);
		}
	};

	const handleOpenQuoteDialog = (request, mode = 'create') => {
		setSelectedRequestForQuote(request);
		// Also sync selectedRequest so userPendingApproval/isUserTurnInDetails
		// (computed from the selectedRequest useMemo) reflects this request in approve mode.
		if (mode === 'approve') {
			setSelectedRequest(request);
		}
		setQuoteMode(mode);
		setReasonText('');

		try {
			let existingQuotes = [];

			// 1. Get manually uploaded quotes from quoteDocument
			if (request.quoteDocument) {
				const quoteData = typeof request.quoteDocument === 'string'
					? JSON.parse(request.quoteDocument)
					: request.quoteDocument;
				existingQuotes = quoteData.quotes || [];
			}

			// 2. Format quotes for the entries state
			let mappedQuotes = existingQuotes.map((q, index) => ({
				...q,
				quoteNumber: q.quoteNumber || index + 1,
				price: q.price || '',
				supplierName: resolveQuoteSupplierName(q, request),
				quote_remark: q.quote_remark || q.remark || '',
				document: q.document || '',
				file: q.file || q.document || null
			}));

			// 3. Add supplier-submitted quotes if they aren't already included
			if (request.supplierQuotes && request.supplierQuotes.length > 0) {
				request.supplierQuotes.forEach((sq, idx) => {
					// Check if this supplier quote is already in existingQuotes (by some criteria? usually they aren't)
					// For simplicity, we just add them as selectable entries
					mappedQuotes.push({
						quoteNumber: `S-${sq.id}`,
						supplierName: sq.Supplier?.name || sq.supplierName || 'Supplier Submitted',
						price: sq.totalAmount || sq.quotePrice || '',
						quote_remark: `Supplier Quote: ${sq.description || 'No description'}`,
						document: sq.document || '',
						file: sq.document || null,
						isSupplierQuote: true,
						supplierId: sq.supplierId
					});
				});
			}

			if (mappedQuotes.length > 0) {
				setQuoteEntries(mappedQuotes);

				// Pre-select logic for approvals
				if (mode === 'approve') {
					const adminIdx = request.adminSelectedQuoteIndex;
					if (adminIdx != null && mappedQuotes[adminIdx]) {
						// All approvers (including CEO) should see the admin-selected quote pre-selected
						setSelectedQuote(mappedQuotes[adminIdx].quoteNumber);
					} else {
						// Fallback: find the highest-approved quote for CEO
						const approvedQ =
							mappedQuotes.find(q => q.status === 'ACCOUNTS_APPROVED' || q.accountsApprovedBy) ||
							mappedQuotes.find(q => q.status === 'APPROVER_APPROVED' || q.managerApprovedBy || q.approverApprovedBy) ||
							mappedQuotes.find(q => q.status === 'ADMIN_SELECTED' || q.adminApprovedBy);
						setSelectedQuote(approvedQ ? approvedQ.quoteNumber : null);
					}
				}
			} else {
				const defaultEntry = getDefaultQuoteEntryFromRequest(request);
				setQuoteEntries([{
					price: defaultEntry.price,
					supplierName: defaultEntry.supplierName,
					document: '',
					file: null,
					quote_remark: defaultEntry.quote_remark,
					source: defaultEntry.source,
				}]);
				setSelectedQuote(null);
			}

		} catch (e) {
			console.error("Failed to parse quotes", e);
			setQuoteEntries([{ price: '', supplierName: '', document: '', file: null, quote_remark: '' }]);
			setSelectedQuote(null);
		}

		setQuoteUploadSuccess(false);
		setActionError(null);
		setQuoteDialogOpen(true);
	};

	const handleCloseQuoteDialog = (_event, reason) => {
		if (reason === 'backdropClick' && isMobile) return;
		setQuoteDialogOpen(false);
		setSelectedRequestForQuote(null);
		setQuoteEntries([{ price: '', supplierName: '', document: '', file: null, quote_remark: '' }]);
		setQuoteUploadSuccess(false);
		setActionError(null);
	};

	const handleAddQuoteEntry = () => {
		setQuoteEntries(prev => [...prev, { price: '', supplierName: '', document: '', file: null, quote_remark: '' }]);
	};

	const handleRemoveQuoteEntry = (index) => {
		if (quoteEntries.length > 1) {
			setQuoteEntries(prev => prev.filter((_, i) => i !== index));
		}
	};

	const handleQuoteEntryChange = (index, field, value) => {
		setQuoteEntries(prev => {
			const updated = [...prev];
			updated[index] = { ...updated[index], [field]: value };
			return updated;
		});
	};

	const resolveQuoteSupplierName = (quote, request) => (
		quote?.supplierName ||
		quote?.supplier_name ||
		quote?.supplier ||
		quote?.Supplier?.name ||
		request?.supplierName ||
		''
	);

	const handleCloseSuccessSnackbar = () => {
		setQuoteUploadSuccess(false);
	};

	const handleOpenUpdateQuoteDialog = (request) => {
		try {
			const parsed = JSON.parse(request.quoteDocument || '{}');
			const quotes = parsed.quotes || [];

			const mappedQuotes = quotes.map((q, index) => ({
				...q, // 🔥 Preserve all approval metadata (managerApprovedBy, etc.)
				quoteNumber: q.quoteNumber || index + 1,
				price: q.price || '',
				supplierName: resolveQuoteSupplierName(q, request),
				quote_remark: q.quote_remark || q.remark || '',
				// 🔥 If document is null, fallback to file
				document: q.document || '',
				file: q.file || null   // this is string path from DB
			}));

			setQuoteEntries(mappedQuotes);
			setSelectedRequestForQuote(request);
			setQuoteMode('update');
			setQuoteDialogOpen(true);

		} catch (err) {
			console.error("Quote parse error:", err);
		}

	};

	const handleUploadQuote = async () => {
		// Validate all quote entries
		const hasInvalidPrice = quoteEntries.some(
			(entry) => !entry.price || parseFloat(entry.price) <= 0
		);

		const hasInvalidSupplierName = quoteEntries.some(
			(entry) => !entry.supplierName || entry.supplierName.trim() === ''
		);

		if (hasInvalidPrice) {
			setActionError("Please enter a valid quote price for all quotes");
			return;
		}

		if (hasInvalidSupplierName) {
			setActionError("Please enter a valid supplier name for all quotes");
			return;
		}

		setUploadingQuote(true);
		setActionError(null);

		try {
			// Prepare FormData
			const formData = new FormData();

			// Add quotes (without files) as JSON string
			formData.append(
				"quotes",
				JSON.stringify(
					quoteEntries.map((entry) => ({
						price: parseFloat(entry.price),
						supplierName: entry.supplierName,
						quote_remark: entry.quote_remark,
						document: entry.document || null,
					}))
				)
			);

			// Attach files, matching the index with quotes
			quoteEntries.forEach((entry) => {
				if (entry.file) {
					formData.append("quoteFiles", entry.file);
				}
			});

			// Send to backend via api service (axios)
			const response = await api.post(
				`/procurement/purchase-requests/${selectedRequestForQuote.id}/upload-quote`,
				formData,
				{
					headers: {
						"Content-Type": "multipart/form-data",
					},
				}
			);

			const data = response.data;

			if (data.success) {
				// Success
				setQuoteUploadSuccess(true);

				// Refresh PR list / data
				try {
					await dispatch(fetchProcurementData()).unwrap();
				} catch (err) {
					console.error("Error refreshing data:", err);
				}

				setTimeout(() => {
					handleCloseQuoteDialog();
				}, 500);
			} else {
				setActionError(data.message || "Failed to upload quotes");
			}
		} catch (error) {
			console.error("Upload error:", error);
			setActionError(error.response?.data?.message || "Failed to upload quotes. Please try again.");
		} finally {
			setUploadingQuote(false);
		}
	};

	const handleUpdateQuote = async () => {
		const hasInvalidPrice = quoteEntries.some(
			(entry) => !entry.price || parseFloat(entry.price) <= 0
		);

		const hasInvalidSupplierName = quoteEntries.some(
			(entry) => !entry.supplierName || entry.supplierName.trim() === ''
		);

		if (hasInvalidPrice) {
			setActionError("Please enter valid quote prices");
			return;
		}

		if (hasInvalidSupplierName) {
			setActionError("Please enter a valid supplier name for all quotes");
			return;
		}

		setUploadingQuote(true);
		setActionError(null);

		try {
			const formData = new FormData();

			// Prepare updated quotes JSON
			const updatedQuotes = quoteEntries.map((entry, index) => ({
				quoteNumber: entry.quoteNumber || index + 1,
				price: parseFloat(entry.price),
				supplierName: entry.supplierName,
				quote_remark: entry.quote_remark,
				document:
					typeof entry.file === "string"
						? entry.file // existing file path
						: entry.document || null,
			}));

			formData.append("quotes", JSON.stringify(updatedQuotes));

			// Append only new files
			quoteEntries.forEach((entry) => {
				if (entry.file && typeof entry.file !== "string") {
					formData.append("quoteFiles", entry.file);
				}
			});

			const response = await api.put(
				`/procurement/purchase-requests/${selectedRequestForQuote.id}/update-quote`,
				formData,
				{
					headers: {
						Authorization: `Bearer ${localStorage.getItem("token")}`,
						"Content-Type": "multipart/form-data",
					},
				}
			);

			if (response.data.success) {
				await dispatch(fetchProcurementData()).unwrap();
				handleCloseQuoteDialog();
			} else {
				setActionError(response.data.message || "Failed to update quotes");
			}

		} catch (error) {
			console.error("Update error:", error);

			setActionError(
				error.response?.data?.message || "Failed to update quotes"
			);
		} finally {
			setUploadingQuote(false);
		}
	};


	const handleOpenDeleteDialog = (request) => {
		setRequestToDelete(request);
		setDeleteDialogOpen(true);
		setActionError(null);
	};

	const getDisplayAmount = (request) => {
		if (!request) return null;

		const status = request.status;

		if (status === 'SUBMITTED') {
			return null; // Don't show amount
		}

		if (status === 'QUOTE_APPROVED') {
			return request.finalApprovedAmount;
		}

		if (status === 'QUOTE_PENDING') {
			// Find the latest approval that has a negotiated price, or fall back to the latest approved amount
			const approvals = request.approvals || [];

			// First try to find a negotiated price (from most recent to oldest)
			const negotiated = [...approvals]
				.reverse()
				.find(a => a.negotiatedPrice !== null && a.negotiatedPrice !== undefined);

			if (negotiated) return negotiated.negotiatedPrice;

			// Fall back to quotePrice if available
			if (request.quotePrice) return request.quotePrice;

			return null; // No amount yet
		}

		// Default: show totalAmount if non-zero
		const total = parseFloat(request.totalAmount);
		return total > 0 ? request.totalAmount : null;
	};


	const handleCloseDeleteDialog = () => {
		setDeleteDialogOpen(false);
		setRequestToDelete(null);
		setActionError(null);
	};

	const handleDeleteRequest = async () => {
		if (!requestToDelete) return;

		setDeletingRequest(true);
		setActionError(null);

		try {
			const response = await api.delete(`/procurement/purchase-requests/${requestToDelete.id}/permanent-delete`);

			if (response.data.success) {
				setSnackbar({
					open: true,
					message: `Purchase request ${requestToDelete.prNumber || requestToDelete.id} has been deleted successfully`,
					severity: 'success'
				});

				handleCloseDeleteDialog();
				setDeleteDialogOpen(false);
				await dispatch(fetchProcurementData()).unwrap();
			} else {
				setActionError(response.data.message || 'Failed to delete purchase request');
			}
		} catch (error) {
			console.error('Error deleting request:', error);
			setActionError(`Failed to delete purchase request: ${error.response?.data?.message || error.message || 'Network error'}`);
		} finally {
			setDeletingRequest(false);
		}
	};

	const handleManagerApprove = async () => {
		if (!selectedQuote) {
			setSnackbar({
				open: true,
				message: "Please select a quote",
				severity: 'warning'
			});
			return;
		}

		const reason = approvalReasons[selectedQuote.quoteNumber] || '';

		if (!reason || reason.trim().length < 10) {
			setSnackbar({
				open: true,
				message: "Reason must be minimum 10 characters",
				severity: 'warning'
			});
			return;
		}

		const totalQuotes = JSON.parse(
			selectedRequestForQuote.quoteDocument
		).quotes.length;

		const reasonsCount = Object.keys(approvalReasons).length;

		if (reasonsCount < totalQuotes) {
			setSnackbar({
				open: true,
				message: "You should give a reason for all quotes",
				severity: 'warning'
			});
			return;
		}

		try {
			await dispatch(
				approveQuote({
					prId: selectedRequestForQuote.id,
					quoteNumber: selectedQuote.quoteNumber,
					reason: approvalReasons
				})
			).unwrap();

			setSnackbar({
				open: true,
				message: "Quote approved successfully",
				severity: 'success'
			});

			// ✅ Clear only this quote's reason
			setApprovalReasons(prev => {
				const updated = { ...prev };
				delete updated[selectedQuote.quoteNumber];
				return updated;
			});

			setOpenQuoteDialog(false);
			refreshRequest();

		} catch (err) {
			console.error(err);
			setSnackbar({
				open: true,
				message: "Error approving quote",
				severity: 'error'
			});
		}
	};

	const handleSubmit = async () => {
		if (isSubmitting) return; // Prevent duplicate submission

		setFormError(null);

		const trimmedDepartment = formData.department.trim();
		const cleanedItems = formData.items
			.map((item) => ({
				itemName: item.itemName ? item.itemName.trim() : '',
				quantity: Number(item.quantity) || 0,
				unitPrice: Number(item.unitPrice) || 0,
				gstRate: Number(item.gstRate) || 0,
				specification: item.specification ? item.specification.trim() : '',
				purchaseImage: item.purchaseImage, // Pass through existing path
				imgUrl: item.imgUrl || '',
				supplierEmail: item.supplierEmail || '',
				supplierName: item.supplierName || '',
				category: item.category || '',
				unit: item.unit || '',
			}))
			.filter((item) => item.itemName);

		if (!trimmedDepartment) {
			setFormError('Please choose the requesting department.');
			return;
		}

		if (cleanedItems.length === 0) {
			setFormError('Add at least one line item.');
			return;
		}

		if (cleanedItems.some((item) => item.quantity <= 0)) {
			setFormError('Quantities must be greater than zero.');
			return;
		}

		// Check if quantity exceeds unit limit for any item
		const limitViolation = cleanedItems.find((item) => {
			if (item.unit === undefined || item.unit === null || item.unit === '') return false;
			const limit = Number(item.unit);
			const qty = Number(item.quantity);
			return Number.isFinite(limit) && Number.isFinite(qty) && qty > limit;
		});
		if (limitViolation) {
			setFormError(`This product have only ${limitViolation.unit} product`);
			return;
		}

		// Future date validation
		if (formData.requiredDate) {
			const selectedDate = new Date(formData.requiredDate);
			const today = new Date();
			today.setHours(0, 0, 0, 0);
			if (selectedDate < today) {
				setFormError('Required Date must be in the future.');
				return;
			}
		}

		setIsSubmitting(true);

		try {
			const payloadItems = cleanedItems.map((item, index) => ({
				itemDescription: item.itemName,
				quantity: item.quantity,
				unitPrice: parseFloat(item.unitPrice) || 0,
				gstRate: parseFloat(item.gstRate) || 0,
				remarks: item.specification || undefined,
				purchaseImage: item.purchaseImage || undefined,
				imgUrl: item.imgUrl || '',
				supplierEmail: item.supplierEmail || '',
				supplierName: item.supplierName || '',
				category: item.category || '',
			}));

			const selectedApprovers = Array.isArray(formData.approverIds)
				? Array.from(
					new Set(
						formData.approverIds
							.map((id) => Number(id))
							.filter((id) => Number.isInteger(id) && id > 0),
					),
				)
				: [];

			const formDataPayload = new FormData();
			formDataPayload.append('department', trimmedDepartment);
			formDataPayload.append('priority', (formData.priority || 'Medium').toUpperCase());
			formDataPayload.append('justification', formData.justification.trim() || '');
			formDataPayload.append('requiredDate', formData.requiredDate || '');
			formDataPayload.append('items', JSON.stringify(payloadItems));
			formDataPayload.append('approverIds', JSON.stringify(selectedApprovers));

			const preparedVoiceNotes = voiceNotes
				.filter((note) => note && note.audioContent)
				.slice(0, MAX_VOICE_NOTES_PER_REQUEST)
				.map((note) => ({
					audioContent: note.audioContent,
					audioMimeType: note.audioMimeType,
					audioDuration: Number.isFinite(note.audioDuration) ? note.audioDuration : undefined,
					transcript: note.transcript ? note.transcript.trim() : undefined,
				}));

			if (preparedVoiceNotes.length) {
				formDataPayload.append('voiceNotes', JSON.stringify(preparedVoiceNotes));
			}

			// Add item images
			formData.items.forEach((item, index) => {
				if (item.purchaseImage instanceof File) {
					formDataPayload.append(`itemImage_${index}`, item.purchaseImage);
				}
			});

			if (isEditMode) {
				await dispatch(updatePurchaseRequest({ id: editingRequestId, data: formDataPayload })).unwrap();
				dispatch(setSuccess("Purchase request updated successfully"));
			} else {
				await dispatch(createPurchaseRequest(formDataPayload)).unwrap();
				const hasSupplierItems = formData.items.some(item => item.supplierEmail);
				if (hasSupplierItems) {
					dispatch(setSuccess("Purchase request created & supplier notified successfully"));
				} else {
					dispatch(setSuccess("Purchase request created & submitted successfully"));
				}
			}

			handleCloseDialog();
		} catch (submissionError) {
			const actionLabel = isEditMode ? 'update' : 'create';
			setSnackbar({
				open: true,
				message: `Failed to ${actionLabel} the purchase request. Please try again.`,
				severity: 'error'
			});
			setFormError(
				typeof submissionError === 'string'
					? submissionError
					: `Failed to ${actionLabel} the purchase request. Please try again.`,
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleStatusUpdate = async (id, actionType, isQuoteStage = false) => {

		if (!id) {
			return;
		}

		setActionError(null);
		try {
			if (actionType === 'submit') {
				await dispatch(submitPurchaseRequest({ id })).unwrap();
				dispatch(setSuccess("Purchase request submitted successfully"));
			} else if (actionType === 'approve') {
				await dispatch(approvePurchaseRequest(id)).unwrap();
				dispatch(setSuccess("Purchase request approved successfully"));
			} else if (actionType === 'reject') {
				const reason = window.prompt('Provide a rejection reason (minimum 10 characters).');
				if (!reason || reason.trim().length < 10) {
					setActionError('Rejection reason must be at least 10 characters.');
					return;
				}
				await dispatch(
					rejectPurchaseRequest({ id, reason: reason.trim() }),
				).unwrap();
				dispatch(setSuccess(isQuoteStage
					? "Quote rejected successfully"
					: "Purchase request rejected successfully"
				));
				await dispatch(fetchProcurementData()).unwrap();
			}
		} catch (updateError) {
			setActionError(
				typeof updateError === 'string'
					? updateError
					: 'Unable to update the request status right now.',
			);
		}
	};

	const handlePermanentDelete = (id) => {
		setPermDeleteId(id);
		setPermDeleteDialogOpen(true);
	};

	const handleConfirmPermanentDelete = async () => {
		if (!permDeleteId) return;
		try {
			await api.delete(`/procurement/purchase-requests/${permDeleteId}/permanent-delete`);
			setSnackbar({ open: true, message: 'Purchase Request permanently deleted', severity: 'success' });
			dispatch(fetchPurchaseRequests());
		} catch (error) {
			setSnackbar({ open: true, message: error.response?.data?.message || 'Delete failed', severity: 'error' });
		} finally {
			setPermDeleteDialogOpen(false);
			setPermDeleteId(null);
		}
	};

	const handleDirectQuoteApprove = async (request, quoteNumber) => {
		try {

			const res = await api.post(
				`/procurement/purchase-requests/${request.id}/quotes/${quoteNumber}/approve`,
				{
					reason: null, // Only Manager needs reason (backend handles it)
				}
			);

			if (res.data.success) {
				dispatch(setSuccess("Quote approved successfully"));
			} else {
				dispatch(setError(res.data.message));
			}

		} catch (err) {
			dispatch(setError(err.response?.data?.message || "Approval failed"));
		}
	};


	const handleApproveQuote = (prId, quoteNumber) => {
		const pr = purchaseRequests.find(p => p.id === prId);
		let price = null;
		if (pr && pr.quoteDocument) {
			const quoteData = typeof pr.quoteDocument === 'string' ? JSON.parse(pr.quoteDocument) : pr.quoteDocument;
			const quote = (quoteData.quotes || []).find(q => q.quoteNumber === quoteNumber);
			if (quote) price = quote.price;
		}
		dispatch(approveQuote({ prId, quoteNumber, price }));
	};

	const handleDeleteQuote = (prId, quoteNumber) => {
		setQuoteToDelete({ prId, quoteNumber });
		setDeleteQuoteDialogOpen(true);
	};

	const handleConfirmDeleteQuote = async () => {
		if (!quoteToDelete) return;
		try {
			await dispatch(deleteQuote(quoteToDelete)).unwrap();
			dispatch(setSuccess('Quote rejected and deleted successfully.'));
			await dispatch(fetchProcurementData()).unwrap();
		} catch (err) {
			dispatch(setError(err?.message || err || 'Failed to delete quote. Please try again.'));
		} finally {
			setDeleteQuoteDialogOpen(false);
			setQuoteToDelete(null);
		}
	};


	return (
		<Box sx={{ p: { xs: '0px', sm: '16px' } }}>
			{loading ? <LinearProgress sx={{ mb: 2 }} /> : null}
			{error ? (
				<Alert severity='error' sx={{ mb: 2 }}>
					{error}
				</Alert>
			) : null}
			{actionError ? (
				<Alert severity='warning' sx={{ mb: 2 }}>
					{actionError}
				</Alert>
			) : null}

			<Paper
				elevation={0}
				sx={{
					p: { xs: 2, md: 2.5 },
					borderRadius: '4px',
					backgroundColor: 'background.paper',
					border: '1px solid',
					borderColor: 'divider',
					boxShadow: 'none',
					mb: 3
				}}
			>
				<Box sx={{ display: 'flex', flexWrap: 'wrap', flexDirection: { xs: 'column', md: 'row' }, gap: 2, justifyContent: 'space-between', alignItems: { md: 'center' } }}>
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
						{['All', 'Pending', 'Approved', 'Rejected'].map((status, index, arr) => {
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
										minWidth: { xs: '50%', sm: '100px' },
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
											{status === 'All'
												? safeRequests.length
												: safeRequests.filter(r => {
													const s = (r.status || '').toUpperCase();
													if (status === 'Pending') return s === 'PENDING' || s === 'SUBMITTED' || s === 'QUOTE_PENDING';
													if (status === 'Approved') return s === 'APPROVED' || s === 'QUOTE_APPROVED';
													if (status === 'Rejected') return s === 'REJECTED';
													return false;
												}).length
											}
										</Box>
									)}
								</Box>
							);
						})}
					</Box>

					<Box sx={{
						display: 'flex',
						flexDirection: { xs: 'column', sm: 'row' },
						gap: 2,
						alignItems: 'center',
						width: { xs: '100%', md: 'auto' }
					}}>
						{canFilterByUsers && (
							<Autocomplete
								size="small"
								disablePortal
								openOnFocus
								options={requesterFilterOptions}
								getOptionLabel={(option) => option?.label || ''}
								isOptionEqualToValue={(option, value) => option.value === value.value}
								value={requesterFilterOptions.find((opt) => opt.value === selectedRequesterFilter) || null}
								onChange={(_, newValue) => setSelectedRequesterFilter(newValue?.value || '')}
								sx={{ minWidth: { xs: '100%', sm: '240px' } }}
								renderInput={(params) => (
									<TextField
										{...params}
										placeholder="Filter by Users"
										sx={{
											'& .MuiOutlinedInput-root': {
												borderRadius: '8px',
												backgroundColor: 'white',
											}
										}}
									/>
								)}
							/>
						)}
						<TextField
							size="small"
							placeholder="Search by PR Number..."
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
								minWidth: { xs: '100%', sm: '250px' },
								'& .MuiOutlinedInput-root': {
									borderRadius: '8px',
									backgroundColor: 'white',
								}
							}}
						/>
						<Box>
							<Button
								size="small"
								onClick={(e) => setPrSortMenuAnchor(e.currentTarget)}
								startIcon={<SwapVertIcon sx={{ fontSize: 18 }} />}
								sx={{
									textTransform: 'none',
									fontWeight: 700,
									color: '#1e293b',
									backgroundColor: 'white',
									border: '1px solid',
									borderColor: 'divider',
									borderRadius: '8px',
									height: '40px',
									px: 2,
									whiteSpace: 'nowrap',
									'&:hover': { backgroundColor: '#f8fafc', borderColor: '#0085db' }
								}}
							>
								Sort
							</Button>
							<Menu
								anchorEl={prSortMenuAnchor}
								open={Boolean(prSortMenuAnchor)}
								onClose={() => setPrSortMenuAnchor(null)}
								PaperProps={{ sx: { borderRadius: '16px', minWidth: '240px', mt: 1, boxShadow: '0 10px 30px rgba(15,23,42,0.15)' } }}
							>
								<Typography sx={{ px: 2, pt: 1.5, pb: 0.5, fontSize: '11px', fontWeight: 800, color: '#94A3B8', letterSpacing: '0.08em' }}>
									SORT BY
								</Typography>
								{[
									{ key: 'createdDate', label: 'Date Created' },
									{ key: 'status', label: 'Status' },
									{ key: 'user', label: 'Requested By (User)' },
									{ key: 'approvalLevel', label: 'Approval Level (Progress)' },
								].map((opt) => (
									<MenuItem
										key={opt.key}
										onClick={() => { setPrSortBy(opt.key); setPage(1); }}
										sx={{ fontWeight: 600, fontSize: '14px', color: '#1E293B', py: 1 }}
									>
										{prSortBy === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0085db', mr: 1 }} />}
										<span style={{ marginLeft: prSortBy === opt.key ? 0 : 24 }}>{opt.label}</span>
									</MenuItem>
								))}
								<Divider sx={{ my: 0.5 }} />
								{[
									{ key: 'asc', label: 'Ascending' },
									{ key: 'desc', label: 'Descending' },
								].map((opt) => (
									<MenuItem
										key={opt.key}
										onClick={() => { setPrSortOrder(opt.key); setPage(1); }}
										sx={{ fontWeight: 600, fontSize: '14px', color: '#1E293B', py: 1 }}
									>
										{prSortOrder === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0085db', mr: 1 }} />}
										<span style={{ marginLeft: prSortOrder === opt.key ? 0 : 24 }}>{opt.label}</span>
									</MenuItem>
								))}
							</Menu>
						</Box>
						<Button
							variant='contained'
							startIcon={<AddIcon />}
							onClick={handleOpenDialog}
							sx={{
								backgroundColor: '#0085db',
								whiteSpace: 'nowrap',
								width: { xs: '100%', sm: 'auto' },
								'&:hover': { backgroundColor: '#006bbd' }
							}}
						>
							Add Request
						</Button>
					</Box>
				</Box>
			</Paper>

			{filteredRequests.length === 0 ? (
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
						style={{ width: '140px', height: '140px', marginBottom: '16px' }}
					/>
					<Typography variant="h6" sx={{ fontWeight: 600, color: 'text.secondary', mb: 1 }}>
						No {statusFilter !== 'All' ? statusFilter : ''} Requests Found
					</Typography>
					<Typography variant="body2" color="textSecondary">
						There are no purchase requests for the {statusFilter !== 'All' ? statusFilter.toLowerCase() : ''} filter.
					</Typography>
				</Box>
			) : (
				<>
					<TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '12px' }}>
						<Table sx={{ minWidth: { lg: 800 } }}>
							<TableHead sx={{ bgcolor: '#f8fafc' }}>
								<TableRow>
									{/* S.No — always */}
									<TableCell sx={{ width: { xs: '30px', md: '10%' }, fontWeight: 800, color: '#475569', py: 2, px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
										S.No
									</TableCell>

									{/* PR.No & Dept — always */}
									<TableCell sx={{ fontWeight: 800, color: '#475569', px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
										PR.No & Dept
									</TableCell>

									{/* Requested Date — desktop only */}
									<TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 800, color: '#475569' }}>
										Requested Date
									</TableCell>

									{/* Status — always */}
									<TableCell sx={{ fontWeight: 800, color: '#475569', px: { xs: isIphoneCompact ? 0.5 : 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' }, width: isIphoneCompact ? '60px' : 'auto' }}>
										Status
									</TableCell>

									{/* Items — tablet+ (hidden only on ultra compact mobile) */}
									<TableCell sx={{ display: { xs: isUltraCompact ? 'none' : 'table-cell' }, fontWeight: 800, color: '#475569', px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
										Items
									</TableCell>

									{/* Quote Price — tablet+ */}
									<TableCell sx={{ display: { xs: isUltraCompact ? 'none' : 'table-cell' }, fontWeight: 800, color: '#475569', px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
										Quote Price
									</TableCell>

									{/* Created By — tablet+ */}
									<TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, fontWeight: 800, color: '#475569' }}>
										Created By
									</TableCell>

									{/* Action — desktop only */}
									<TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 800, color: '#475569' }}>
										Action
									</TableCell>

									{/* Expand toggle — mobile & tablet (hidden on desktop) */}
									<TableCell sx={{ display: { xs: 'table-cell', lg: 'none' }, px: { xs: 0, md: 2 } }} />
								</TableRow>
							</TableHead>
							<TableBody>
								{paginatedRequests.map((request, index) => {
									const isExpanded = expandedPrId === request.id;
									const prId = request.id || request.referenceNumber;
									const prNum = request.prNumber || `PR-${String(prId).padStart(4, '0')}`;
									const isCreator = user?.id === (request.requesterId || request.requestedBy);
									const isCEO = user?.role?.toUpperCase() === 'CEO';

									const isUserTurnToApprove = (() => {
										if (!request.approvals || !user) return false;
										const isCEO = user?.role?.toUpperCase() === 'CEO';
										const myApproval = request.approvals.find(a => Number(a.approverId) === Number(user.id) && a.status === 'PENDING');
										if (isCEO) {
											const st = (request.status || '').toUpperCase();
											if (st === 'SUBMITTED' || st === 'DRAFT') return true;
											if (!myApproval) return false;
											const currentLevel = myApproval.approvalLevel;
											const previousPending = request.approvals.some(a => a.approvalLevel < currentLevel && a.status === 'PENDING');
											return !previousPending;
										}
										if (!myApproval) return false;
										const currentLevel = myApproval.approvalLevel;
										if (currentLevel === 5 && user.role?.toUpperCase() !== 'CEO') return false;
										const previousPending = request.approvals.some(a => a.approvalLevel < currentLevel && a.status === 'PENDING');
										return !previousPending;
									})();

									const workflowInfo = (() => {
										const approvals = request.approvals || [];
										const requesterName = resolveUserName(request.requester || request.requestedBy || 'Unknown');
										const sortedApprovals = [...approvals].sort((a, b) => {
											const levelDiff = (a.approvalLevel || 0) - (b.approvalLevel || 0);
											if (levelDiff !== 0) return levelDiff;
											const dateA = new Date(a.createdAt || a.decidedAt || 0).getTime();
											const dateB = new Date(b.createdAt || b.decidedAt || 0).getTime();
											if (dateA !== dateB) return dateA - dateB;
											return (a.id || 0) - (b.id || 0);
										});
										const steps = [
											`PR Created (${requesterName})`,
											...sortedApprovals.map((approval) => {
												const approverName = resolveUserName(approval.approver || approval.approverId);
												const levelName = getApprovalLevelName(approval.approvalLevel, approval.approver);
												const status = (approval.status || 'PENDING').toUpperCase();
												return `${levelName} - ${approverName} (${status})`;
											}),
										];
										let active = 0;
										if (sortedApprovals.length > 0) {
											const firstPendingIndex = sortedApprovals.findIndex((a) => (a.status || '').toUpperCase() === 'PENDING');
											const firstRejectedIndex = sortedApprovals.findIndex((a) => (a.status || '').toUpperCase() === 'REJECTED');
											if (firstPendingIndex >= 0) active = firstPendingIndex + 1;
											else if (firstRejectedIndex >= 0) active = firstRejectedIndex + 1;
											else active = steps.length - 1;
										}
										return { steps, active, sortedApprovals };
									})();

									const quotePrice = (() => {
										const displayPrice = parseFloat(
											request.finalApprovedAmount || request.ceoNegotiatedAmount ||
											request.accountsNegotiatedAmount || request.approverNegotiatedAmount ||
											request.managerNegotiatedAmount || request.quotePrice || 0
										);
										return displayPrice > 0 ? '₹' + displayPrice.toFixed(2) : '-';
									})();

									return (
										<React.Fragment key={prId}>
											<TableRow hover sx={{ '& > *': { borderBottom: 'unset !important' } }}>

												{/* S.No — always */}
												<TableCell sx={{ width: { xs: '30px', md: 'auto' }, fontWeight: 600, px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
													{(page - 1) * itemsPerPage + index + 1}
												</TableCell>

												{/* PR.No & Dept — always */}
												<TableCell sx={{ px: { xs: 1, md: 2 } }}>
													<Box>
														<Typography variant="body2" sx={{ fontWeight: 800, color: '#1e293b', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{prNum}</Typography>
														<Typography variant="caption" sx={{ color: '#64748b', fontSize: { xs: '0.65rem', md: '0.75rem' } }}>{request.department || 'N/A'}</Typography>
													</Box>
												</TableCell>

												{/* Requested Date — desktop only */}
												<TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 500, color: '#475569' }}>
													{formatDate(request.createdAt || request.created_at)}
												</TableCell>

												{/* Status — always */}
												<TableCell sx={{ px: { xs: isIphoneCompact ? 0.5 : 1, md: 2 } }}>
													<Box sx={{
														display: 'inline-block', bgcolor: '#f1f5f9', color: '#475569',
														px: { xs: isIphoneCompact ? 0.5 : 1, md: 1.5 }, py: 0.5, borderRadius: '12px',
														fontSize: { xs: isIphoneCompact ? '0.55rem' : '0.6rem', md: '0.7rem' }, fontWeight: 700,
														textTransform: 'uppercase', border: '1px solid #e2e8f0', whiteSpace: isIphoneCompact ? 'normal' : 'nowrap',
														wordBreak: isIphoneCompact ? 'normal' : 'normal',
														maxWidth: isIphoneCompact ? '60px' : 'none',
														lineHeight: isIphoneCompact ? 1.2 : 'normal'
													}}>
														{formatStatusLabel(request.status)}
													</Box>
												</TableCell>

												{/* Items — hidden only on ultraCompact mobile */}
												<TableCell align="center" sx={{ display: { xs: isUltraCompact ? 'none' : 'table-cell' }, fontWeight: 700, color: '#2563eb', px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
													{Array.isArray(request.items) ? request.items.length : 0}
												</TableCell>

												{/* Quote Price — hidden only on ultraCompact mobile */}
												<TableCell sx={{ display: { xs: isUltraCompact ? 'none' : 'table-cell' }, fontWeight: 700, color: '#10b981', px: { xs: 1, md: 2 }, fontSize: { xs: '0.75rem', md: '0.875rem' }, whiteSpace: 'nowrap' }}>
													{quotePrice}
												</TableCell>

												{/* Created By — tablet+ */}
												<TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
													<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
														<Avatar sx={{ width: 24, height: 24, fontSize: '0.65rem', bgcolor: '#1e293b' }}>
															{getInitials(resolveUserName(request.requester || request.requestedBy || 'Unknown'))}
														</Avatar>
														<Typography variant="body2" sx={{ fontWeight: 600, color: '#334155' }}>
															{resolveUserName(request.requester || request.requestedBy || 'Unknown')}
														</Typography>
													</Box>
												</TableCell>

												{/* Action — desktop only */}
												<TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
													<Stack direction="row" spacing={0.5} justifyContent="center" alignItems="center">
														<Tooltip title="View Details">
															<IconButton size="small" color="primary" onClick={() => handleViewDetails(request)}>
																<VisibilityIcon size={18} />
															</IconButton>
														</Tooltip>
														{isCreator && !['REJECTED', 'QUOTE_APPROVED'].includes((request.status || '').toUpperCase()) && (
															<Tooltip title="Update/Edit">
																<IconButton size="small" color="info" onClick={() => handleOpenEditDialog(request)}>
																	<EditIcon size={18} />
																</IconButton>
															</Tooltip>
														)}
														{isCEO && (
															<Tooltip title="Delete">
																<IconButton size="small" color="error" onClick={() => handleOpenDeleteDialog(request)}>
																	<DeleteIcon size={18} />
																</IconButton>
															</Tooltip>
														)}
														{(() => {
															const st = (request.status || '').toUpperCase();
															const userRole = (user?.role || '').toUpperCase();
															const isCEOFlag = userRole === 'CEO';
															if (userRole === 'ADMIN' && !isCEOFlag && (st === 'SUBMITTED' || st === 'DRAFT')) return false;
															if (st === 'SUBMITTED' && (isUserTurnToApprove || isCEOFlag)) return true;
															if (st === 'QUOTE_SUBMITTED' && isUserTurnToApprove) return true;
															return false;
														})() && (
																<Tooltip title={request.status === 'QUOTE_SUBMITTED' ? "Approve Quote Selection" : "Approve PR Stage"}>
																	<IconButton size="small" sx={{ color: '#10b981' }}
																		onClick={() => {
																			if (request.status === 'QUOTE_SUBMITTED') handleOpenQuoteDialog(request, 'approve');
																			else { setSelectedApprovalRequest(request); setIsApprovalActionOpen(true); }
																		}}>
																		<ApproveIcon size={18} />
																	</IconButton>
																</Tooltip>
															)}
														{user?.role?.toUpperCase() === 'ADMIN' && (request.status || '').toUpperCase() === 'QUOTE_PENDING' && (
															<Tooltip title="Upload Quote">
																<IconButton size="small" sx={{ color: '#6366f1' }} onClick={() => handleOpenQuoteDialog(request)}>
																	<CloudUploadIcon size={18} />
																</IconButton>
															</Tooltip>
														)}
														{user?.role?.toUpperCase() === 'ADMIN' && request.quoteDocument && (
															<Tooltip title="Update/Edit Quotes">
																<IconButton size="small" sx={{ color: '#0ea5e9' }} onClick={() => handleOpenUpdateQuoteDialog(request)}>
																	<QuoteEditIcon size={18} />
																</IconButton>
															</Tooltip>
														)}
														<Tooltip title="Show Progress">
															<IconButton size="small" onClick={() => setExpandedPrId(isExpanded ? null : request.id)} sx={{ ml: 1 }}>
																{isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
															</IconButton>
														</Tooltip>
													</Stack>
												</TableCell>

												{/* Expand toggle — mobile & tablet */}
												<TableCell align="center" sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 1 }}>
													<IconButton size="small" onClick={() => setExpandedPrId(isExpanded ? null : request.id)}>
														{isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
													</IconButton>
												</TableCell>

											</TableRow>

											{/* Expanded row */}
											<TableRow>
												<TableCell style={{ paddingBottom: 0, paddingTop: 0, maxWidth: 0 }} colSpan={10}>
													<Collapse in={isExpanded} timeout="auto" unmountOnExit>

														{/* Mobile & Tablet actions panel — hidden on desktop */}
														<Box sx={{ display: { xs: 'block', lg: 'none' }, p: 2, bgcolor: '#f1f5f9', borderRadius: '8px', mt: 1, mb: 1, border: '1px solid #e2e8f0' }}>
															<Grid container spacing={2}>

																{/* Requested Date — shown in expand for mobile & tablet */}
																<Grid item xs={6} sm={4}>
																	<Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Requested Date</Typography>
																	<Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{formatDate(request.createdAt || request.created_at)}</Typography>
																</Grid>

																{/* Created By — shown in expand for mobile only (tablet shows in main row) */}
																<Grid item xs={6} sm={4} sx={{ display: { sm: 'none' } }}>
																	<Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Created By</Typography>
																	<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
																		<Avatar sx={{ width: 22, height: 22, fontSize: '0.6rem', bgcolor: '#1e293b' }}>
																			{getInitials(resolveUserName(request.requester || request.requestedBy || 'Unknown'))}
																		</Avatar>
																		<Typography variant="body2" sx={{ fontWeight: 600, color: '#334155', fontSize: '12px' }}>
																			{resolveUserName(request.requester || request.requestedBy || 'Unknown')}
																		</Typography>
																	</Box>
																</Grid>

																{/* Items + Quote Price — only on ultraCompact */}
																{isUltraCompact && (
																	<>
																		<Grid item xs={6}>
																			<Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Items</Typography>
																			<Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#2563eb' }}>{Array.isArray(request.items) ? request.items.length : 0}</Typography>
																		</Grid>
																		<Grid item xs={6}>
																			<Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Quote Price</Typography>
																			<Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#10b981', whiteSpace: 'nowrap' }}>{quotePrice}</Typography>
																		</Grid>
																	</>
																)}

																{/* Actions */}
																<Grid item xs={12}>
																	<Typography sx={{ fontSize: '11px', color: '#64748b', mb: 1, fontWeight: 600, textTransform: 'uppercase' }}>Actions</Typography>
																	<Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
																		<Button size="small" variant="outlined" color="primary" onClick={() => handleViewDetails(request)} startIcon={<VisibilityIcon fontSize="small" />} sx={{ borderRadius: '6px', textTransform: 'none' }}>View</Button>
																		{isCreator && !['REJECTED', 'QUOTE_APPROVED'].includes((request.status || '').toUpperCase()) && (
																			<Button size="small" variant="outlined" color="info" onClick={() => handleOpenEditDialog(request)} startIcon={<EditIcon fontSize="small" />} sx={{ borderRadius: '6px', textTransform: 'none' }}>Edit</Button>
																		)}
																		{isCEO && (
																			<Button size="small" variant="outlined" color="error" onClick={() => handleOpenDeleteDialog(request)} startIcon={<DeleteIcon fontSize="small" />} sx={{ borderRadius: '6px', textTransform: 'none' }}>Delete</Button>
																		)}
																		{(() => {
																			const st = (request.status || '').toUpperCase();
																			const userRole = (user?.role || '').toUpperCase();
																			const isCEOFlag = userRole === 'CEO';
																			if (userRole === 'ADMIN' && !isCEOFlag && (st === 'SUBMITTED' || st === 'DRAFT')) return false;
																			if (st === 'SUBMITTED' && (isUserTurnToApprove || isCEOFlag)) return true;
																			if (st === 'QUOTE_SUBMITTED' && isUserTurnToApprove) return true;
																			return false;
																		})() && (
																				<Button size="small" variant="contained" color="success"
																					onClick={() => {
																						if (request.status === 'QUOTE_SUBMITTED') handleOpenQuoteDialog(request, 'approve');
																						else { setSelectedApprovalRequest(request); setIsApprovalActionOpen(true); }
																					}}
																					startIcon={<ApproveIcon fontSize="small" />}
																					sx={{ borderRadius: '6px', textTransform: 'none', bgcolor: '#10b981' }}>
																					{request.status === 'QUOTE_SUBMITTED' ? 'Approve Quote' : 'Approve PR'}
																				</Button>
																			)}
																		{user?.role?.toUpperCase() === 'ADMIN' && (request.status || '').toUpperCase() === 'QUOTE_PENDING' && (
																			<Button size="small" variant="outlined" sx={{ color: '#6366f1', borderColor: '#6366f1', borderRadius: '6px', textTransform: 'none' }} onClick={() => handleOpenQuoteDialog(request)} startIcon={<CloudUploadIcon fontSize="small" />}>Upload Quote</Button>
																		)}
																		{user?.role?.toUpperCase() === 'ADMIN' && request.quoteDocument && (
																			<Button size="small" variant="outlined" sx={{ color: '#0ea5e9', borderColor: '#0ea5e9', borderRadius: '6px', textTransform: 'none' }} onClick={() => handleOpenUpdateQuoteDialog(request)} startIcon={<QuoteEditIcon fontSize="small" />}>Edit Quotes</Button>
																		)}
																	</Stack>
																</Grid>
															</Grid>
														</Box>

														{/* Workflow stepper — always shown when expanded */}
														<Box sx={{ py: 3, px: { xs: 2, sm: 5 }, bgcolor: '#f8fafc', borderRadius: '8px', my: 1, border: '1px dashed #cbd5e1' }}>
															<Typography variant="subtitle2" sx={{ mb: 3, fontWeight: 800, color: '#1e40af', textTransform: 'uppercase', letterSpacing: '1px' }}>
																Workflow Progress for {prNum}
															</Typography>
															<Box sx={{ width: '100%', display: 'block', overflowX: 'auto', pb: 1, position: 'relative' }}>
																<Box sx={{ minWidth: (isMobile || isTablet) ? '800px' : 'auto' }}>
																	<Stepper activeStep={workflowInfo.active} alternativeLabel
																		sx={{ '& .MuiStepLabel-label': { fontWeight: 700, fontSize: '0.65rem' } }}>
																		{workflowInfo.steps.map((label, idx) => (
																			<Step key={idx} completed={workflowInfo.active > idx}>
																				<StepLabel>{label}</StepLabel>
																			</Step>
																		))}
																	</Stepper>
																</Box>
															</Box>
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
						p: { xs: isUltraCompact ? 1 : 2, md: 2 },
						display: 'flex',
						flexWrap: 'wrap',
						justifyContent: { xs: isUltraCompact ? 'center' : 'space-between', sm: 'space-between' },
						alignItems: 'center',
						gap: isUltraCompact ? 1 : 0,
						bgcolor: 'white',
						border: '1px solid #e2e8f0',
						borderTop: 'none',
						borderRadius: '0 0 12px 12px'
					}}>
						<Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
							<Typography variant="body2" color="textSecondary" sx={{ whiteSpace: 'nowrap', fontSize: { xs: isUltraCompact ? '0.7rem' : '0.875rem', md: '0.875rem' } }}>Rows per page:</Typography>
							<Select
								value={itemsPerPage}
								onChange={(e) => { setItemsPerPage(e.target.value); setPage(1); }}
								variant="outlined"
								size="small"
								sx={{ borderRadius: '8px', minWidth: '60px', height: isUltraCompact ? '28px' : undefined }}
							>
								{[5, 10, 50, 100].map(val => <MenuItem key={val} value={val}>{val}</MenuItem>)}
							</Select>
						</Box>
						<Pagination
							count={Math.ceil(sortedFilteredRequests.length / itemsPerPage)}
							page={page}
							onChange={(e, v) => setPage(v)}
							color="primary"
							shape="rounded"
							siblingCount={isUltraCompact ? 0 : 1}
							sx={{
								'& .MuiPaginationItem-root': {
									fontWeight: 600,
									minWidth: isUltraCompact ? '26px' : '32px',
									height: isUltraCompact ? '26px' : '32px',
									fontSize: isUltraCompact ? '0.7rem' : '0.875rem',
								}
							}}
						/>
					</Box>
				</>

			)}

			<Dialog
				open={dialogOpen}
				onClose={handleCloseDialog}
				maxWidth='md'
				fullWidth
				PaperProps={{
					className: 'mesh-surface',
					sx: { backgroundColor: 'transparent', borderRadius: '16px' }
				}}
			>
				<DialogTitle sx={{ m: 0, p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#1a335e', fontWeight: 700 }}>
					New Purchase Request
					<IconButton
						aria-label="close"
						onClick={() => setDialogOpen(false)}
						sx={{
							color: (theme) => theme.palette.grey[500],
						}}
					>
						<CloseIcon />
					</IconButton>
				</DialogTitle>
				<DialogContent dividers>
					<Paper
						variant="outlined"
						sx={{
							mb: 3,
							borderRadius: '16px',
							overflow: 'hidden',
							display: 'flex',
							flexDirection: { xs: 'column', md: 'row' },
							border: 'none',
							boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
						}}
					>
						{/* Left Side: Voice Assistant (Blue) */}
						<Box
							sx={{
								flex: { md: 1.2 },
								bgcolor: '#164194',
								p: 3,
								color: 'white',
								display: 'flex',
								flexDirection: 'column',
								gap: 2
							}}
						>
							<Box>
								<Typography variant="caption" sx={{ opacity: 0.8, letterSpacing: 1.2, fontWeight: 700, color: '#93c5fd' }}>
									VOICE ASSISTANT
								</Typography>
								<Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5 }}>
									{isListening ? 'Listening...' : voiceStatus === 'applied' ? 'Success!' : 'Start Speaking'}
								</Typography>
								<Typography variant="body2" sx={{ mt: 1, opacity: 0.9, lineHeight: 1.4, maxWidth: '90%' }}>
									{isListening
										? 'Speak clearly into your microphone now...'
										: 'Click Start Listening, then speak your request clearly into the microphone.'}
								</Typography>
							</Box>

							{/* Waveform Visualization */}
							<Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.5, height: 40, my: 1 }}>
								{[8, 15, 25, 35, 12, 28, 40, 20, 15, 10, 22, 30, 25, 15, 8].map((h, i) => (
									<Box
										key={i}
										sx={{
											width: 4,
											height: isListening ? `${Math.random() * 80 + 20}%` : `${h}%`,
											bgcolor: '#60a5fa',
											borderRadius: '2px',
											transition: 'height 0.2s ease'
										}}
									/>
								))}
							</Box>

							<Stack direction='row' spacing={2}>
								<Button
									startIcon={<MicIcon sx={{ fontSize: '1.2rem !important' }} />}
									variant='contained'
									onClick={handleStartListening}
									disabled={isListening || voiceStatus === 'unsupported'}
									sx={{
										bgcolor: 'white',
										color: '#164194',
										'&:hover': { bgcolor: '#f0f9ff' },
										textTransform: 'none',
										fontWeight: 600,
										borderRadius: '8px',
										px: 3,
										'&.Mui-disabled': { bgcolor: 'rgba(255,255,255,0.3)', color: 'rgba(255,255,255,0.7)' }
									}}
								>
									Start Listening
								</Button>
								<Button
									startIcon={<StopIcon sx={{ fontSize: '1.2rem !important' }} />}
									variant='outlined'
									onClick={handleStopListening}
									disabled={!isListening}
									sx={{
										borderColor: 'rgba(255,255,255,0.4)',
										color: 'white',
										'&:hover': { borderColor: 'white', bgcolor: 'rgba(255,255,255,0.1)' },
										textTransform: 'none',
										fontWeight: 600,
										borderRadius: '8px',
										px: 3,
										'&.Mui-disabled': { borderColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.3)' }
									}}
								>
									Stop
								</Button>
							</Stack>
						</Box>

						{/* Right Side: Voice Notes (Dark) */}
						<Box
							sx={{
								flex: 1,
								bgcolor: '#2d2d2d',
								p: 3,
								color: 'white',
								display: 'flex',
								flexDirection: 'column',
								gap: 2
							}}
						>
							<Box>
								<Typography variant="h6" sx={{ fontWeight: 600 }}>Voice Notes</Typography>
								<Typography variant="caption" sx={{ color: 'grey.400' }}>
									Record up to 5 voice notes for this request
								</Typography>
							</Box>

							<Box sx={{ mt: 1 }}>
								{/* Progress Bar styled line */}
								<Box sx={{ height: 4, bgcolor: 'rgba(255,255,255,0.1)', borderRadius: 2, position: 'relative', mb: 2 }}>
									<Box sx={{
										height: '100%',
										width: `${(voiceNotes.length / 5) * 100}%`,
										bgcolor: '#0ea5e9',
										borderRadius: 2,
										transition: 'width 0.3s ease'
									}} />
								</Box>

								<Box sx={{ mb: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
									<Typography variant="caption" sx={{ color: 'grey.300', fontWeight: 500 }}>
										{voiceNotes.length} captured
									</Typography>
									<Typography variant="caption" sx={{ color: 'grey.500' }}>
										5 max
									</Typography>
								</Box>

								<Box sx={{ display: 'flex', gap: 1.5, mb: 3 }}>
									{[1, 2, 3, 4, 5].map((num) => (
										<Box
											key={num}
											sx={{
												width: 32,
												height: 32,
												borderRadius: '50%',
												display: 'flex',
												alignItems: 'center',
												justifyContent: 'center',
												bgcolor: num <= voiceNotes.length ? '#0ea5e9' : 'rgba(255,255,255,0.05)',
												color: num <= voiceNotes.length ? 'white' : 'grey.600',
												fontSize: '0.75rem',
												fontWeight: 700,
												border: num <= voiceNotes.length ? 'none' : '1px solid rgba(255,255,255,0.1)',
												transition: 'all 0.2s ease'
											}}
										>
											{num}
										</Box>
									))}
								</Box>
							</Box>

							<Button
								fullWidth
								startIcon={isRecordingNote ? <StopIcon /> : <MicIcon />}
								variant='outlined'
								size="large"
								onClick={isRecordingNote ? stopVoiceNoteRecording : startVoiceNoteRecording}
								disabled={!isRecordingNote && voiceNotes.length >= MAX_VOICE_NOTES_PER_REQUEST}
								sx={{
									borderColor: 'rgba(255,255,255,0.2)',
									color: 'white',
									borderRadius: '12px',
									py: 1.5,
									textTransform: 'none',
									fontWeight: 600,
									'&:hover': { borderColor: 'white', bgcolor: 'rgba(255,255,255,0.05)' },
									'&.Mui-disabled': { borderColor: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.2)' }
								}}
							>
								{isRecordingNote ? `Stop (${formatDuration(recordingDurationMs)})` : 'Record Voice Note'}
							</Button>
						</Box>
					</Paper>

					{voiceTranscript ? (
						<Paper variant='outlined' sx={{ p: 2, mb: 3, backgroundColor: 'grey.50', borderRadius: '12px' }}>
							<Typography variant='caption' color='textSecondary' display='block' gutterBottom>
								Voice Transcript
							</Typography>
							<Typography variant='body2' sx={{ whiteSpace: 'pre-line', mb: 1 }}>
								{voiceTranscript}
							</Typography>
							{voiceStatus === 'applied' && (
								<Alert severity="success" sx={{ mt: 1, borderRadius: '8px' }}>
									✅ Voice command applied to form! Check the fields above.
								</Alert>
							)}
							{voiceStatus === 'error' && (
								<Alert severity="info" sx={{ mt: 1, borderRadius: '8px' }}>
									💡 Try saying: "Department IT priority high need 10 laptops because for new employees"
								</Alert>
							)}
						</Paper>
					) : null}

					{recordingError ? (
						<Alert severity='warning' sx={{ mb: 3, borderRadius: '8px' }}>
							{recordingError}
						</Alert>
					) : null}

					{noteTranscript ? (
						<Paper variant='outlined' sx={{ p: 2, mb: 3, borderRadius: '12px' }}>
							<Typography variant='caption' color='textSecondary' display='block' gutterBottom>
								Live Transcript
							</Typography>
							<Typography variant='body2' sx={{ whiteSpace: 'pre-line' }}>
								{noteTranscript}
							</Typography>
						</Paper>
					) : null}

					{voiceNotes.length ? (
						<Stack spacing={2} sx={{ mb: 3 }}>
							{voiceNotes.map((note, index) => (
								<Paper variant='outlined' sx={{ p: 2, borderRadius: '12px' }} key={note.id}>
									<Stack direction='row' justifyContent='space-between' alignItems='center' sx={{ mb: 1 }}>
										<Typography variant='subtitle2'>
											Voice Note {index + 1}
											{note.audioDuration ? ` • ${formatDuration(note.audioDuration)}` : ''}
										</Typography>
										<Tooltip title='Remove voice note'>
											<IconButton size='small' onClick={() => handleRemoveVoiceNote(note.id)}>
												<DeleteIcon fontSize='small' />
											</IconButton>
										</Tooltip>
									</Stack>
									<audio controls src={note.previewUrl} style={{ width: '100%' }} />
									<TextField
										label='Transcript (optional)'
										value={note.transcript || ''}
										onChange={(event) => handleVoiceNoteTranscriptChange(note.id, event.target.value)}
										fullWidth
										multiline
										minRows={2}
										sx={{ mt: 2 }}
									/>
								</Paper>
							))}
						</Stack>
					) : null}

					{formError && (
						<Alert severity="error" sx={{ mb: 2, borderRadius: '8px' }}>
							{formError}
						</Alert>
					)}

					<Grid container spacing={2}>
						<Grid item xs={12} md={6}>
							<Box sx={{ position: 'relative' }} className="custom-dropdown">
								<Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
									Department *
								</Typography>
								<button
									type="button"
									onClick={() => setOpenDropdown(openDropdown === 'department' ? null : 'department')}
									className={dropdownTriggerStyle}
								>
									<span>{formData.department || 'Select department'}</span>
									<svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'department' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
									</svg>
								</button>
								{openDropdown === 'department' && (
									<div className={dropdownPanelStyle}>
										<div className="max-h-[250px] overflow-y-auto">
											<button
												type="button"
												className={dropdownItemStyle}
												onClick={() => {
													setFormData((prev) => ({ ...prev, department: '' }));
													setOpenDropdown(null);
												}}
											>
												Select department
											</button>
											{departmentOptions.map((department) => (
												<button
													key={department}
													type="button"
													className={dropdownItemStyle}
													onClick={() => {
														setFormData((prev) => ({ ...prev, department }));
														setOpenDropdown(null);
													}}
												>
													{department}
												</button>
											))}
										</div>
									</div>
								)}
							</Box>
						</Grid>

						<Grid item xs={12} md={6}>
							<Box sx={{ position: 'relative' }} className="custom-dropdown">
								<Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
									Priority *
								</Typography>
								<button
									type="button"
									onClick={() => setOpenDropdown(openDropdown === 'priority' ? null : 'priority')}
									className={dropdownTriggerStyle}
								>
									<span>{formData.priority || 'Select priority'}</span>
									<svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'priority' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
									</svg>
								</button>
								{openDropdown === 'priority' && (
									<div className={dropdownPanelStyle}>
										<div className="max-h-[250px] overflow-y-auto py-1">
											{priorityOptions.map((priority) => (
												<button
													key={priority}
													type="button"
													className={dropdownItemStyle}
													onClick={() => {
														setFormData((prev) => ({ ...prev, priority }));
														setOpenDropdown(null);
													}}
												>
													{priority}
												</button>
											))}
										</div>
									</div>
								)}
							</Box>
						</Grid>

						<Grid item xs={12}>
							<Box sx={{ position: 'relative' }} className="custom-dropdown">
								<Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
									Send for approval
								</Typography>
								<button
									type="button"
									onClick={() => setOpenDropdown(openDropdown === 'approvers' ? null : 'approvers')}
									className={dropdownTriggerStyle}
								>
									<span className="truncate">
										{formData.approverIds.length > 0
											? formData.approverIds.map((id) => {
												const approver = approvers.find((candidate) => candidate.id === id);
												return resolveUserName(approver || id);
											}).join(', ')
											: 'Select approvers'}
									</span>
									<svg className={`w-4 h-4 text-gray-400 min-w-4 transition-transform ${openDropdown === 'approvers' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
									</svg>
								</button>
								{openDropdown === 'approvers' && (
									<div className={dropdownPanelStyle}>
										<div className="max-h-[250px] overflow-y-auto py-1">
											{approvers.length === 0 ? (
												<div className="px-4 py-3 text-sm text-gray-500">No approvers available</div>
											) : null}
											{approvers.map((approver) => {
												const isChecked = formData.approverIds.includes(approver.id);
												return (
													<button
														key={approver.id}
														type="button"
														className="w-full text-left px-4 py-2 hover:bg-gray-50 flex items-start gap-3 border-b border-gray-100 last:border-0"
														onClick={() => {
															setFormData((prev) => ({
																...prev,
																approverIds: isChecked
																	? prev.approverIds.filter(id => id !== approver.id)
																	: [...prev.approverIds, approver.id]
															}));
														}}
													>
														<Checkbox checked={isChecked} size="small" sx={{ p: 0, mt: 0.5 }} />
														<div>
															<Typography variant="body2" fontWeight={500}>{resolveUserName(approver)}</Typography>
															<Typography variant="caption" color="textSecondary">
																{approver.role === 'ADMIN' ? 'Executive approval' : approver.department || 'General approval'}
															</Typography>
														</div>
													</button>
												);
											})}
										</div>
									</div>
								)}
							</Box>
						</Grid>
						<Grid item xs={12} md={6}>
							<TextField
								fullWidth
								label='Required Date'
								type='date'
								value={formData.requiredDate}
								onChange={(event) =>
									setFormData((prev) => ({ ...prev, requiredDate: event.target.value }))
								}
								InputLabelProps={{
									shrink: true,
								}}
								inputProps={{
									min: new Date().toISOString().split('T')[0]
								}}
							/>
						</Grid>
						<Grid item xs={12}>
							<TextField
								fullWidth
								label='Business Justification'
								value={formData.justification}
								onChange={(event) =>
									setFormData((prev) => ({ ...prev, justification: event.target.value }))
								}
								multiline
								minRows={3}
							/>
						</Grid>

						{formData.items.map((item, index) => {
							return (
								<React.Fragment key={`item-${index}`}>
									<Grid item xs={12}>
										<Typography variant="subtitle2" color="primary" sx={{ mt: index > 0 ? 2 : 0, mb: 1 }}>
											Item #{index + 1}
										</Typography>
									</Grid>
									<Grid item xs={12} md={8}>
										<TextField
											fullWidth
											size="small"
											placeholder='Item Name *'
											value={item.itemName}
											onChange={(event) => handleItemChange(index, 'itemName', event.target.value)}
											required
										/>
									</Grid>
									<Grid item xs={12} md={3.5}>
										<TextField
											fullWidth
											size="small"
											placeholder='Quantity'
											type='number'
											value={item.quantity}
											onChange={(event) => handleItemChange(index, 'quantity', event.target.value)}
											inputProps={{ min: 0 }}
											error={Boolean(item.unit && Number.isFinite(Number(item.unit)) && Number(item.quantity) > Number(item.unit))}
											helperText={item.unit && Number.isFinite(Number(item.unit)) && Number(item.quantity) > Number(item.unit) ? `This product have only ${item.unit} product` : ''}
										/>
									</Grid>
									<Grid item xs={12} md={0.5} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
										<IconButton
											aria-label='Remove line item'
											onClick={() => handleRemoveItem(index)}
											disabled={formData.items.length === 1}
											color="error"
											size="small"
										>
											<DeleteIcon fontSize='small' />
										</IconButton>
									</Grid>

									<Grid item xs={12}>
										<Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
											Purchase Image (Optional)
										</Typography>
										<Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
											<Box>
												<input
													type="file"
													accept="image/*"
													id={`item-image-${index}`}
													style={{ display: 'none' }}
													onChange={(e) => {
														const file = e.target.files[0];
														if (file) {
															handleItemChange(index, 'purchaseImage', file);
															const reader = new FileReader();
															reader.onloadend = () => {
																handleItemChange(index, 'imagePreview', reader.result);
															};
															reader.readAsDataURL(file);
														}
													}}
												/>
												<label htmlFor={`item-image-${index}`}>
													<Button
														variant="outlined"
														component="span"
														startIcon={<AddIcon />}
														sx={{ height: '40px', borderRadius: '8px', textTransform: 'none', px: 2, color: 'primary.main', borderColor: 'primary.main', whiteSpace: 'nowrap' }}
													>
														Upload Image
													</Button>
												</label>
											</Box>
											<Box sx={{ flexGrow: 1 }}>
												<TextField
													fullWidth
													size="small"
													placeholder='Image URL'
													value={item.imgUrl}
													onChange={(event) => handleItemChange(index, 'imgUrl', event.target.value)}
													sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
												/>
											</Box>
										</Box>
										<Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
											{item.imagePreview && (
												<Box sx={{ mt: 1, position: 'relative', display: 'inline-block' }}>
													<img
														src={item.imagePreview}
														alt="Preview"
														style={{ maxWidth: '100px', maxHeight: '100px', borderRadius: '8px', border: '1px solid #eee' }}
													/>
													<IconButton
														size="small"
														color="error"
														sx={{ position: 'absolute', top: -10, right: -10, bgcolor: 'background.paper', boxShadow: 1, '&:hover': { bgcolor: 'error.light', color: 'white' } }}
														onClick={() => {
															handleItemChange(index, 'purchaseImage', null);
															handleItemChange(index, 'imagePreview', null);
														}}
													>
														<DeleteIcon fontSize="small" />
													</IconButton>
												</Box>
											)}

											{item.imgUrl && (
												<Box sx={{ mt: 1, position: 'relative', display: 'inline-block' }}>
													<img
														src={item.imgUrl}
														alt="URL Preview"
														style={{ maxWidth: '100px', maxHeight: '100px', borderRadius: '8px', border: '1px solid #eee', objectFit: 'contain' }}
														onError={(e) => { e.target.style.display = 'none'; }}
													/>
													<IconButton
														size="small"
														color="error"
														sx={{ position: 'absolute', top: -10, right: -10, bgcolor: 'background.paper', boxShadow: 1, '&:hover': { bgcolor: 'error.light', color: 'white' } }}
														onClick={() => {
															handleItemChange(index, 'imgUrl', '');
														}}
													>
														<DeleteIcon fontSize="small" />
													</IconButton>
												</Box>
											)}
										</Box>
									</Grid>

									<Grid item xs={12}>
										<Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>Specification</Typography>
										<TextField
											fullWidth
											size="small"
											placeholder="Enter specification details"
											value={item.specification}
											onChange={(event) => handleItemChange(index, 'specification', event.target.value)}
											multiline
											minRows={2}
											sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
										/>
									</Grid>

								</React.Fragment>
							);
						})}

						<Grid item xs={12}>
							<Button startIcon={<AddIcon />} onClick={handleAddItem}>
								Add Line Item
							</Button>
						</Grid>
					</Grid>
				</DialogContent>
				<DialogActions sx={{ px: 4, py: 2.5, bgcolor: '#f8fafc', borderTop: '1px solid', borderColor: 'divider', gap: 2 }}>
					<Button
						onClick={handleCloseDialog}
						sx={{
							textTransform: 'none',
							fontWeight: 600,
							color: '#164194',
							'&:hover': { bgcolor: 'transparent', textDecoration: 'underline' }
						}}
					>
						Cancel
					</Button>
					<Button
						onClick={handleSubmit}
						variant='contained'
						disabled={loading || isSubmitting}
						sx={{
							textTransform: 'none',
							fontWeight: 600,
							borderRadius: '30px',
							px: 4,
							py: 1.2,
							backgroundColor: '#0085db',
							boxShadow: '0 4px 12px rgba(0, 133, 219, 0.3)',
							'&:hover': { backgroundColor: '#006bbd', boxShadow: '0 6px 16px rgba(0, 133, 219, 0.4)' },
							'&.Mui-disabled': { backgroundColor: 'grey.300' }
						}}
					>
						{isSubmitting ? (isEditMode ? 'Updating...' : 'Submitting...') : (isEditMode ? 'Update Request' : 'Submit Request')}
					</Button>
				</DialogActions>
			</Dialog>

			{/* Purchase Order Details Dialog */}
			<Dialog
				open={poDetailsOpen}
				onClose={() => setPoDetailsOpen(false)}
				maxWidth='md'
				fullWidth
				PaperProps={{
					className: 'mesh-surface',
					sx: { backgroundColor: 'transparent', borderRadius: '16px' }
				}}
			>
				<DialogTitle>
					Purchase Order Details - {selectedPO?.poNumber || selectedPO?.orderNumber || `PO-${String(selectedPO?.id || '').padStart(4, '0')}`}
				</DialogTitle>
				<DialogContent dividers>
					{selectedPO && (
						<Box>
							<Grid container spacing={2}>
								<Grid item xs={12} sm={6}>
									<Typography variant='body2' color='textSecondary'>
										<strong>PO Number:</strong>
									</Typography>
									<Typography variant='body1'>
										{selectedPO.poNumber || selectedPO.orderNumber || `PO-${String(selectedPO.id || '').padStart(4, '0')}`}
									</Typography>
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant='body2' color='textSecondary'>
										<strong>Status:</strong>
									</Typography>
									<Chip
										label={formatStatusLabel(selectedPO.status, 'Draft')}
										color={getStatusColor(selectedPO.status)}
										size='small'
									/>
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant='body2' color='textSecondary'>
										<strong>Supplier:</strong>
									</Typography>
									<Typography variant='body1'>{selectedPO.supplier?.name || 'N/A'}</Typography>
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant='body2' color='textSecondary'>
										<strong>Order Date:</strong>
									</Typography>
									<Typography variant='body1'>{formatDate(selectedPO.orderDate)}</Typography>
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant='body2' color='textSecondary'>
										<strong>Expected Delivery:</strong>
									</Typography>
									<Typography variant='body1'>
										{formatDate(selectedPO.expectedDeliveryDate || selectedPO.expectedDate)}
									</Typography>
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant='body2' color='textSecondary'>
										<strong>Created By:</strong>
									</Typography>
									<Typography variant='body1'>
										{selectedPO.creator
											? `${selectedPO.creator.firstName || ''} ${selectedPO.creator.lastName || ''}`.trim()
											: 'N/A'}
									</Typography>
								</Grid>
								{selectedPO.prId && (
									<Grid item xs={12} sm={6}>
										<Typography variant='body2' color='textSecondary'>
											<strong>Related PR:</strong>
										</Typography>
										<Typography variant='body1'>PR-{String(selectedPO.prId).padStart(4, '0')}</Typography>
									</Grid>
								)}
								<Grid item xs={12} sm={6}>
									<Typography variant='body2' color='textSecondary'>
										<strong>Total Amount:</strong>
									</Typography>
									<Typography variant='h6' color='primary'>
										{formatCurrency(selectedPO.totalAmount || 0)}
									</Typography>
								</Grid>
								{selectedPO.taxAmount > 0 && (
									<Grid item xs={12} sm={6}>
										<Typography variant='body2' color='textSecondary'>
											<strong>Tax Amount:</strong>
										</Typography>
										<Typography variant='body1'>{formatCurrency(selectedPO.taxAmount || 0)}</Typography>
									</Grid>
								)}
								{selectedPO.discountAmount > 0 && (
									<Grid item xs={12} sm={6}>
										<Typography variant='body2' color='textSecondary'>
											<strong>Discount Amount:</strong>
										</Typography>
										<Typography variant='body1'>{formatCurrency(selectedPO.discountAmount || 0)}</Typography>
									</Grid>
								)}
								<Grid item xs={12} sm={6}>
									<Typography variant='body2' color='textSecondary'>
										<strong>Net Amount:</strong>
									</Typography>
									<Typography variant='h6' color='success.main'>
										{formatCurrency(selectedPO.netAmount || selectedPO.totalAmount || 0)}
									</Typography>
								</Grid>
								{selectedPO.notes && (
									<Grid item xs={12}>
										<Typography variant='body2' color='textSecondary'>
											<strong>Notes:</strong>
										</Typography>
										<Typography variant='body1'>{selectedPO.notes}</Typography>
									</Grid>
								)}
							</Grid>

							<Divider sx={{ my: 2 }} />

							<Typography variant='h6' gutterBottom>
								Items
							</Typography>
							<TableContainer component={Paper} variant='outlined'>
								<Table size='small'>
									<TableHead sx={{
										background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
										'& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
									}}>
										<TableRow>
											<TableCell>Description</TableCell>
											<TableCell align='right'>Quantity</TableCell>
											<TableCell align='right'>Unit Price</TableCell>
											<TableCell align='right'>Total</TableCell>
										</TableRow>
									</TableHead>
									<TableBody>
										{(selectedPO.items || []).length > 0 ? (
											(selectedPO.items || []).map((item, idx) => (
												<TableRow key={idx}>
													<TableCell>{item.itemDescription || item.description || 'N/A'}</TableCell>
													<TableCell align='right'>{item.quantity || 0}</TableCell>
													<TableCell align='right'>{formatCurrency(item.unitPrice || 0)}</TableCell>
													<TableCell align='right'>{formatCurrency(item.totalPrice || 0)}</TableCell>
												</TableRow>
											))
										) : (
											<TableRow>
												<TableCell colSpan={4} align='center'>
													No items found
												</TableCell>
											</TableRow>
										)}
									</TableBody>
								</Table>
							</TableContainer>
						</Box>
					)}
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setPoDetailsOpen(false)}>Close</Button>
				</DialogActions>
			</Dialog>

			<Dialog
				open={openQuoteDialog}
				onClose={() => setOpenQuoteDialog(false)}
				maxWidth="sm"
				fullWidth
				PaperProps={{
					className: 'mesh-surface',
					sx: { backgroundColor: 'transparent', borderRadius: '16px' }
				}}
			>
				<DialogTitle>
					{(() => {
						const myApproval = selectedRequestForQuote?.approvals?.find(a => a.approverId === user.id);
						if (!myApproval) return "Quote Approval";

						switch (myApproval.approvalLevel) {
							case 1: return "Quote Selection (Admin)";
							case 2: return "Selected Approver Approval";
							case 3: return "Department Manager Approval";
							case 4: return "Accounts/Finance Approval";
							case 5: return "CEO Final Approval";
							default: return "Quote Approval";
						}
					})()}
				</DialogTitle>

				<DialogContent dividers>
					{selectedRequestForQuote && (() => {

						let quotes = [];

						try {
							const data = JSON.parse(
								selectedRequestForQuote.quoteDocument || "{}"
							);
							quotes = data.quotes || [];
						} catch {
							quotes = [];
						}

						const currentApproval =
							selectedRequestForQuote.approvals?.find(
								a => a.approverId === user.id
							);

						const currentLevel = currentApproval?.approvalLevel;
						const isCEO = user?.role?.toUpperCase() === 'CEO';

						const alreadyApproved =
							currentApproval?.status === "APPROVED";

						// 🔥 Manager validation (ALL reasons required)
						const allReasonsGiven = quotes.every(q => {
							const r = approvalReasons[q.quoteNumber];
							return r && r.trim().length >= 10;
						});
						const rawReason = approvalReasons[selectedRequestForQuote.quoteNumber];

						const handleApproveFromList = async (quote) => {
							try {
								const selectedReason = approvalReasons[quote.quoteNumber];

								// Level 1 Admin doesn't necessarily need reasons for ALL, just a selection.
								// But intermediate managers (L2-L4) and CEO (L5) should provide a reason.
								if (currentLevel > 1 || isCEO) {
									if (!selectedReason || selectedReason.trim().length < 10) {
										dispatch(setError("Please enter minimum 10 characters reason for selected quote."));
										return;
									}
								}

								await dispatch(
									approveQuote({
										prId: selectedRequestForQuote.id,
										quoteNumber: quote.quoteNumber,
										reason: currentLevel === 1 ? approvalReasons : (selectedReason || "Admin Selected")
									})
								).unwrap();

								dispatch(setSuccess("Quote approved successfully"));
								setOpenQuoteDialog(false);
								setSelectedQuote(null);
								setApprovalReasons({});
								// Since I don't have a direct refreshRequest, I'll use fetchPurchaseRequests
								dispatch(fetchPurchaseRequests());
							} catch (err) {
								console.error(err);
								dispatch(setError("Error approving quote: " + (err.message || "Unknown error")));
							}
						};

						return (
							<>

								{/* =========================== */}
								{/* QUOTE LIST VIEW */}
								{/* =========================== */}

								{!selectedQuote && (
									<>
										<Typography variant="body2" gutterBottom>
											{currentLevel === 1
												? "Enter reason for ALL quotes and select one to approve:"
												: "Select a quote and give reason:"}
										</Typography>

										<List>
											{quotes.map((quote) => {

												const selectedReason =
													approvalReasons[quote.quoteNumber];

												const reasonValid =
													selectedReason?.trim().length >= 10;

												const disableApproveButton =
													alreadyApproved ||
													((currentLevel === 1 && !allReasonsGiven) || (currentLevel === 2 && !rawReason) || (currentLevel === 2 && !reasonValid));

												return (
													<ListItem
														key={quote.quoteNumber}
														divider
														sx={{
															display: "flex",
															justifyContent: "space-between",
															alignItems: "center"
														}}
														disabled={alreadyApproved}
													>
														<Box
															sx={{ cursor: "pointer", flex: 1 }}
															onClick={() => setSelectedQuote(quote)}
														>
															<ListItemText
																primary={`Quote #${quote.quoteNumber} - ${formatCurrency(quote.price)} - ${quote.quote_remark}`}
																secondary={
																	<>
																		<Typography variant="caption" display="block">
																			{quote.status
																				? `Status: ${quote.status}`
																				: "Pending"}
																		</Typography>

																		{selectedReason && (
																			<Typography
																				variant="caption"
																				color={
																					reasonValid
																						? "success.main"
																						: "warning.main"
																				}
																				display="block"
																				sx={{ mt: 0.5 }}
																			>
																				Reason: {selectedReason}
																			</Typography>
																		)}
																	</>
																}
															/>
														</Box>

														<Button
															variant="contained"
															size="small"
															color="success"
															disabled={disableApproveButton}
															onClick={() => handleApproveFromList(quote)}
														>
															Approve
														</Button>
													</ListItem>
												);
											})}
										</List>
									</>
								)}

								{/* =========================== */}
								{/* SELECTED QUOTE REASON VIEW */}
								{/* =========================== */}

								{selectedQuote && (
									<>
										<Button
											size="small"
											onClick={() => setSelectedQuote(null)}
											sx={{ mb: 2 }}
											disabled={alreadyApproved}
										>
											← Back to list
										</Button>

										<Typography variant="body2" sx={{ mb: 1 }}>
											<strong>Quote #{selectedQuote.quoteNumber}</strong>
										</Typography>

										<Typography variant="body2" sx={{ mb: 2 }}>
											Price: {formatCurrency(selectedQuote.price)}
											Remark: {selectedQuote.quote_remark}
										</Typography>

										<TextField
											label={`Reason for Quote #${selectedQuote.quoteNumber}`}
											multiline
											rows={3}
											fullWidth
											disabled={alreadyApproved}
											value={
												approvalReasons[selectedQuote.quoteNumber] || ""
											}
											onChange={(e) =>
												setApprovalReasons((prev) => ({
													...prev,
													[selectedQuote.quoteNumber]: e.target.value
												}))
											}
											helperText="Minimum 10 characters required"
										/>
									</>
								)}

								{alreadyApproved && (
									<Typography
										variant="body2"
										color="success.main"
										sx={{ mt: 2 }}
									>
										You have already approved a quote. Further changes disabled.
									</Typography>
								)}

							</>
						);
					})()}
				</DialogContent>

				<DialogActions>
					<Button onClick={() => setOpenQuoteDialog(false)}>
						Cancel
					</Button>
				</DialogActions>
			</Dialog>

			{/* Quote Upload Dialog */}
			{/* <Dialog
				open={quoteDialogOpen}
				onClose={handleCloseQuoteDialog}
				maxWidth={isMobile ? false : 'sm'}
				fullWidth
				fullScreen={isMobile}
				BackdropProps={{
					sx: { backgroundColor: 'rgba(15, 23, 42, 0.72)' }
				}}
				sx={{ zIndex: (theme) => theme.zIndex.modal + 20 }}
				PaperProps={{
					sx: {
						backgroundColor: 'background.paper',
						borderRadius: isMobile ? 0 : '16px',
						overflow: 'hidden',
						maxHeight: isMobile ? '100dvh' : '95dvh',
						width: isMobile ? '100vw' : '100%',
						m: 0,
						display: 'flex',
						flexDirection: 'column',
						WebkitOverflowScrolling: 'touch'
					}
				}}
			> */}
			<Dialog
				open={quoteDialogOpen}
				onClose={handleCloseQuoteDialog}
				fullWidth
				maxWidth="sm"
				PaperProps={{
					sx: { borderRadius: '16px' }
				}}
			>
				<DialogTitle>{quoteMode === 'update' ? 'Update Quotes' : 'Upload Quote Prices'}</DialogTitle>
				<DialogContent sx={{ overflowY: 'auto', flex: '1 1 auto' }}>
					{selectedRequestForQuote && (
						<Box sx={{ pt: 2 }}>
							<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
								<Typography variant='body2' color='textSecondary'>
									<strong>PR Number:</strong> {selectedRequestForQuote.prNumber || `PR-${String(selectedRequestForQuote.id).padStart(4, '0')}`}
								</Typography>
								<Typography variant='body2' color='textSecondary'>
									<strong>Department:</strong> {selectedRequestForQuote.department}
								</Typography>
							</Box>

							{/* Quote Selection for Stakeholders */}
							{quoteMode === 'approve' ? (
								<Box>
									<Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2, color: '#1a335e' }}>
										Select Quote for Approval
									</Typography>
									<Grid container spacing={2}>
										{quoteEntries.map((q, idx) => {
											const originalPrice = parseFloat(String(q.price || 0).replace(/,/g, ''));
											const currentPrice = parseFloat(String(q.ceoApprovedPrice || q.accountsApprovedPrice || q.managerApprovedPrice || q.approverApprovedPrice || q.price || 0).replace(/,/g, ''));

											const isNegotiated = currentPrice !== originalPrice;
											const isSelectedByAdmin = selectedRequestForQuote.adminSelectedQuoteIndex === idx;
											const isCurrentlySelected = selectedQuote === q.quoteNumber;

											return (
												<Grid item xs={12} key={idx}>
													<Paper
														variant="outlined"
														sx={{
															p: 2,
															borderRadius: '12px',
															cursor: 'pointer',
															bgcolor: isCurrentlySelected ? '#f0fdf4' : (isNegotiated ? '#fefce8' : '#f8fafc'),
															border: isCurrentlySelected ? '2px solid #10b981' : (isNegotiated ? '2px dashed #0085db' : '1px solid #e2e8f0'),
															position: 'relative',
															transition: 'all 0.2s',
															'&:hover': { bgcolor: isCurrentlySelected ? '#f0fdf4' : (isNegotiated ? '#fef9c3' : '#f1f5f9') }
														}}
														onClick={() => setSelectedQuote(q.quoteNumber)}
													>

														{isSelectedByAdmin && !isNegotiated && (
															<Chip
																label="Admin Choice"
																size="small"
																sx={{ position: 'absolute', top: -10, right: 10, bgcolor: '#10b981', color: '#fff', fontWeight: 800 }}
															/>
														)}
														{isNegotiated && (
															<Chip
																label="Negotiated Offer"
																size="small"
																sx={{ position: 'absolute', top: -10, left: 10, bgcolor: '#0085db', color: '#fff', fontWeight: 800 }}
															/>
														)}
														<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: isNegotiated ? 1 : 0 }}>
															<Box>
																<Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{q.quoteNumber || `Quote #${idx + 1}`}</Typography>
																<Typography variant="h6" sx={{ fontWeight: 800, color: '#1e40af' }}>
																	{formatCurrency(currentPrice)}
																</Typography>
																<Typography variant="body2" sx={{ color: '#475569', fontWeight: 600 }}>
																	{resolveQuoteSupplierName(q, selectedRequestForQuote) || 'Unknown Supplier'}
																</Typography>

																{/* CURRENT NEGOTIATED PRICE - IF EXISTS */}
																{(() => {
																	const negotiatedValue = parseFloat(
																		q.ceoApprovedPrice ||
																		q.accountsApprovedPrice ||
																		q.managerApprovedPrice ||
																		q.approverApprovedPrice
																	);

																	if (negotiatedValue && parseFloat(negotiatedValue) !== parseFloat(q.price)) {
																		return (
																			<Box sx={{ mt: 0.5, p: 0.75, bgcolor: '#f5f3ff', borderRadius: '8px', border: '1px solid #ddd6fe', display: 'flex', alignItems: 'center', gap: 1 }}>
																				<Typography variant="caption" sx={{ fontWeight: 800, color: '#7c3aed' }}>
																					Original: {formatCurrency(q.price)}
																				</Typography>
																				<Chip
																					label={negotiatedValue < q.price ? `▼ ${formatCurrency(q.price - negotiatedValue)}` : `▲ ${formatCurrency(negotiatedValue - q.price)}`}
																					size="small"
																					sx={{ height: 16, fontSize: '0.6rem', bgcolor: negotiatedValue < q.price ? '#dcfce7' : '#fee2e2', color: negotiatedValue < q.price ? '#166534' : '#991b1b', fontWeight: 800 }}
																				/>
																			</Box>
																		);
																	}
																	return null;
																})()}

																<Typography variant="caption" sx={{ color: '#64748b', display: 'block' }}>{q.quote_remark}</Typography>

																{/* Approval Badges */}
																{(q.approverApprovedByName || q.managerApprovedBy || q.managerApprovedByName || q.accountsApprovedByName || q.ceoApprovedByName) && (
																	<Box sx={{ mt: 1.5, pt: 1, borderTop: '1px dashed #e2e8f0' }}>
																		{q.approverApprovedByName && (
																			<Box sx={{ display: 'flex', flexDirection: 'column', mb: 1 }}>
																				<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
																					<CheckCircleIcon sx={{ color: '#10b981', fontSize: 14 }} />
																					<Typography variant="caption" sx={{ fontWeight: 600, color: '#475569' }}>
																						Level 1: {q.approverApprovedByName}
																					</Typography>
																				</Box>
																				{q.approverApprovedPrice && parseFloat(q.approverApprovedPrice) !== parseFloat(q.price) && (
																					<Typography variant="caption" sx={{ color: '#7c3aed', fontWeight: 700, ml: 2.5 }}>
																						Negotiated: {formatCurrency(q.approverApprovedPrice)} (Δ {formatCurrency(q.approverApprovedPrice - q.price)})
																					</Typography>
																				)}
																			</Box>
																		)}
																		{(q.managerApprovedByName || q.managerApprovedBy) && (
																			<Box sx={{ display: 'flex', flexDirection: 'column', mb: 1 }}>
																				<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
																					<CheckCircleIcon sx={{ color: '#10b981', fontSize: 14 }} />
																					<Typography variant="caption" sx={{ fontWeight: 600, color: '#475569' }}>
																						Manager: {q.managerApprovedByName || 'Approved'}
																					</Typography>
																				</Box>
																				{q.managerApprovedPrice && parseFloat(q.managerApprovedPrice) !== parseFloat(q.approverApprovedPrice || q.price) && (
																					<Typography variant="caption" sx={{ color: '#7c3aed', fontWeight: 700, ml: 2.5 }}>
																						Negotiated: {formatCurrency(q.managerApprovedPrice)} (Δ {formatCurrency(q.managerApprovedPrice - (q.approverApprovedPrice || q.price))})
																					</Typography>
																				)}
																			</Box>
																		)}
																		{q.accountsApprovedByName && (
																			<Box sx={{ display: 'flex', flexDirection: 'column', mb: 1 }}>
																				<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
																					<CheckCircleIcon sx={{ color: '#10b981', fontSize: 14 }} />
																					<Typography variant="caption" sx={{ fontWeight: 600, color: '#475569' }}>
																						Accounts: {q.accountsApprovedByName}
																					</Typography>
																				</Box>
																				{q.accountsApprovedPrice && parseFloat(q.accountsApprovedPrice) !== parseFloat(q.managerApprovedPrice || q.approverApprovedPrice || q.price) && (
																					<Typography variant="caption" sx={{ color: '#7c3aed', fontWeight: 700, ml: 2.5 }}>
																						Negotiated: {formatCurrency(q.accountsApprovedPrice)} (Δ {formatCurrency(q.accountsApprovedPrice - (q.managerApprovedPrice || q.approverApprovedPrice || q.price))})
																					</Typography>
																				)}
																			</Box>
																		)}
																		{q.ceoApprovedByName && (
																			<Box sx={{ display: 'flex', flexDirection: 'column' }}>
																				<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
																					<CheckCircleIcon sx={{ color: '#10b981', fontSize: 14 }} />
																					<Typography variant="caption" sx={{ fontWeight: 600, color: '#475569' }}>
																						CEO: {q.ceoApprovedByName}
																					</Typography>
																				</Box>
																				{q.ceoApprovedPrice && parseFloat(q.ceoApprovedPrice) !== parseFloat(q.accountsApprovedPrice || q.managerApprovedPrice || q.approverApprovedPrice || q.price) && (
																					<Typography variant="caption" sx={{ color: '#7c3aed', fontWeight: 700, ml: 2.5 }}>
																						Negotiated: {formatCurrency(q.ceoApprovedPrice)} (Δ {formatCurrency(q.ceoApprovedPrice - (q.accountsApprovedPrice || q.managerApprovedPrice || q.approverApprovedPrice || q.price))})
																					</Typography>
																				)}
																			</Box>
																		)}
																	</Box>
																)}

																{q.file && (
																	<Button
																		variant="text"
																		size="small"
																		startIcon={<VisibilityIcon />}
																		onClick={(e) => {
																			e.stopPropagation();
																			const fileUrl = typeof q.file === 'string'
																				? `${API_BASE}/${q.file}`
																				: URL.createObjectURL(q.file);
																			window.open(fileUrl, '_blank');
																		}}
																		sx={{
																			mt: 0.5,
																			textTransform: 'none',
																			fontWeight: 700,
																			p: 0,
																			color: '#2563eb',
																			'&:hover': { color: '#1d4ed8', bgcolor: 'transparent' }
																		}}
																	>
																		View Document
																	</Button>
																)}
															</Box>
															{isCurrentlySelected && <CheckCircleIcon sx={{ color: '#10b981', fontSize: 28 }} />}
														</Box>
													</Paper>
												</Grid>
											);
										})}
									</Grid>


									{/* ══════════════════════════════════════════ */}
									{/* PRICE COMPARISON BOX - Below Quotes List  */}
									{/* ══════════════════════════════════════════ */}
									{(() => {
										const pr = selectedRequestForQuote;
										// Use the currently selected quote from the UI if available, otherwise fallback to admin's choice
										const activeQuote = quoteEntries.find(q => q.quoteNumber === selectedQuote) ||
											quoteEntries.find((_, idx) => idx === pr.adminSelectedQuoteIndex);

										const negotiatedPrice = parseFloat(
											pr.ceoNegotiatedAmount ||
											pr.accountsNegotiatedAmount ||
											pr.managerNegotiatedAmount ||
											pr.approverNegotiatedAmount || 0
										);

										// Infer which quote index was negotiated:
										// - adminSelectedQuoteIndex if set, else the cheapest quote whose price >= negotiatedPrice
										const allPrices = quoteEntries.map((q, i) => ({ idx: i, price: parseFloat(q.price) }));
										const negotiatedQuoteIdx = (pr.adminSelectedQuoteIndex !== null && pr.adminSelectedQuoteIndex !== undefined)
											? Number(pr.adminSelectedQuoteIndex)
											: (() => {
												const candidates = allPrices.filter(q => q.price >= negotiatedPrice).sort((a, b) => a.price - b.price);
												return candidates.length > 0 ? candidates[0].idx : (allPrices.sort((a, b) => a.price - b.price)[0]?.idx ?? 0);
											})();

										// Only show negotiation comparison when the currently selected quote is the negotiated one
										const activeQuoteIdx = quoteEntries.findIndex(q => q.quoteNumber === selectedQuote);
										const isNegotiatedQuoteSelected = negotiatedPrice > 0 && activeQuoteIdx === negotiatedQuoteIdx;

										// Gather all negotiation steps for history display
										const negotiationSteps = (pr.approvals || [])
											.filter(a => a.status === 'NEGOTIATED' && a.negotiatedPrice)
											.sort((a, b) => new Date(a.decidedAt || a.createdAt) - new Date(b.decidedAt || b.createdAt));

										const adminQuotePrice = activeQuote
											? parseFloat(activeQuote.price)
											: (negotiationSteps.length > 0 ? parseFloat(negotiationSteps[0].negotiatedPrice) : negotiatedPrice);

										const lastNegotiatedValue = negotiationSteps.length > 0
											? parseFloat(negotiationSteps[negotiationSteps.length - 1].negotiatedPrice)
											: negotiatedPrice;

										const hasNegotiation = isNegotiatedQuoteSelected && lastNegotiatedValue > 0 && lastNegotiatedValue !== adminQuotePrice;
										const finalDisplayPrice = hasNegotiation ? lastNegotiatedValue : adminQuotePrice;
										const saving = hasNegotiation && adminQuotePrice > 0 ? adminQuotePrice - lastNegotiatedValue : 0;
										const savingPct = hasNegotiation && adminQuotePrice > 0 ? Math.abs((saving / adminQuotePrice) * 100).toFixed(1) : 0;

										return (
											<Box sx={{ mt: 3, p: 2.5, bgcolor: '#f0f9ff', borderRadius: '16px', border: '1px solid #bae6fd' }}>
												<Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#0369a1', mb: 2 }}>
													📑 Price Comparison & Negotiation History
												</Typography>
												<Grid container spacing={2}>
													{/* Left: Original Quote Price */}
													<Grid item xs={12} sm={hasNegotiation ? 4 : 12}>
														<Box sx={{ textAlign: 'center', p: 1.5, bgcolor: 'white', borderRadius: '10px', border: '1px dashed #94a3b8' }}>
															<Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', mb: 0.5 }}>Original Quote</Typography>
															<Typography variant="h6" sx={{ fontWeight: 800, color: '#475569', textDecoration: hasNegotiation ? 'line-through' : 'none' }}>
																{formatCurrency(adminQuotePrice)}
															</Typography>
														</Box>
													</Grid>

													{/* Negotiation Steps */}
													{hasNegotiation && (
														<Grid item xs={12} sm={8}>
															<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
																{negotiationSteps.map((step, sIdx) => {
																	const stepPrice = parseFloat(step.negotiatedPrice);
																	const prevPrice = sIdx === 0 ? adminQuotePrice : parseFloat(negotiationSteps[sIdx - 1].negotiatedPrice);
																	const diff = stepPrice - prevPrice;
																	const isLast = sIdx === negotiationSteps.length - 1;

																	return (
																		<Box key={sIdx} sx={{
																			display: 'flex',
																			flexDirection: { xs: 'column', sm: 'row' },
																			alignItems: { xs: 'flex-start', sm: 'center' },
																			justifyContent: 'space-between',
																			gap: { xs: 0.5, sm: 0 },
																			p: 1,
																			bgcolor: isLast ? '#dcfce7' : '#ffffff',
																			borderRadius: '8px',
																			border: isLast ? '2px solid #10b981' : '1px solid #e2e8f0'
																		}}>
																			<Box>
																				<Typography variant="caption" sx={{ fontWeight: 800, color: isLast ? '#065f46' : '#1e40af', display: 'block' }}>
																					{step.approver?.role || 'Approver'}: {step.approverApprovedByName || `${step.approver?.firstName || ''} ${step.approver?.lastName || ''}`}
																				</Typography>
																				<Typography variant="caption" sx={{ color: '#64748b', fontStyle: 'italic' }}>
																					"{step.remark || 'Price Negotiation'}"
																				</Typography>
																			</Box>
																			<Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>  {/* ✅ mobile: left align */}
																				<Typography variant="body2" sx={{ fontWeight: 900, color: isLast ? '#047857' : '#334155' }}>
																					{formatCurrency(stepPrice)}
																				</Typography>
																				<Typography variant="caption" sx={{ fontWeight: 800, color: diff < 0 ? '#10b981' : '#ef4444', fontSize: '0.65rem' }}>
																					{diff < 0 ? '▼' : '▲'} {formatCurrency(Math.abs(diff))}
																				</Typography>
																			</Box>
																		</Box>
																	);
																})}
															</Box>
														</Grid>
													)}


													{/* Summary Badge */}
													{hasNegotiation && (
														<Grid item xs={12} sx={{ mt: 1 }}>
															<Box sx={{
																p: 1.5,
																bgcolor: '#ecfdf5',
																borderRadius: '12px',
																border: '1px solid #10b981',
																display: 'flex',
																flexDirection: { xs: 'column', sm: 'row' },
																justifyContent: 'space-between',
																alignItems: { xs: 'flex-start', sm: 'center' },
																gap: { xs: 1, sm: 0 }
															}}>
																<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
																	<KeyboardArrowDownIcon sx={{ color: '#059669' }} />
																	<Typography variant="body2" sx={{ fontWeight: 800, color: '#065f46' }}>
																		Total Savings Negotiated
																	</Typography>
																</Box>
																<Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>  {/* ✅ mobile: left align */}
																	<Typography variant="h6" sx={{ fontWeight: 900, color: '#059669', lineHeight: 1 }}>
																		{formatCurrency(saving)} ({savingPct}%)
																	</Typography>
																	<Typography variant="caption" sx={{ fontWeight: 700, color: '#047857', fontSize: '0.7rem' }}>
																		Final Price: {formatCurrency(finalDisplayPrice)}
																	</Typography>
																</Box>
															</Box>
														</Grid>
													)}
												</Grid>
											</Box>
										);
									})()}

									{/* ══════════════════════════════════════════ */}
									{/* APPROVAL DECISIONS TIMELINE               */}
									{/* ══════════════════════════════════════════ */}
									{(() => {
										const pr = selectedRequestForQuote;
										const adminQuote = (pr.adminSelectedQuoteIndex !== null && pr.adminSelectedQuoteIndex !== undefined)
											? quoteEntries[Number(pr.adminSelectedQuoteIndex)]
											: (() => {
												const negotiatedPrice = parseFloat(
													pr.ceoNegotiatedAmount ||
													pr.accountsNegotiatedAmount ||
													pr.managerNegotiatedAmount ||
													pr.approverNegotiatedAmount || 0
												);
												const allPrices = quoteEntries.map((q, i) => ({ idx: i, price: parseFloat(q.price) }));
												const candidates = allPrices.filter(q => q.price >= negotiatedPrice).sort((a, b) => a.price - b.price);
												const idx = candidates.length > 0 ? candidates[0].idx : (allPrices.sort((a, b) => a.price - b.price)[0]?.idx ?? 0);
												return quoteEntries[idx];
											})();
										const historyList = [];

										const parsePrice = (val) => parseFloat(String(val || 0).replace(/,/g, '')) || 0;

										const itemName = pr.items?.[0]?.itemName || pr.items?.[0]?.itemDescription || 'Item';
										if (pr.quoteDocument) {
											historyList.push({
												levelName: 'Admin',
												action: `Upload quotes for "${itemName}"`,
												reason: adminQuote?.quote_remark || 'Uploaded quotes for approval.',
												color: '#1e40af'
											});
										}

										// Running chain price - only ever changes when a level actually negotiates
										let chainPrice = adminQuote ? parsePrice(adminQuote.price) : 0;

										(pr.approvals || [])
											.filter(a => a.status === 'APPROVED' || a.status === 'NEGOTIATED')
											.filter(a => {
												if (!pr.quoteUploadedAt) return false;
												const uploadDate = new Date(pr.quoteUploadedAt);
												const decisionDate = new Date(a.decidedAt || a.updatedAt);
												return decisionDate >= uploadDate && a.approvalLevel >= 1 && a.approvalLevel <= 5;
											})
											.sort((a, b) => new Date(a.decidedAt || a.createdAt) - new Date(b.decidedAt || b.createdAt))
											.forEach(a => {
												let levelName = '';
												let matchedQuote = null;

												const approverDisplayName = a.approver
													? `${a.approver.firstName} ${a.approver.lastName}`
													: 'Approver';

												if (a.approvalLevel === 1) {
													levelName = `Admin (${approverDisplayName})`;
													matchedQuote = quoteEntries.find(q => q.adminApprovedBy)
														|| quoteEntries.find(q => q.quoteNumber === a.quoteNumber)
														|| adminQuote;
												} else if (a.approvalLevel === 2) {
													levelName = `Selected Approver (${approverDisplayName})`;
													matchedQuote = quoteEntries.find(q => q.approverApprovedBy) || quoteEntries.find(q => q.adminApprovedBy) || adminQuote;
												} else if (a.approvalLevel === 3) {
													levelName = `Manager (${approverDisplayName})`;
													matchedQuote = quoteEntries.find(q => q.managerApprovedBy) || quoteEntries.find(q => q.approverApprovedBy) || quoteEntries.find(q => q.adminApprovedBy) || adminQuote;
												} else if (a.approvalLevel === 4) {
													levelName = `Accounts (${approverDisplayName})`;
													matchedQuote = quoteEntries.find(q => q.accountsApprovedBy) || quoteEntries.find(q => q.managerApprovedBy) || quoteEntries.find(q => q.approverApprovedBy) || quoteEntries.find(q => q.adminApprovedBy) || adminQuote;
												} else if (a.approvalLevel === 5) {
													levelName = `CEO (${approverDisplayName})`;
													matchedQuote = quoteEntries.find(q => q.ceoApprovedBy) || quoteEntries.find(q => q.accountsApprovedBy) || quoteEntries.find(q => q.managerApprovedBy) || quoteEntries.find(q => q.approverApprovedBy) || quoteEntries.find(q => q.adminApprovedBy) || adminQuote;
												}

												if (!matchedQuote && a.status !== 'NEGOTIATED') return;

												const quoteTag = matchedQuote ? ` • Quote #${matchedQuote.quoteNumber}` : '';
												const previousPrice = chainPrice;

												if (a.status === 'NEGOTIATED') {
													// Skip if a corresponding APPROVED record exists for same approver+level (handled in APPROVED branch)
													const hasApprovedRecord = (pr.approvals || []).some(
														other => other.approverId === a.approverId && other.status === 'APPROVED'
													);
													if (hasApprovedRecord) return;

													const negotiatedValue = parsePrice(a.negotiatedPrice);

													historyList.push({
														levelName: `${levelName}${quoteTag}`,
														action: 'Selected quotes amount',
														quoteInfo: formatCurrency(previousPrice),
														reason: a.remark || 'Selected based on initial review.',
														color: '#1e40af'
													});

													historyList.push({
														levelName: `${levelName}${quoteTag}`,
														action: 'Negotiated Price',
														quoteInfo: `${formatCurrency(previousPrice)} to ${formatCurrency(negotiatedValue)}`,
														reason: a.remark || 'Price Negotiation',
														color: '#0085db'
													});

													chainPrice = negotiatedValue;
												} else {
													// APPROVED status - negotiation can be a separate NEGOTIATED row OR baked into this same row's negotiatedPrice
													const negotiatedRecord = (pr.approvals || []).find(
														other => other.approverId === a.approverId && other.status === 'NEGOTIATED'
													);
													const ownNegotiatedPrice = a.negotiatedPrice ? parsePrice(a.negotiatedPrice) : null;

													const negotiatedValue = negotiatedRecord
														? parsePrice(negotiatedRecord.negotiatedPrice)
														: ownNegotiatedPrice;

													const wasNegotiated = negotiatedValue !== null && negotiatedValue !== previousPrice;

													if (wasNegotiated) {
														historyList.push({
															levelName: `${levelName}${quoteTag}`,
															action: 'Selected quotes amount',
															quoteInfo: formatCurrency(previousPrice),
															reason: a.remark || 'Selected based on initial review.',
															color: '#1e40af'
														});

														historyList.push({
															levelName: `${levelName}${quoteTag}`,
															action: a.approvalLevel === 1 ? 'Negotiated' : 'Negotiated & Approved',
															quoteInfo: `${formatCurrency(previousPrice)} to ${formatCurrency(negotiatedValue)}`,
															reason: a.remark || 'Approved at negotiated price.',
															color: a.approvalLevel === 1 ? '#0085db' : '#7c3aed'
														});

														chainPrice = negotiatedValue;
													} else {
														historyList.push({
															levelName: `${levelName}${quoteTag}`,
															action: a.approvalLevel === 1 ? 'Selected quotes amount' : 'Approved',
															quoteInfo: formatCurrency(chainPrice),
															reason: a.remark || 'Approved.',
															color: '#10b981'
														});
														// chainPrice unchanged - no negotiation happened
													}
												}
											});

										if (historyList.length === 0) return null;

										return (
											<Box sx={{ mt: 3, p: 2, bgcolor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
												<Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#475569', mb: 2 }}>
													📋 Decision History
												</Typography>
												<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
													{historyList.map((h, i) => (
														<Box key={i} sx={{ display: 'flex', gap: 1.5 }}>
															<Box sx={{ mt: 0.5 }}>
																<CheckCircleIcon sx={{ fontSize: 16, color: h.color }} />
															</Box>
															<Box>
																<Typography variant="caption" sx={{ fontWeight: 800, color: '#334155', display: 'block' }}>
																	{h.levelName} • <span style={{ color: h.color, fontWeight: 700 }}>{h.action}</span>
																</Typography>
																<Typography variant="caption" sx={{ color: '#64748b', fontStyle: 'italic', display: 'block', my: 0.5 }}>
																	"{h.reason}"
																</Typography>
																{h.quoteInfo && (
																	<Typography variant="caption" sx={{ fontWeight: 700, color: '#0f172a', display: 'block', bgcolor: '#f1f5f9', px: 1, py: 0.5, borderRadius: '4px', mt: 0.5, border: '1px solid #e2e8f0', width: 'fit-content' }}>
																		Approved Choice: {h.quoteInfo}
																	</Typography>
																)}
															</Box>
														</Box>
													))}
												</Box>
											</Box>
										);
									})()}

									<Box sx={{ mt: 4 }}>
										{/* Show blocking warning if lower approval levels are still pending */}
										{(() => {
											if (!userPendingApproval || !selectedRequestForQuote?.approvals) return null;
											const myLevel = userPendingApproval.approvalLevel || 1;
											const pendingBelow = (selectedRequestForQuote.approvals || []).filter(
												a => a.approvalLevel < myLevel && a.approvalLevel > 0 && a.status === 'PENDING'
											);
											if (pendingBelow.length === 0) return null;
											const blockedAt = Math.min(...pendingBelow.map(a => a.approvalLevel));
											const levelNames = { 1: 'Admin', 2: 'Manager', 3: 'Finance Manager', 4: 'CEO' };
											return (
												<Alert severity="warning" sx={{ mb: 2, borderRadius: '10px', fontWeight: 600 }}>
													⏳ Waiting for <strong>Level {blockedAt} ({levelNames[blockedAt] || 'Approver'})</strong> to approve first. You will be notified when it's your turn.
												</Alert>
											);
										})()}
										{user?.role?.toUpperCase() !== 'CEO' && (
											<>
												<Box sx={{
													display: 'flex', justifyContent: 'space-between', alignItems: isIphoneCompact ? 'flex-start' : 'center',
													flexDirection: isIphoneCompact ? 'column' : 'row', gap: isIphoneCompact ? 1 : 0, mb: 1
												}}>
													<Typography variant="subtitle2" sx={{ fontWeight: 800, fontSize: '1rem', color: '#1e293b' }}>
														Approval Reason (Minimum 10 Characters)
													</Typography>
													<Button
														variant="outlined"
														color="warning"
														size="small"
														startIcon={<EditIcon />}
														onClick={() => handleOpenNegotiation(selectedRequestForQuote)}
														sx={{ borderRadius: '8px', fontWeight: 700 }}
													>
														Negotiate Prices
													</Button>
												</Box>

												<TextField
													fullWidth
													multiline
													rows={3}
													placeholder="Explain why this quote is being approved..."
													value={reasonText}
													onChange={(e) => setReasonText(e.target.value)}
													error={reasonText.length > 0 && reasonText.length < 10}
													helperText={reasonText.length > 0 && reasonText.length < 10 ? "Please enter minimum 10 characters reason for selected quote." : ""}
													FormHelperTextProps={{
														sx: { fontSize: '0.95rem', fontWeight: 600, color: '#ef4444' }
													}}
													sx={{ '& .MuiOutlinedInput-root': { borderRadius: '12px' } }}
												/>
											</>
										)}
									</Box>
								</Box>
							) : (
								<>
									{/* Multiple Quote Entries for Create/Update */}
									{quoteEntries.map((entry, index) => {
										const fileUrl =
											typeof entry.file === 'string'
												? `${API_BASE}/${entry.file}`
												: entry.file
													? URL.createObjectURL(entry.file)
													: null;
										return (
											<Box
												key={index}
												sx={{
													mb: 3,
													p: 2,
													border: '1px solid',
													borderColor: 'divider',
													borderRadius: 1,
													bgcolor: 'background.paper'
												}}
											>
												<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
													<Typography variant='subtitle1' fontWeight='bold'>
														Quote {index + 1}
													</Typography>
													{quoteEntries.length > 1 && (
														<Button
															size='small'
															color='error'
															onClick={() => handleRemoveQuoteEntry(index)}
														>
															Remove
														</Button>
													)}
												</Box>

												<TextField
													label='Quote Price'
													type='number'
													fullWidth
													required
													value={entry.price}
													onChange={(e) => handleQuoteEntryChange(index, 'price', e.target.value)}
													sx={{ mb: 2 }}
													inputProps={{ min: 0, step: 0.01 }}
													helperText='Enter the quoted price'
												/>

												<Autocomplete
													freeSolo
													options={allSuppliersList.map(s => s.name)}
													value={entry.supplierName || ''}
													onInputChange={(event, newInputValue) => handleQuoteEntryChange(index, 'supplierName', newInputValue)}
													onChange={(event, newValue) => handleQuoteEntryChange(index, 'supplierName', newValue)}
													renderInput={(params) => (
														<TextField
															{...params}
															label="Supplier Name"
															required
															helperText="Select fetched suppliers or enter manually"
															sx={{ mb: 2 }}
														/>
													)}
												/>

												<TextField
													label='Remark'
													type='text'
													fullWidth
													required
													value={entry.quote_remark}
													onChange={(e) => handleQuoteEntryChange(index, 'quote_remark', e.target.value)}
													sx={{ mb: 2 }}
													inputProps={{ min: 0, step: 1 }}
													helperText='Enter the Quote remark'
												/>

												<Box>
													<Typography variant='body2' color='textSecondary' gutterBottom>
														Upload Quote Document (Optional)
													</Typography>
													<Button
														variant="outlined"
														component="label"
														fullWidth
														sx={{ mb: 1 }}
													>
														{typeof entry.file === 'string'
															? entry.file.split('/').pop()
															: entry.file
																? entry.file.name
																: 'Choose File'}

														<input
															type="file"
															hidden
															accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.csv"
															onChange={(e) => {
																if (e.target.files && e.target.files[0]) {
																	handleQuoteEntryChange(index, 'file', e.target.files[0]);
																}
															}}
														/>
													</Button>

													{/* File Info + View */}
													{entry.file && (
														<Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
															<Button
																size="small"
																variant="outlined"
																onClick={() => {
																	if (fileUrl) {
																		window.open(fileUrl, '_blank');
																	}
																}}
															>
																View
															</Button>
															<Button
																size="small"
																color="error"
																onClick={() =>
																	handleQuoteEntryChange(index, 'file', null)
																}
															>
																Remove File
															</Button>
														</Box>
													)}
												</Box>
											</Box>
										)
									})}

									{/* Add Another Quote Button */}
									<Button
										variant='outlined'
										color='primary'
										fullWidth
										startIcon={<span style={{ fontSize: '20px', fontWeight: 'bold' }}>+</span>}
										onClick={handleAddQuoteEntry}
										sx={{ mb: 2 }}
									>
										Add Another Quote
									</Button>
								</>
							)}
						</Box>
					)}

					{actionError && (
						<Alert severity='error' sx={{ mt: 2, '& .MuiAlert-message': { fontSize: '1rem', fontWeight: 600 } }}>
							{actionError}
						</Alert>
					)}
				</DialogContent>
				<DialogActions sx={{ flexDirection: 'column', alignItems: 'stretch', gap: 1, px: 3, pb: 2 }}>
					{/* Negotiated price hint shown only when the negotiated quote is selected */}
					{quoteMode === 'approve' && selectedQuote && selectedRequestForQuote && (() => {
						const roleUpper = user?.role?.toUpperCase();
						const deptLower = (user?.department || '').toLowerCase();
						const isAccountsDept = deptLower.includes('account') || deptLower.includes('finance');

						let prNeg;
						if (roleUpper === 'CEO') {
							prNeg = parseFloat(
								selectedRequestForQuote.ceoNegotiatedAmount ||
								selectedRequestForQuote.accountsNegotiatedAmount ||
								selectedRequestForQuote.managerNegotiatedAmount ||
								selectedRequestForQuote.approverNegotiatedAmount || 0
							);
						} else if (isAccountsDept && roleUpper === 'MANAGER') {
							prNeg = parseFloat(
								selectedRequestForQuote.accountsNegotiatedAmount ||
								selectedRequestForQuote.managerNegotiatedAmount ||
								selectedRequestForQuote.approverNegotiatedAmount || 0
							);
						} else if (roleUpper === 'MANAGER') {
							prNeg = parseFloat(
								selectedRequestForQuote.managerNegotiatedAmount ||
								selectedRequestForQuote.approverNegotiatedAmount || 0
							);
						} else {
							prNeg = parseFloat(selectedRequestForQuote.approverNegotiatedAmount || 0);
						}

						if (!prNeg) return null;
						// Find which quote index the negotiation belongs to
						const allQPrices = quoteEntries.map((q, i) => ({ idx: i, price: parseFloat(q.price), qNum: q.quoteNumber }));
						const negIdx = (selectedRequestForQuote.adminSelectedQuoteIndex !== null && selectedRequestForQuote.adminSelectedQuoteIndex !== undefined)
							? Number(selectedRequestForQuote.adminSelectedQuoteIndex)
							: (() => {
								const cands = allQPrices.filter(q => q.price >= prNeg).sort((a, b) => a.price - b.price);
								return cands.length > 0 ? cands[0].idx : (allQPrices.sort((a, b) => a.price - b.price)[0]?.idx ?? 0);
							})();
						const negQuoteNumber = quoteEntries[negIdx]?.quoteNumber;
						// Only show hint if the currently selected quote IS the negotiated quote
						if (selectedQuote !== negQuoteNumber) return null;
						const rawPrice = quoteEntries[negIdx] ? parseFloat(quoteEntries[negIdx].price) : 0;
						if (prNeg !== rawPrice) {
							return (
								<Box sx={{ p: 1.5, bgcolor: '#f0fdf4', borderRadius: '8px', border: '1px solid #86efac', display: 'flex', alignItems: 'center', gap: 1 }}>
									<Typography variant="body2" sx={{ color: '#166534', fontWeight: 700 }}>
										✅ Will approve at negotiated price: <span style={{ fontSize: '1rem' }}>{formatCurrency(prNeg)}</span>
										<span style={{ color: '#94a3b8', marginLeft: 8, fontWeight: 400 }}>
											(original quote: {formatCurrency(rawPrice)})
										</span>
									</Typography>
								</Box>
							);
						}
						return null;
					})()}
					<Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
						<Button onClick={handleCloseQuoteDialog} disabled={uploadingQuote}>
							Cancel
						</Button>
						{quoteMode === 'approve' ? (
							<Button
								onClick={async () => {
									try {
										let finalQuoteChoice = selectedQuote;
										if (!finalQuoteChoice && user?.role?.toUpperCase() === 'CEO') {
											finalQuoteChoice =
												quoteEntries.find(q => q.status === 'ACCOUNTS_APPROVED' || q.accountsApprovedBy)?.quoteNumber ||
												quoteEntries.find(q => q.status === 'MANAGER_APPROVED' || q.managerApprovedBy)?.quoteNumber ||
												quoteEntries.find(q => q.status === 'APPROVER_SELECTED' || q.approverApprovedBy)?.quoteNumber;

											if (!finalQuoteChoice && selectedRequestForQuote.adminSelectedQuoteIndex != null) {
												finalQuoteChoice = quoteEntries[selectedRequestForQuote.adminSelectedQuoteIndex]?.quoteNumber;
											}
										}

										if (!finalQuoteChoice && user?.role?.toUpperCase() === 'CEO') {
											dispatch(setError('No valid quote available for final approval from previous stages.'));
											return;
										}

										const finalQuoteObj = quoteEntries.find(q => q.quoteNumber === finalQuoteChoice);
										// Use THIS approver's own negotiated field first — never let an earlier level's
										// negotiation amount override the current approver's own negotiation
										const roleUpper = user?.role?.toUpperCase();
										const deptLower = (user?.department || '').toLowerCase();
										const isAccountsDept = deptLower.includes('account') || deptLower.includes('finance');

										let prNegotiatedPrice;
										if (roleUpper === 'CEO') {
											prNegotiatedPrice = parseFloat(
												selectedRequestForQuote.ceoNegotiatedAmount ||
												selectedRequestForQuote.accountsNegotiatedAmount ||
												selectedRequestForQuote.managerNegotiatedAmount ||
												selectedRequestForQuote.approverNegotiatedAmount || 0
											) || null;
										} else if (isAccountsDept && roleUpper === 'MANAGER') {
											prNegotiatedPrice = parseFloat(
												selectedRequestForQuote.accountsNegotiatedAmount ||
												selectedRequestForQuote.managerNegotiatedAmount ||
												selectedRequestForQuote.approverNegotiatedAmount || 0
											) || null;
										} else if (roleUpper === 'MANAGER') {
											prNegotiatedPrice = parseFloat(
												selectedRequestForQuote.managerNegotiatedAmount ||
												selectedRequestForQuote.approverNegotiatedAmount || 0
											) || null;
										} else {
											prNegotiatedPrice = parseFloat(selectedRequestForQuote.approverNegotiatedAmount || 0) || null;
										}
										// Identify which quote index was negotiated
										const allQs = quoteEntries.map((q, i) => ({ idx: i, price: parseFloat(q.price), qNum: q.quoteNumber }));
										const negIdx2 = (selectedRequestForQuote.adminSelectedQuoteIndex !== null && selectedRequestForQuote.adminSelectedQuoteIndex !== undefined)
											? Number(selectedRequestForQuote.adminSelectedQuoteIndex)
											: (() => {
												const cands = allQs.filter(q => q.price >= (prNegotiatedPrice || 0)).sort((a, b) => a.price - b.price);
												return cands.length > 0 ? cands[0].idx : (allQs.sort((a, b) => a.price - b.price)[0]?.idx ?? 0);
											})();
										const isNegotiatedQuote = prNegotiatedPrice && quoteEntries[negIdx2]?.quoteNumber === finalQuoteChoice;
										const currentNegotiatedPrice = isNegotiatedQuote
											? prNegotiatedPrice
											: (finalQuoteObj ? (finalQuoteObj.ceoApprovedPrice || finalQuoteObj.accountsApprovedPrice || finalQuoteObj.managerApprovedPrice || finalQuoteObj.approverApprovedPrice || finalQuoteObj.price) : null);

										await dispatch(approveQuote({
											prId: selectedRequestForQuote.id,
											quoteNumber: finalQuoteChoice,
											reason: reasonText || 'Approved Selection',
											price: currentNegotiatedPrice
										})).unwrap();
										dispatch(setSuccess('Quote approved successfully!'));
										handleCloseQuoteDialog();
										setReasonText('');
										setSelectedQuote(null);
										await dispatch(fetchProcurementData());
									} catch (err) {
										dispatch(setError(err?.message || err || 'Approval failed'));
									}
								}}
								variant='contained'
								color='success'
								disabled={
									(user?.role?.toUpperCase() !== 'CEO' && (!selectedQuote || reasonText.trim().length < 10)) ||
									(userPendingApproval && (selectedRequestForQuote?.approvals || []).some(
										a => a.approvalLevel < (userPendingApproval.approvalLevel || 1) && a.approvalLevel > 0 && a.status === 'PENDING'
									))
								}
							>
								Approve Selection
							</Button>
						) : (
							<Button
								onClick={quoteMode === 'update' ? handleUpdateQuote : handleUploadQuote}
								variant='contained'
								disabled={uploadingQuote}
							>
								{uploadingQuote
									? (quoteMode === 'update' ? 'Updating...' : 'Uploading...')
									: (quoteMode === 'update' ? 'Update Quotes' : 'Upload Quote')}
							</Button>
						)}
					</Box>
				</DialogActions>
			</Dialog>

			{/* Invite Suppliers Dialog */}
			<Dialog
				open={inviteSuppliersDialogOpen}
				onClose={() => setInviteSuppliersDialogOpen(false)}
				maxWidth="sm"
				fullWidth
				PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
			>
				<DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
					<Typography variant="h6" sx={{ fontWeight: 800, color: '#1A335E' }}>
						Invite Suppliers to Quote
					</Typography>
					<IconButton onClick={() => setInviteSuppliersDialogOpen(false)}><CloseIcon /></IconButton>
				</DialogTitle>
				<DialogContent dividers>
					{inviteLoading ? (
						<LinearProgress />
					) : (
						<>
							<Typography variant="body2" sx={{ mb: 2, color: '#475569' }}>
								Select which suppliers can see and quote on this purchase request.
							</Typography>
							<Box sx={{ maxHeight: 400, overflowY: 'auto' }}>
								{allSuppliersList.map(supplier => (
									<Box
										key={supplier.id}
										onClick={() => setSelectedSupplierIds(prev =>
											prev.includes(supplier.id)
												? prev.filter(id => id !== supplier.id)
												: [...prev, supplier.id]
										)}
										sx={{
											display: 'flex', alignItems: 'center', gap: 2,
											p: 1.5, mb: 1, borderRadius: '10px', cursor: 'pointer',
											border: '1px solid',
											borderColor: selectedSupplierIds.includes(supplier.id) ? '#0ea5e9' : '#E2E8F0',
											bgcolor: selectedSupplierIds.includes(supplier.id) ? '#F0F9FF' : 'white',
											transition: 'all 0.15s ease'
										}}
									>
										<Checkbox
											checked={selectedSupplierIds.includes(supplier.id)}
											onChange={() => { }}
											size="small"
											sx={{ '&.Mui-checked': { color: '#0ea5e9' } }}
										/>
										<Box>
											<Typography variant="body2" sx={{ fontWeight: 700, color: '#1E293B' }}>
												{supplier.name}
											</Typography>
											<Typography variant="caption" sx={{ color: '#64748B' }}>
												{supplier.email} | {supplier.phone}
											</Typography>
										</Box>
									</Box>
								))}
								{allSuppliersList.length === 0 && (
									<Typography variant="body2" sx={{ color: '#94A3B8', textAlign: 'center', py: 3 }}>
										No active suppliers found.
									</Typography>
								)}
							</Box>
						</>
					)}
				</DialogContent>
				<DialogActions sx={{ p: 2, gap: 1 }}>
					<Typography variant="caption" sx={{ flex: 1, color: '#64748B' }}>
						{selectedSupplierIds.length} supplier(s) selected
					</Typography>
					<Button onClick={() => setInviteSuppliersDialogOpen(false)} sx={{ color: '#64748B', fontWeight: 700, textTransform: 'none' }}>
						Cancel
					</Button>
					<Button
						variant="contained"
						onClick={handleConfirmInviteSuppliers}
						disabled={inviteLoading}
						sx={{ bgcolor: '#0ea5e9', '&:hover': { bgcolor: '#0284c7' }, borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
					>
						{inviteLoading ? 'Saving...' : 'Save Invitations'}
					</Button>
				</DialogActions>
			</Dialog>

			{/* Delete Confirmation Dialog */}
			<Dialog
				open={deleteDialogOpen}
				onClose={handleCloseDeleteDialog}
				maxWidth='sm'
				fullWidth
				PaperProps={{
					className: 'mesh-surface',
					sx: { backgroundColor: 'transparent', borderRadius: '16px' }
				}}
			>
				<DialogTitle>Confirm Delete</DialogTitle>
				<DialogContent>
					{requestToDelete && (
						<Box sx={{ pt: 2 }}>
							<Alert severity='warning' sx={{ mb: 2 }}>
								Are you sure you want to delete this purchase request? This action cannot be undone.
							</Alert>

							<Typography variant='body2' color='textSecondary' gutterBottom>
								<strong>PR Number:</strong>{' '}
								{requestToDelete.prNumber || `PR-${String(requestToDelete.id).padStart(4, '0')}`}
							</Typography>

							<Typography variant='body2' color='textSecondary' gutterBottom>
								<strong>Department:</strong> {requestToDelete.department}
							</Typography>

							<Typography variant='body2' color='textSecondary' gutterBottom>
								<strong>Status:</strong> {requestToDelete.status}
							</Typography>

							{/* Conditionally show amount based on status */}
							{(() => {
								const displayAmount = getDisplayAmount(requestToDelete);

								if (displayAmount === null) return null;

								// Label changes based on status
								const label =
									requestToDelete.status === 'QUOTE_APPROVED'
										? 'Final Approved Amount'
										: requestToDelete.status === 'QUOTE_PENDING'
											? 'Approved Quote Amount'
											: 'Total Amount';

								return (
									<Typography variant='body2' color='textSecondary' gutterBottom>
										<strong>{label}:</strong> {formatCurrency(displayAmount)}
									</Typography>
								);
							})()}

							{/* Show who approved the amount for QUOTE_PENDING */}
							{requestToDelete.status === 'QUOTE_PENDING' && (() => {
								const approvals = requestToDelete.approvals || [];
								const negotiated = [...approvals]
									.reverse()
									.find(a => a.negotiatedPrice !== null && a.negotiatedPrice !== undefined);

								if (!negotiated) return null;

								return (
									<Typography variant='body2' color='textSecondary' gutterBottom>
										<strong>Approved By:</strong>{' '}
										{`${negotiated.approver.firstName} ${negotiated.approver.lastName}`}{' '}
										({negotiated.approver.role})
									</Typography>
								);
							})()}

							{actionError && (
								<Alert severity='error' sx={{ mt: 2 }}>
									{actionError}
								</Alert>
							)}
						</Box>
					)}
				</DialogContent>
				<DialogActions>
					<Button onClick={handleCloseDeleteDialog} disabled={deletingRequest}>
						Cancel
					</Button>
					<Button
						onClick={handleDeleteRequest}
						variant='contained'
						color='error'
						disabled={deletingRequest}
						startIcon={<DeleteIcon />}
					>
						{deletingRequest ? 'Deleting...' : 'Delete'}
					</Button>
				</DialogActions>
			</Dialog>

			<Dialog open={permDeleteDialogOpen} onClose={() => setPermDeleteDialogOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
				<DialogTitle sx={{ fontWeight: 700 }}>Permanently Delete Purchase Request</DialogTitle>
				<DialogContent>
					<Typography>
						Are you sure you want to delete <strong>PR-{permDeleteId?.toString().padStart(4, '0')}</strong>? This cannot be undone.
					</Typography>
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button onClick={() => setPermDeleteDialogOpen(false)}>Cancel</Button>
					<Button variant="contained" color="error" onClick={handleConfirmPermanentDelete}>Delete</Button>
				</DialogActions>
			</Dialog>

			<Dialog open={deleteQuoteDialogOpen} onClose={() => setDeleteQuoteDialogOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
				<DialogTitle sx={{ fontWeight: 700 }}>Delete Quote</DialogTitle>
				<DialogContent>
					<Typography>
						Are you sure you want to delete <strong>Quote #{quoteToDelete?.quoteNumber}</strong>?
					</Typography>
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button onClick={() => setDeleteQuoteDialogOpen(false)}>Cancel</Button>
					<Button variant="contained" color="error" onClick={handleConfirmDeleteQuote}>Delete</Button>
				</DialogActions>
			</Dialog>


			{/* Quote Upload Success Snackbar */}
			<Snackbar
				open={quoteUploadSuccess}
				autoHideDuration={5000}
				onClose={handleCloseSuccessSnackbar}
				anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
			>
				<Alert
					onClose={handleCloseSuccessSnackbar}
					severity='success'
					sx={{ width: '100%', fontSize: '1rem', fontWeight: 600 }}
				>
					✅ Quote Uploaded Successfully!
				</Alert>
			</Snackbar>
			{/* Details Dialog */}
			<Dialog open={detailsOpen} onClose={handleCloseDetails} maxWidth="md" fullWidth fullScreen={isMobile}>
				<DialogTitle>
					Approved Purchase Request Details - {selectedRequest?.prNumber || `PR-${selectedRequest?.id}`}
				</DialogTitle>
				<DialogContent dividers sx={{ position: "relative" }}>
					{selectedRequest && (
						<Box>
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
							<Grid container spacing={2}>
								<Grid item xs={12} sm={6}>
									<Typography variant="body2" color="textSecondary">
										<strong>Department:</strong>
									</Typography>
									<Typography variant="body1">{selectedRequest.department}</Typography>
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant="body2" color="textSecondary">
										<strong>Priority:</strong>
									</Typography>
									<Chip label={selectedRequest.priority} color={getPriorityColor(selectedRequest.priority)} size="small" />
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant="body2" color="textSecondary">
										<strong>Requested By:</strong>
									</Typography>
									<Typography variant="body1">
										{selectedRequest.requester
											? `${selectedRequest.requester.firstName} ${selectedRequest.requester.lastName}`
											: 'Unknown'}
									</Typography>
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant="body2" color="textSecondary">
										<strong>Created Date & Time:</strong>
									</Typography>
									<Typography variant="body1">{formatDateTime(selectedRequest.createdAt || selectedRequest.created_at)}</Typography>
								</Grid>
								<Grid item xs={12} sm={6}>
									<Typography variant="body2" color="textSecondary">
										<strong>Required Date:</strong>
									</Typography>
									<Typography variant="body1">{formatDate(selectedRequest.requiredDate)}</Typography>
								</Grid>
								{(selectedRequest.quotePrice || selectedRequest.totalAmount) ? (
									<Grid item xs={12} sm={6}>
										<Typography variant="body2" color="textSecondary">
											<strong>Total Amount:</strong>
										</Typography>
										<Typography variant="h6" color="primary">
											{formatCurrency(
												selectedRequest.finalApprovedAmount ||
												selectedRequest.ceoNegotiatedAmount ||
												selectedRequest.accountsNegotiatedAmount ||
												selectedRequest.approverNegotiatedAmount ||
												selectedRequest.managerNegotiatedAmount ||
												selectedRequest.quotePrice ||
												selectedRequest.totalAmount
											)}
										</Typography>
									</Grid>
								) : null}
								{approvedQuotePrice && (
									<Grid item xs={12} sm={6}>
										<Typography variant="body2" color="textSecondary">
											<strong>Quoted Price:</strong>
										</Typography>
										<Typography variant="h6" color="success.main">
											{formatCurrency(approvedQuotePrice)}
										</Typography>
									</Grid>
								)}
								{approvedQuoteFile && (
									<Grid item xs={12} sm={6}>
										<Typography variant="body2" color="textSecondary">
											<strong>Quote Document:</strong>
										</Typography>

										<Button
											variant="outlined"
											size="small"
											href={`${API_BASE}/${approvedQuoteFile}`}
											target="_blank"
											rel="noopener noreferrer"
											sx={{ textTransform: 'none' }}
										>
											📎 View Quote File
										</Button>
									</Grid>
								)}

								{approvedByNames.length > 0 && (
									<Grid item xs={6}>
										<Typography variant="body2" color="textSecondary">
											<strong>Approved By:</strong>
										</Typography>
										<Typography variant="body1">
											{approvedByNames.join(', ')}
										</Typography>
									</Grid>
								)}
								{managerReason && (
									<Grid item xs={6}>
										<Typography variant="body2" color="textSecondary">
											<strong>Reason for Quote Approval:</strong>
										</Typography>
										<Typography variant="body1">
											{managerReason}
										</Typography>
									</Grid>
								)}
								{selectedRequest.justification && (
									<Grid item xs={6}>
										<Typography variant="body2" color="textSecondary">
											<strong>Justification:</strong>
										</Typography>
										<Typography variant="body1">{selectedRequest.justification}</Typography>
									</Grid>
								)}
							</Grid>

							{/* Standardized Quote Details Table */}
							{allUploadedQuotes.length > 0 && (
								<>
									<Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 3, mb: 2 }}>
										<DescriptionIcon color="primary" sx={{ opacity: 0.8 }} />
										<Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
											Uploaded Vendor Quotes ({allUploadedQuotes.length})
										</Typography>
									</Box>
									<TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden', mb: 3 }}>
										<Table size="small">
											<TableHead sx={{
												background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
												'& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
											}}>
												<TableRow>
													<TableCell sx={{ color: 'white', fontWeight: 700, width: { xs: '56px', md: 'auto' } }}>S.No</TableCell>
													<TableCell sx={{ color: 'white', fontWeight: 700 }}>Sup Name</TableCell>
													<TableCell align="right" sx={{ color: 'white', fontWeight: 700 }}>Actual Price</TableCell>
													<TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, color: 'white', fontWeight: 700 }}>Final Price</TableCell>
													<TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: 'white', fontWeight: 700 }}>Manager Status</TableCell>
													<TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: 'white', fontWeight: 700 }}>Manager Reason</TableCell>
													<TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: 'white', fontWeight: 700 }}>Accounts Status</TableCell>
													<TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: 'white', fontWeight: 700 }}>Accounts Reason</TableCell>
													<TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: 'white', fontWeight: 700 }}>CEO Approval</TableCell>
													<TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, color: 'white', fontWeight: 700, px: 0.5 }}></TableCell>
												</TableRow>
											</TableHead>
											<TableBody>
												{allUploadedQuotes.map((quote, idx) => {
													const isQuoteExpanded = expandedVendorQuoteIdx === idx;
													const anyQuoteCeoApproved = allUploadedQuotes.some(q => q.ceoApprovedBy);
													const thisQuoteSelectedByCeo = !!quote.ceoApprovedBy;
													const thisQuoteRejectedByCeo = anyQuoteCeoApproved && !thisQuoteSelectedByCeo;

													// Status logic
													const managerStatus = thisQuoteRejectedByCeo ? 'REJECTED'
														: (quote.managerApprovedBy || quote.approverApprovedBy) ? 'APPROVED'
															: (quote.status === "REJECTED" ? 'REJECTED' : 'PENDING');

													const managerReasons = [
														quote.approverApprovalReason,
														quote.managerApprovalReason
													].filter(Boolean).join(", ");

													const accountsStatus = thisQuoteRejectedByCeo ? 'REJECTED'
														: quote.accountsApprovedBy ? 'APPROVED'
															: (quote.status === "REJECTED" ? 'REJECTED' : 'PENDING');

													const ceoStatus = thisQuoteSelectedByCeo ? 'APPROVED' : thisQuoteRejectedByCeo ? 'REJECTED' : 'PENDING';
													const ceoColor = thisQuoteSelectedByCeo ? 'success' : thisQuoteRejectedByCeo ? 'error' : 'warning';

													return (
														<React.Fragment key={idx}>
															<TableRow sx={{
																opacity: thisQuoteRejectedByCeo ? 0.7 : 1,
																bgcolor: thisQuoteSelectedByCeo ? 'rgba(16, 185, 129, 0.04)' : 'inherit',
																borderLeft: thisQuoteSelectedByCeo ? '4px solid #10B981' : 'none'
															}}>
																<TableCell sx={{ fontWeight: 600, color: '#111827' }}>{idx + 1}</TableCell>
																<TableCell>
																	<Typography variant="body2" sx={{ fontWeight: 600, color: '#1e40af' }}>
																		{resolveQuoteSupplierName(quote, selectedRequest) || "-"}
																	</Typography>
																</TableCell>
																<TableCell align="right" sx={{ fontWeight: 500 }}>{formatCurrency(quote.price)}</TableCell>
																<TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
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
																<TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
																	<Chip
																		label={managerStatus}
																		size="small"
																		variant="tonal"
																		color={managerStatus === 'APPROVED' ? 'success' : managerStatus === 'REJECTED' ? 'error' : 'warning'}
																		sx={{ fontWeight: 700, fontSize: '10px' }}
																	/>
																</TableCell>
																<TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, maxWidth: 150 }}>
																	<Typography variant="body2" sx={{ fontSize: '11px', color: '#4B5563', whiteSpace: 'pre-wrap' }}>
																		{managerReasons || "-"}
																	</Typography>
																</TableCell>
																<TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
																	<Chip
																		label={accountsStatus}
																		size="small"
																		variant="tonal"
																		color={accountsStatus === 'APPROVED' ? 'success' : accountsStatus === 'REJECTED' ? 'error' : 'warning'}
																		sx={{ fontWeight: 700, fontSize: '10px' }}
																	/>
																</TableCell>
																<TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, maxWidth: 150 }}>
																	<Typography variant="body2" sx={{ fontSize: '11px', color: '#4B5563', whiteSpace: 'pre-wrap' }}>
																		{quote.accountsApprovalReason || "-"}
																	</Typography>
																</TableCell>
																<TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
																	<Stack direction="row" spacing={1} alignItems="center">
																		<Chip
																			label={ceoStatus}
																			size="small"
																			color={ceoColor}
																			sx={{ fontWeight: 700, fontSize: '10px' }}
																		/>
																		{quote.file && (
																			<Tooltip title="View Document">
																				<IconButton
																					size="small"
																					href={`${API_BASE}/${quote.file}`}
																					target="_blank"
																					sx={{ color: '#1e40af', p: 0.5 }}
																				>
																					<VisibilityIcon sx={{ fontSize: 18 }} />
																				</IconButton>
																			</Tooltip>
																		)}
																	</Stack>
																</TableCell>
																<TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 0.5 }}>
																	<IconButton size="small" onClick={() => setExpandedVendorQuoteIdx(isQuoteExpanded ? null : idx)}>
																		{isQuoteExpanded ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
																	</IconButton>
																</TableCell>
															</TableRow>
															<TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
																<TableCell colSpan={4} sx={{ py: 0 }}>
																	<Collapse in={isQuoteExpanded} timeout="auto" unmountOnExit>
																		<Box sx={{ p: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', mb: 1 }}>
																			<Typography variant="caption" sx={{ fontWeight: 700, color: '#1e293b' }}>Quote No: {quote.quoteNumber || `Quote #${idx + 1}`}</Typography>
																			<Box sx={{ mt: 1, display: 'grid', gap: 1 }}>
																				<Typography variant="body2" sx={{ fontSize: '12px' }}><strong>Final Price:</strong> {quote.ceoApprovedPrice || quote.accountsApprovedPrice || quote.managerApprovedPrice || quote.approverApprovedPrice ? formatCurrency(quote.ceoApprovedPrice || quote.accountsApprovedPrice || quote.managerApprovedPrice || quote.approverApprovedPrice) : '-'}</Typography>
																				<Typography variant="body2" sx={{ fontSize: '12px' }}><strong>Manager:</strong> {managerStatus} {managerReasons ? `- ${managerReasons}` : ''}</Typography>
																				<Typography variant="body2" sx={{ fontSize: '12px' }}><strong>Accounts:</strong> {accountsStatus} {quote.accountsApprovalReason ? `- ${quote.accountsApprovalReason}` : ''}</Typography>
																				<Typography variant="body2" sx={{ fontSize: '12px' }}><strong>CEO:</strong> {ceoStatus}</Typography>
																				{quote.file && (
																					<Button
																						size="small"
																						variant="outlined"
																						href={`${API_BASE}/${quote.file}`}
																						target="_blank"
																						sx={{ width: 'fit-content', textTransform: 'none' }}
																					>
																						View Document
																					</Button>
																				)}
																			</Box>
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
								</>
							)}

							{/* Negotiation Summary Section */}
							{((selectedRequest.managerNegotiatedAmount || selectedRequest.approverNegotiatedAmount || selectedRequest.accountsNegotiatedAmount)) && (
								<Box sx={{ mt: 3, p: 2.5, bgcolor: '#fff7ed', borderRadius: '12px', border: '1px solid #ffedd5' }}>
									<Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#9a3412', mb: 2, textTransform: 'uppercase' }}>
										🤝 Negotiation Summary
									</Typography>

									{/* Negotiated Amounts by Role */}
									<Grid container spacing={2} sx={{ mb: 2 }}>
										{selectedRequest.approverNegotiatedAmount && (
											<Grid item xs={12} sm={4}>
												<Box sx={{ p: 1.5, bgcolor: '#fff', borderRadius: '8px', border: '1px solid #fed7aa', textAlign: 'center' }}>
													<Typography variant="caption" sx={{ color: '#9a3412', fontWeight: 700, display: 'block' }}>Admin Negotiated To</Typography>
													<Typography variant="h6" sx={{ fontWeight: 800, color: '#c2410c' }}>{formatCurrency(selectedRequest.approverNegotiatedAmount)}</Typography>
												</Box>
											</Grid>
										)}
										{selectedRequest.managerNegotiatedAmount && (
											<Grid item xs={12} sm={4}>
												<Box sx={{ p: 1.5, bgcolor: '#fff', borderRadius: '8px', border: '1px solid #fed7aa', textAlign: 'center' }}>
													<Typography variant="caption" sx={{ color: '#9a3412', fontWeight: 700, display: 'block' }}>Manager Negotiated To</Typography>
													<Typography variant="h6" sx={{ fontWeight: 800, color: '#c2410c' }}>{formatCurrency(selectedRequest.managerNegotiatedAmount)}</Typography>
												</Box>
											</Grid>
										)}
										{selectedRequest.accountsNegotiatedAmount && (
											<Grid item xs={12} sm={4}>
												<Box sx={{ p: 1.5, bgcolor: '#fff', borderRadius: '8px', border: '1px solid #fed7aa', textAlign: 'center' }}>
													<Typography variant="caption" sx={{ color: '#9a3412', fontWeight: 700, display: 'block' }}>Accounts Negotiated To</Typography>
													<Typography variant="h6" sx={{ fontWeight: 800, color: '#c2410c' }}>{formatCurrency(selectedRequest.accountsNegotiatedAmount)}</Typography>
												</Box>
											</Grid>
										)}
									</Grid>

									{/* Savings vs Each Quote */}
									{(() => {
										const lowestNegotiated = Math.min(
											...[selectedRequest.approverNegotiatedAmount, selectedRequest.managerNegotiatedAmount, selectedRequest.accountsNegotiatedAmount].filter(Boolean).map(Number)
										);
										// Use adminSelectedQuoteIndex if set, otherwise infer:
										// The negotiated quote is the one with the smallest price that is >= negotiatedAmount.
										// If none qualifies (all cheaper), fall back to the cheapest quote overall.
										let negotiatedFromIdx = selectedRequest.adminSelectedQuoteIndex !== null &&
											selectedRequest.adminSelectedQuoteIndex !== undefined
											? Number(selectedRequest.adminSelectedQuoteIndex)
											: (() => {
												const candidates = allUploadedQuotes
													.map((q, i) => ({ idx: i, price: parseFloat(q.price) }))
													.filter(q => q.price >= lowestNegotiated)
													.sort((a, b) => a.price - b.price);
												if (candidates.length > 0) return candidates[0].idx;
												// fallback: cheapest overall
												const sorted = allUploadedQuotes
													.map((q, i) => ({ idx: i, price: parseFloat(q.price) }))
													.sort((a, b) => a.price - b.price);
												return sorted[0]?.idx ?? 0;
											})();
										return (
											<Box>
												<Typography variant="caption" sx={{ color: '#9a3412', fontWeight: 700, display: 'block', mb: 1 }}>
													Negotiated from Quote:
												</Typography>
												{allUploadedQuotes.map((q, idx) => {
													const qPrice = parseFloat(q.price);
													const isNegotiatedQuote = negotiatedFromIdx === idx;
													// Only show the negotiation arrow/savings for the quote that was actually negotiated
													if (isNegotiatedQuote) {
														const saved = qPrice - lowestNegotiated;
														const savedPct = qPrice > 0 ? Math.abs((saved / qPrice) * 100).toFixed(1) : 0;
														return (
															<Box key={idx} sx={{
																display: 'flex',
																alignItems: isIphoneCompact ? 'flex-start' : 'center',
																flexDirection: isIphoneCompact ? 'column' : 'row',
																gap: 1.5,
																mb: 1,
																p: 1.5,
																bgcolor: '#fef3c7',
																borderRadius: '8px',
																border: '1px solid #fbbf24'
															}}>
																<Box sx={{ minWidth: 110 }}>
																	<Typography variant="caption" sx={{ fontWeight: 700, color: '#92400e' }}>
																		Quote {idx + 1} ⭐ {q.supplier ? `(${q.supplier})` : ''} — Negotiated
																	</Typography>
																	<Typography variant="body2" sx={{ fontWeight: 800, color: '#1e293b', textDecoration: 'line-through', opacity: 0.6 }}>
																		{formatCurrency(qPrice)}
																	</Typography>
																</Box>

																<Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
																	<Typography sx={{ color: '#94a3b8', fontSize: '1.1rem' }}>→</Typography>
																	<Typography variant="body2" sx={{ fontWeight: 800, color: '#c2410c', fontSize: '1.05rem' }}>
																		{formatCurrency(lowestNegotiated)}
																	</Typography>
																</Box>

																<Chip
																	label={saved > 0 ? `Saved ₹${Math.abs(saved).toFixed(0)} (${savedPct}%)` : 'Same price'}
																	size="small"
																	sx={{
																		bgcolor: '#dcfce7',
																		color: '#166534',
																		fontWeight: 700,
																		fontSize: '0.72rem',
																		alignSelf: isIphoneCompact ? 'flex-start' : 'center'
																	}}
																/>
															</Box>
														);
													}
													// For non-negotiated quotes, show them plainly
													return (
														<Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1, p: 1.5, bgcolor: '#fff', borderRadius: '8px', border: '1px solid #fed7aa', opacity: 0.7 }}>
															<Box sx={{ flex: 1 }}>
																<Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b' }}>
																	Quote {idx + 1} {q.supplier ? `(${q.supplier})` : ''} — Not selected
																</Typography>
																<Typography variant="body2" sx={{ fontWeight: 800, color: '#64748b' }}>{formatCurrency(qPrice)}</Typography>
															</Box>
														</Box>
													);
												})}
											</Box>
										);
									})()}
								</Box>
							)}

							<Divider sx={{ my: 2 }} />

							{/* Approved Quotes */}
							{approvedQuotes.length > 0 && (
								<>
									<Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
										Approved Quotes ({approvedQuotes.length})
									</Typography>
									{approvedQuotes.map((q, idx) => (
										<Grid item xs={12} sm={6} md={4} key={idx}>
											<Paper
												variant="outlined"
												sx={{ p: 2, mb: 2, bgcolor: "success.lighter" }}
											>
												<Typography variant="body2" fontWeight={"500"} color="#475569">
													<strong>Quote Number:</strong> {q.quoteNumber}
												</Typography>

												<Typography variant="body2" fontWeight={"500"} color="#475569">
													<strong>Price:</strong> {formatCurrency(q.price)}
												</Typography>

												{/* ✅ CEO Approved */}
												{q.ceoApprovedBy && (
													<Typography
														variant="body2"
														color="success.main"
														sx={{ mt: 0.5 }}
													>
														✔ CEO Approved
													</Typography>
												)}

												{/* ✅ Accounts Approved */}
												{q.accountsApprovedBy && (
													<Typography
														variant="body2"
														color="success.main"
													>
														✔ Accounts Manager Approved
													</Typography>
												)}

												{/* 🔥 Manager Approval Details */}
												{q.managerApprovals && q.managerApprovals.length > 0 && (
													<>
														<Typography
															variant="body2"
															sx={{ mt: 1, fontWeight: 600 }}
															color="#475569"
															fontWeight={"500"}
														>
															Manager Decision:
														</Typography>

														{q.managerApprovals
															.filter((m) => m.status === "APPROVED")
															.map((m, mIndex) => {
																const manager = selectedRequest?.approvals?.find(
																	(a) => a.approverId === m.managerId
																);

																const managerName = manager?.approver
																	? `${manager.approver.firstName} ${manager.approver.lastName}`
																	: `Manager ID ${m.managerId}`;

																return (
																	<Typography
																		key={mIndex}
																		variant="body2"
																		color="text.secondary"
																		sx={{ ml: 1 }}
																	>
																		✔ {managerName} ({m.reason})
																	</Typography>
																);
															})}
													</>
												)}

												{q.file && (
													<Button
														variant="outlined"
														size="small"
														href={`${API_BASE}/${q.file}`}
														target="_blank"
														rel="noopener noreferrer"
														sx={{ mt: 1, textTransform: "none" }}
													>
														📎 View Approved Quote File
													</Button>
												)}
											</Paper>
										</Grid>
									))}
								</>
							)}

							<Divider sx={{ my: 2 }} />

							<Typography variant="h6" gutterBottom>
								Items
							</Typography>
							<TableContainer>
								<Table size="small">
									<TableHead sx={{
										background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
										'& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
									}}>
										<TableRow>
											<TableCell>S.No</TableCell>
											<TableCell>Item Name</TableCell>
											<TableCell align="right">Quantity</TableCell>
										</TableRow>
									</TableHead>
									<TableBody>
										{(selectedRequest.items || []).map((item, idx) => {
											return (
												<React.Fragment key={idx}>
													<TableRow>
														<TableCell>{idx + 1}</TableCell>
														<TableCell>{item.itemDescription || item.itemName}</TableCell>
														<TableCell align="right">{item.quantity}</TableCell>
													</TableRow>
													{item.purchaseImage && (
														<TableRow>
															<TableCell colSpan={3}>
																<Box sx={{ mt: 1, mb: 2 }}>
																	<Typography variant="caption" color="textSecondary" display="block" gutterBottom>
																		Item Image:
																	</Typography>
																	<img
																		src={`${API_BASE}/${item.purchaseImage}`}
																		alt={item.itemDescription || item.itemName}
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
															</TableCell>
														</TableRow>
													)}

													{item.imgUrl && (
														<TableRow>
															<TableCell colSpan={3}>
																<Box sx={{ mt: 1, mb: 2, display: "flex", alignItems: "center", gap: 1 }}>
																	<Typography>Item Image URL</Typography>
																	<a href={item.imgUrl} target="_blank" rel="noopener noreferrer" style={{ color: "blue", textDecoration: "underline" }}>
																		View Image
																	</a>
																</Box>
															</TableCell>
														</TableRow>

													)
													}
													{
														(item.remarks || item.specification) && (
															<TableRow>
																<TableCell colSpan={3}>
																	<Box sx={{ mt: 1, mb: 2, display: "flex", alignItems: "center", gap: 1 }}>
																		<Typography variant="caption" color="textSecondary" display="block" gutterBottom>
																			Item Remarks:
																		</Typography>
																		<Typography variant="body2" color="textSecondary">
																			{item.remarks || item.specification}
																		</Typography>
																	</Box>
																</TableCell>
															</TableRow>
														)
													}

												</React.Fragment>
											);
										})}
									</TableBody>
								</Table>
							</TableContainer>

							{selectedRequest.voiceNotes && selectedRequest.voiceNotes.length > 0 && (
								<>
									<Divider sx={{ my: 2 }} />
									<Typography variant="h6" gutterBottom>
										Voice Notes
									</Typography>
									{selectedRequest.voiceNotes.map((note, idx) => {
										// Reusing existing voice note rendering logic from ProcurementVoice where possible
										return (
											<Paper key={idx} variant="outlined" sx={{ p: 2, mb: 1 }}>
												<Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
													<Typography variant="body2">
														{formatDateTime(note.created_at)} - {note.author ? `${note.author.firstName} ${note.author.lastName}` : 'Unknown'}
													</Typography>
													{!voiceNoteAudioCache[`${selectedRequest.id}-${note.id}`]?.previewUrl && (
														<Button
															size="small"
															startIcon={<PlayIcon />}
															onClick={() => handleLoadVoiceNoteAudio(selectedRequest.id, note)}
															disabled={loadingVoiceNotes[`${selectedRequest.id}-${note.id}`]}
														>
															{loadingVoiceNotes[`${selectedRequest.id}-${note.id}`] ? 'Loading...' : 'Play'}
														</Button>
													)}
												</Stack>
												{voiceNoteAudioCache[`${selectedRequest.id}-${note.id}`]?.previewUrl && (
													<audio controls src={voiceNoteAudioCache[`${selectedRequest.id}-${note.id}`].previewUrl} style={{ width: '100%', marginTop: 8 }} />
												)}
												{note.transcript && (
													<Typography variant="body2" sx={{ mt: 1 }}>
														{note.transcript}
													</Typography>
												)}
											</Paper>
										);
									})}
								</>
							)}

							<Divider sx={{ my: 2 }} />

							<Typography variant="h6" gutterBottom>
								Approval Workflow
							</Typography>
							<List sx={{ bgcolor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0', p: 1 }}>
								{selectedRequest.approvals && selectedRequest.approvals.length > 0 ? (
									[...selectedRequest.approvals]
										.sort((a, b) => {
											const levelDiff = (a.approvalLevel || 0) - (b.approvalLevel || 0);
											if (levelDiff !== 0) return levelDiff;
											return new Date(a.decidedAt || 0) - new Date(b.decidedAt || 0);
										})
										.map((approval, idx) => {
											const approverData = approval.approver || approvers.find(a => a.id === approval.approverId) || {};
											const firstName = approverData.firstName || '';
											const lastName = approverData.lastName || '';
											const fullName = (firstName || lastName) ? `${firstName} ${lastName}`.trim() : `Approver ID ${approval.approverId}`;

											return (
												<ListItem
													key={idx}
													sx={{
														mb: 1,
														bgcolor: 'white',
														borderRadius: '8px',
														boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
														borderLeft: `4px solid ${approval.status === 'APPROVED' ? '#10B981' : approval.status === 'REJECTED' ? '#EF4444' : '#F59E0B'}`
													}}
												>
													<ListItemText
														primary={
															<Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1E293B' }}>
																{getApprovalLevelName(approval.approvalLevel, approverData)} - {fullName}
															</Typography>
														}
														secondary={
															<Typography variant="caption" sx={{ color: '#64748B' }}>
																Status: {approval.status} {approval.decidedAt ? `- ${formatDateTime(approval.decidedAt)}` : ''}
															</Typography>
														}
													/>
													<Chip
														label={approval.status}
														size="small"
														color={
															approval.status === 'APPROVED'
																? 'success'
																: approval.status === 'REJECTED'
																	? 'error'
																	: 'warning'
														}
														sx={{ fontWeight: 700, fontSize: '10px' }}
													/>
												</ListItem>
											);
										})
								) : (
									<ListItem>
										<ListItemText
											primary="No approval Details"
											primaryTypographyProps={{ sx: { color: 'text.secondary', fontStyle: 'italic' } }}
										/>
									</ListItem>
								)}
							</List>
						</Box>
					)}
				</DialogContent>
				<DialogActions>
					<Button
						variant="contained"
						color="primary"
						onClick={() => handleViewPDF(selectedRequest)}
						startIcon={<PictureAsPdfIcon />}
					>
						Download PDF
					</Button>
					<Button onClick={handleCloseDetails}>Close</Button>
				</DialogActions>
			</Dialog>

			{/* Quote Selection / Approval Dialog (from Details Modal) */}
			<Dialog
				open={quoteSelectDialogOpen}
				onClose={() => { setQuoteSelectDialogOpen(false); setQuoteSelectedForApproval(null); }}
				maxWidth="xs"
				fullWidth
			>
				<DialogTitle>
					{userPendingApproval?.approvalLevel === 1 ? 'Select Quote' : 'Approve Quote'}
				</DialogTitle>
				<DialogContent>
					{quoteSelectedForApproval && (
						<Box sx={{ mt: 1 }}>
							<Typography variant="body2" color="textSecondary" gutterBottom>
								<strong>Quote:</strong> {quoteSelectedForApproval.quoteNumber}
							</Typography>
							<Typography variant="h6" color="primary" gutterBottom>
								{formatCurrency(quoteSelectedForApproval.price)}
							</Typography>

							{/* Level 2+ needs reason and optional price negotiation */}
							{userPendingApproval?.approvalLevel >= 2 && (
								<>
									<TextField
										fullWidth
										multiline
										rows={3}
										label="Approval Reason"
										value={quoteApprovalReason}
										onChange={(e) => setQuoteApprovalReason(e.target.value)}
										helperText="Minimum 10 characters required"
										sx={{ mt: 2 }}
										autoFocus
									/>
									<TextField
										fullWidth
										label="Negotiated Price (Optional)"
										type="number"
										value={quoteApprovalPrice}
										onChange={(e) => setQuoteApprovalPrice(e.target.value)}
										placeholder="Leave blank to use original quote price"
										InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
										sx={{ mt: 2 }}
										helperText="Enter a new price if you are negotiating"
									/>
								</>
							)}
						</Box>
					)}
				</DialogContent>
				<DialogActions>
					<Button
						onClick={() => { setQuoteSelectDialogOpen(false); setQuoteSelectedForApproval(null); }}
						disabled={quoteApprovalLoading}
					>
						Cancel
					</Button>
					<Button
						variant="contained"
						color="success"
						disabled={
							quoteApprovalLoading ||
							(userPendingApproval?.approvalLevel >= 2 && quoteApprovalReason.trim().length < 10)
						}
						onClick={async () => {
							if (!quoteSelectedForApproval || !selectedRequest) return;
							setQuoteApprovalLoading(true);
							try {
								const price = quoteApprovalPrice ? parseFloat(quoteApprovalPrice) : undefined;
								await dispatch(approveQuote({
									prId: selectedRequest.id,
									quoteNumber: quoteSelectedForApproval.quoteNumber,
									reason: quoteApprovalReason || undefined,
									price
								})).unwrap();
								setQuoteSelectDialogOpen(false);
								setQuoteSelectedForApproval(null);
								setQuoteApprovalReason('');
								setQuoteApprovalPrice('');
							} finally {
								setQuoteApprovalLoading(false);
							}
						}}
					>
						{quoteApprovalLoading ? 'Submitting...' : (userPendingApproval?.approvalLevel === 1 ? 'Confirm Selection' : 'Confirm Approval')}
					</Button>
				</DialogActions>
			</Dialog>

			{/* Approval Action Dialog (Review Card) */}
			<Dialog
				open={isApprovalActionOpen}
				onClose={() => setIsApprovalActionOpen(false)}
				maxWidth="sm"
				fullWidth
				PaperProps={{
					sx: { borderRadius: '20px', overflow: 'hidden' }
				}}
			>
				<DialogTitle sx={{ bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', py: 2 }}>
					<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
						<Typography variant="h6" sx={{ fontWeight: 800, color: '#1e293b' }}>
							Approve Purchase Request
						</Typography>
						<IconButton onClick={() => setIsApprovalActionOpen(false)} size="small">
							<CloseIcon />
						</IconButton>
					</Box>
				</DialogTitle>
				<DialogContent sx={{ p: 0 }}>
					{selectedApprovalRequest && (
						<Box sx={{ p: 3 }}>
							<Card elevation={0} sx={{ border: 'none', bgcolor: '#fff' }}>
								{/* Summary Header */}
								<Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
									<Box>
										<Typography variant="h5" sx={{ fontWeight: 800, color: '#1e293b' }}>
											{selectedApprovalRequest.prNumber}
										</Typography>
										<Typography variant="body2" sx={{ color: '#64748b', fontWeight: 600 }}>
											{selectedApprovalRequest.department}
										</Typography>
									</Box>
									<Chip
										label={selectedApprovalRequest.priority}
										size="small"
										sx={{
											bgcolor: selectedApprovalRequest.priority?.toLowerCase() === 'high' ? '#fee2e2' : '#f0f9ff',
											color: selectedApprovalRequest.priority?.toLowerCase() === 'high' ? '#b91c1c' : '#0369a1',
											fontWeight: 700
										}}
									/>
								</Box>

								{/* Details Grid */}
								<Grid container spacing={2} sx={{ mb: 3 }}>
									<Grid item xs={6}>
										<Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
											Requested Date
										</Typography>
										<Typography variant="body2" sx={{ fontWeight: 600 }}>
											{formatDate(selectedApprovalRequest.createdAt || selectedApprovalRequest.created_at)}
										</Typography>
									</Grid>
									{/* <Grid item xs={6}>
										<Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
											Total Amount
										</Typography>
										<Typography variant="body2" sx={{ fontWeight: 700, color: '#2563eb' }}>
											{formatCurrency(selectedApprovalRequest.totalAmount || 0)}
										</Typography>
									</Grid> */}
								</Grid>

								{/* Items List */}
								<Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', mb: 1, display: 'block' }}>
									Items ({selectedApprovalRequest.items?.length})
								</Typography>
								<Stack spacing={1} sx={{ mb: 3 }}>
									{(selectedApprovalRequest.items || []).map((item, idx) => (
										<Box key={idx} sx={{ p: 1.5, bgcolor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between' }}>
											<Typography variant="body2" sx={{ fontWeight: 700 }}>{item.itemName || item.itemDescription}</Typography>
											<Typography variant="body2" sx={{ fontWeight: 800, color: '#64748b' }}>qty: {item.quantity}</Typography>
										</Box>
									))}
								</Stack>

								{/* Quote Selection Section for Admin */}
								{selectedApprovalRequest.quoteDocument && (
									<Box sx={{ mb: 3 }}>
										<Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', mb: 1, display: 'block' }}>
											Uploaded Vendor Quotes
										</Typography>
										<Grid container spacing={2}>
											{(() => {
												try {
													const quoteData = JSON.parse(selectedApprovalRequest.quoteDocument);
													const quotes = quoteData.quotes || [];
													return quotes.map((q, idx) => {
														const isSelected = selectedApprovalRequest.adminSelectedQuoteIndex === idx;
														return (
															<Grid item xs={12} key={idx}>
																<Paper
																	variant="outlined"
																	sx={{
																		p: 2,
																		borderRadius: '12px',
																		bgcolor: isSelected ? '#f0fdf4' : '#f8fafc',
																		border: isSelected ? '2px solid #10b981' : '1px solid #e2e8f0',
																		position: 'relative'
																	}}
																>
																	{isSelected && (
																		<Chip
																			label="Admin Selected"
																			size="small"
																			sx={{ position: 'absolute', top: -10, right: 10, bgcolor: '#10b981', color: '#fff', fontWeight: 800 }}
																		/>
																	)}
																	<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
																		<Box>
																			<Typography variant="subtitle2" sx={{ fontWeight: 800 }}>{q.quoteNumber || `Quote #${idx + 1}`}</Typography>
																			<Typography variant="h6" sx={{ color: isSelected ? '#16a34a' : '#475569', fontWeight: 800 }}>{formatCurrency(q.price)}</Typography>
																		</Box>
																		{user?.role?.toUpperCase() === 'ADMIN' && (selectedApprovalRequest.status || '').toUpperCase() === 'QUOTE_PENDING' && !isSelected && (
																			<Button
																				variant="contained"
																				color="success"
																				size="small"
																				onClick={() => {
																					dispatch(approveQuote({ prId: selectedApprovalRequest.id, quoteNumber: q.quoteNumber }));
																					setIsApprovalActionOpen(false);
																				}}
																				sx={{ fontWeight: 700, borderRadius: '8px' }}
																			>
																				Select & Approve
																			</Button>
																		)}
																	</Box>
																</Paper>
															</Grid>
														);
													});
												} catch (e) {
													return null;
												}
											})()}
										</Grid>
									</Box>
								)}
								<Grid container spacing={3} sx={{ mt: 1 }}>
									{/* Left Side: Item Image */}
									<Grid item xs={12} sm={4}>
										{selectedApprovalRequest.items[0]?.purchaseImage ? (
											<Box
												sx={{
													p: 2,
													bgcolor: '#fffbeb',
													borderRadius: '12px',
													border: '1px solid #fef3c7',
													display: 'flex',
													flexDirection: 'column',
													alignItems: 'center',
													gap: 1,
													height: '100%',
													minHeight: '160px',
													justifyContent: 'center'
												}}
											>
												<Typography variant="caption" sx={{ color: '#92400e', fontWeight: 800, textTransform: 'uppercase', mb: 1 }}>
													Item Image
												</Typography>
												<Box
													component="img"
													src={`${API_BASE}/${selectedApprovalRequest.items[0]?.purchaseImage}`}
													alt="Item"
													sx={{
														width: '100%',
														maxHeight: '120px',
														objectFit: 'contain',
														borderRadius: '8px',
														boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
														cursor: 'pointer'
													}}
													onClick={() => window.open(`${API_BASE}/${selectedApprovalRequest.items[0]?.purchaseImage}`, '_blank')}
												/>
											</Box>
										) : (
											<Box
												sx={{
													p: 2,
													bgcolor: '#f8fafc',
													borderRadius: '12px',
													border: '1px dashed #e2e8f0',
													height: '100%',
													display: 'flex',
													alignItems: 'center',
													justifyContent: 'center'
												}}
											>
												<Typography variant="caption" color="textSecondary">No Image</Typography>
											</Box>
										)}
									</Grid>

									{/* Right Side: Approval Actions */}
									<Grid item xs={12} sm={8}>
										<Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: '100%', justifyContent: 'center' }}>
											{/* Reason Section for Quote Approval */}
											{(selectedApprovalRequest.status || '').toUpperCase() === 'QUOTE_SUBMITTED' && (
												<Box>
													<TextField
														fullWidth
														multiline
														rows={2}
														placeholder="Enter approval reason (minimum 10 characters)..."
														value={reasonText}
														onChange={(e) => setReasonText(e.target.value)}
														sx={{ mb: 2, '& .MuiOutlinedInput-root': { borderRadius: '12px' } }}
													/>

													{/* Negotiation Field for Manager/Accounts/CEO */}
													{(['MANAGER', 'CEO', 'ADMIN'].includes(user?.role?.toUpperCase())) && (
														<TextField
															fullWidth
															label="Negotiated Price (Optional)"
															type="number"
															value={negotiatedAmount}
															onChange={(e) => setNegotiatedAmount(e.target.value)}
															placeholder="Leave blank to use original quote price"
															InputProps={{
																startAdornment: <InputAdornment position="start">₹</InputAdornment>,
																sx: { borderRadius: '12px' }
															}}
															sx={{ mb: 1 }}
															helperText="Enter a negotiated price if applicable"
														/>
													)}
												</Box>
											)}

											{/* Action Buttons */}
											<Stack direction="row" spacing={2}>
												{(!(user?.role?.toUpperCase() === 'ADMIN' && (selectedApprovalRequest.status || '').toUpperCase() === 'QUOTE_PENDING')) && (
													<Button
														fullWidth
														variant="contained"
														color="success"
														disabled={
															loading ||
															((selectedApprovalRequest.status || '').toUpperCase() === 'QUOTE_SUBMITTED' && reasonText.trim().length < 10) ||
															((selectedApprovalRequest.status || '').toUpperCase() === 'QUOTE_SUBMITTED' &&
																selectedApprovalRequest.approvals?.find(a => a.status === 'PENDING')?.approverId !== user.id)
														}
														onClick={async () => {
															if ((selectedApprovalRequest.status || '').toUpperCase() === 'QUOTE_SUBMITTED') {
																const quoteData = JSON.parse(selectedApprovalRequest.quoteDocument);
																const selectedQuote = quoteData.quotes[selectedApprovalRequest.adminSelectedQuoteIndex];

																// Use negotiated amount if provided, otherwise original quote price
																const finalPrice = negotiatedAmount && parseFloat(negotiatedAmount) > 0
																	? parseFloat(negotiatedAmount)
																	: selectedQuote.price;

																await dispatch(approveQuote({
																	prId: selectedApprovalRequest.id,
																	quoteNumber: selectedQuote.quoteNumber,
																	reason: reasonText,
																	price: finalPrice
																})).unwrap();
																setReasonText('');
																setNegotiatedAmount('');
															} else {
																await handleStatusUpdate(selectedApprovalRequest.id, 'approve');
															}
															setIsApprovalActionOpen(false);
														}}
														sx={{ py: 2, borderRadius: '12px', fontWeight: 800, fontSize: '0.95rem', backgroundColor: '#10b981', '&:hover': { backgroundColor: '#059669' } }}
													>
														Approve Request
													</Button>
												)}
												<Button
													fullWidth
													variant="outlined"
													color="error"
													disabled={loading}
													onClick={async () => {
														await handleStatusUpdate(selectedApprovalRequest.id, 'reject');
														setIsApprovalActionOpen(false);
													}}
													sx={{ py: 2, borderRadius: '12px', fontWeight: 800, fontSize: '0.95rem', border: '2px solid', '&:hover': { border: '2px solid' } }}
												>
													Reject
												</Button>
											</Stack>
										</Box>
									</Grid>
								</Grid>
							</Card>
						</Box>
					)}
				</DialogContent>
			</Dialog>

			{/* Negotiation Dialog */}
			<Dialog
				open={negotiationDialogOpen}
				onClose={() => setNegotiationDialogOpen(false)}
				maxWidth="sm"
				fullWidth
				PaperProps={{ sx: { borderRadius: '16px' } }}
			>
				<DialogTitle sx={{ fontWeight: 800, color: '#1e3a8a' }}>
					Negotiate Quote Amount
					{selectedQuote && (() => {
						const selEntry = quoteEntries.find(q => q.quoteNumber === selectedQuote);
						if (!selEntry) return null;
						const selPrice = parseFloat(String(selEntry.approverApprovedPrice || selEntry.price || 0).replace(/,/g, ''));
						return (
							<Typography variant="body2" sx={{ fontWeight: 600, color: '#475569', mt: 0.5 }}>
								{selectedQuote} — {resolveQuoteSupplierName(selEntry, selectedRequestForQuote) || 'Unknown Supplier'} — ₹{selPrice.toLocaleString()}
							</Typography>
						);
					})()}
				</DialogTitle>
				<DialogContent dividers>
					<Box sx={{ mb: 3 }}>
						<Typography variant="subtitle2" color="textSecondary" gutterBottom>
							Items in {negotiationPR?.prNumber}
						</Typography>
						<Stack spacing={2}>
							{negotiationPR?.items?.map((item, idx) => (
								<Box key={idx} sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
									<Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>{item.itemDescription || item.itemName}</Typography>
									<Grid container spacing={2} alignItems={isIphoneCompact ? 'flex-start' : 'center'} flexDirection={isIphoneCompact ? 'column' : 'row'} gap={isIphoneCompact ? 1 : 0}>
										<Grid item xs={isIphoneCompact ? 12 : 6}>
											<Typography variant="caption" color="textSecondary">Original: ₹{(() => { const unitPrice = parseFloat(item.unitPrice) || 0; const qty = parseFloat(item.quantity) || 1; const itemTotal = unitPrice * qty; if (itemTotal > 0) return itemTotal.toFixed(2); const cnt = negotiationPR?.items?.length || 1; const selEntry = quoteEntries.find(q => q.quoteNumber === selectedQuote); const basePrice = parseFloat(String(selEntry?.approverApprovedPrice || selEntry?.price || negotiationPR?.quotePrice || 0).replace(/,/g, '')); return (basePrice / cnt).toFixed(2); })()}</Typography>
										</Grid>
										<Grid item xs={isIphoneCompact ? 12 : 6}>
											<TextField
												fullWidth
												size="small"
												label="Negotiated Price"
												type="number"
												value={negotiatedItemPrices?.[idx] || ''}
												onChange={(e) => {
													const newPrices = { ...negotiatedItemPrices, [idx]: e.target.value };
													setNegotiatedItemPrices(newPrices);
													// Update total
													const total = Object.values(newPrices).reduce((sum, val) => sum + (parseFloat(val) || 0), 0);
													setNegotiatedAmount(total.toFixed(2));
												}}
												InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
											/>
										</Grid>
									</Grid>
								</Box>
							))}
						</Stack>
					</Box>

					<Box sx={{ p: 2, bgcolor: '#fffbed', borderRadius: '12px', border: '1px solid #fef3c7', mt: 2 }}>
						<Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#92400e' }}>
							Proposed Total: ₹{negotiatedAmount}
						</Typography>
					</Box>
				</DialogContent>
				<DialogActions sx={{ p: 2, bgcolor: '#f8fafc' }}>
					<Button onClick={() => setNegotiationDialogOpen(false)} sx={{ fontWeight: 700, color: '#64748b' }}>
						Cancel
					</Button>
					<Button
						variant="contained"
						onClick={handleNegotiationSubmit}
						disabled={submittingNegotiation || !negotiatedAmount}
						sx={{
							bgcolor: '#1e3a8a',
							fontWeight: 700,
							px: 3,
							'&:hover': { bgcolor: '#1e40af' }
						}}
					>
						{submittingNegotiation ? 'Submitting...' : 'Submit Negotiation'}
					</Button>
				</DialogActions>
			</Dialog>

			<PRanalytics />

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
	);
};

export default ProcurementWorkflow;
