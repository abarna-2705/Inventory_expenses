import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Collapse,
    Divider,
    FormControl,
    Grid,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Snackbar,
    Stack,
    Step,
    StepLabel,
    Stepper,
    TextField,
    Typography,
    Autocomplete,
    useMediaQuery,
    useTheme
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import SendIcon from '@mui/icons-material/Send';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import TravelExploreIcon from '@mui/icons-material/TravelExplore';
import HotelIcon from '@mui/icons-material/Hotel';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { advanceRequestAPI, travelRequestAPI, accommodationRequestAPI } from '../../services/api';

// ─── Constants ────────────────────────────────────────────────────────────────

const TABS = [
    { id: 'advance', label: 'Advance Request', icon: <AccountBalanceWalletIcon sx={{ fontSize: 18 }} /> },
    { id: 'travel', label: 'Travel Booking', icon: <TravelExploreIcon sx={{ fontSize: 18 }} /> },
    { id: 'accommodation', label: 'Accommodation Booking', icon: <HotelIcon sx={{ fontSize: 18 }} /> },
];

// ─── Advance Request constants ────────────────────────────────────────────────
const ADVANCE_PURPOSE_OPTIONS = ['Traveling', 'Living expenses', 'Local Travel', 'Misc', 'Others'];
const defaultAdvancePurposeLine = { purpose: '', othersDescription: '', amount: '' };

// ─── Travel Booking constants ─────────────────────────────────────────────────
const TRAVEL_CATEGORY_OPTIONS = ['Air Travel', 'Train Travel', 'Bus Travel'];
const TICKET_TYPE_OPTIONS = ['Going', 'Return'];
const PRIORITY_OPTIONS = ['Low', 'Medium', 'High', 'Urgent'];
const defaultTravelLine = {
    category: '', amount: '', from: '', to: '', notes: '',
    ticketType: '', ticketTime: '', reqPriority: 'Medium',
    reqRequiredDate: '', reqSpecification: '', ticketDetailsFile: null, ticketDetailsPath: '',
};

// ─── Accommodation constants ──────────────────────────────────────────────────
const defaultAccomLine = { hotel_name: '', location: '', checkIn: '', checkOut: '', costPerDay: '', specification: '', image: null };

// ─── Helpers ──────────────────────────────────────────────────────────────────
const calcDays = (checkIn, checkOut) => {
    if (!checkIn || !checkOut) return 0;
    const diff = (new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24);
    if (diff > 0) return diff;
    if (diff === 0) return 1; // same-day stay counts as 1 day
    return 0; // checkout before checkin -> invalid
};

const formatDateDisplay = (value) => {
    if (!value) return '-';
    const raw = String(value).trim();
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return `${String(parsed.getDate()).padStart(2, '0')}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${parsed.getFullYear()}`;
};

// Ensures any date value becomes a strict 'YYYY-MM-DD' string for <input type="date">
const toISODateInput = (value) => {
    if (!value) return '';
    const raw = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return '';
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

// Letters + spaces only (also allows common place-name chars like . and -)
const sanitizeLettersOnly = (value) => (value || '').replace(/[^A-Za-z\s.\-]/g, '');

// Digits + single decimal point only
const sanitizeNumberOnly = (value) => {
    let cleaned = (value || '').replace(/[^0-9.]/g, '');
    // prevent multiple decimal points
    const parts = cleaned.split('.');
    if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');
    return cleaned;
};

const splitLocation = (locationValue) => {
    const raw = String(locationValue || '').trim();
    if (!raw) return { from: '', to: '' };
    if (raw.includes('->')) {
        const [from, to] = raw.split('->').map((v) => String(v || '').trim());
        return { from: from || '', to: to || '' };
    }
    if (raw.includes('→')) {
        const [from, to] = raw.split('→').map((v) => String(v || '').trim());
        return { from: from || '', to: to || '' };
    }
    return { from: raw, to: '' };
};

const parsePurposeLinesFromRequest = (request) => {
    const rawValue = request?.purposeLines ?? request?.purpose_lines ?? [];
    if (Array.isArray(rawValue)) return rawValue;
    if (typeof rawValue === 'string') {
        try {
            const parsed = JSON.parse(rawValue);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

const parseLineItems = (lineItems) => {
    if (!lineItems) return [{ ...defaultTravelLine }];
    if (Array.isArray(lineItems) && lineItems.length > 0) {
        return lineItems.map((item) => ({ ...defaultTravelLine, ...item, ticketDetailsFile: null }));
    }
    try {
        const parsed = JSON.parse(lineItems);
        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map((item) => ({ ...defaultTravelLine, ...item, ticketDetailsFile: null }));
        }
    } catch {
        // no-op
    }
    return [{ ...defaultTravelLine }];
};

const parseAccomLinesFromRequest = (request) => {
    const rawValue = request?.accomLines ?? request?.accom_lines ?? [];
    if (Array.isArray(rawValue)) return rawValue;
    if (typeof rawValue === 'string') {
        try {
            const parsed = JSON.parse(rawValue);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

// ─── Workflow Helpers ─────────────────────────────────────────────────────────
const getAdvanceWorkflowSteps = (user) => {
    const role = (user?.role || '').toUpperCase();
    const dept = (user?.department || '').toLowerCase();
    const isFinanceDept = dept === 'accounts' || dept === 'finance';
    if (isFinanceDept && role === 'STAFF') return ['Create Advance Request', 'Finance Dept Manager', 'CEO Approve', 'Payment Clearance'];
    if (isFinanceDept && role === 'MANAGER') return ['Create Advance Request', 'CEO Approve', 'Payment Clearance'];
    if (role === 'STAFF') return ['Create Advance Request', 'Manager', 'CEO Approve', 'Payment Clearance'];
    return ['Create Advance Request', 'Finance Dept Manager', 'CEO Approve', 'Payment Clearance'];
};

const getTravelWorkflowSteps = (user) => {
    const role = (user?.role || '').toUpperCase();
    const dept = (user?.department || '').toLowerCase();
    const isFinanceDept = dept === 'accounts' || dept === 'finance';
    if (isFinanceDept && role === 'STAFF') return ['Draft', 'Finance Dept Manager', 'Ticket Submitted to User'];
    if (isFinanceDept && role === 'MANAGER') return ['Draft', 'Finance Dept Staff', 'Finance Dept Manager', 'Ticket Submitted to User'];
    if (role === 'STAFF') return ['Draft', 'Manager', 'Finance Dept Staff', 'Finance Dept Manager', 'Ticket Submitted to User'];
    return ['Draft', 'Finance Dept Staff', 'Payment Cleared', 'Ticket Submitted to User'];
};

const getAccomWorkflowSteps = (user) => {
    const role = (user?.role || '').toUpperCase();
    const dept = (user?.department || '').toLowerCase();
    const isFinanceDept = dept === 'accounts' || dept === 'finance';
    if (isFinanceDept && role === 'STAFF') return ['Draft', 'Finance Dept Manager', 'Confirmed'];
    if (isFinanceDept && role === 'MANAGER') return ['Draft', 'Finance Dept Staff', 'Finance Dept Manager', 'Confirmed'];
    if (role === 'STAFF') return ['Draft', 'Manager', 'Finance Dept Staff', 'Finance Dept Manager', 'Confirmed'];
    return ['Draft', 'Finance Dept Staff', 'Finance Dept Manager', 'Confirmed'];
};

// ─── Shared Micro-Components ──────────────────────────────────────────────────
const statusChipSx = (bg, color) => ({
    backgroundColor: bg, color, fontWeight: 800, letterSpacing: 0.4, borderRadius: '10px',
    '& .MuiChip-label': { px: 1.2, py: 0.2 },
});

const SectionHeader = ({ icon, title, subtitle, noMargin = false }) => (
    <Stack direction="row" spacing={1.2} alignItems="center" mb={noMargin ? 0 : 2.2}>
        <Box sx={{
            width: 38, height: 38, borderRadius: 2,
            background: 'linear-gradient(135deg, rgba(11,121,255,0.15) 0%, rgba(0,95,163,0.15) 100%)',
            color: '#0b79ff', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
            {icon}
        </Box>
        <Box>
            <Typography sx={{ fontWeight: 900, fontSize: 18 }}>{title}</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{subtitle}</Typography>
        </Box>
    </Stack>
);

const SummaryRow = ({ label, value, highlight = false }) => (
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Typography sx={{ color: 'text.secondary', fontSize: 12.5, fontWeight: 600, flexShrink: 0 }}>{label}</Typography>
        <Typography sx={{ fontWeight: highlight ? 900 : 700, color: highlight ? '#0b79ff' : 'text.primary', fontSize: 13.5, textAlign: 'right' }}>
            {value}
        </Typography>
    </Stack>
);

const AvatarBadge = ({ icon }) => (
    <Box sx={{
        width: 54, height: 54, borderRadius: 3,
        background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.36)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(6px)',
    }}>
        {icon}
    </Box>
);

const ErrorText = ({ text }) => (
    <Typography sx={{ color: '#d32f2f', fontSize: 12, mt: 0.7, ml: 0.2 }}>{text}</Typography>
);

// ─── Reusable Trip Purpose Dropdown ──────────────────────────────────────────
const TripPurposeDropdown = ({ value, existingTrips, errors, formatDateDisplay, toISODateInput, onChange, onTripSelect }) => {
    const [open, setOpen] = React.useState(false);
    const ref = React.useRef(null);
    const inputRef = React.useRef(null);

    React.useEffect(() => {
        const handleClickOutside = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Exclude trips that already have all three request types — nothing left to create
    const filteredTrips = existingTrips.filter(t => {
        if (t.hasAdvance && t.hasTravel && t.hasAccommodation) return false;
        if (!value) return true;
        return t.tripPurpose.toLowerCase().includes(value.toLowerCase());
    });

    const hasError = Boolean(errors?.tripPurpose);

    return (
        <div ref={ref} style={{ position: 'relative', width: '100%' }}>
            {/* Label */}
            <label style={{
                display: 'block', fontSize: '12px', fontWeight: 600,
                color: hasError ? '#d32f2f' : '#5A6A85', marginBottom: '4px',
                fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}>
                Trip Purpose
            </label>
            {/* Input box */}
            <div
                style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    height: '56px', padding: '0 14px',
                    border: `1px solid ${hasError ? '#d32f2f' : open ? '#0b79ff' : '#c7d2db'}`,
                    borderRadius: '8px', backgroundColor: '#fff',
                    boxShadow: open ? '0 0 0 3px rgba(11,121,255,0.08)' : 'none',
                    cursor: 'text', transition: 'all 0.2s',
                }}
                onClick={() => { setOpen(true); inputRef.current?.focus(); }}
            >
                <input
                    ref={inputRef}
                    type="text"
                    value={value}
                    placeholder="Type new or select an existing trip"
                    onChange={(e) => { onChange(e.target.value); setOpen(true); }}
                    onFocus={() => setOpen(true)}
                    style={{
                        flex: 1, border: 'none', outline: 'none',
                        fontSize: '14px', fontWeight: 600, color: '#2A3547',
                        background: 'transparent', fontFamily: "'Plus Jakarta Sans', sans-serif",
                    }}
                />
                <svg
                    style={{
                        width: '20px', height: '20px', color: '#9ca3af', flexShrink: 0,
                        transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.3s',
                    }}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </div>

            {/* Dropdown list */}
            {open && filteredTrips.length > 0 && (
                <div style={{
                    position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0,
                    backgroundColor: '#fff', border: '1px solid #E2E8F0',
                    borderRadius: '12px', boxShadow: '0 10px 40px -10px rgba(0,0,0,0.2)',
                    zIndex: 1000,
                    maxHeight: '340px',        // ✅ was 240px — now fits ~4-5 items before scrolling
                    overflowY: 'auto',      // ✅ explicit instead of relying on shorthand + override
                }}>
                    {filteredTrips.map((trip, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                onTripSelect(trip);
                                setOpen(false);
                            }}
                            style={{
                                width: '100%', textAlign: 'left', padding: '12px 18px',
                                border: 'none', borderBottom: '1px solid #f1f5f9',
                                background: value === trip.tripPurpose ? '#ECF2FF' : '#fff',
                                cursor: 'pointer', transition: 'background 0.15s',
                                fontFamily: "'Plus Jakarta Sans', sans-serif",
                            }}
                            onMouseEnter={e => { if (value !== trip.tripPurpose) e.currentTarget.style.background = '#f0f7ff'; }}
                            onMouseLeave={e => { if (value !== trip.tripPurpose) e.currentTarget.style.background = '#fff'; }}
                        >
                            <div style={{ fontSize: '13px', fontWeight: 700, color: value === trip.tripPurpose ? '#0b79ff' : '#2A3547' }}>
                                {trip.tripPurpose}
                            </div>
                            <div style={{ fontSize: '11px', fontWeight: 600, color: '#64748B', marginTop: '2px' }}>
                                {formatDateDisplay(trip.startDate)} – {formatDateDisplay(trip.endDate)} &bull; {trip.from} &rarr; {trip.to}
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {/* Helper / Error text */}
            <span style={{
                display: 'block', fontSize: '11px', marginTop: '4px',
                color: hasError ? '#d32f2f' : '#9ca3af',
                fontFamily: "'Plus Jakarta Sans', sans-serif",
            }}>
                {errors?.tripPurpose || 'Type new or select an existing trip'}
            </span>
        </div>
    );
};

// ─── Main Component ───────────────────────────────────────────────────────────
const ExpenseReqCreation = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const { user } = useSelector((state) => state.auth);
    const navigate = useNavigate();
    const location = useLocation();
    const activeFormCardRef = useRef(null);

    const isEditing = Boolean(location.state?.isEditing);
    const requestId = location.state?.requestId || location.state?.request?.id;

    // Detect active tab from route path
    const activeTabByPath = useMemo(() => {
        if (location.pathname.includes('travel_expenses_req')) return 'travel';
        if (location.pathname.includes('advance_request')) return 'advance';
        if (location.pathname.includes('create_accommodation_req')) return 'accommodation';
        return location.state?.tab || 'advance';
    }, [location.pathname, location.state]);

    const [activeTab, setActiveTab] = useState(activeTabByPath);
    useEffect(() => {
        setActiveTab(activeTabByPath);
    }, [activeTabByPath]);

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingRequest, setIsLoadingRequest] = useState(false);
    const [errors, setErrors] = useState({});

    const [existingTrips, setExistingTrips] = useState([]);

    useEffect(() => {
        const fetchPastTrips = async () => {
            if (isEditing) return;
            try {
                const [advRes, travRes, accomRes] = await Promise.all([
                    advanceRequestAPI.getMyRequests().catch(() => null),
                    travelRequestAPI.getMyRequests().catch(() => null),
                    accommodationRequestAPI.getMyRequests().catch(() => null)
                ]);

                const tripsMap = new Map();

                const processRequests = (requests, type) => {
                    if (!requests || !requests.data?.success) return;
                    requests.data.data.forEach(req => {
                        if (req.status === 'deleted' || req.isDeleted) return;

                        let from = '', to = '';
                        if (type === 'advance' && req.location) {
                            const pts = splitLocation(req.location);
                            from = pts.from; to = pts.to;
                        } else {
                            from = req.from || '';
                            to = req.to || '';
                        }

                        const tripPurpose = (req.tripPurpose || '').trim();
                        const startDate = toISODateInput(req.startDate);
                        const endDate = toISODateInput(req.endDate);

                        if (!tripPurpose) return;

                        const key = `${tripPurpose}|${startDate}|${endDate}`.toLowerCase();
                        if (!tripsMap.has(key)) {
                            tripsMap.set(key, {
                                tripPurpose, startDate, endDate, from, to,
                                hasAdvance: false, hasTravel: false, hasAccommodation: false,
                            });
                        }

                        const trip = tripsMap.get(key);
                        if (type === 'advance') trip.hasAdvance = true;
                        if (type === 'travel') trip.hasTravel = true;
                        if (type === 'accommodation') trip.hasAccommodation = true;
                    });
                };

                processRequests(advRes, 'advance');
                processRequests(travRes, 'travel');
                processRequests(accomRes, 'accommodation');

                const uniqueTrips = Array.from(tripsMap.values()).sort((a, b) => {
                    return new Date(b.startDate || 0) - new Date(a.startDate || 0);
                });

                setExistingTrips(uniqueTrips);
            } catch (err) {
                console.error("Failed to fetch past trips for dropdown", err);
            }
        };
        fetchPastTrips();
    }, [isEditing]);

    // ── Shared Trip Details ───────────────────────────────────────────────────
    const [tripDetails, setTripDetails] = useState({
        tripPurpose: location.state?.tripPurpose || '',
        startDate: location.state?.startDate || '',
        endDate: location.state?.endDate || '',
        from: location.state?.from || '',
        to: location.state?.to || '',
    });

    const handleTripChange = (field, value) => {
        setTripDetails(prev => ({ ...prev, [field]: value }));
        setErrors(prev => { const n = { ...prev }; delete n[field]; return n; });
    };

    const tripDurationDays = useMemo(
        () => calcDays(tripDetails.startDate, tripDetails.endDate),
        [tripDetails.startDate, tripDetails.endDate]
    );

    // ── Advance Request state ─────────────────────────────────────────────────
    const [isLumpSum, setIsLumpSum] = useState(true);
    const [advanceData, setAdvanceData] = useState({
        description: '',
        totalAmount: '',
        justification: '',
        purposeLines: [{ ...defaultAdvancePurposeLine }],
        priority: 'Medium',
        // Topup state
        isExtension: false,
        topUpType: 'same-trip',
        topUpStartDate: '',
        topUpEndDate: '',
        originalStartDate: '',
        originalEndDate: '',
        originalRequestCode: '',
        originalAmount: '',
        originalPaymentImage: '',
        paymentHistory: [],
    });

    const advanceTotal = useMemo(() =>
        isLumpSum
            ? (parseFloat(advanceData.totalAmount) || 0)
            : advanceData.purposeLines.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0),
        [advanceData, isLumpSum]
    );

    const handleAdvanceDataChange = (field, value) => {
        setAdvanceData(prev => {
            const next = { ...prev, [field]: value };
            if (field === 'topUpType') {
                next.isExtension = value === 'extend';
            }
            return next;
        });
    };

    const handleAdvanceLineChange = (index, field, value) => {
        setAdvanceData(prev => {
            const updated = [...prev.purposeLines];
            updated[index] = { ...updated[index], [field]: value };
            if (field === 'purpose' && value !== 'Others') updated[index].othersDescription = '';
            return { ...prev, purposeLines: updated };
        });
    };

    // ── Travel Booking state ──────────────────────────────────────────────────
    const [travelData, setTravelData] = useState({
        priority: 'Medium',
        justification: '',
        specification: '',
        lineItems: [{ ...defaultTravelLine }],
    });

    const travelTotal = useMemo(() =>
        travelData.lineItems.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0),
        [travelData.lineItems]
    );

    const handleTravelLineChange = (index, field, value) => {
        setTravelData(prev => {
            const updated = [...prev.lineItems];
            updated[index] = { ...updated[index], [field]: value };
            return { ...prev, lineItems: updated };
        });
    };

    const addTravelLine = () => {
        const first = travelData.lineItems[0] || {};
        setTravelData(prev => ({
            ...prev,
            lineItems: [...prev.lineItems, {
                ...defaultTravelLine,
                reqPriority: first.reqPriority || prev.priority || 'Medium',
                reqRequiredDate: first.reqRequiredDate || '',
            }],
        }));
    };

    const removeTravelLine = (index) => {
        setTravelData(prev => {
            if (prev.lineItems.length === 1) return prev;
            return { ...prev, lineItems: prev.lineItems.filter((_, i) => i !== index) };
        });
    };

    // ── Accommodation state ───────────────────────────────────────────────────
    const [accomData, setAccomData] = useState({
        accomLines: [{ ...defaultAccomLine }],
    });

    const accomTotal = useMemo(() =>
        accomData.accomLines.reduce((s, l) => {
            const days = calcDays(l.checkIn, l.checkOut);
            return s + days * (parseFloat(l.costPerDay) || 0);
        }, 0),
        [accomData.accomLines]
    );

    const handleAccomLineChange = (index, field, value) => {
        setAccomData(prev => {
            const updated = [...prev.accomLines];
            updated[index] = { ...updated[index], [field]: value };
            return { ...prev, accomLines: updated };
        });
    };

    const handleAccomImageChange = (index, e) => {
        const file = e.target.files?.[0] || null;
        setAccomData(prev => {
            const updated = [...prev.accomLines];
            updated[index] = { ...updated[index], image: file };
            return { ...prev, accomLines: updated };
        });
    };

    // ── Fetch Edit & TopUp details ────────────────────────────────────────────
    useEffect(() => {
        // Handle Top-Up pre-population for Advance request
        if (location.state?.isTopUp && location.state?.originalRequest && activeTab === 'advance') {
            const req = location.state.originalRequest;
            const routePoints = splitLocation(req.location);
            setTripDetails({
                tripPurpose: req.tripPurpose || '',
                startDate: req.startDate || '',
                endDate: req.endDate || '',
                from: routePoints.from,
                to: routePoints.to,
            });
            setAdvanceData(prev => ({
                ...prev,
                tripPurpose: req.tripPurpose || '',
                startDate: req.startDate || '',
                endDate: req.endDate || '',
                priority: req.priority || 'Medium',
                originalStartDate: req.startDate || '',
                originalEndDate: req.endDate || '',
                originalRequestCode: req.requestCode || '',
                originalAmount: req.totalAmount || '',
                originalPaymentImage: (() => {
                    if (typeof req.paymentCleared === 'string') {
                        try {
                            const parsed = JSON.parse(req.paymentCleared);
                            return parsed.screenshot || '';
                        } catch (e) { return ''; }
                    }
                    return req.paymentCleared?.screenshot || '';
                })(),
                paymentHistory: (() => {
                    let history = [];
                    try {
                        const rawHistory = typeof req.paymentHistory === 'string' ? JSON.parse(req.paymentHistory) : req.paymentHistory;
                        if (Array.isArray(rawHistory)) history = [...rawHistory];
                    } catch (e) { history = []; }

                    const parentScreenshot = (() => {
                        if (typeof req.paymentCleared === 'string') {
                            try { return JSON.parse(req.paymentCleared).screenshot; } catch (e) { return null; }
                        }
                        return req.paymentCleared?.screenshot;
                    })();

                    history.push({
                        requestCode: req.requestCode,
                        amount: req.totalAmount,
                        image: parentScreenshot,
                        date: req.updatedAt || new Date(),
                        purposeLines: req.purposeLines,
                        description: (() => {
                            if (typeof req.paymentCleared === 'string') {
                                try { return JSON.parse(req.paymentCleared).description; } catch (e) { return null; }
                            }
                            return req.paymentCleared?.description;
                        })()
                    });

                    return history;
                })(),
                isExtension: false,
                topUpType: 'same-trip',
                purposeLines: [{ ...defaultAdvancePurposeLine }]
            }));
            setSnackbar({ open: true, message: `Creating supplementary advance for ${req.requestCode}`, severity: 'info' });
        }
    }, [location.state, activeTab]);

    useEffect(() => {
        const fetchRequestDetails = async () => {
            if (!isEditing || !requestId) return;

            setIsLoadingRequest(true);
            try {
                if (activeTab === 'advance') {
                    const response = await advanceRequestAPI.getRequestById(requestId);
                    if (response?.data?.success) {
                        const request = response.data.data;
                        const parsedPurposeLines = parsePurposeLinesFromRequest(request);
                        const routePoints = splitLocation(request.location);

                        setTripDetails({
                            tripPurpose: request.tripPurpose || '',
                            startDate: request.startDate || '',
                            endDate: request.endDate || '',
                            from: routePoints.from,
                            to: routePoints.to,
                        });

                        const isLump = parsedPurposeLines.length === 1 && parsedPurposeLines[0].purpose === 'General Advance';
                        setIsLumpSum(isLump);

                        setAdvanceData({
                            priority: request.priority || 'Medium',
                            justification: request.justification || '',
                            description: isLump ? (parsedPurposeLines[0].othersDescription || '') : '',
                            totalAmount: isLump ? (parsedPurposeLines[0].amount || '') : '',
                            purposeLines: parsedPurposeLines.length > 0
                                ? parsedPurposeLines.map((line) => ({ ...defaultAdvancePurposeLine, ...line }))
                                : [{ ...defaultAdvancePurposeLine }],
                            isExtension: request.isExtension || false,
                            originalStartDate: request.originalStartDate || '',
                            originalEndDate: request.originalEndDate || '',
                            originalRequestCode: request.originalRequestCode || '',
                            originalAmount: request.originalAmount || '',
                            originalPaymentImage: request.originalPaymentImage || '',
                            paymentHistory: request.paymentHistory || [],
                        });
                    }
                } else if (activeTab === 'travel') {
                    const response = await travelRequestAPI.getRequestById(requestId);
                    if (response?.data?.success) {
                        const request = response.data.data;
                        const parsedLineItems = parseLineItems(request.lineItems).map((item) => ({
                            ...item,
                            reqPriority: item.reqPriority || request.priority || 'Medium',
                            reqRequiredDate: item.reqRequiredDate || request.requiredDate || '',
                            reqSpecification: item.reqSpecification || request.specification || '',
                            balanceAmount: item.balanceAmount || '',
                        }));

                        setTripDetails({
                            tripPurpose: request.tripPurpose || '',
                            startDate: request.startDate || '',
                            endDate: request.endDate || '',
                            from: request.from || '',
                            to: request.to || '',
                        });

                        setTravelData({
                            priority: request.priority || 'Medium',
                            justification: request.justification || '',
                            specification: request.specification || '',
                            lineItems: parsedLineItems,
                        });
                    }
                } else if (activeTab === 'accommodation') {
                    const response = await accommodationRequestAPI.getRequestById(requestId);
                    if (response?.data?.success) {
                        const request = response.data.data;
                        const parsedAccomLines = parseAccomLinesFromRequest(request);

                        setTripDetails({
                            tripPurpose: request.tripPurpose || '',
                            startDate: request.startDate || '',
                            endDate: request.endDate || '',
                            from: request.from || '',
                            to: request.to || '',
                        });

                        setAccomData({
                            accomLines: parsedAccomLines.length > 0
                                ? parsedAccomLines.map((line) => ({ ...defaultAccomLine, ...line }))
                                : [{ ...defaultAccomLine }],
                        });
                    }
                }
            } catch (err) {
                setSnackbar({
                    open: true,
                    message: err.response?.data?.message || 'Failed to fetch request details',
                    severity: 'error',
                });
            } finally {
                setIsLoadingRequest(false);
            }
        };

        fetchRequestDetails();
    }, [isEditing, requestId, activeTab]);

    // ── Workflow steps ────────────────────────────────────────────────────────
    const advanceSteps = useMemo(() => getAdvanceWorkflowSteps(user), [user]);
    const travelSteps = useMemo(() => getTravelWorkflowSteps(user), [user]);
    const accomSteps = useMemo(() => getAccomWorkflowSteps(user), [user]);

    const currentSteps = activeTab === 'advance' ? advanceSteps : activeTab === 'travel' ? travelSteps : accomSteps;

    // ── Validation ────────────────────────────────────────────────────────────
    const validateTripDetails = () => {
        const errs = {};
        if (!tripDetails.tripPurpose.trim()) errs.tripPurpose = 'Trip purpose is required';
        if (!tripDetails.startDate) errs.startDate = 'Start date is required';
        if (!tripDetails.endDate) errs.endDate = 'End date is required';
        if (tripDetails.startDate && tripDetails.endDate && tripDetails.endDate < tripDetails.startDate)
            errs.endDate = 'End date cannot be before start date';
        if (!tripDetails.from.trim()) errs.from = 'From is required';
        if (!tripDetails.to.trim()) errs.to = 'To is required';
        return errs;
    };

    // ── Submit Handlers ───────────────────────────────────────────────────────
    const validateAdvanceForm = () => {
        const tripErrs = validateTripDetails();
        const extraErrs = {};

        const matchedTrip = existingTrips.find(t =>
            t.tripPurpose.toLowerCase() === tripDetails.tripPurpose.trim().toLowerCase() &&
            t.startDate === tripDetails.startDate &&
            t.endDate === tripDetails.endDate
        );

        if (matchedTrip && !isEditing && !location.state?.isTopUp && matchedTrip.hasAdvance) {
            extraErrs.tripPurpose = 'Request already exists';
            extraErrs.snackbarError = 'This trip already has an advance request. You must remove it first or create a new trip.';
        }

        if (location.state?.isTopUp && advanceData.topUpType === 'same-trip') {
            if (!advanceData.topUpStartDate) extraErrs.topUpStartDate = 'Start date is required';
            if (!advanceData.topUpEndDate) extraErrs.topUpEndDate = 'End date is required';
            if (advanceData.topUpStartDate && (advanceData.topUpStartDate < advanceData.originalStartDate || advanceData.topUpStartDate > advanceData.originalEndDate)) {
                extraErrs.topUpStartDate = `Must be within ${formatDateDisplay(advanceData.originalStartDate)} - ${formatDateDisplay(advanceData.originalEndDate)}`;
            }
            if (advanceData.topUpEndDate && (advanceData.topUpEndDate < advanceData.originalStartDate || advanceData.topUpEndDate > advanceData.originalEndDate)) {
                extraErrs.topUpEndDate = `Must be within ${formatDateDisplay(advanceData.originalStartDate)} - ${formatDateDisplay(advanceData.originalEndDate)}`;
            }
            if (advanceData.topUpStartDate && advanceData.topUpEndDate && advanceData.topUpEndDate < advanceData.topUpStartDate) {
                extraErrs.topUpEndDate = 'End date cannot be before start date';
            }
        }

        if (isLumpSum) {
            if (!advanceData.totalAmount || parseFloat(advanceData.totalAmount) <= 0)
                extraErrs.totalAmount = 'Total amount is required';
            if (!advanceData.description?.trim())
                extraErrs.description = 'Description is required';
        } else {
            const hasValid = advanceData.purposeLines.some(l => l.purpose && parseFloat(l.amount) > 0);
            if (!hasValid) extraErrs.purposeLines = 'Add at least one purpose with an amount';
            advanceData.purposeLines.forEach((l, i) => {
                if (!l.purpose) extraErrs[`purpose_${i}`] = `Line ${i + 1}: Purpose is required`;
                if (!l.amount || parseFloat(l.amount) <= 0) extraErrs[`amount_${i}`] = `Line ${i + 1}: Amount is required`;
                if (l.purpose === 'Others' && !l.othersDescription.trim())
                    extraErrs[`others_${i}`] = 'Description required for "Others"';
            });
        }

        return { ...tripErrs, ...extraErrs };
    };

    const buildAdvancePayload = () => ({
        priority: advanceData.priority || 'Medium',
        tripPurpose: tripDetails.tripPurpose,
        location: `${tripDetails.from.trim()} -> ${tripDetails.to.trim()}`,
        startDate: tripDetails.startDate,
        endDate: tripDetails.endDate,
        justification: advanceData.justification || '',
        purposeLines: isLumpSum
            ? [{ purpose: 'General Advance', amount: advanceData.totalAmount, othersDescription: advanceData.description || 'Lump Sum Entry' }]
            : advanceData.purposeLines,
        totalAmount: String(advanceTotal || 0),
    });

    const handleSubmitAdvance = async () => {
        const allErrs = validateAdvanceForm();
        setErrors(allErrs);
        if (Object.keys(allErrs).length > 0) {
            setSnackbar({ open: true, message: allErrs.snackbarError || 'Please fix errors.', severity: 'error' });
            return;
        }

        setIsSubmitting(true);
        try {
            if (location.state?.isTopUp && location.state?.originalRequest?.id) {
                const topUpPayload = {
                    type: advanceData.topUpType,
                    purposeLines: isLumpSum
                        ? [{ purpose: 'General Advance', amount: advanceData.totalAmount, othersDescription: advanceData.description || 'Lump Sum Entry' }]
                        : advanceData.purposeLines,
                    totalAmount: isLumpSum ? String(advanceData.totalAmount) : String(advanceTotal || 0),
                    justification: advanceData.justification || '',
                    ...(advanceData.topUpType === 'same-trip'
                        ? { startDate: advanceData.topUpStartDate, endDate: advanceData.topUpEndDate }
                        : { extendedEndDate: tripDetails.endDate }),
                };

                const res = await advanceRequestAPI.addTopUp(location.state.originalRequest.id, topUpPayload);
                if (res?.data?.success) {
                    setSnackbar({ open: true, message: 'Supplementary advance added!', severity: 'success' });
                    setTimeout(() => navigate('/expense_req_details'), 1200);
                }
                return;
            }

            const payload = buildAdvancePayload();
            const res = isEditing
                ? await advanceRequestAPI.updateRequest(requestId, payload)
                : await advanceRequestAPI.createRequest(payload);
            if (res?.data?.success) {
                setSnackbar({ open: true, message: isEditing ? 'Advance request updated!' : 'Advance request submitted!', severity: 'success' });
                setTimeout(() => navigate('/expense_req_details'), 1500);
            }
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to process advance request', severity: 'error' });
        } finally {
            setIsSubmitting(false);
        }
    };

    const validateTravelForm = () => {
        const tripErrs = validateTripDetails();
        const extraErrs = {};

        const matchedTrip = existingTrips.find(t =>
            t.tripPurpose.toLowerCase() === tripDetails.tripPurpose.trim().toLowerCase() &&
            t.startDate === tripDetails.startDate &&
            t.endDate === tripDetails.endDate
        );

        if (matchedTrip && !isEditing && matchedTrip.hasTravel) {
            extraErrs.tripPurpose = 'Request already exists';
            extraErrs.snackbarError = 'This trip already has a travel request. You must remove it first or create a new trip.';
        }

        const hasValid = travelData.lineItems.some(i => i.category && parseFloat(i.amount) > 0);
        if (!hasValid) extraErrs.lineItems = 'Add at least one valid expense line with amount';

        travelData.lineItems.forEach((item, i) => {
            if (!item.category) extraErrs[`tcategory_${i}`] = `Line ${i + 1}: Category required`;
            if (!item.amount || parseFloat(item.amount) <= 0) extraErrs[`tamount_${i}`] = `Line ${i + 1}: Amount required`;
            if (!item.from) extraErrs[`tfrom_${i}`] = `Line ${i + 1}: From required`;
            if (!item.to) extraErrs[`tto_${i}`] = `Line ${i + 1}: To required`;
            if (!item.ticketType) extraErrs[`ttype_${i}`] = `Line ${i + 1}: Ticket type required`;
            if (!item.ticketTime) extraErrs[`ttime_${i}`] = `Line ${i + 1}: Departure time required`;
            if (!item.reqRequiredDate) extraErrs[`treqDate_${i}`] = `Line ${i + 1}: Required date needed`;
            else if (tripDetails.startDate && tripDetails.endDate) {
                if (item.reqRequiredDate < tripDetails.startDate || item.reqRequiredDate > tripDetails.endDate) {
                    extraErrs[`treqDate_${i}`] = `Required By date must be between ${formatDateDisplay(tripDetails.startDate)} and ${formatDateDisplay(tripDetails.endDate)}`;
                }
            }
        });

        return { ...tripErrs, ...extraErrs };
    };

    const buildTravelPayload = () => {
        const fd = new FormData();
        const payloadLineItems = travelData.lineItems.map(({ ticketDetailsFile, ...rest }) => rest);
        fd.append('priority', travelData.priority || 'Medium');
        fd.append('tripPurpose', tripDetails.tripPurpose);
        fd.append('startDate', tripDetails.startDate);
        fd.append('endDate', tripDetails.endDate);
        fd.append('from', tripDetails.from);
        fd.append('to', tripDetails.to);
        fd.append('requiredDate', travelData.lineItems[0]?.reqRequiredDate || travelData.requiredDate || '');
        fd.append('justification', travelData.justification || '');
        fd.append('specification', travelData.specification || '');
        fd.append('lineItems', JSON.stringify(payloadLineItems));
        fd.append('totalAmount', String(travelTotal || 0));
        travelData.lineItems.forEach((item, i) => {
            if (item.ticketDetailsFile instanceof File) fd.append(`ticketDetails_${i}`, item.ticketDetailsFile);
        });
        return fd;
    };

    const handleSubmitTravel = async () => {
        const allErrs = validateTravelForm();
        setErrors(allErrs);
        if (Object.keys(allErrs).length > 0) {
            setSnackbar({ open: true, message: allErrs.snackbarError || 'Please fix errors.', severity: 'error' });
            return;
        }

        setIsSubmitting(true);
        try {
            const fd = buildTravelPayload();
            const res = isEditing
                ? await travelRequestAPI.updateRequest(requestId, fd)
                : await travelRequestAPI.createRequest(fd);
            if (res?.data?.success) {
                setSnackbar({ open: true, message: isEditing ? 'Travel request updated!' : 'Travel request submitted!', severity: 'success' });
                setTimeout(() => navigate('/expense_req_details'), 1500);
            }
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to process travel request', severity: 'error' });
        } finally {
            setIsSubmitting(false);
        }
    };

    const validateAccomForm = () => {
        const tripErrs = validateTripDetails();
        const extraErrs = {};

        const matchedTrip = existingTrips.find(t =>
            t.tripPurpose.toLowerCase() === tripDetails.tripPurpose.trim().toLowerCase() &&
            t.startDate === tripDetails.startDate &&
            t.endDate === tripDetails.endDate
        );

        if (matchedTrip && !isEditing && matchedTrip.hasAccommodation) {
            extraErrs.tripPurpose = 'Request already exists';
            extraErrs.snackbarError = 'This trip already has an accommodation request. You must remove it first or create a new trip.';
        }

        const hasValid = accomData.accomLines.some(l => l.location && l.hotel_name && l.checkIn && l.checkOut && parseFloat(l.costPerDay) > 0);
        if (!hasValid) extraErrs.accomLines = 'Add at least one valid accommodation entry';
        accomData.accomLines.forEach((l, i) => {
            if (!l.hotel_name?.trim()) extraErrs[`hotelname_${i}`] = `Entry ${i + 1}: Hotel name is required`;
            if (!l.location?.trim()) extraErrs[`accomlocation_${i}`] = `Entry ${i + 1}: Location is required`;
            if (!l.costPerDay || parseFloat(l.costPerDay) <= 0) extraErrs[`accomcost_${i}`] = `Entry ${i + 1}: Cost per day is required`;

            if (!l.checkIn) {
                extraErrs[`checkin_${i}`] = `Entry ${i + 1}: Check-in date is required`;
            } else if (tripDetails.startDate && tripDetails.endDate) {
                if (l.checkIn < tripDetails.startDate || l.checkIn > tripDetails.endDate) {
                    extraErrs[`checkin_${i}`] = `Check-in date must be between ${formatDateDisplay(tripDetails.startDate)} and ${formatDateDisplay(tripDetails.endDate)}`;
                }
            }

            if (!l.checkOut) {
                extraErrs[`checkout_${i}`] = `Entry ${i + 1}: Check-out date is required`;
            } else if (tripDetails.startDate && tripDetails.endDate) {
                if (l.checkOut < tripDetails.startDate || l.checkOut > tripDetails.endDate) {
                    extraErrs[`checkout_${i}`] = `Check-out date must be between ${formatDateDisplay(tripDetails.startDate)} and ${formatDateDisplay(tripDetails.endDate)}`;
                }
            }

            if (l.checkIn && l.checkOut && l.checkOut < l.checkIn)
                extraErrs[`checkout_${i}`] = 'Check-out cannot be before check-in';
        });

        return { ...tripErrs, ...extraErrs };
    };


    const buildAccomPayload = () => {
        const fd = new FormData();
        fd.append('priority', 'Medium');
        fd.append('tripPurpose', tripDetails.tripPurpose);
        fd.append('startDate', tripDetails.startDate);
        fd.append('endDate', tripDetails.endDate);
        fd.append('from', tripDetails.from.trim());
        fd.append('to', tripDetails.to.trim());
        fd.append('accomLines', JSON.stringify(accomData.accomLines.map(({ image, ...rest }) => rest)));
        fd.append('totalAmount', String(accomTotal || 0));
        accomData.accomLines.forEach((line, i) => {
            if (line.image instanceof File) fd.append(`accomLineImage_${i}`, line.image);
        });
        return fd;
    };

    const handleSubmitAccom = async () => {
        const allErrs = validateAccomForm();
        setErrors(allErrs);
        if (Object.keys(allErrs).length > 0) {
            setSnackbar({ open: true, message: allErrs.snackbarError || 'Please fix errors.', severity: 'error' });
            return;
        }

        setIsSubmitting(true);
        try {
            const fd = buildAccomPayload();
            const res = isEditing
                ? await accommodationRequestAPI.updateRequest(requestId, fd)
                : await accommodationRequestAPI.createRequest(fd);
            if (res?.data?.success) {
                setSnackbar({ open: true, message: isEditing ? 'Accommodation request updated!' : 'Accommodation request submitted!', severity: 'success' });
                setTimeout(() => navigate('/expense_req_details'), 1500);
            }
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to process accommodation request', severity: 'error' });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = () => {
        if (activeTab === 'advance') return handleSubmitAdvance();
        if (activeTab === 'travel') return handleSubmitTravel();
        return handleSubmitAccom();
    };

    const hasAdvanceFormData = () => {
        if (isLumpSum) {
            return Boolean(
                (advanceData.totalAmount && parseFloat(advanceData.totalAmount) > 0) ||
                advanceData.description?.trim()
            );
        }

        return Boolean(
            advanceData.purposeLines?.some(line =>
                line.purpose || line.amount || line.othersDescription?.trim()
            ) ||
            advanceData.justification?.trim() ||
            (advanceData.priority && advanceData.priority !== 'Medium')
        );
    };

    const hasTravelFormData = () => {
        return Boolean(
            travelData.lineItems?.some(item =>
                item.category || item.amount || item.from || item.to ||
                item.ticketType || item.ticketTime || item.reqRequiredDate || item.reqSpecification
            ) ||
            travelData.justification?.trim() ||
            travelData.specification?.trim() ||
            (travelData.priority && travelData.priority !== 'Medium')
        );
    };

    const hasAccomFormData = () => {
        return Boolean(
            accomData.accomLines?.some(line =>
                line.hotel_name || line.location || line.costPerDay ||
                line.checkIn || line.checkOut || line.specification || line.image
            )
        );
    };

    const getRequestError = (error) => {
        if (!error) return 'Request failed';
        if (error.response?.data) {
            const data = error.response.data;
            if (Array.isArray(data.errors)) return data.errors.join(', ');
            if (data.message) return data.message;
        }
        return error.message || 'Request failed';
    };

    // Add near submitButtonLabel (right sidebar button already has its own label logic)
    const submitAllLabel = useMemo(() => {
        const parts = [];
        if (hasAdvanceFormData()) parts.push('Advance');
        if (hasTravelFormData()) parts.push('Travel');
        if (hasAccomFormData()) parts.push('Accommodation');

        if (parts.length === 0 || parts.length === 3) return 'Submit All';
        if (parts.length === 1) return `Submit ${parts[0]}`;
        return `Submit ${parts.join(' & ')}`;
    }, [advanceData, isLumpSum, travelData, accomData]);

    const handleSubmitAll = async () => {
        const touchedAdvance = hasAdvanceFormData();
        const touchedTravel = hasTravelFormData();
        const touchedAccom = hasAccomFormData();

        if (!touchedAdvance && !touchedTravel && !touchedAccom) {
            setSnackbar({ open: true, message: 'Please fill at least one request before submitting.', severity: 'error' });
            return;
        }

        const advanceErrs = touchedAdvance ? validateAdvanceForm() : {};
        const travelErrs = touchedTravel ? validateTravelForm() : {};
        const accomErrs = touchedAccom ? validateAccomForm() : {};

        const allErrs = { ...advanceErrs, ...travelErrs, ...accomErrs };

        setErrors(allErrs);
        if (Object.keys(allErrs).length > 0) {
            // Jump to whichever tab has the first error, in priority order: advance -> travel -> accommodation
            const erroredTab = Object.keys(advanceErrs).length > 0
                ? 'advance'
                : Object.keys(travelErrs).length > 0
                    ? 'travel'
                    : 'accommodation';

            setActiveTab(erroredTab);
            setSnackbar({ open: true, message: allErrs.snackbarError || 'Please fix the highlighted fields below.', severity: 'error' });
            return;
        }

        setIsSubmitting(true);
        try {
            const submissions = [];
            if (touchedAdvance) submissions.push({ name: 'Advance', request: advanceRequestAPI.createRequest(buildAdvancePayload()) });
            if (touchedTravel) submissions.push({ name: 'Travel', request: travelRequestAPI.createRequest(buildTravelPayload()) });
            if (touchedAccom) submissions.push({ name: 'Accommodation', request: accommodationRequestAPI.createRequest(buildAccomPayload()) });

            const settled = await Promise.allSettled(submissions.map((item) => item.request));

            const failed = settled
                .map((result, index) => {
                    if (result.status === 'fulfilled' && result.value?.data?.success) return null;
                    const itemName = submissions[index].name;
                    const error = result.status === 'rejected' ? result.reason : result.value?.data;
                    return `${itemName}: ${getRequestError(error)}`;
                })
                .filter(Boolean);

            if (failed.length === 0) {
                setSnackbar({ open: true, message: 'All selected requests submitted successfully!', severity: 'success' });
                navigate('/expense_req_details');
            } else {
                setSnackbar({ open: true, message: failed.join(' | '), severity: 'error' });
            }
        } catch (err) {
            setSnackbar({ open: true, message: getRequestError(err), severity: 'error' });
        } finally {
            setIsSubmitting(false);
        }
    };

    const submitButtonLabel = isEditing
        ? 'Update Request'
        : activeTab === 'advance'
            ? 'Submit Advance'
            : activeTab === 'travel'
                ? 'Submit Travel'
                : 'Submit Accommodation';

    const currentTotal = activeTab === 'advance' ? advanceTotal : activeTab === 'travel' ? travelTotal : accomTotal;

    useEffect(() => {
        if (Object.keys(errors).length > 0 && activeFormCardRef.current) {
            activeFormCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [activeTab, errors]);

    // Synchronize Travel Line From & To fields with common section if empty
    useEffect(() => {
        if (activeTab === 'travel') {
            setTravelData(prev => {
                const updated = prev.lineItems.map(item => {
                    const newItem = { ...item };
                    if (!newItem.from && tripDetails.from) newItem.from = tripDetails.from;
                    if (!newItem.to && tripDetails.to) newItem.to = tripDetails.to;
                    return newItem;
                });
                return { ...prev, lineItems: updated };
            });
        }
    }, [tripDetails.from, tripDetails.to, activeTab]);

    // ─── Render ───────────────────────────────────────────────────────────────
    return (
        <Box sx={{
            minHeight: '100vh',
            p: { xs: 2, md: 4 },
            background: 'radial-gradient(circle at 8% 10%, rgba(11,121,255,0.09) 0%, transparent 35%), radial-gradient(circle at 85% 5%, rgba(56,189,248,0.13) 0%, transparent 34%), linear-gradient(180deg, #f6fbff 0%, #ffffff 100%)',
        }}>
            <Box sx={{ maxWidth: 1400, mx: 'auto' }}>



                {/* ── Shared Trip Details ───────────────────────────────────── */}
                <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0', mb: 3, overflow: 'visible' }}>
                    <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                        <SectionHeader icon={<FlightTakeoffIcon />} title="Trip Details" subtitle="Common trip information shared across all request types" />
                        <Grid container spacing={2.2}>
                            <Grid item xs={12} sm={6} md={6}>
                                <TripPurposeDropdown
                                    value={tripDetails.tripPurpose}
                                    existingTrips={existingTrips}
                                    errors={errors}
                                    formatDateDisplay={formatDateDisplay}
                                    toISODateInput={toISODateInput}
                                    onChange={(val) => handleTripChange('tripPurpose', val)}
                                    onTripSelect={(trip) => {
                                        setTripDetails(prev => ({
                                            ...prev,
                                            tripPurpose: trip.tripPurpose,
                                            startDate: toISODateInput(trip.startDate),
                                            endDate: toISODateInput(trip.endDate),
                                            from: trip.from,
                                            to: trip.to
                                        }));
                                        setErrors(prev => {
                                            const n = { ...prev };
                                            delete n.tripPurpose; delete n.startDate; delete n.endDate; delete n.from; delete n.to;
                                            return n;
                                        });
                                    }}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <TextField
                                    fullWidth type="date" label="Start Date"
                                    InputLabelProps={{ shrink: true }}
                                    value={tripDetails.startDate}
                                    onChange={(e) => handleTripChange('startDate', e.target.value)}
                                    error={Boolean(errors.startDate)}
                                    helperText={errors.startDate || ''}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <TextField
                                    fullWidth type="date" label="End Date"
                                    InputLabelProps={{ shrink: true }}
                                    value={tripDetails.endDate}
                                    onChange={(e) => handleTripChange('endDate', e.target.value)}
                                    error={Boolean(errors.endDate)}
                                    helperText={errors.endDate || ''}
                                    inputProps={{ min: tripDetails.startDate || undefined }}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={2}>
                                <TextField
                                    fullWidth
                                    label="No. of Days"
                                    value={tripDurationDays > 0 ? tripDurationDays : ''}
                                    InputProps={{
                                        readOnly: true,
                                        endAdornment: tripDurationDays > 0 ? <InputAdornment position="end">days</InputAdornment> : null,
                                    }}
                                    sx={{ '& .MuiOutlinedInput-root': { bgcolor: '#f8fafc' } }}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <TextField
                                    fullWidth label="From"
                                    value={tripDetails.from}
                                    onChange={(e) => handleTripChange('from', sanitizeLettersOnly(e.target.value))}
                                    error={Boolean(errors.from)}
                                    helperText={errors.from || ''}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <TextField
                                    fullWidth label="To"
                                    value={tripDetails.to}
                                    onChange={(e) => handleTripChange('to', sanitizeLettersOnly(e.target.value))}
                                    error={Boolean(errors.to)}
                                    helperText={errors.to || ''}
                                />
                            </Grid>
                        </Grid>
                    </CardContent>
                </Card>

                {/* ── Tab Switcher ──────────────────────────────────────────── */}
                <Box sx={{ mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                    {TABS.map(tab => (
                        <Button
                            key={tab.id}
                            startIcon={tab.icon}
                            disabled={isEditing && activeTab !== tab.id}
                            onClick={() => { setActiveTab(tab.id); setErrors({}); }}
                            variant={activeTab === tab.id ? 'contained' : 'outlined'}
                            sx={{
                                borderRadius: 3,
                                textTransform: 'none',
                                fontWeight: 800,
                                px: 3,
                                py: 1.2,
                                fontSize: { xs: 12, md: 14 },
                                ...(activeTab === tab.id
                                    ? { background: 'linear-gradient(135deg, #0b79ff 0%, #005fa3 100%)', boxShadow: '0 4px 16px rgba(11,121,255,0.3)' }
                                    : { borderColor: '#d1d5db', color: '#374151', '&:hover': { borderColor: '#0b79ff', color: '#0b79ff', bgcolor: '#eff6ff' } }
                                ),
                            }}
                        >
                            {tab.label}
                        </Button>
                    ))}
                    <Box sx={{ ml: 'auto' }}>
                        <Button
                            variant="contained"
                            endIcon={<SendIcon />}
                            onClick={handleSubmitAll}
                            disabled={isSubmitting || isLoadingRequest}
                            sx={{ borderRadius: 3, textTransform: 'none', fontWeight: 800, px: 3, py: 1.2, background: 'linear-gradient(135deg, #0b79ff 0%, #005fa3 100%)' }}
                        >
                            {submitAllLabel}
                        </Button>
                    </Box>
                </Box>

                {/* ── Tab Content + Summary ─────────────────────────────────── */}
                <Grid container spacing={3}>
                    <Grid item xs={12} lg={8.5}>

                        {/* ── ADVANCE REQUEST TAB ─────────────────────────────── */}
                        {activeTab === 'advance' && (
                            <Card ref={activeFormCardRef} elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0' }}>                                <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>

                                {/* ── Advance Top-Up info / options if applicable ── */}
                                {location.state?.isTopUp && (
                                    <Box sx={{ mb: 3 }}>
                                        <Paper variant="outlined" sx={{ p: 2, bgcolor: '#eff6ff', borderRadius: 2.5, border: '1px solid #bfdbfe', mb: 1.5 }}>
                                            <Grid container spacing={2} alignItems="center">
                                                <Grid item xs={12} md={6}>
                                                    <Stack direction="row" spacing={1.5} alignItems="flex-start">
                                                        <AccountBalanceWalletIcon sx={{ color: '#3b82f6', mt: 0.3 }} />
                                                        <Box>
                                                            <Typography sx={{ fontWeight: 805, fontSize: 13, color: '#1e40af' }}>Supplementary Advance Request</Typography>
                                                            <Typography sx={{ fontSize: 11, color: '#1d4ed8', mt: 0.3 }}>
                                                                Requesting additional funds for existing trip: {location.state.originalRequest?.requestCode}
                                                            </Typography>
                                                        </Box>
                                                    </Stack>
                                                </Grid>
                                                <Grid item xs={12} md={6}>
                                                    <FormControl fullWidth size="small">
                                                        <InputLabel>Top-up Type</InputLabel>
                                                        <Select
                                                            label="Top-up Type"
                                                            value={advanceData.topUpType}
                                                            onChange={(e) => handleAdvanceDataChange('topUpType', e.target.value)}
                                                        >
                                                            <MenuItem value="same-trip">Same purpose / additional date range</MenuItem>
                                                            <MenuItem value="extend">Extend trip end date</MenuItem>
                                                        </Select>
                                                    </FormControl>
                                                </Grid>
                                            </Grid>
                                        </Paper>

                                        {advanceData.topUpType === 'same-trip' ? (
                                            <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: 2.5, border: '1px solid #e2e8f0', mb: 1.5 }}>
                                                <Grid container spacing={2} alignItems="center">
                                                    <Grid item xs={12}>
                                                        <Typography sx={{ fontSize: 12, color: '#64748b' }}>
                                                            Add advance for a period WITHIN your original trip ({formatDateDisplay(advanceData.originalStartDate)} to {formatDateDisplay(advanceData.originalEndDate)}).
                                                        </Typography>
                                                    </Grid>
                                                    <Grid item xs={12} md={6}>
                                                        <TextField
                                                            fullWidth label="From Date" type="date" size="small"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={advanceData.topUpStartDate}
                                                            onChange={(e) => handleAdvanceDataChange('topUpStartDate', e.target.value)}
                                                            error={Boolean(errors.topUpStartDate)}
                                                            helperText={errors.topUpStartDate || ''}
                                                            inputProps={{ min: advanceData.originalStartDate, max: advanceData.originalEndDate }}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} md={6}>
                                                        <TextField
                                                            fullWidth label="To Date" type="date" size="small"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={advanceData.topUpEndDate}
                                                            onChange={(e) => handleAdvanceDataChange('topUpEndDate', e.target.value)}
                                                            error={Boolean(errors.topUpEndDate)}
                                                            helperText={errors.topUpEndDate || ''}
                                                            inputProps={{ min: advanceData.originalStartDate, max: advanceData.originalEndDate }}
                                                        />
                                                    </Grid>
                                                </Grid>
                                            </Paper>
                                        ) : (
                                            <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: 2.5, border: '1px solid #e2e8f0', mb: 1.5 }}>
                                                <Grid container spacing={2} alignItems="center">
                                                    <Grid item xs={12}>
                                                        <Typography sx={{ fontSize: 12, color: '#64748b', mb: 1 }}>
                                                            Original Trip Ends: <strong>{formatDateDisplay(advanceData.originalEndDate)}</strong>
                                                        </Typography>
                                                        <TextField
                                                            fullWidth label="Extended End Date" type="date" size="small"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={tripDetails.endDate}
                                                            onChange={(e) => handleTripChange('endDate', e.target.value)}
                                                            error={Boolean(errors.endDate)}
                                                            helperText={errors.endDate || ''}
                                                        />
                                                    </Grid>
                                                </Grid>
                                            </Paper>
                                        )}
                                    </Box>
                                )}

                                <Stack
                                    direction={{ xs: 'column', sm: 'row' }}
                                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                                    justifyContent="space-between"
                                    spacing={{ xs: 1.5, sm: 0 }}
                                    mb={2.2}
                                >
                                    <SectionHeader icon={<ReceiptLongIcon />} title="Advance Purpose" subtitle="Break down expenses or provide a lump sum" noMargin />
                                    <Stack direction="row" spacing={1} sx={{ p: 0.5, bgcolor: '#f1f5f9', borderRadius: 2.5 }}>
                                        {['Lump Sum', 'Detailed'].map((label, i) => {
                                            const isActive = isLumpSum === (i === 0);
                                            return (
                                                <Button key={label} size="small" onClick={() => setIsLumpSum(i === 0)} sx={{
                                                    borderRadius: 2, textTransform: 'none', fontWeight: 700,
                                                    bgcolor: isActive ? '#fff' : 'transparent',
                                                    color: isActive ? '#1d4ed8' : '#64748b',
                                                    boxShadow: isActive ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                                                    '&:hover': { bgcolor: isActive ? '#fff' : '#e2e8f0' },
                                                }}>
                                                    {label}
                                                </Button>
                                            );
                                        })}
                                    </Stack>
                                </Stack>

                                {isLumpSum ? (
                                    <Box sx={{ p: 3, border: '2px dashed #e2e8f0', borderRadius: 3, bgcolor: '#f8fafc' }}>
                                        <Typography variant="body2" sx={{ color: '#64748b', mb: 2, fontWeight: 500 }}>
                                            Quickly enter the total advance amount needed without breaking it down by categories.
                                        </Typography>
                                        <Grid container spacing={2} alignItems="center">
                                            <Grid item xs={12} md={8} sm={6}>
                                                <TextField
                                                    fullWidth label="Description"
                                                    value={advanceData.description}
                                                    onChange={(e) => handleAdvanceDataChange('description', e.target.value)}
                                                    error={Boolean(errors.description)}
                                                    helperText={errors.description || ''}
                                                />
                                            </Grid>
                                            <Grid item xs={12} md={4} sm={6}>
                                                <TextField
                                                    fullWidth label="Total Amount" type="text" inputMode="decimal"
                                                    value={advanceData.totalAmount}
                                                    onChange={(e) => handleAdvanceDataChange('totalAmount', sanitizeNumberOnly(e.target.value))}
                                                    error={Boolean(errors.totalAmount)}
                                                    helperText={errors.totalAmount || ''}
                                                    InputProps={{ startAdornment: <InputAdornment position="start">Rs.</InputAdornment>, sx: { borderRadius: 3, fontWeight: 800, fontSize: 18 } }}
                                                />
                                            </Grid>
                                        </Grid>
                                    </Box>
                                ) : (
                                    <Stack spacing={1.5}>
                                        {advanceData.purposeLines.map((line, index) => (
                                            <Paper key={index} variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2.5 }}>
                                                <Grid container spacing={1.6} alignItems="flex-start">
                                                    <Grid item xs={12} sm={6} md={6}>
                                                        <FormControl fullWidth size="small">
                                                            <InputLabel>Purpose</InputLabel>
                                                            <Select
                                                                label="Purpose"
                                                                value={line.purpose}
                                                                onChange={(e) => handleAdvanceLineChange(index, 'purpose', e.target.value)}
                                                            >
                                                                {ADVANCE_PURPOSE_OPTIONS.map(opt => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
                                                            </Select>
                                                        </FormControl>
                                                    </Grid>
                                                    <Grid item xs={12} sm={5} md={5}>
                                                        <TextField
                                                            fullWidth size="small" label="Amount" type="text" inputMode="decimal"
                                                            value={line.amount}
                                                            onChange={(e) => handleAdvanceLineChange(index, 'amount', sanitizeNumberOnly(e.target.value))}
                                                            InputProps={{ startAdornment: <InputAdornment position="start">Rs.</InputAdornment> }}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={1} md={1} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                        <IconButton color="error" size="small" onClick={() => setAdvanceData(p => ({ ...p, purposeLines: p.purposeLines.filter((_, i) => i !== index) }))} disabled={advanceData.purposeLines.length === 1}>
                                                            <DeleteIcon />
                                                        </IconButton>
                                                    </Grid>
                                                    <Grid item xs={12}>
                                                        <Collapse in={line.purpose === 'Others'} unmountOnExit>
                                                            <TextField
                                                                fullWidth size="small"
                                                                label="Description (required for Others)"
                                                                value={line.othersDescription}
                                                                onChange={(e) => handleAdvanceLineChange(index, 'othersDescription', e.target.value)}
                                                                error={Boolean(errors[`others_${index}`])}
                                                                helperText={errors[`others_${index}`] || ''}
                                                            />
                                                        </Collapse>
                                                    </Grid>
                                                </Grid>
                                            </Paper>
                                        ))}
                                        <Button
                                            startIcon={<AddIcon />}
                                            onClick={() => setAdvanceData(p => ({ ...p, purposeLines: [...p.purposeLines, { ...defaultAdvancePurposeLine }] }))}
                                            variant="outlined"
                                            sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 700, alignSelf: 'flex-start' }}
                                        >
                                            Add Purpose
                                        </Button>
                                    </Stack>
                                )}

                                {errors.purposeLines && <ErrorText text={errors.purposeLines} />}

                                <Box sx={{ mt: 3 }}>
                                    <TextField
                                        fullWidth multiline minRows={2} label="Justification (Optional)"
                                        value={advanceData.justification}
                                        onChange={(e) => handleAdvanceDataChange('justification', e.target.value)}
                                        placeholder="Provide any additional justification if needed."
                                    />
                                </Box>
                            </CardContent>
                            </Card>
                        )}

                        {/* ── TRAVEL BOOKING TAB ──────────────────────────────── */}
                        {activeTab === 'travel' && (
                            <Card ref={activeFormCardRef} elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0' }}>
                                <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                    <Stack
                                        direction={{ xs: 'column', sm: 'row' }}
                                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                                        justifyContent="space-between"
                                        spacing={{ xs: 1.5, sm: 0 }}
                                        mb={2.2}
                                    >
                                        <SectionHeader icon={<ReceiptLongIcon />} title="Expense Request Sets" subtitle="Each set has one Expense Line and one Expense Request Details" noMargin />
                                        <Button variant="contained" startIcon={<AddIcon />} onClick={addTravelLine} sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 700 }}>
                                            Add Line
                                        </Button>
                                    </Stack>

                                    <Stack spacing={2}>
                                        {travelData.lineItems.map((item, index) => (
                                            <Paper key={index} variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2.5 }}>
                                                <SectionHeader
                                                    icon={<ReceiptLongIcon />}
                                                    title={`${index + 1} - Expense Line`}
                                                    subtitle="Line item details"
                                                    noMargin
                                                />
                                                <Grid container spacing={1.6} alignItems="center" mt={0.3}>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <FormControl fullWidth size="small">
                                                            <InputLabel>Type</InputLabel>
                                                            <Select
                                                                label="Type"
                                                                value={item.category}
                                                                onChange={(e) => handleTravelLineChange(index, 'category', e.target.value)}
                                                                error={Boolean(errors[`tcategory_${index}`])}
                                                            >
                                                                {TRAVEL_CATEGORY_OPTIONS.map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                                                            </Select>
                                                            {errors[`tcategory_${index}`] && <Typography variant="caption" color="error" sx={{ ml: 1.5 }}>{errors[`tcategory_${index}`]}</Typography>}
                                                        </FormControl>
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="Amount"
                                                            type="number"
                                                            min={0}
                                                            inputProps={{
                                                                min: 0,
                                                                step: 1,
                                                            }}
                                                            value={item.amount}
                                                            onKeyDown={(e) => {
                                                                if (['e', 'E', '+', '-'].includes(e.key)) {
                                                                    e.preventDefault();
                                                                }
                                                            }}
                                                            onChange={(e) => {
                                                                const value = e.target.value;

                                                                // Allow empty field
                                                                if (value === '') {
                                                                    handleTravelLineChange(index, 'amount', '');
                                                                    return;
                                                                }

                                                                // Do not allow negative values
                                                                if (Number(value) >= 0) {
                                                                    handleTravelLineChange(index, 'amount', value);
                                                                }
                                                            }}
                                                            error={Boolean(errors[`tamount_${index}`])}
                                                            helperText={errors[`tamount_${index}`] || ''}
                                                            InputProps={{
                                                                startAdornment: (
                                                                    <InputAdornment position="start">
                                                                        Rs.
                                                                    </InputAdornment>
                                                                ),
                                                            }}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <FormControl fullWidth size="small">
                                                            <InputLabel>Ticket Type</InputLabel>
                                                            <Select
                                                                label="Ticket Type"
                                                                value={item.ticketType}
                                                                onChange={(e) => handleTravelLineChange(index, 'ticketType', e.target.value)}
                                                                error={Boolean(errors[`ttype_${index}`])}
                                                            >
                                                                {TICKET_TYPE_OPTIONS.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                                                            </Select>
                                                            {errors[`ttype_${index}`] && <Typography variant="caption" color="error" sx={{ ml: 1.5 }}>{errors[`ttype_${index}`]}</Typography>}
                                                        </FormControl>
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <TextField
                                                            fullWidth size="small" type="time" label="Departure Time"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={item.ticketTime}
                                                            onChange={(e) => handleTravelLineChange(index, 'ticketTime', e.target.value)}
                                                            error={Boolean(errors[`ttime_${index}`])}
                                                            helperText={errors[`ttime_${index}`] || ''}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <TextField
                                                            fullWidth size="small" label="From"
                                                            value={item.from}
                                                            onChange={(e) => handleTravelLineChange(index, 'from', sanitizeLettersOnly(e.target.value))}
                                                            error={Boolean(errors[`tfrom_${index}`])}
                                                            helperText={errors[`tfrom_${index}`] || ''}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <TextField
                                                            fullWidth size="small" label="To"
                                                            value={item.to}
                                                            onChange={(e) => handleTravelLineChange(index, 'to', sanitizeLettersOnly(e.target.value))}
                                                            error={Boolean(errors[`tto_${index}`])}
                                                            helperText={errors[`tto_${index}`] || ''}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <Box display="flex" justifyContent="flex-end">
                                                            <IconButton color="error" onClick={() => removeTravelLine(index)} disabled={travelData.lineItems.length === 1}>
                                                                <DeleteIcon />
                                                            </IconButton>
                                                        </Box>
                                                    </Grid>
                                                </Grid>

                                                <Divider sx={{ my: 2 }} />

                                                <Grid container spacing={2.2} mt={0.3}>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <FormControl fullWidth>
                                                            <InputLabel>Priority</InputLabel>
                                                            <Select
                                                                label="Priority"
                                                                value={item.reqPriority || travelData.priority}
                                                                onChange={(e) => handleTravelLineChange(index, 'reqPriority', e.target.value)}
                                                            >
                                                                {PRIORITY_OPTIONS.map(p => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                                                            </Select>
                                                        </FormControl>
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <TextField
                                                            fullWidth type="date" label="Required By"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={item.reqRequiredDate || ''}
                                                            onChange={(e) => handleTravelLineChange(index, 'reqRequiredDate', e.target.value)}
                                                            error={Boolean(errors[`treqDate_${index}`])}
                                                            helperText={errors[`treqDate_${index}`] || ''}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={6} md={3}>
                                                        <TextField
                                                            fullWidth type="file"
                                                            label="Upload Ticket Details (Optional)"
                                                            onChange={(e) => handleTravelLineChange(index, 'ticketDetailsFile', e.target.files?.[0] || null)}
                                                            helperText={item.ticketDetailsFile?.name ? `Selected: ${item.ticketDetailsFile.name}` : item.ticketDetailsPath ? 'Existing file uploaded' : ''}
                                                            InputLabelProps={{ shrink: true }}
                                                            inputProps={{ accept: '*' }}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12}>
                                                        <TextField
                                                            fullWidth multiline minRows={3}
                                                            label="Specification, If Any"
                                                            value={item.reqSpecification || ''}
                                                            onChange={(e) => handleTravelLineChange(index, 'reqSpecification', e.target.value)}
                                                            placeholder="Mention agenda, expected outcome, client details, or urgency rationale."
                                                        />
                                                    </Grid>
                                                </Grid>
                                            </Paper>
                                        ))}
                                    </Stack>

                                    {errors.lineItems && <ErrorText text={errors.lineItems} />}
                                </CardContent>
                            </Card>
                        )}

                        {/* ── ACCOMMODATION TAB ────────────────────────────────── */}
                        {activeTab === 'accommodation' && (
                            <Card ref={activeFormCardRef} elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0' }}>
                                <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                    <Stack
                                        direction={{ xs: 'column', sm: 'row' }}
                                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                                        justifyContent="space-between"
                                        spacing={{ xs: 1.5, sm: 0 }}
                                        mb={2.2}
                                    >
                                        <SectionHeader icon={<HotelIcon />} title="Accommodation Details" subtitle="Add hotel / stay entries" noMargin />
                                        <Button variant="contained" startIcon={<AddIcon />}
                                            onClick={() => setAccomData(p => ({ ...p, accomLines: [...p.accomLines, { ...defaultAccomLine }] }))}
                                            sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 700 }}
                                        >
                                            Add Entry
                                        </Button>
                                    </Stack>

                                    <Stack spacing={2}>
                                        {accomData.accomLines.map((line, index) => {
                                            const days = calcDays(line.checkIn, line.checkOut);
                                            const lineTotal = days * (parseFloat(line.costPerDay) || 0);
                                            return (
                                                <Paper key={index} variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2.5 }}>
                                                    <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
                                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>Entry {index + 1}</Typography>
                                                        <IconButton color="error" size="small"
                                                            onClick={() => setAccomData(p => ({ ...p, accomLines: p.accomLines.filter((_, i) => i !== index) }))}
                                                            disabled={accomData.accomLines.length === 1}
                                                        >
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Stack>

                                                    <Grid container spacing={1.8}>
                                                        <Grid item xs={12} sm={6} md={6}>
                                                            <TextField fullWidth size="small" label="Hotel Name" value={line.hotel_name}
                                                                onChange={(e) => handleAccomLineChange(index, 'hotel_name', e.target.value)}
                                                                placeholder="e.g. Hotel Taj" />
                                                        </Grid>
                                                        <Grid item xs={12} sm={6} md={6}>
                                                            <TextField fullWidth size="small" label="Location" value={line.location}
                                                                onChange={(e) => handleAccomLineChange(index, 'location', e.target.value)}
                                                                placeholder="e.g. Coimbatore" />
                                                        </Grid>
                                                        <Grid item xs={12} sm={6} md={6}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                label="Cost / Per Day"
                                                                type="number"
                                                                value={line.costPerDay}
                                                                inputProps={{
                                                                    min: 0,
                                                                    step: 1,
                                                                }}
                                                                onKeyDown={(e) => {
                                                                    // Block e, E, + and -
                                                                    if (['e', 'E', '+', '-'].includes(e.key)) {
                                                                        e.preventDefault();
                                                                    }
                                                                }}
                                                                onChange={(e) => {
                                                                    const value = e.target.value;

                                                                    // Allow the field to be cleared
                                                                    if (value === '') {
                                                                        handleAccomLineChange(
                                                                            index,
                                                                            'costPerDay',
                                                                            ''
                                                                        );
                                                                        return;
                                                                    }

                                                                    // Store only zero or positive values
                                                                    if (Number(value) >= 0) {
                                                                        handleAccomLineChange(
                                                                            index,
                                                                            'costPerDay',
                                                                            value
                                                                        );
                                                                    }
                                                                }}
                                                                InputProps={{
                                                                    startAdornment: (
                                                                        <InputAdornment position="start">
                                                                            Rs.
                                                                        </InputAdornment>
                                                                    ),
                                                                }}
                                                            />
                                                        </Grid>
                                                        <Grid item xs={12} md={4} sm={6}>
                                                            <TextField fullWidth size="small" type="date" label="Check-in Date"
                                                                InputLabelProps={{ shrink: true }} value={line.checkIn}
                                                                onChange={(e) => handleAccomLineChange(index, 'checkIn', e.target.value)} />
                                                        </Grid>
                                                        <Grid item xs={12} md={4} sm={6}>
                                                            <TextField fullWidth size="small" type="date" label="Check-out Date"
                                                                InputLabelProps={{ shrink: true }} value={line.checkOut}
                                                                onChange={(e) => handleAccomLineChange(index, 'checkOut', e.target.value)}
                                                                error={Boolean(errors[`checkout_${index}`])}
                                                                helperText={errors[`checkout_${index}`] || ''} />
                                                        </Grid>
                                                        <Grid item xs={12} md={4} sm={6}>
                                                            <TextField fullWidth size="small" label="No. of Days" value={days > 0 ? days : ''}
                                                                InputProps={{ readOnly: true, endAdornment: days > 0 ? <InputAdornment position="end">days</InputAdornment> : null }}
                                                                sx={{ '& .MuiOutlinedInput-root': { bgcolor: '#f8fafc' } }}
                                                            />
                                                        </Grid>
                                                        <Grid item xs={12} md={9} sm={8}>
                                                            <TextField fullWidth size="small" label="Specification, if any"
                                                                value={line.specification}
                                                                onChange={(e) => handleAccomLineChange(index, 'specification', e.target.value)}
                                                                multiline minRows={2} placeholder="Room type, special requirements, etc."
                                                            />
                                                        </Grid>
                                                        <Grid item xs={12} md={3} sm={4}>
                                                            <Stack spacing={1}>
                                                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>Accom. Image</Typography>
                                                                <Button
                                                                    variant="outlined" component="label" size="small"
                                                                    startIcon={<CloudUploadIcon />}
                                                                    sx={{
                                                                        borderRadius: 2, textTransform: 'none', fontSize: 12, height: 38,
                                                                        borderColor: line.image ? '#059669' : '#d1d5db',
                                                                        color: line.image ? '#059669' : '#4b5563',
                                                                        '&:hover': { borderColor: line.image ? '#047857' : '#9ca3af', bgcolor: line.image ? '#ecfdf5' : '#f9fafb' },
                                                                    }}
                                                                >
                                                                    {line.image ? 'Change' : 'Upload'}
                                                                    <input hidden type="file" accept="image/*" onChange={(e) => handleAccomImageChange(index, e)} />
                                                                </Button>
                                                                {line.image && (
                                                                    <Typography noWrap sx={{ fontSize: 10, color: '#6b7280', maxWidth: '100%' }}>
                                                                        {line.image instanceof File ? line.image.name : String(line.image).split('/').pop()}
                                                                    </Typography>
                                                                )}
                                                            </Stack>
                                                        </Grid>
                                                        {lineTotal > 0 && (
                                                            <Grid item xs={12}>
                                                                <Box sx={{ textAlign: 'right' }}>
                                                                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                                                                        Entry Total: <strong style={{ color: '#0b79ff' }}>Rs.{lineTotal.toLocaleString('en-IN')}</strong>
                                                                        {' '}({days} day{days !== 1 ? 's' : ''} × Rs.{(parseFloat(line.costPerDay) || 0).toLocaleString('en-IN')})
                                                                    </Typography>
                                                                </Box>
                                                            </Grid>
                                                        )}
                                                    </Grid>
                                                </Paper>
                                            );
                                        })}
                                    </Stack>

                                    {errors.accomLines && <ErrorText text={errors.accomLines} />}
                                </CardContent>
                            </Card>
                        )}
                    </Grid>

                    {/* ── Summary Sidebar ─────────────────────────────────────── */}
                    <Grid item xs={12} lg={3.5}>
                        <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0', position: { lg: 'sticky' }, top: { lg: 24 } }}>
                            <CardContent sx={{ p: 3 }}>
                                <Typography variant="h6" sx={{ fontWeight: 900, mb: 0.5 }}>Request Summary</Typography>
                                <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>Quick overview before submitting for approval.</Typography>
                                <Divider sx={{ mb: 2 }} />

                                <Stack spacing={1.3}>
                                    <SummaryRow label="Trip Purpose" value={tripDetails.tripPurpose || '-'} />
                                    <SummaryRow label="From" value={tripDetails.from || '-'} />
                                    <SummaryRow label="To" value={tripDetails.to || '-'} />
                                    <SummaryRow
                                        label="Trip Dates"
                                        value={tripDetails.startDate && tripDetails.endDate
                                            ? `${formatDateDisplay(tripDetails.startDate)} → ${formatDateDisplay(tripDetails.endDate)}`
                                            : '-'}
                                    />
                                    <SummaryRow label="Request Type" value={TABS.find(t => t.id === activeTab)?.label || '-'} />

                                    {activeTab === 'advance' && (
                                        <>
                                            <SummaryRow label="Mode" value={isLumpSum ? 'Lump Sum' : 'Detailed'} />
                                            <SummaryRow
                                                label="Purpose Heads"
                                                value={isLumpSum ? (advanceData.description || '-') :
                                                    [...new Set(advanceData.purposeLines.map(l => l.purpose === 'Others' ? l.othersDescription : l.purpose).filter(Boolean))].join(', ') || '-'}
                                            />
                                            <SummaryRow label="No. of Purpose" value={String(advanceData.purposeLines.length)} />
                                        </>
                                    )}

                                    {activeTab === 'travel' && (
                                        <>
                                            <SummaryRow
                                                label="Category"
                                                value={[...new Set(travelData.lineItems.map(i => i.category).filter(Boolean))].join(', ') || '-'}
                                            />
                                            <SummaryRow label="Lines" value={String(travelData.lineItems.length)} />
                                            <SummaryRow
                                                label="Required Date"
                                                value={formatDateDisplay(travelData.lineItems[0]?.reqRequiredDate || '')}
                                            />
                                        </>
                                    )}

                                    {activeTab === 'accommodation' && (
                                        <>
                                            <SummaryRow
                                                label="Location(s)"
                                                value={[...new Set(accomData.accomLines.map(l => l.location).filter(Boolean))].join(', ') || '-'}
                                            />
                                            <SummaryRow label="Entries" value={String(accomData.accomLines.length)} />
                                            <SummaryRow
                                                label="Images"
                                                value={accomData.accomLines.filter(l => l.image).length > 0
                                                    ? `${accomData.accomLines.filter(l => l.image).length} uploaded`
                                                    : 'None'}
                                            />
                                        </>
                                    )}

                                    <Divider />
                                    <SummaryRow label="Estimated Total" value={`Rs.${currentTotal.toLocaleString('en-IN')}`} highlight />
                                </Stack>

                                <Divider sx={{ my: 2 }} />

                                <Button
                                    fullWidth
                                    variant="contained"
                                    endIcon={<SendIcon />}
                                    onClick={handleSubmit}
                                    disabled={isSubmitting || isLoadingRequest}
                                    sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 800, background: 'linear-gradient(135deg, #0b79ff 0%, #005fa3 100%)' }}
                                >
                                    {isLoadingRequest ? 'Loading Details...' : isSubmitting ? 'Submitting...' : submitButtonLabel}
                                </Button>
                            </CardContent>
                        </Card>
                    </Grid>
                </Grid>
            </Box>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={() => setSnackbar(p => ({ ...p, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert severity={snackbar.severity} onClose={() => setSnackbar(p => ({ ...p, open: false }))} variant="filled">
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default ExpenseReqCreation;
