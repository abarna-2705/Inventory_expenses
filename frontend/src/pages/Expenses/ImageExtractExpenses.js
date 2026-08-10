import api, { advanceRequestAPI, travelRequestAPI, accommodationRequestAPI } from "../../services/api";
import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import ReactDOM from "react-dom";
import { eachDayOfInterval, format, isValid } from "date-fns";
import { useNavigate, useLocation } from "react-router-dom";
import { Snackbar, Alert } from '@mui/material';
import {
    FiAlertTriangle, FiEye, FiEdit, FiSearch, FiClock, FiChevronRight,
    FiCalendar, FiDownload, FiAlertCircle, FiDollarSign, FiUpload, FiX,
    FiCheckCircle, FiTrash2, FiRefreshCw, FiLoader, FiUser, FiType, FiFileText,
    FiDroplet, FiPlus, FiChevronLeft, FiLayers, FiSave, FiChevronDown, FiChevronUp, FiCheck, FiImage
} from 'react-icons/fi';


const InputField = ({ icon: Icon, label, required, children }) => (
    <div className="space-y-2">
        <label className="block text-[11px] font-black text-[#64748B] uppercase tracking-[0.15em] ml-1">
            {label} {required && <span className="text-red-500">*</span>}
        </label>
        <div className="relative group/input">
            {Icon && (
                <Icon className="absolute left-5 top-1/2 -translate-y-1/2 text-[#94A3B8] group-focus-within/input:text-[#0085db] group-focus-within/input:scale-110 transition-all duration-300 z-10" size={16} />
            )}
            {children}
        </div>
    </div>
);

const inputClass = "w-full h-[52px] pl-14 pr-6 bg-white border border-[#E2E8F0] rounded-2xl text-[14px] font-bold text-[#1E293B] placeholder:text-[#94A3B8] hover:border-[#CBD5E1] focus:border-[#0085db] focus:bg-white focus:shadow-[0_0_0_4px_rgba(0,133,219,0.08)] transition-all outline-none shadow-sm";

/* ─── Reusable CurrencyInput for table cells ─── */
const CurrencyInput = React.memo(({ value, onChange, placeholder = '0.00' }) => (
    <div className="flex items-center h-[40px] rounded-lg border-2 border-[#D0E3F8] bg-white overflow-hidden group/entry focus-within:border-[#0085db] focus-within:shadow-[0_0_0_3px_rgba(0,133,219,0.15)] transition-all">
        <span className="flex items-center justify-center w-[34px] h-full bg-[#0085db] text-white text-[12px] font-bold shrink-0 ">₹</span>
        <input
            type="number"
            min="0"
            step="0.01"
            value={value !== undefined && value !== null ? value : ""}
            onChange={(e) => {
                const inputValue = e.target.value;

                // Allow the field to be cleared
                if (inputValue === "") {
                    onChange && onChange(e);
                    return;
                }

                // Allow only zero and positive values
                if (Number(inputValue) >= 0) {
                    onChange && onChange(e);
                }
            }}
            onKeyDown={(e) => {
                // Block minus, plus, e and E
                if (["-", "+", "e", "E"].includes(e.key)) {
                    e.preventDefault();
                }
            }}
            className="flex-1 h-full px-2 bg-transparent text-[13px] font-semibold text-[#1E293B] text-right outline-none placeholder:text-[#CBD5E1]"
            placeholder={placeholder}
        />
    </div>
));

/* ─── Inline row dropdown for selecting expense type ─── */
const ExpenseTypeSelect = ({ categories, usedKeys, onSelect }) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const btnRef = useRef(null);
    const panelRef = useRef(null);
    const searchRef = useRef(null);
    const [rect, setRect] = useState(null);

    const groupedOptions = useMemo(() => {
        const term = search.toLowerCase();
        return categories.map(section => ({
            section: section.section,
            items: section.items.filter(item =>
                !usedKeys.includes(item.key) &&
                (!term || item.label.toLowerCase().includes(term))
            ),
        })).filter(g => g.items.length > 0);
    }, [categories, usedKeys, search]);

    /* close on outside click */
    useEffect(() => {
        if (!open) return;
        const handler = (e) => {
            if (btnRef.current?.contains(e.target)) return;
            if (panelRef.current?.contains(e.target)) return;
            setOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [open]);

    /* recalc position while open */
    useEffect(() => {
        if (!open) return;
        const calc = () => {
            if (btnRef.current) setRect(btnRef.current.getBoundingClientRect());
        };
        calc();
        window.addEventListener('scroll', calc, true);
        window.addEventListener('resize', calc);
        return () => { window.removeEventListener('scroll', calc, true); window.removeEventListener('resize', calc); };
    }, [open]);

    /* auto-focus search when opened */
    useEffect(() => {
        if (open) {
            setSearch('');
            setTimeout(() => searchRef.current?.focus(), 50);
        }
    }, [open]);

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                onClick={() => setOpen(prev => !prev)}
                className="w-full h-[52px] px-6 py-2 bg-white border border-[#E2E8F0] rounded-2xl text-[13px] font-bold text-[#1E293B] flex items-center justify-between gap-2 hover:border-[#CBD5E1] focus:border-[#0085db] focus:shadow-[0_0_0_4px_rgba(0,133,219,0.08)] outline-none transition-all cursor-pointer shadow-sm"
            >
                <span className={open ? 'text-[#94A3B8]' : 'text-[#1E293B]'}>Select Expense Type</span>
                <FiChevronDown size={16} className={`text-[#94A3B8] transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
            </button>


            {open && rect && ReactDOM.createPortal(
                <div
                    ref={panelRef}
                    className="fixed bg-white rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] border border-[#E2E8F0] flex flex-col"
                    style={{ top: rect.bottom + 4, left: rect.left, width: Math.max(rect.width, 260), maxHeight: 320, zIndex: 99999 }}
                >
                    {/* Search input */}
                    <div className="px-4 pt-3 pb-2 border-b border-[#E2E8F0]">
                        <input
                            ref={searchRef}
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search expense type..."
                            className="w-full px-3 py-2 text-[13px] text-[#1E293B] placeholder:text-[#94A3B8] border border-[#E2E8F0] rounded-lg outline-none focus:border-[#0085db] transition-colors"
                        />
                    </div>

                    {/* Options list */}
                    <div className="overflow-y-auto gradient-scrollbar flex-1" style={{ maxHeight: 250 }}>
                        {groupedOptions.length === 0 ? (
                            <div className="px-4 py-6 text-center text-[13px] text-[#94A3B8]">No matching options</div>
                        ) : (
                            groupedOptions.map((group) => (
                                <div key={group.section}>
                                    <div className="px-4 pt-3 pb-1 text-[11px] font-bold text-[#0085db] uppercase tracking-wider">
                                        {group.section}
                                    </div>
                                    {group.items.map(item => (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onClick={() => { onSelect(item); setOpen(false); }}
                                            className="w-full text-left px-5 py-2.5 text-[14px] font-medium text-[#1E293B] hover:bg-[#F0F7FF] transition-colors cursor-pointer"
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            ))
                        )}
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};

/* ─── Combobox for Trip Purpose: pick from approved list OR type your own ─── */
/* ─── Combobox for Trip Purpose: pick from approved list OR type your own ─── */
const TripPurposeCombobox = ({ value, onChange, options, placeholder = "Select or type trip purpose" }) => {
    const [open, setOpen] = useState(false);
    const wrapperRef = useRef(null);

    const filteredOptions = useMemo(() => {
        const term = (value || '').toLowerCase().trim();
        if (!term) return options;
        return options.filter(opt => opt.toLowerCase().includes(term));
    }, [options, value]);

    /* close on outside click */
    useEffect(() => {
        if (!open) return;
        const handler = (e) => {
            if (wrapperRef.current?.contains(e.target)) return;
            setOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [open]);

    return (
        <div ref={wrapperRef} className="relative">
            <input
                type="text"
                required
                autoComplete="off"
                value={value}
                onChange={(e) => { onChange(e.target.value); if (!open) setOpen(true); }}
                onFocus={() => setOpen(true)}
                placeholder={placeholder}
                className={inputClass}
            />

            {open && (
                <div
                    className="absolute left-0 right-0 top-[calc(100%+6px)] bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] border border-[#E2E8F0] flex flex-col overflow-hidden"
                    style={{ maxHeight: 260, zIndex: 100, WebkitOverflowScrolling: 'touch' }}
                >
                    <div
                        className="overflow-y-auto gradient-scrollbar flex-1"
                        style={{ maxHeight: 260, WebkitOverflowScrolling: 'touch' }}
                    >
                        {filteredOptions.length === 0 ? (
                            <div className="px-4 py-4 text-center text-[12px] text-[#94A3B8] font-medium">
                                {options.length === 0
                                    ? "No approved trip purposes found. You can type your own."
                                    : "No match — keep typing to enter your own purpose."}
                            </div>
                        ) : (
                            filteredOptions.map((opt) => (
                                <button
                                    key={opt}
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onTouchStart={(e) => e.preventDefault()} // 👈 belt-and-suspenders for iOS WKWebView
                                    onClick={() => { onChange(opt); setOpen(false); }}
                                    className="w-full text-left px-5 py-3 text-[14px] font-medium text-[#1E293B] active:bg-[#F0F7FF] hover:bg-[#F0F7FF] transition-colors cursor-pointer"
                                >
                                    {opt}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const expenseCategories = [
    {
        section: 'Travel', items: [
            { key: 'airTravel', label: 'Air Travel', hasDetails: true },
            { key: 'busTravel', label: 'Bus', hasDetails: true },
            { key: 'trainTravel', label: 'Train', hasDetails: true },
        ]
    },
    {
        section: 'Local Travel', items: [
            { key: 'cab', label: 'Cab', hasDetails: true },
            { key: 'taxi', label: 'Taxi', hasDetails: true },
            { key: 'localTrain', label: 'Local Train', hasDetails: true },
            { key: 'metro', label: 'Metro', hasDetails: true },
            { key: 'auto', label: 'Auto', hasDetails: true },
            { key: 'localBus', label: 'Local Bus', hasDetails: true },
        ]
    },
    {
        section: 'Food', items: [
            { key: 'dinner', label: 'Dinner', hasDetails: false },
            { key: 'lunch', label: 'Lunch', hasDetails: false },
            { key: 'breakfast', label: 'Breakfast', hasDetails: false },
        ]
    },
    {
        section: 'Refreshment', items: [
            { key: 'juice', label: 'Juice', hasDetails: false },
            { key: 'teaCoffee', label: 'Tea/Coffee', hasDetails: false },
            { key: 'waterBottle', label: 'Water Bottle', hasDetails: false },
            { key: 'snacks', label: 'Snacks', hasDetails: false },
        ]
    },
    {
        section: 'Accommodation', items: [
            { key: 'hotelRoom', label: 'Hotel Room', hasDetails: false },
        ]
    },
    {
        section: 'Entertainment', items: [
            { key: 'alcohol', label: 'Alcohol', hasDetails: false },
        ]
    },
    {
        section: 'Gift', items: [
            { key: 'gift', label: 'Gift', hasDetails: false },
        ]
    },
    {
        section: 'Others', items: [
            { key: 'petrol', label: 'Petrol', hasDetails: false },
            { key: 'parking', label: 'Parking', hasDetails: false },
            { key: 'toll', label: 'Toll', hasDetails: false },
            { key: 'internetCharges', label: 'Internet Charges', hasDetails: false },
            { key: 'other', label: 'Other', hasDetails: false },
        ]
    },
    {
        section: 'Document Services', items: [
            { key: 'printing', label: 'Printing', hasDetails: true },
            { key: 'stationery', label: 'Stationery', hasDetails: true },
            { key: 'courier', label: 'Courier', hasDetails: true },
        ]
    },
];


const ImageExtractExpenses = () => {
    // Queue System States
    const [imageQueue, setImageQueue] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [resultsQueue, setResultsQueue] = useState({}); // Stores extracted results keyed by index

    const [preview, setPreview] = useState(null);

    const safeSetPreview = (file) => {
        if (!file) {
            setPreview(null);
            return;
        }
        if (typeof file === 'string') {
            setPreview(file);
            return;
        }

        // If file represents a cropped scan with pre-propagated previewDataUrl, use it instantly
        if (file.previewDataUrl) {
            setPreview(file.previewDataUrl);
            return;
        }

        // Generate immediate object URL fallback (e.g. for desktop rendering)
        let objectUrl = "";
        try {
            objectUrl = URL.createObjectURL(file);
            setPreview(objectUrl);
        } catch (e) {
            console.error("Failed to createObjectURL:", e);
        }

        // Asynchronously load data URL for Android/WebView compatibility, revoking object URL when ready
        const reader = new FileReader();
        reader.onloadend = () => {
            if (reader.result) {
                setPreview(reader.result);
                if (objectUrl) {
                    try { URL.revokeObjectURL(objectUrl); } catch (err) { }
                }
            }
        };
        reader.onerror = () => {
            console.warn("safeSetPreview FileReader failed, keeping object URL fallback");
        };
        reader.readAsDataURL(file);
    };
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [progress, setProgress] = useState(0);
    const [extractedData, setExtractedData] = useState({ _rawText: [] });
    const [tripPurpose, setTripPurpose] = useState("");
    const [advancePaid, setAdvancePaid] = useState();
    const [from, setfrom] = useState('');
    const [to, setto] = useState('');
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [headerEdited, setHeaderEdited] = useState({ from: false, to: false, startDate: false, endDate: false });
    const [autoFilledHeader, setAutoFilledHeader] = useState({ purpose: "", from: "", to: "", startDate: "", endDate: "" });
    const [importedSettlement, setImportedSettlement] = useState(0);
    const [myAdvanceRequests, setMyAdvanceRequests] = useState([]);
    const [myTravelRequests, setMyTravelRequests] = useState([]);
    const [myAccommodationRequests, setMyAccommodationRequests] = useState([]);
    const [matchedTravelRequest, setMatchedTravelRequest] = useState(null);
    const [matchedAccomRequest, setMatchedAccomRequest] = useState(null);
    const [isAdvanceFetched, setIsAdvanceFetched] = useState(false);
    const [carryForwardBalance, setCarryForwardBalance] = useState(0);

    // After
    const splitLocationString = (value) => {
        if (!value || typeof value !== 'string') return { from: "", to: "" };
        // Handles "->", "→", or plain "-" as the separator between From and To
        const parts = value.split(/->|→|—>/).map(p => p.trim()).filter(Boolean);
        if (parts.length >= 2) return { from: parts[0], to: parts[1] };
        if (parts.length === 1) return { from: parts[0], to: "" };
        return { from: "", to: "" };
    };

    const getRequestFromTo = (request) => {
        if (!request) return { from: "", to: "" };

        // Direct from/to fields (Travel line items, Accommodation requests)
        if (request.from || request.to) {
            return { from: (request.from || "").trim(), to: (request.to || "").trim() };
        }

        // Advance Request style: single "location" field as "From -> To"
        if (request.location && typeof request.location === 'string') {
            return splitLocationString(request.location);
        }

        // Fallback: other possible single-string fields
        const candidate = [request.city, request.cityLocation, request.place, request.address]
            .find((value) => value && typeof value === 'string' && value.trim());
        if (candidate) return splitLocationString(candidate);

        // Fallback: pull from first line item
        const items = parseLineItems(request.lineItems);
        const firstItem = Array.isArray(items) && items.length > 0 && items[0];
        if (firstItem) {
            if (firstItem.from || firstItem.to) {
                return { from: (firstItem.from || "").trim(), to: (firstItem.to || "").trim() };
            }
            if (firstItem.location) return splitLocationString(firstItem.location);
        }

        return { from: "", to: "" };
    };

    const [importedRequestIds, setImportedRequestIds] = useState(new Set());
    const [err, setError] = useState(null);

    const approvedTripPurposes = useMemo(() => {
        const approvedAdvance = myAdvanceRequests.filter(r =>
            r.status === 'approved'
        );
        const approvedTravel = myTravelRequests.filter(r =>
            r.status === 'approved'
        );
        const approvedAccommodation = myAccommodationRequests.filter(r =>
            r.status === 'approved'
        );

        const allPurposes = [
            ...approvedAdvance,
            ...approvedTravel,
            ...approvedAccommodation,
        ]
            .map((r) => r.tripPurpose?.toString().trim())
            .filter((p) => p && p.length > 0);

        const unique = [];
        const seen = new Set();
        allPurposes.forEach((purpose) => {
            const key = purpose.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                unique.push(purpose);
            }
        });
        return unique.sort((a, b) => a.localeCompare(b));
    }, [myAdvanceRequests, myTravelRequests, myAccommodationRequests]);
    const navigate = useNavigate();
    const location = useLocation();
    const fileInputRef = useRef(null);
    const addMoreRef = useRef(null);
    const manualImageRef = useRef(null);
    const cameraInputRef = useRef(null);
    const overlayCanvasRef = useRef(null);
    const [showLiveScanner, setShowLiveScanner] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [pendingScans, setPendingScans] = useState([]); // List of { original, processed, id }
    const [reviewingIndex, setReviewingIndex] = useState(-1); // Index for manual cropping
    const [manualPoints, setManualPoints] = useState([]); // [{x, y}, ...]
    const [cropImageBase64, setCropImageBase64] = useState(null); // Base64 for Android compatibility
    const resultsQueueRef = useRef({});
    const [cropImgNatural, setCropImgNatural] = useState({ w: 0, h: 0 });
    const videoRef = useRef(null);
    const [cameraReady, setCameraReady] = useState(false);

    // Scanner & OpenCV States
    const [scannerModalOpen, setScannerModalOpen] = useState(false);
    const [cvLoaded, setCvLoaded] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [isCameraCapture, setIsCameraCapture] = useState(false);

    // Nested Categorization Options
    const EXPENSE_OPTIONS = {
        'Travel': ['Air Travel', 'Bus', 'Train'],
        'Local Travel': ['Cab', 'Taxi', 'Local Train', 'Metro', 'Auto', 'Local Bus'],
        'Food': ['Dinner', 'Lunch', 'Breakfast'],
        'Refreshment': ['Juice', 'Tea/Coffee', 'Water Bottle', 'Snacks'],
        'Accommodation': ['Hotel Room'],
        'Entertainment': ['Alcohol'],
        'Gift': ['Gift'],
        'Others': ['Petrol', 'Parking', 'Toll', 'Internet Charges', 'Other'],
        'Document Services': ['Printing', 'Stationery', 'Courier']
    };
    const CATEGORIES = Object.keys(EXPENSE_OPTIONS);
    const ROUTE_CATS = ["Transportation", "Local Travel", "Train Travel", "Bus", "Flight", "Cab", "Auto"];
    const MEAL_TYPES = [...EXPENSE_OPTIONS.Food, ...EXPENSE_OPTIONS.Refreshment];
    const [showManualForm, setShowManualForm] = useState(false);
    const [showDailyBreakdown, setShowDailyBreakdown] = useState(false);
    const [manualEntries, setManualEntries] = useState([]);
    const [manualImage, setManualImage] = useState(null);
    const [manualImagePreview, setManualImagePreview] = useState(null);
    const initManual = () => ({ Category: "", Type: "", Date: "", Time: "", "Total Amount": "", From: "", To: "" });
    const [currentManual, setCurrentManual] = useState(initManual());
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const [dateRangeError, setDateRangeError] = useState("");

    // Matrix UI State
    const [matrixDailyExpenses, setMatrixDailyExpenses] = useState([]);
    const [matrixDates, setMatrixDates] = useState([]);
    const [activeRows, setActiveRows] = useState([]);
    const [expandedMatrixRowId, setExpandedMatrixRowId] = useState(null);
    const [rowIdCounter, setRowIdCounter] = useState(1);
    const usedKeys = useMemo(() => activeRows.filter(r => r.key).map(r => r.key), [activeRows]);

    const completedExtractionCount = useMemo(() => (
        Object.values(resultsQueue).filter((item) => item?._rawText?.length > 0).length
    ), [resultsQueue]);

    const extractionPercent = useMemo(() => {
        if (imageQueue.length === 0) return 0;
        const inFlight = loading ? (progress / 100) : 0;
        const pct = ((completedExtractionCount + inFlight) / imageQueue.length) * 100;
        return Math.max(0, Math.min(100, Math.round(pct)));
    }, [imageQueue.length, completedExtractionCount, loading, progress]);

    const createNewEntry = useCallback((amount = 0, details = '', from = '', to = '', image = null, isExtracted = false) => ({
        amount, details, from, to, image, isExtracted
    }), []);

    const safeDateFormat = (dateVal, formatStr) => {
        try {
            const d = new Date(dateVal);
            return isValid(d) ? format(d, formatStr) : 'Invalid date';
        } catch {
            return 'Invalid date';
        }
    };

    const getCategorySpecificFields = (category) => {
        const transportationCategories = ['Travel', 'Local Travel', 'airTravel', 'busTravel', 'trainTravel', 'cab', 'taxi', 'localTrain', 'metro', 'auto', 'localBus'];
        const mealCategories = ['Food', 'Refreshment', 'breakfast', 'dinner', 'lunch', 'juice', 'teaCoffee', 'waterBottle', 'snacks'];
        const lodgingCategories = ['Accommodation', 'hotelRoom'];

        return {
            hasFromTo: transportationCategories.includes(category),
            hasMealType: mealCategories.includes(category),
            hasLodgingFields: lodgingCategories.includes(category)
        };
    };

    useEffect(() => {
        if (startDate && endDate) {
            try {
                const start = new Date(startDate);
                const end = new Date(endDate);
                if (isValid(start) && isValid(end) && end >= start) {
                    const datesArray = eachDayOfInterval({ start, end });
                    setMatrixDates(datesArray);

                    setMatrixDailyExpenses(prev => {
                        const oldDataMap = new Map();
                        prev.forEach(day => {
                            const d = new Date(day.date);
                            if (!isNaN(d.getTime())) oldDataMap.set(format(d, 'yyyy-MM-dd'), day);
                        });
                        return datesArray.map(date => {
                            const key = format(date, 'yyyy-MM-dd');
                            return oldDataMap.get(key) || {
                                date: date.toISOString(),
                                expenses: {},
                                dailyTotal: 0,
                            };
                        });
                    });

                    if (activeRows.length === 0) {
                        setActiveRows([{ id: Date.now(), key: null, label: null, hasDetails: false }]);
                        setRowIdCounter(prev => prev + 1);
                    }
                }
            } catch (err) { }
        }
    }, [startDate, endDate]);

    useEffect(() => {
        const fetchCarryForward = async () => {
            try {
                const res = await api.get('/expenses/carry-forward-balance');
                if (res.data.success) setCarryForwardBalance(res.data.carryForwardBalance || 0);
            } catch (err) {
                console.error('Failed to fetch carry-forward balance', err);
            }
        };
        fetchCarryForward();
    }, []);

    // Fetch Advance Requests for the current user
    useEffect(() => {
        if (!tripPurpose || !tripPurpose.trim()) return;

        const normalizedPurpose = tripPurpose.toLowerCase().trim();
        const eligibleRequest = [...myAdvanceRequests, ...myTravelRequests, ...myAccommodationRequests]
            .find((r) => r.tripPurpose?.toString().toLowerCase().trim() === normalizedPurpose);

        if (!eligibleRequest) return;

        const { from: newFrom, to: newTo } = getRequestFromTo(eligibleRequest);
        const newStartDate = eligibleRequest.startDate || "";
        const newEndDate = eligibleRequest.endDate || "";

        const shouldUpdateFrom = !headerEdited.from && (!from || from === autoFilledHeader.from);
        const shouldUpdateTo = !headerEdited.to && (!to || to === autoFilledHeader.to);
        const shouldUpdateStart = !headerEdited.startDate && (!startDate || startDate === autoFilledHeader.startDate);
        const shouldUpdateEnd = !headerEdited.endDate && (!endDate || endDate === autoFilledHeader.endDate);

        if (shouldUpdateFrom && newFrom && newFrom !== from) {
            setfrom(newFrom);
        }
        if (shouldUpdateTo && newTo && newTo !== to) {
            setto(newTo);
        }
        if (shouldUpdateStart && newStartDate && newStartDate !== startDate) {
            setStartDate(newStartDate);
        }
        if (shouldUpdateEnd && newEndDate && newEndDate !== endDate) {
            setEndDate(newEndDate);
        }

        setAutoFilledHeader(prev => {
            if (
                prev.purpose === normalizedPurpose &&
                prev.from === newFrom &&
                prev.to === newTo &&
                prev.startDate === newStartDate &&
                prev.endDate === newEndDate
            ) {
                return prev;
            }
            return { purpose: normalizedPurpose, from: newFrom, to: newTo, startDate: newStartDate, endDate: newEndDate };
        });
    }, [tripPurpose, from, to, startDate, endDate, headerEdited, myAdvanceRequests, myTravelRequests, myAccommodationRequests]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [advRes, travelRes, accomRes] = await Promise.all([
                    advanceRequestAPI.getMyRequests(),
                    travelRequestAPI.getMyRequests(),
                    accommodationRequestAPI.getMyRequests()
                ]);

                if (advRes.data.success) {
                    const valid = advRes.data.data.filter(r =>
                        r.status === 'approved'
                    );
                    setMyAdvanceRequests(valid);
                }

                if (travelRes.data.success) {
                    const valid = travelRes.data.data.filter(r =>
                        r.status === 'approved'
                    );
                    setMyTravelRequests(valid);
                }

                if (accomRes.data.success) {
                    const valid = accomRes.data.data.filter(r => r.status === 'approved');
                    setMyAccommodationRequests(valid);
                }
            } catch (err) {
                console.error("Error fetching request data:", err);
            }
        };

        fetchData();
    }, []);

    // Mobile detection & OpenCV Loading
    useEffect(() => {
        const checkMobile = () => {
            const ua = navigator.userAgent || navigator.vendor || window.opera;
            const isMob = /android|iphone|ipad|ipod/i.test(ua) || window.innerWidth < 1024;
            setIsMobile(isMob);
        };
        checkMobile();
        window.addEventListener('resize', checkMobile);

        // Load OpenCV.js dynamically — guard against double injection on hot-reload
        const CV_SRC = 'https://docs.opencv.org/4.5.5/opencv.js';
        const existingScript = document.querySelector(`script[src="${CV_SRC}"]`) || document.querySelector('script[src*="opencv.js"]');

        const handleReady = () => setCvLoaded(true);

        // If it takes more than 10 seconds, allow scan anyway (no crop)
        const timeout = setTimeout(() => {
            if (!window.cv || !window.cv.Mat) {
                console.warn("OpenCV load timeout - enabling camera without auto-crop fallback.");
                setCvLoaded('timeout');
            }
        }, 10000);

        if (window.cv && window.cv.Mat) {
            handleReady();
            clearTimeout(timeout);
        } else if (existingScript) {
            const checkCv = setInterval(() => {
                if (window.cv && window.cv.Mat) {
                    handleReady();
                    clearInterval(checkCv);
                    clearTimeout(timeout);
                }
            }, 500);
        } else {
            const script = document.createElement('script');
            script.src = CV_SRC;
            script.async = true;
            script.onload = () => {
                const checkCv = setInterval(() => {
                    if (window.cv && window.cv.Mat) {
                        handleReady();
                        clearInterval(checkCv);
                        clearTimeout(timeout);
                    }
                }, 500);
            };
            script.onerror = () => {
                console.error("OpenCV failed to load.");
                setCvLoaded('timeout');
                clearTimeout(timeout);
            };
            document.body.appendChild(script);
        }

        return () => {
            window.removeEventListener('resize', checkMobile);
            clearTimeout(timeout);
        };
    }, []);

    const autoCropDocument = async (file) => {
        if (!cvLoaded || cvLoaded === 'timeout' || !window.cv) {
            console.warn("Scanner engine not ready or timed out - proceeding without crop.");
            return { file, points: null, previewDataUrl: null };
        }

        try {
            const cv = window.cv;
            const img = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const el = new Image();
                    el.onload = () => resolve(el);
                    el.onerror = reject;
                    el.src = e.target.result;
                };
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });

            // 1. Create Mat and Pre-process
            let src = cv.imread(img);
            return processImageMatrix(src, file.name, file);
        } catch (err) {
            console.error("Auto-crop failed:", err);
            return { file, points: null, previewDataUrl: null };
        }
    };

    const processImageMatrix = async (src, fileName, originalFile) => {
        const cv = window.cv;
        let dst = new cv.Mat();
        try {
            // Standardize size for detection (max 800px)
            let ratio = Math.min(800 / src.cols, 800 / src.rows, 1);
            let dsize = new cv.Size(src.cols * ratio, src.rows * ratio);
            cv.resize(src, dst, dsize, 0, 0, cv.INTER_AREA);

            let gray = new cv.Mat();
            cv.cvtColor(dst, gray, cv.COLOR_RGBA2GRAY, 0);
            cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
            cv.Canny(gray, gray, 50, 150, 3, false);

            let contours = new cv.MatVector();
            let hierarchy = new cv.Mat();
            cv.findContours(gray, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

            let largestContour = null;
            let maxArea = 0;
            const minArea = (dst.rows * dst.cols) * 0.1;

            for (let i = 0; i < contours.size(); ++i) {
                let cnt = contours.get(i);
                let area = cv.contourArea(cnt);
                if (area > maxArea && area > minArea) {
                    let peri = cv.arcLength(cnt, true);
                    let approx = new cv.Mat();
                    cv.approxPolyDP(cnt, approx, 0.03 * peri, true);
                    if (approx.rows === 4) {
                        maxArea = area;
                        if (largestContour) largestContour.delete();
                        largestContour = approx;
                    } else {
                        approx.delete();
                    }
                }
            }

            if (!largestContour) {
                src.delete(); dst.delete(); gray.delete(); contours.delete(); hierarchy.delete();
                return { file: originalFile, points: null, previewDataUrl: null };
            }

            // Transform...
            const points = [];
            for (let i = 0; i < 4; i++) {
                points.push({ x: (largestContour.data32S[i * 2] / ratio), y: (largestContour.data32S[i * 2 + 1] / ratio) });
            }
            largestContour.delete();

            points.sort((a, b) => a.y - b.y);
            const tl = points[0].x < points[1].x ? points[0] : points[1];
            const tr = points[0].x < points[1].x ? points[1] : points[0];
            const bl = points[2].x < points[3].x ? points[2] : points[3];
            const br = points[2].x < points[3].x ? points[3] : points[2];

            const maxWidth = Math.max(Math.sqrt(Math.pow(br.x - bl.x, 2) + Math.pow(br.y - bl.y, 2)), Math.sqrt(Math.pow(tr.x - tl.x, 2) + Math.pow(tr.y - tl.y, 2)));
            const maxHeight = Math.max(Math.sqrt(Math.pow(tr.x - br.x, 2) + Math.pow(tr.y - br.y, 2)), Math.sqrt(Math.pow(tl.x - bl.x, 2) + Math.pow(tl.y - bl.y, 2)));

            // Normalized coordinates (0 to 1 range relative to source image dimensions)
            const normalizedPoints = [
                { x: tl.x / src.cols, y: tl.y / src.rows }, // top left
                { x: tr.x / src.cols, y: tr.y / src.rows }, // top right
                { x: br.x / src.cols, y: br.y / src.rows }, // bottom right
                { x: bl.x / src.cols, y: bl.y / src.rows }  // bottom left
            ];

            let srcCoords = cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
            let dstCoords = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, maxWidth, 0, maxWidth, maxHeight, 0, maxHeight]);
            let M = cv.getPerspectiveTransform(srcCoords, dstCoords);
            let finalDst = new cv.Mat();
            cv.warpPerspective(src, finalDst, M, new cv.Size(maxWidth, maxHeight));

            // 👇 NEW: render to a raw canvas first, then downscale if it exceeds Android's safe GPU texture size
            const rawCanvas = document.createElement('canvas');
            cv.imshow(rawCanvas, finalDst);

            const MAX_DIM = 1600;
            let canvas = rawCanvas;
            if (rawCanvas.width > MAX_DIM || rawCanvas.height > MAX_DIM) {
                const s = MAX_DIM / Math.max(rawCanvas.width, rawCanvas.height);
                canvas = document.createElement('canvas');
                canvas.width = rawCanvas.width * s;
                canvas.height = rawCanvas.height * s;
                canvas.getContext('2d').drawImage(rawCanvas, 0, 0, canvas.width, canvas.height);
            }

            const previewDataUrl = canvas.toDataURL('image/jpeg', 0.8);
            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));

            src.delete(); dst.delete(); gray.delete(); contours.delete(); hierarchy.delete();
            srcCoords.delete(); dstCoords.delete(); M.delete(); finalDst.delete();

            return {
                file: new File([blob], fileName, { type: 'image/jpeg' }),
                points: normalizedPoints,
                previewDataUrl
            };
        } catch (e) {
            console.error(e);
            return { file: originalFile, points: null, previewDataUrl: null };
        }
    };

    const startLiveScanner = async () => {
        try {
            // Check if any camera exists at all before attempting getUserMedia
            if (navigator.mediaDevices?.enumerateDevices) {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const hasCamera = devices.some(d => d.kind === 'videoinput');
                if (!hasCamera) {
                    setSnackbar({ open: true, message: "No camera detected on this device. Please use 'Choose from Files' instead.", severity: "error" });
                    return; // don't even open the scanner UI
                }
            }

            setShowLiveScanner(true);
            setCameraReady(false);

            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
                });
            } catch (envErr) {
                console.warn("Back camera not available, falling back to default camera:", envErr);
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: { ideal: 1920 }, height: { ideal: 1080 } }
                });
            }

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.onloadedmetadata = async () => {
                    try {
                        await videoRef.current.play();
                    } catch (e) {
                        console.error("Video play failed:", e);
                    }
                    setCameraReady(true);
                    setIsScanning(true);
                    processLiveVideoFrame();
                };
            }
        } catch (err) {
            console.error("Camera access failed:", err);
            setShowLiveScanner(false);
            let msg = "Could not access camera for live scanning.";
            if (err.name === 'NotFoundError') msg = "No camera found on this device. Please use 'Choose from Files' instead.";
            else if (err.name === 'NotAllowedError') msg = "Camera permission denied. Please allow camera access.";
            setSnackbar({ open: true, message: msg, severity: "error" });
        }
    };

    const processLiveVideoFrame = () => {
        if (!isScanning || !videoRef.current || !overlayCanvasRef.current || !window.cv) return;

        const cv = window.cv;
        const video = videoRef.current;
        const canvas = overlayCanvasRef.current;
        const ctx = canvas.getContext('2d');

        // Capture dimensions
        const cap = new cv.VideoCapture(video);

        const loop = () => {
            if (!isScanning || !video) return;
            try {
                // Get fresh dimensions every frame in case of orientation change
                const vW = video.videoWidth;
                const vH = video.videoHeight;
                if (vW === 0 || vH === 0) {
                    requestAnimationFrame(loop);
                    return;
                }

                const sW = window.innerWidth;
                const sH = window.innerHeight;
                canvas.width = sW;
                canvas.height = sH;

                // Create matrices for detection
                const frame = new cv.Mat(vH, vW, cv.CV_8UC4);
                cap.read(frame);

                // Resize for faster processing
                const procWidth = 400;
                const procHeight = (vH / vW) * procWidth;
                const procSize = new cv.Size(procWidth, procHeight);
                const procMat = new cv.Mat();
                cv.resize(frame, procMat, procSize, 0, 0, cv.INTER_AREA);

                const gray = new cv.Mat();
                cv.cvtColor(procMat, gray, cv.COLOR_RGBA2GRAY, 0);
                cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
                cv.Canny(gray, gray, 30, 100, 3, false); // More sensitive Canny
                cv.dilate(gray, gray, cv.Mat.ones(3, 3, cv.CV_8U));

                const contours = new cv.MatVector();
                const hierarchy = new cv.Mat();
                cv.findContours(gray, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

                let maxArea = 0;
                let bestApprox = null;
                const minAreaSize = (procWidth * procHeight) * 0.1;

                for (let i = 0; i < contours.size(); ++i) {
                    let cnt = contours.get(i);
                    let area = cv.contourArea(cnt);
                    if (area > maxArea && area > minAreaSize) {
                        let peri = cv.arcLength(cnt, true);
                        let approx = new cv.Mat();
                        cv.approxPolyDP(cnt, approx, 0.05 * peri, true);
                        if (approx.rows === 4) {
                            maxArea = area;
                            if (bestApprox) bestApprox.delete();
                            bestApprox = approx;
                        } else {
                            approx.delete();
                        }
                    }
                }

                // DRAWING LOGIC with Correct object-cover projection
                ctx.clearRect(0, 0, sW, sH);
                if (bestApprox) {
                    // Calculation for object-cover mapping
                    const scale = Math.max(sW / vW, sH / vH);
                    const drawW = vW * scale;
                    const drawH = vH * scale;
                    const offX = (sW - drawW) / 2;
                    const offY = (sH - drawH) / 2;

                    const pts = [];
                    for (let i = 0; i < 4; i++) {
                        // 1. Get raw point from procMat (400px width)
                        const rawX = bestApprox.data32S[i * 2];
                        const rawY = bestApprox.data32S[i * 2 + 1];

                        // 2. Scale up to original video resolution
                        const vidX = (rawX / procWidth) * vW;
                        const vidY = (rawY / procHeight) * vH;

                        // 3. Project to screen with object-cover offsets
                        pts.push({
                            x: (vidX * scale) + offX,
                            y: (vidY * scale) + offY
                        });
                    }

                    // Style the rectangle
                    ctx.shadowBlur = 15;
                    ctx.shadowColor = '#00FF00';
                    ctx.strokeStyle = '#00FF00';
                    ctx.lineWidth = 4;
                    ctx.lineJoin = 'round';

                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y);
                    ctx.lineTo(pts[1].x, pts[1].y);
                    ctx.lineTo(pts[2].x, pts[2].y);
                    ctx.lineTo(pts[3].x, pts[3].y);
                    ctx.closePath();
                    ctx.stroke();

                    ctx.fillStyle = 'rgba(0, 255, 0, 0.15)';
                    ctx.fill();

                    bestApprox.delete();
                }

                // Cleanup per frame
                frame.delete(); procMat.delete(); gray.delete(); contours.delete(); hierarchy.delete();
                requestAnimationFrame(loop);
            } catch (e) {
                console.error(e);
                requestAnimationFrame(loop);
            }
        };
        requestAnimationFrame(loop);
    };

    const captureScannedImage = async () => {
        const video = videoRef.current;
        if (!video || video.videoWidth === 0 || video.videoHeight === 0 || video.readyState < 2) {
            setSnackbar({ open: true, message: "Camera still warming up, try again in a moment.", severity: "warning" });
            return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);

        // ── Build a DOWNSCALED canvas specifically for the <img> preview.
        // Android WebView hardware layer has a GPU texture size cap (~4096px);
        // large camera captures beyond that render as a blank/black image.
        const MAX_PREVIEW_DIM = 1600;
        const previewCanvas = document.createElement('canvas');
        const scale = Math.min(1, MAX_PREVIEW_DIM / Math.max(canvas.width, canvas.height));
        previewCanvas.width = canvas.width * scale;
        previewCanvas.height = canvas.height * scale;
        previewCanvas.getContext('2d').drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
        const previewDataUrl = previewCanvas.toDataURL('image/jpeg', 0.8);

        // 👇 NEW: Blob URL version — more reliable on Android WebView than long data: strings
        const previewBlob = await new Promise(resolve => previewCanvas.toBlob(resolve, 'image/jpeg', 0.8));
        const previewBlobUrl = previewBlob ? URL.createObjectURL(previewBlob) : null;

        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
        if (!blob || blob.size < 5000) {
            setSnackbar({ open: true, message: "Capture looked blank, please try again.", severity: "warning" });
            return;
        }
        const file = new File([blob], `scan_${Date.now()}.jpg`, { type: 'image/jpeg' });

        // 👇 NEW: Try auto-crop but with a hard timeout so a slow/stuck OpenCV
        // pass on Android never blocks the capture flow from completing.
        const autoCropPromise = autoCropDocument(file);
        const timeoutPromise = new Promise(resolve =>
            setTimeout(() => {
                console.warn("Auto-crop timed out - proceeding with original capture.");
                resolve({ file, points: null, previewDataUrl: null });
            }, 8000)
        );
        const { file: croppedFile, points: detectedPoints, previewDataUrl: croppedPreviewUrl } =
            await Promise.race([autoCropPromise, timeoutPromise]);

        const newScan = {
            id: Date.now(),
            original: file,
            originalDataUrl: previewDataUrl,
            processed: croppedFile || file,
            preview: croppedPreviewUrl || previewDataUrl, // used in review grid thumbnails
            previewDataUrl: croppedPreviewUrl || previewDataUrl,
            previewBlobUrl: null, // Wipe Blob URL so manual crop uses the latest processed result
            detectedPoints: detectedPoints || null
        };

        setPendingScans(prev => [...prev, newScan]);

        // Feedback animation (flash)
        const flash = document.createElement('div');
        flash.className = 'fixed inset-0 bg-white z-[3000] animate-out fade-out duration-300';
        document.body.appendChild(flash);
        setTimeout(() => flash.remove(), 300);
    };


    const stopScannerAndShowReview = () => {
        // Stop camera live stream
        if (videoRef.current?.srcObject) {
            const stream = videoRef.current.srcObject;
            stream.getTracks().forEach(track => track.stop());
        }
        setIsScanning(false);
        setShowLiveScanner(false);
        // NOTE: Do NOT clear cropImageBase64 here — if we're transitioning straight
        // into the manual crop modal, clearing it causes a black screen on Android
        // while the FileReader is still processing the image asynchronously.
    };

    const startBatchExtraction = () => {
        if (pendingScans.length > 0) {
            setScannerModalOpen(false); // Close dialog immediately

            const files = pendingScans.map(s => {
                const f = s.processed;
                if (s.preview) {
                    f.previewDataUrl = s.preview;
                }
                return f;
            });

            const startIndex = imageQueue.length;
            const mergedQueue = [...imageQueue, ...files];
            setImageQueue(mergedQueue);
            setError(null);

            if (startIndex === 0) {
                setCurrentIndex(0);
                setResultsQueue({});
                updateCurrentView(0, mergedQueue, {});
                processSequentialQueue(0, mergedQueue, {});
            } else {
                processSequentialQueue(startIndex, mergedQueue, resultsQueueRef.current);
            }

            setPendingScans([]);
        }
    };

    const startManualCrop = useCallback((index, customScans = null) => {
        const scans = customScans || pendingScans;
        const scan = scans[index];
        if (!scan) return;

        setReviewingIndex(index);

        setReviewingIndex(index);

        // ── Show the FULL UNCROPPED original image in the manual crop modal!
        if (scan.originalDataUrl) {
            setCropImageBase64(scan.originalDataUrl);
        } else {
            // Fallback: convert via FileReader for scans that don't have an originalDataUrl
            const immediateUrl = scan.preview || null;
            if (immediateUrl) setCropImageBase64(immediateUrl);

            const file = scan.original;
            if (file) {
                const reader = new FileReader();
                reader.onloadend = () => { if (reader.result) setCropImageBase64(reader.result); };
                reader.onerror = () => { console.warn("FileReader failed — keeping fallback URL"); };
                reader.readAsDataURL(file);
            }
        }

        // Populate manual points: use OpenCV's detected corners if available, else resort to default margins
        if (scan.detectedPoints && scan.detectedPoints.length === 4) {
            setManualPoints(scan.detectedPoints);
        } else {
            setManualPoints([
                { x: 0.15, y: 0.15 }, // Top Left
                { x: 0.85, y: 0.15 }, // Top Right
                { x: 0.85, y: 0.85 }, // Bottom Right
                { x: 0.15, y: 0.85 }  // Bottom Left
            ]);
        }
    }, [pendingScans]);

    const applyManualCrop = async () => {
        if (reviewingIndex === -1) return;

        if (!window.cv || !window.cv.Mat) {
            setSnackbar({ open: true, message: "Scanner engine still loading — try again in a second.", severity: "warning" });
            return;
        }

        const scan = pendingScans[reviewingIndex];
        const cv = window.cv;

        try {
            const srcDataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => {
                    if (reader.result) resolve(reader.result);
                    else reject(new Error("FileReader result empty"));
                };
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(scan.original);
            });


            const imgEl = await new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error("Failed to load original image in offscreen Image element"));
                img.src = srcDataUrl;
            });

            let src = cv.imread(imgEl);
            const vW = src.cols;
            const vH = src.rows;

            const pts = manualPoints.map(p => ({ x: p.x * vW, y: p.y * vH }));

            // Warp logic
            const width = Math.max(Math.sqrt(Math.pow(pts[1].x - pts[0].x, 2) + Math.pow(pts[1].y - pts[0].y, 2)), Math.sqrt(Math.pow(pts[2].x - pts[3].x, 2) + Math.pow(pts[2].y - pts[3].y, 2)));
            const height = Math.max(Math.sqrt(Math.pow(pts[3].x - pts[0].x, 2) + Math.pow(pts[3].y - pts[0].y, 2)), Math.sqrt(Math.pow(pts[2].x - pts[1].x, 2) + Math.pow(pts[2].y - pts[1].y, 2)));

            let srcCoords = cv.matFromArray(4, 1, cv.CV_32FC2, [pts[0].x, pts[0].y, pts[1].x, pts[1].y, pts[2].x, pts[2].y, pts[3].x, pts[3].y]);
            let dstCoords = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, width, 0, width, height, 0, height]);
            let M = cv.getPerspectiveTransform(srcCoords, dstCoords);
            let dst = new cv.Mat();
            cv.warpPerspective(src, dst, M, new cv.Size(width, height));

            const canvas = document.createElement('canvas');
            cv.imshow(canvas, dst);
            const MAX_DIM = 1600;
            let outCanvas = canvas;
            if (canvas.width > MAX_DIM || canvas.height > MAX_DIM) {
                const s = MAX_DIM / Math.max(canvas.width, canvas.height);
                outCanvas = document.createElement('canvas');
                outCanvas.width = canvas.width * s;
                outCanvas.height = canvas.height * s;
                outCanvas.getContext('2d').drawImage(canvas, 0, 0, outCanvas.width, outCanvas.height);
            }
            const croppedDataUrl = outCanvas.toDataURL('image/jpeg', 0.85);

            const blob = await new Promise(resolve => outCanvas.toBlob(resolve, 'image/jpeg', 0.95));
            const newFile = new File([blob], `refined_${scan.id}.jpg`, { type: 'image/jpeg' });

            const updatedScans = [...pendingScans];
            updatedScans[reviewingIndex] = {
                ...scan,
                processed: newFile,
                preview: croppedDataUrl,
                previewDataUrl: scan.previewDataUrl,
                detectedPoints: manualPoints // Save the points they adjusted
            };
            setPendingScans(updatedScans);
            setReviewingIndex(-1);
            setCropImageBase64(null); // clear so next crop open starts fresh

            src.delete(); dst.delete(); M.delete(); srcCoords.delete(); dstCoords.delete();
        } catch (e) {
            console.error(e);
            setSnackbar({ open: true, message: "Crop failed, please try again.", severity: "error" });
        }
    };

    // Helper: toPublicUploadUrl
    const toPublicUploadUrl = (filePath) => {
        if (!filePath) return '';
        if (/^https?:\/\//i.test(filePath)) return filePath;
        const backendOrigin = (process.env.REACT_APP_API_URL || 'https://api.inventory.indianrailwayads.com/api').replace(/\/$/, '').replace(/\/api$/, '');
        const correctedPath = filePath.replace('TravelReqTicket', 'TravelRequestImg');
        const normalized = correctedPath.startsWith('/') ? correctedPath : `/${correctedPath}`;
        return `${backendOrigin}${normalized}`;
    };

    const validateHeader = () => {
        if (!tripPurpose || !from || !to || !startDate || !endDate) {
            setSnackbar({ open: true, message: "Please fill in trip purpose, city, and dates first.", severity: "warning" });
            return false;
        }
        return true;
    };

    // Helper: parseLineItems
    const parseLineItems = (items) => {
        if (!items) return [];
        if (Array.isArray(items)) return items;
        try { return JSON.parse(items); } catch { return []; }
    };

    // Match trip purpose, dates, and location to automatically fetch advance paid and matched requests
    useEffect(() => {
        if (tripPurpose && startDate && endDate && (myAdvanceRequests.length > 0 || myTravelRequests.length > 0 || myAccommodationRequests.length > 0)) {
            const normalizedPurpose = tripPurpose.toLowerCase().trim();
            const normalizedFrom = from?.toLowerCase().trim();
            const normalizedTo = to?.toLowerCase().trim();

            // Match Advance
            const advMatch = myAdvanceRequests.find(r =>
                r.tripPurpose.toLowerCase().trim() === normalizedPurpose &&
                r.startDate === startDate &&
                r.endDate === endDate
            );
            if (advMatch) {
                const amount = advMatch.paymentCleared?.finalAmount || advMatch.totalAmount;
                if (parseFloat(advancePaid) !== parseFloat(amount)) setAdvancePaid(amount);
                setIsAdvanceFetched(true);
            } else {
                setIsAdvanceFetched(false);
            }

            // Match Travel — checks From/To against each line item's from/to
            const travelMatch = myTravelRequests.find(r => {
                const samePurpose = r.tripPurpose.toLowerCase().trim() === normalizedPurpose;
                const sameStart = r.startDate === startDate;
                const sameEnd = r.endDate === endDate;
                const items = parseLineItems(r.lineItems);
                const locationMatch = (!normalizedFrom && !normalizedTo) || items.some(it => {
                    const itFrom = (it.from || '').toLowerCase();
                    const itTo = (it.to || '').toLowerCase();
                    const fromOk = !normalizedFrom || itFrom.includes(normalizedFrom);
                    const toOk = !normalizedTo || itTo.includes(normalizedTo);
                    return fromOk && toOk;
                });
                return samePurpose && sameStart && sameEnd && locationMatch;
            });
            setMatchedTravelRequest(travelMatch || null);

            // Match Accommodation — checks From/To against request's own from/to
            const accomMatch = myAccommodationRequests.find(r => {
                const samePurpose = r.tripPurpose.toLowerCase().trim() === normalizedPurpose;
                const sameStart = r.startDate === startDate;
                const sameEnd = r.endDate === endDate;
                const rFrom = (r.from || '').toLowerCase();
                const rTo = (r.to || '').toLowerCase();
                const fromOk = !normalizedFrom || rFrom.includes(normalizedFrom);
                const toOk = !normalizedTo || rTo.includes(normalizedTo);
                return samePurpose && sameStart && sameEnd && fromOk && toOk;
            });
            setMatchedAccomRequest(accomMatch || null);
        }
    }, [tripPurpose, startDate, endDate, from, to, myAdvanceRequests, myTravelRequests, myAccommodationRequests]);

    const mapTravelToExpense = (travelCat) => {
        const cat = (travelCat || '').toLowerCase();
        if (cat.includes('air')) return { Category: 'Travel', Type: 'Air Travel' };
        if (cat.includes('train')) return { Category: 'Travel', Type: 'Train' };
        if (cat.includes('bus')) return { Category: 'Travel', Type: 'Bus' };
        if (cat.includes('auto')) return { Category: 'Local Travel', Type: 'Auto' };
        if (cat.includes('cab')) return { Category: 'Local Travel', Type: 'Cab' };
        if (cat.includes('taxi')) return { Category: 'Local Travel', Type: 'Taxi' };
        if (cat.includes('hotel') || cat.includes('accommodation')) return { Category: 'Accommodation', Type: 'Hotel Room' };
        if (cat.includes('food') || cat.includes('meal')) return { Category: 'Food', Type: 'Lunch' };
        if (cat.includes('internet')) return { Category: 'Others', Type: 'Internet Charges' };
        if (cat.includes('courier')) return { Category: 'Document Services', Type: 'Courier' };
        if (cat.includes('petrol')) return { Category: 'Others', Type: 'Petrol' };
        if (cat.includes('toll')) return { Category: 'Others', Type: 'Toll' };
        if (cat.includes('parking')) return { Category: 'Others', Type: 'Parking' };
        return { Category: 'Others', Type: 'Other' };
    };

    const normalizeExtractedCategoryType = (rawCategory, rawType) => {
        const catStr = (rawCategory || '').toLowerCase();
        const typeStr = (rawType || '').toLowerCase();

        let category = 'Others';
        if (catStr.includes('local travel') || catStr.includes('cab') || catStr.includes('taxi') || catStr.includes('metro') || catStr.includes('auto')) category = 'Local Travel';
        else if (catStr.includes('lodg') || catStr.includes('accommodation') || catStr.includes('hotel')) category = 'Accommodation';
        else if (catStr.includes('transport') || catStr.includes('travel') || catStr.includes('flight') || catStr.includes('train') || catStr.includes('bus')) category = 'Travel';
        else if (catStr.includes('refresh') || catStr.includes('juice') || catStr.includes('tea') || catStr.includes('snack') || catStr.includes('water')) category = 'Refreshment';
        else if (catStr.includes('food') || catStr.includes('meal')) category = 'Food';
        else if (catStr.includes('entertain')) category = 'Entertainment';
        else if (catStr.includes('gift')) category = 'Gift';
        else if (catStr.includes('document') || catStr.includes('courier') || catStr.includes('print') || catStr.includes('stationery')) category = 'Document Services';
        else if (catStr.includes('misc') || catStr.includes('other')) category = 'Others';

        const options = EXPENSE_OPTIONS[category] || [];
        let type =
            options.find(opt => typeStr.includes(opt.toLowerCase())) ||
            options.find(opt => opt.toLowerCase().includes(typeStr)) ||
            options[0] || '';

        // Type keywords can override a weak/ambiguous category guess
        if (typeStr.includes('hotel') || typeStr.includes('stay') || typeStr.includes('room')) { category = 'Accommodation'; type = 'Hotel Room'; }
        else if (typeStr.includes('air')) { category = 'Travel'; type = 'Air Travel'; }
        else if (typeStr.includes('petrol') || typeStr.includes('fuel')) { category = 'Others'; type = 'Petrol'; }
        else if (typeStr.includes('toll')) { category = 'Others'; type = 'Toll'; }
        else if (typeStr.includes('parking')) { category = 'Others'; type = 'Parking'; }
        else if (typeStr.includes('courier')) { category = 'Document Services'; type = 'Courier'; }
        else if (typeStr.includes('print')) { category = 'Document Services'; type = 'Printing'; }
        else if (typeStr.includes('station')) { category = 'Document Services'; type = 'Stationery'; }

        return { category, type };
    };

    const daysBetween = (startStr, endStr) => {
        if (!startStr || !endStr) return null;
        const start = new Date(startStr);
        const end = new Date(endStr);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;
        const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
        return diff > 0 ? diff : 1; // minimum 1-day/night stay
    };

    const buildAccommodationDescription = (fields) => {
        const hotelName = fields["Hotel Name"] || fields["Merchant"] || "the hotel";
        const location = fields["Location"] || "";
        const days = fields["Number of Days"];
        const checkIn = fields["Check In Date"] || "";
        const checkOut = fields["Check Out Date"] || "";
        const dayLabel = days ? `${days} ${Number(days) === 1 ? 'day' : 'days'}` : '';

        let sentence = `Stayed at ${hotelName}`;
        if (location) sentence += `, ${location}`;
        if (dayLabel) sentence += ` for ${dayLabel}`;
        if (checkIn && checkOut) sentence += ` (Check-in: ${checkIn}, Check-out: ${checkOut})`;
        sentence += '.';
        return sentence;
    };

    const buildFoodDescription = (fields) => {
        const type = fields["Type"] || "";
        let sentence;

        if (type.toLowerCase() === "lunch") sentence = `I ordered lunch for ₹${fields["Total Amount"]}`;
        else if (type.toLowerCase() === "dinner") sentence = `I ordered dinner for ₹${fields["Total Amount"]}`;
        else if (type.toLowerCase() === "breakfast") sentence = `I ordered breakfast for ₹${fields["Total Amount"]}`;
        else if (type.toLowerCase() === "refreshment") sentence = `I ordered refreshment for ₹${fields["Total Amount"]}`;
        else if (type.toLowerCase() === "other") sentence = `I ordered ${type} for ₹${fields["Total Amount"]}`;
        else sentence = `I ordered ${type} for ₹${fields["Total Amount"]}`;
        return sentence;
    }

    const buildTravelDescription = (fields) => {
        const from = fields["From"] || "";
        const to = fields["To"] || "";
        const date = fields["Date"] || "";

        let sentence;
        if (from && to) sentence = `Traveled from ${from} to ${to}`;
        else if (to) sentence = `Traveled to ${to}`;
        else sentence = "Travel expense";
        if (date) sentence += ` on ${date}`;
        sentence += '.';
        return sentence;
    };

    const handleImportTravel = async (req) => {
        // Prevent re-importing the same request
        if (importedRequestIds.has(req.id || req.TRnumber)) {
            setSnackbar({ open: true, message: `${req.TRnumber} already imported.`, severity: 'warning' });
            setMatchedTravelRequest(null);
            return;
        }
        try {
            setLoading(true);
            const items = parseLineItems(req.lineItems);
            let importedTotal = 0;
            const newEntries = [];
            const newImageQueue = [...imageQueue];
            const newResultsQueue = { ...resultsQueue };
            let lastIndex = imageQueue.length;

            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                let file = null;
                const ticketPath = item.ticketDetailsPath || (i === 0 ? req.ticketDetailsPath : null);

                if (ticketPath) {
                    try {
                        const url = toPublicUploadUrl(ticketPath);
                        const response = await fetch(url);
                        const blob = await response.blob();
                        file = new File([blob], ticketPath.split('/').pop() || `ticket-${i}.pdf`, { type: blob.type });
                    } catch (e) { console.error("Ticket fetch failed", e); }
                }

                const mapped = mapTravelToExpense(item.category);

                const entryData = {
                    Category: mapped.Category,
                    Type: mapped.Type,
                    "Total Amount": (item.amount || 0).toString(),
                    Date: item.date || req.startDate,
                    From: item.from || '',
                    To: item.to || '',
                    Description: `Imported from ${req.TRnumber || 'Travel Request'}${item.specification ? ' - ' + item.specification : ''}`,
                    _isImported: true,
                    importedFromId: req.id || req.TRnumber,
                    importedFromType: 'TravelRequest',
                    _rawText: ["Imported from approved request"],
                    _allText: `Travel Request: ${req.TRnumber}\nCategory: ${item.category}\nAmount: ${item.amount}`
                };

                newEntries.push({ data: entryData, image: file });
                importedTotal += parseFloat(item.amount || 0);

                // Also inject into the active extraction queue if OCR mode is active
                // Always inject into the active extraction queue so imported items appear in the extracted view
                try {
                    let imageToPush = file;
                    if (!imageToPush) {
                        // create a tiny placeholder image so the UI treats this as an extracted item
                        const blob = new Blob([new Uint8Array([])], { type: 'image/png' });
                        imageToPush = new File([blob], `imported-${req.requestCode || req.id || i}.png`, { type: 'image/png' });
                    }
                    newImageQueue.push(imageToPush);
                    newResultsQueue[lastIndex] = entryData;
                    lastIndex++;
                } catch (err) {
                    // fallback: if File constructor fails, only add to resultsQueue
                    newResultsQueue[lastIndex] = entryData;
                    lastIndex++;
                }
            }

            if (newImageQueue.length > imageQueue.length) {
                setImageQueue(newImageQueue);
                setResultsQueue(newResultsQueue);
                // If it was empty, set current to first new item
                if (imageQueue.length === 0) {
                    setCurrentIndex(0);
                    safeSetPreview(newImageQueue[0]);
                    setExtractedData(newResultsQueue[0]);
                    setProgress(100);
                }
            }

            setManualEntries(prev => [...prev, ...newEntries]);
            setImportedSettlement(prev => prev + importedTotal);
            setMatchedTravelRequest(null);
            setImportedRequestIds(prev => new Set([...prev, req.id || req.TRnumber]));
            setSnackbar({ open: true, message: `Imported ${items.length} items from ${req.TRnumber}`, severity: 'success' });
        } catch (err) {
            console.error("Import error:", err);
            setSnackbar({ open: true, message: "Import failed", severity: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const handleImportAccom = async (req) => {
        // Prevent re-importing the same request
        if (importedRequestIds.has(req.id || req.requestCode)) {
            setSnackbar({ open: true, message: `${req.requestCode} already imported.`, severity: 'warning' });
            setMatchedAccomRequest(null);
            return;
        }
        try {
            setLoading(true);
            const lines = parseLineItems(req.accomLines);
            let importedTotal = 0;
            const newEntries = [];
            const newImageQueue = [...imageQueue];
            const newResultsQueue = { ...resultsQueue };
            let lastIndex = imageQueue.length;

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                let file = null;
                const accImage = req.accImageDetail; // Base image for accom

                if (accImage && i === 0) {
                    try {
                        const url = toPublicUploadUrl(accImage);
                        const response = await fetch(url);
                        const blob = await response.blob();
                        file = new File([blob], accImage.split('/').pop() || 'accommodation.png', { type: blob.type });
                    } catch (e) { }
                }

                const checkIn = line.checkIn || req.startDate || '';
                const checkOut = line.checkOut || req.endDate || '';
                const amountValue = parseFloat(line.amount || 0) || 0;
                const numDays = (() => {
                    if (!checkIn || !checkOut) return 1;
                    const start = new Date(checkIn);
                    const end = new Date(checkOut);
                    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
                    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                    return diff > 0 ? diff : 1;
                })();
                const rentPerDay = numDays ? (amountValue / numDays).toFixed(2) : '';
                const location = line.location || line.hotel_name || line.hotelName || req.location || req.to || req.from || '';
                const hotelName = line.hotel_name || line.hotelName || req.hotelName || req.hotel_name || '';

                const entryData = {
                    Category: 'Accommodation',
                    Type: 'Hotel Room',
                    "Total Amount": amountValue.toString(),
                    "Date": checkIn || req.startDate,
                    "Check In Date": checkIn,
                    "Check Out Date": checkOut,
                    "Check In": checkIn,
                    "Check Out": checkOut,
                    "Number of Days": numDays,
                    "Rent Per Day": rentPerDay,
                    Location: location,
                    Hotel: hotelName,
                    Description: `Imported from ${req.requestCode || 'Accom Request'}${hotelName ? ` - ${hotelName}` : ''}${line.specification ? ` - ${line.specification}` : ''}`,
                    _isImported: true,
                    importedFromId: req.id || req.requestCode,
                    importedFromType: 'AccommodationRequest',
                    _rawText: ["Imported from approved request"],
                    _allText: `Accommodation Request: ${req.requestCode}\nAmount: ${line.amount}`
                };

                newEntries.push({ data: entryData, image: file });
                importedTotal += parseFloat(line.amount || 0);

                if (file) {
                    newImageQueue.push(file);
                    newResultsQueue[lastIndex] = entryData;
                    lastIndex++;
                }
            }

            if (newImageQueue.length > imageQueue.length) {
                setImageQueue(newImageQueue);
                setResultsQueue(newResultsQueue);
                if (imageQueue.length === 0) {
                    setCurrentIndex(0);
                    safeSetPreview(newImageQueue[0]);
                    setExtractedData(newResultsQueue[0]);
                    setProgress(100);
                }
            }

            setManualEntries(prev => [...prev, ...newEntries]);
            setImportedSettlement(prev => prev + importedTotal);
            setMatchedAccomRequest(null);
            setImportedRequestIds(prev => new Set([...prev, req.id || req.requestCode]));
            setSnackbar({ open: true, message: `Imported ${lines.length} items from ${req.requestCode}`, severity: 'success' });
        } catch (err) {
            console.error("Import error:", err);
        } finally {
            setLoading(false);
        }
    };

    const addEmptyRow = useCallback(() => {
        setActiveRows(prev => [...prev, { id: rowIdCounter, key: null, label: null, hasDetails: false }]);
        setRowIdCounter(prev => prev + 1);
    }, [rowIdCounter]);

    const selectRowType = useCallback((rowId, item) => {
        if (usedKeys.includes(item.key)) return;
        setActiveRows(prev => prev.map(row =>
            row.id === rowId ? { ...row, key: item.key, label: item.label, hasDetails: item.hasDetails } : row
        ));
    }, [usedKeys]);

    const removeExpenseRow = useCallback((rowId, key) => {
        setActiveRows(prev => prev.filter(r => r.id !== rowId));
        if (key) {
            setMatrixDailyExpenses(prev => prev.map(day => {
                const { [key]: _, [`${key}Details`]: __, ...rest } = day.expenses;
                return { ...day, expenses: rest };
            }));
        }
    }, []);

    const handleExpenseChange = useCallback((dateIndex, category, value, entryIndex = 0) => {
        const numValue = parseFloat(value) || 0;
        setMatrixDailyExpenses(prev => {
            const updated = [...prev];
            const current = updated[dateIndex].expenses[category];
            const dayUpdates = { ...updated[dateIndex] };

            if (Array.isArray(current)) {
                const entries = [...current];
                entries[entryIndex] = { ...entries[entryIndex], amount: numValue };
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: entries };
            } else if (typeof current === 'object' && current !== null) {
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: { ...current, amount: numValue } };
            } else {
                const catItem = expenseCategories.flatMap(s => s.items).find(i => i.key === category);
                if (catItem?.hasDetails) {
                    // Pull existing details/locations if they were stored in expansion fields
                    const details = dayUpdates.expenses[`${category}Details`] || '';
                    const from = dayUpdates.expenses[`${category}From`] || '';
                    const to = dayUpdates.expenses[`${category}To`] || '';
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: createNewEntry(numValue, details, from, to) };
                } else {
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: numValue };
                }
            }

            let total = 0;
            Object.values(dayUpdates.expenses).forEach(val => {
                if (Array.isArray(val)) {
                    total += val.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
                } else {
                    total += (Number(val) || 0);
                }
            });
            dayUpdates.dailyTotal = total;
            updated[dateIndex] = dayUpdates;
            return updated;
        });
    }, [createNewEntry]);

    const handleDetailsChange = useCallback((dateIndex, category, value, entryIndex = 0) => {
        setMatrixDailyExpenses(prev => {
            const updated = [...prev];
            const current = updated[dateIndex].expenses[category];
            const dayUpdates = { ...updated[dateIndex] };

            if (Array.isArray(current)) {
                const entries = [...current];
                entries[entryIndex] = { ...entries[entryIndex], details: value };
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: entries };
            } else if (typeof current === 'object' && current !== null) {
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: { ...current, details: value } };
            } else {
                const catItem = expenseCategories.flatMap(s => s.items).find(i => i.key === category);
                if (catItem?.hasDetails) {
                    const amount = current || 0;
                    const from = dayUpdates.expenses[`${category}From`] || '';
                    const to = dayUpdates.expenses[`${category}To`] || '';
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: createNewEntry(amount, value, from, to) };
                } else {
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: current, [`${category}Details`]: value };
                }
            }
            updated[dateIndex] = dayUpdates;
            return updated;
        });
    }, [createNewEntry]);

    const handleLocationChange = useCallback((dateIndex, category, field, value, entryIndex = 0) => {
        setMatrixDailyExpenses(prev => {
            const updated = [...prev];
            const current = updated[dateIndex].expenses[category];
            const dayUpdates = { ...updated[dateIndex] };

            if (Array.isArray(current)) {
                const entries = [...current];
                entries[entryIndex] = { ...entries[entryIndex], [field]: value };
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: entries };
            } else if (typeof current === 'object' && current !== null) {
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: { ...current, [field]: value } };
            } else {
                const amount = current || 0;
                const details = dayUpdates.expenses[`${category}Details`] || '';
                const from = field === 'from' ? value : (dayUpdates.expenses[`${category}From`] || '');
                const to = field === 'to' ? value : (dayUpdates.expenses[`${category}To`] || '');
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: createNewEntry(amount, details, from, to) };
            }
            updated[dateIndex] = dayUpdates;
            return updated;
        });
    }, []);

    const handleExtraFieldChange = useCallback((dateIndex, category, field, value, entryIndex = 0) => {
        setMatrixDailyExpenses(prev => {
            const updated = [...prev];
            const current = updated[dateIndex].expenses[category];
            const dayUpdates = { ...updated[dateIndex] };

            if (Array.isArray(current)) {
                const entries = [...current];
                entries[entryIndex] = { ...entries[entryIndex], [field]: value };
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: entries };
            } else if (typeof current === 'object' && current !== null) {
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: { ...current, [field]: value } };
            } else {
                const amount = current || 0;
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: { amount, [field]: value } };
            }
            updated[dateIndex] = dayUpdates;
            return updated;
        });
    }, []);

    const handleMatrixImageChange = useCallback((dateIndex, category, file, entryIndex = 0) => {
        setMatrixDailyExpenses(prev => {
            const updated = [...prev];
            const current = updated[dateIndex].expenses[category];
            const dayUpdates = { ...updated[dateIndex] };

            if (Array.isArray(current)) {
                const entries = [...current];
                entries[entryIndex] = { ...entries[entryIndex], image: file };
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: entries };
            } else if (typeof current === 'object' && current !== null) {
                dayUpdates.expenses = { ...dayUpdates.expenses, [category]: { ...current, image: file } };
            } else {
                // Preserve amount and associated details/locations when converting string amount to object
                const amount = current || 0;
                const details = dayUpdates.expenses[`${category}Details`] || '';
                const from = dayUpdates.expenses[`${category}From`] || '';
                const to = dayUpdates.expenses[`${category}To`] || '';
                dayUpdates.expenses = {
                    ...dayUpdates.expenses,
                    [category]: createNewEntry(amount, details, from, to, file)
                };
            }
            updated[dateIndex] = dayUpdates;
            return updated;
        });
    }, []);

    const addEntry = useCallback((dateIndex, category) => {
        setMatrixDailyExpenses(prev => {
            const updated = [...prev];
            const current = updated[dateIndex].expenses[category];
            if (Array.isArray(current)) {
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: { ...updated[dateIndex].expenses, [category]: [...current, createNewEntry()] }
                };
            } else {
                const firstAmount = typeof current === 'number' ? current : 0;
                const firstDetails = updated[dateIndex].expenses[`${category}Details`] || '';
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [category]: [createNewEntry(firstAmount, firstDetails), createNewEntry()]
                    }
                };
            }
            return updated;
        });
    }, [createNewEntry]);

    const removeEntry = useCallback((dateIndex, category, entryIndex) => {
        setMatrixDailyExpenses(prev => {
            const updated = [...prev];
            const current = updated[dateIndex].expenses[category];
            if (Array.isArray(current) && current.length > 1) {
                const filtered = current.filter((_, i) => i !== entryIndex);
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: { ...updated[dateIndex].expenses, [category]: filtered }
                };
            }
            return updated;
        });
    }, []);

    const calculateCategoryTotal = useCallback((category) => {
        return matrixDailyExpenses.reduce((sum, day) => {
            const val = day.expenses[category];
            if (!val) return sum;
            if (Array.isArray(val)) return sum + val.reduce((s, e) => s + (Number(e.amount) || 0), 0);
            return sum + (typeof val === 'object' ? (Number(val.amount) || 0) : (Number(val) || 0));
        }, 0);
    }, [matrixDailyExpenses]);

    const handleAddMatrixToDraft = () => {
        let addedCount = 0;
        const newEntries = [];
        matrixDailyExpenses.forEach((day) => {
            const dateStr = format(new Date(day.date), 'yyyy-MM-dd');
            Object.entries(day.expenses).forEach(([catKey, val]) => {
                if (catKey.endsWith('Details')) return;
                const entries = Array.isArray(val) ? val : [val];
                entries.forEach(e => {
                    const isObject = typeof e === 'object' && e !== null;
                    const amount = isObject ? e.amount : e;
                    if (Number(amount) > 0) {
                        const catItem = expenseCategories.flatMap(s => s.items).find(i => i.key === catKey);
                        const section = expenseCategories.find(s => s.items.some(i => i.key === catKey))?.section;
                        newEntries.push({
                            data: {
                                Category: section || "Utilities",
                                Type: catItem?.label || "Other",
                                Date: dateStr,
                                Time: "12:00",
                                "Total Amount": amount,
                                From: isObject ? e.from : "",
                                To: isObject ? e.to : "",
                                _rawText: ['manual'],
                                _isManual: true
                            },
                        });
                        addedCount++;
                    }
                });
            });
        });
        if (addedCount > 0) {
            setManualEntries(prev => [...prev, ...newEntries]);
            setMatrixDailyExpenses(matrixDates.map(date => ({ date: date.toISOString(), expenses: {}, dailyTotal: 0 })));
            setActiveRows([{ id: Date.now(), key: null, label: null, hasDetails: false }]);
            setSnackbar({ open: true, message: `${addedCount} manual expense(s) added to draft.`, severity: 'success' });
            setShowManualForm(false);
        } else {
            setSnackbar({ open: true, message: 'Please enter at least one amount.', severity: 'warning' });
        }
    };
    const manualFormRef = useRef(null);
    const [showFinalizeWarning, setShowFinalizeWarning] = useState(false);
    const finalizeTimerRef = useRef(null);
    const validateExpenseAmounts = () => {
        for (let dayIndex = 0; dayIndex < matrixDailyExpenses.length; dayIndex++) {
            const day = matrixDailyExpenses[dayIndex];

            for (const [expenseType, expenseValue] of Object.entries(day.expenses || {})) {

                // Ignore description fields
                if (expenseType.endsWith("Details")) continue;

                // If multiple entries exist
                if (Array.isArray(expenseValue)) {
                    for (const entry of expenseValue) {
                        const amount = Number(entry?.amount);

                        if (
                            entry?.amount !== "" &&
                            entry?.amount !== null &&
                            entry?.amount !== undefined &&
                            (!Number.isFinite(amount) || amount < 0)
                        ) {
                            return {
                                valid: false,
                                message: `Invalid amount found in ${expenseType}. Negative amounts are not allowed.`
                            };
                        }
                    }
                }

                // If expense contains object data
                else if (
                    typeof expenseValue === "object" &&
                    expenseValue !== null
                ) {
                    const amount = Number(expenseValue.amount);

                    if (
                        expenseValue.amount !== "" &&
                        expenseValue.amount !== null &&
                        expenseValue.amount !== undefined &&
                        (!Number.isFinite(amount) || amount < 0)
                    ) {
                        return {
                            valid: false,
                            message: `Invalid amount found in ${expenseType}. Negative amounts are not allowed.`
                        };
                    }
                }

                // Normal expense amount
                else if (
                    expenseValue !== "" &&
                    expenseValue !== null &&
                    expenseValue !== undefined
                ){
                    const amount = Number(expenseValue);

                    if (!Number.isFinite(amount) || amount < 0) {
                        return {
                            valid: false,
                            message: `Invalid amount found in ${expenseType}. Negative amounts are not allowed.`
                        };
                    }
                }
            }
        }

        return {
            valid: true
        };
    };

    const handleFinalizeConfirm = () => {

        // Validate all expense amounts
        const amountValidation = validateExpenseAmounts();

        if (!amountValidation.valid) {
            setSnackbar({
                open: true,
                message: amountValidation.message,
                severity: "error"
            });

            return;
        }
        // Validation logic
        if (!tripPurpose.trim() || !from.trim() || !to.trim() || !startDate.trim() || !endDate.trim()) {
            setSnackbar({
                open: true,
                message: "Please fill all mandatory header fields: Trip Purpose, From, To, Start Date, and End Date.",
                severity: "warning"
            });
            return;
        }

        const currentResult = extractedData;
        const tempResults = { ...resultsQueue, [currentIndex]: currentResult };

        const hasAnyExpense = () => {
            const hasExtractedExpense = Object.values(tempResults).some((data) => {
                if (!data || !data._rawText?.length) return false;
                const amount = parseFloat(data['Total Amount'] || data.totalAmount || data.Total || data.total || data['Total Fare'] || 0);
                return amount > 0;
            });

            const hasManualExpense = manualEntries.some((entry) => {
                const data = entry?.data || {};
                const amount = parseFloat(data['Total Amount'] || data.totalAmount || data.Total || data.total || 0);
                return amount > 0;
            });

            const hasMatrixExpense = matrixDailyExpenses.some((day) => {
                return Object.entries(day.expenses || {}).some(([catKey, catData]) => {
                    if (catKey.endsWith('Details') || catKey.endsWith('From') || catKey.endsWith('To')) return false;
                    if (Array.isArray(catData)) return catData.some(item => parseFloat(item?.amount || 0) > 0);
                    if (typeof catData === 'object' && catData !== null) return parseFloat(catData.amount || 0) > 0;
                    return parseFloat(catData || 0) > 0;
                });
            });

            // Imported requests (approved requests imported into this batch) should count
            const hasImportedExpense = (importedRequestIds && importedRequestIds.size > 0) || (parseFloat(importedSettlement || 0) > 0);

            return hasExtractedExpense || hasManualExpense || hasMatrixExpense || hasImportedExpense;
        };

        if (!hasAnyExpense()) {
            setSnackbar({
                open: true,
                message: 'Please add at least one bill before finalizing.',
                severity: 'warning'
            });
            return;
        }

        // Item-wise Validation for the extracted queue
        for (let i = 0; i < imageQueue.length; i++) {
            const data = tempResults[i];
            if (!data || !data._rawText?.length) continue; // Skip if not extracted / empty

            const cat = (data.Category || data.category || "").trim();
            const lowerCat = cat.toLowerCase();
            const typeVal = (data.Type || data.type || "").trim();
            const lowerType = typeVal.toLowerCase();
            const date = data.Date || data.date;
            const desc = data.Description || data.description || data.Notes || data.notes;
            const amount = data['Total Amount'] || data.totalAmount || data.Total || data.total || data['Total Fare'];

            // Basic checks for all scanned items
            const isLodging = lowerCat === 'accommodation';
            if (!cat || (!isLodging && !date) || !desc || !amount || parseFloat(amount) <= 0) {
                setCurrentIndex(i);
                updateCurrentView(i, imageQueue, tempResults);
                setSnackbar({
                    open: true,
                    message: `Validation failed for Image #${i + 1}. Category, Date, Description, and Amount are mandatory.`,
                    severity: "error"
                });
                return;
            }

            // Category specific checks
            const travelCats = ['travel', 'local travel'];
            if (lowerCat === 'others' && lowerType === 'petrol') {
                const locationStr = data.Location || data.location || '';
                if (!locationStr) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat} - ${typeVal}): Location is compulsory.`, severity: "error" });
                    return;
                }
            } else if (lowerCat === 'others' && lowerType === 'toll') {
                const tollLocation = data['Toll Location'] || data.tollLocation || '';
                if (!tollLocation) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat} - ${typeVal}): Toll Location is compulsory.`, severity: "error" });
                    return;
                }
            } else if (travelCats.includes(lowerCat) || (lowerCat === 'document services' && lowerType === 'courier')) {
                if (!data.From || !data.To) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat}${typeVal ? ' - ' + typeVal : ''}): From and To locations are compulsory.`, severity: "error" });
                    return;
                }
            } else if (lowerCat === 'accommodation') {
                const checkIn = data['Check In Date'] || data['Check In'] || data['Check-in'] || data.checkIn || '';
                const checkOut = data['Check Out Date'] || data['Check Out'] || data.checkOut || '';
                const location = data.Location || data.location || '';
                if (!checkIn || !checkOut || !location) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat}): Check-in, Check-out, and Location are compulsory.`, severity: "error" });
                    return;
                }
            } else if (lowerCat === 'food' || lowerCat === 'meals' || lowerCat === 'refreshment') {
                if (!data.Type && !data.type) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat}): Meal Type (Type) is compulsory.`, severity: "error" });
                    return;
                }
            } else if (lowerCat === 'others' && lowerType === 'other') {
                const otherTypeName = (data['Other Type Name'] || '').toString().trim();
                if (!otherTypeName) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat} - ${typeVal}): Other Type Name is compulsory.`, severity: "error" });
                    return;
                }
            } else if (lowerCat === 'gift') {
                const giftType = (data['Gift Type'] || '').toString().trim();
                if (!giftType) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat}): Gift Type is compulsory.`, severity: "error" });
                    return;
                }
            }
        }

        // Flatten matrixDailyExpenses into the same format as manualEntries
        const matrixFlatted = [];
        let matrixValidationError = null;

        matrixDailyExpenses.forEach((day, dIdx) => {
            if (matrixValidationError || !day.date) return;
            const dateStr = format(new Date(day.date), 'yyyy-MM-dd');

            Object.entries(day.expenses || {}).forEach(([catKey, catData]) => {
                if (matrixValidationError) return;
                if (catKey.endsWith('Details') || catKey.endsWith('From') || catKey.endsWith('To')) return;

                const processEntry = (entry) => {
                    if (matrixValidationError || !entry) return;
                    let amount = 0, details = "", from = "", to = "", image = null;
                    let checkIn = "", checkOut = "", location = "";
                    let tollLocation = "", otherTypeName = "", giftType = "";
                    if (typeof entry === 'object' && entry !== null) {
                        amount = entry.amount; details = entry.details; from = entry.from; to = entry.to; image = entry.image;
                        checkIn = entry.checkIn || ""; checkOut = entry.checkOut || ""; location = entry.location || "";
                        tollLocation = entry.tollLocation || ""; otherTypeName = entry.otherTypeName || ""; giftType = entry.giftType || "";
                    } else {
                        amount = entry;
                        details = day.expenses[`${catKey}Details`] || "";
                        from = day.expenses[`${catKey}From`] || "";
                        to = day.expenses[`${catKey}To`] || "";
                        image = null;
                    }

                    const amt = parseFloat(amount || 0);
                    if (amt > 0) {
                        const lowerCat = catKey.toLowerCase();
                        const travelKeys = ['airtravel', 'bustravel', 'traintravel', 'cab', 'taxi', 'localtrain', 'metro', 'auto', 'localbus'];
                        const isTravel = travelKeys.includes(lowerCat);
                        const isLodging = catKey === 'hotelRoom';
                        const isToll = catKey === 'toll';
                        const isOther = catKey === 'other';
                        const isGift = catKey === 'gift';

                        if (!details || details.trim() === "") {
                            matrixValidationError = `Matrix ${dateStr} (${catKey}): Description is mandatory.`;
                            return;
                        }

                        if (isTravel && (!from || !to)) {
                            matrixValidationError = `Matrix ${dateStr} (${catKey}): "From" and "To" locations are mandatory for travel.`;
                            return;
                        }

                        if (isLodging && (!checkIn || !checkOut || !location)) {
                            matrixValidationError = `Matrix ${dateStr} (Hotel Room Rent): Check-in date, Check-out date, and Hotel Location are mandatory.`;
                            return;
                        }

                        if (isToll && !tollLocation) {
                            matrixValidationError = `Matrix ${dateStr} (Toll): Toll Location is mandatory.`;
                            return;
                        }
                        if (isOther && !otherTypeName) {
                            matrixValidationError = `Matrix ${dateStr} (Other): Other Type Name is mandatory.`;
                            return;
                        }
                        if (isGift && !giftType) {
                            matrixValidationError = `Matrix ${dateStr} (Gift): Gift Type is mandatory.`;
                            return;
                        }

                        matrixFlatted.push({
                            image: image,
                            data: {
                                Date: dateStr, Category: catKey, Description: details,
                                'Total Amount': amount, From: from, To: to,
                                'Check In': checkIn, 'Check Out': checkOut, Location: location,
                                'Toll Location': tollLocation, 'Other Type Name': otherTypeName, 'Gift Type': giftType,
                                _rawText: ['manual'], _isManual: true, _isMatrix: true
                            }
                        });
                    }
                };

                if (Array.isArray(catData)) catData.forEach(processEntry);
                else processEntry(catData);
            });
        });

        if (matrixValidationError) {
            setSnackbar({ open: true, message: matrixValidationError, severity: "error" });
            return;
        }

        const finalManualEntries = [
            ...manualEntries.map(m => ({ image: m.image, data: m.data })),
            ...matrixFlatted
        ];

        syncCurrentToQueue();
        navigate('/review_expenses', {
            state: {
                resultsQueue: tempResults,
                manualEntries: finalManualEntries,
                imageQueue,
                matrixDailyExpenses, // Persist raw matrix state
                activeRows,          // Persist active categories
                advancePaid: parseFloat(advancePaid) || 0,
                tripPurpose: tripPurpose.trim(),
                previousBalanceDue: carryForwardBalance,
                from: from.trim(),
                to: to.trim(),
                startDate: startDate.trim(),
                endDate: endDate.trim(),
                importedSettlement: parseFloat(importedSettlement) || 0,
                importedRequestIds: Array.from(importedRequestIds)
            }
        });
    };

    const handleFinalizeClick = () => {
        if (showFinalizeWarning) return;
        setShowFinalizeWarning(true);
        finalizeTimerRef.current = setTimeout(() => {
            setShowFinalizeWarning(false);
            handleFinalizeConfirm();
        }, 2500);
    };

    useEffect(() => {
        return () => { if (finalizeTimerRef.current) clearTimeout(finalizeTimerRef.current); };
    }, []);

    // Auto-scroll to manual form when it opens
    useEffect(() => {
        if (showManualForm && manualFormRef.current) {
            manualFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [showManualForm]);

    // Reset batch if navigating back from a successful save OR restore draft if coming back from review
    useEffect(() => {
        if (location.state?.resetBatch) {
            resetScanner();
        } else if (location.state?.restoredQueue) {
            // Restore session
            const {
                restoredResults,
                restoredManual,
                restoredQueue,
                restoredTripPurpose,
                restoredfrom,
                restoredto,
                restoredStartDate,
                restoredEndDate,
                restoredAdvance,
                restoredImportedIds,
                restoredImportedSettlement
            } = location.state;

            setImageQueue(restoredQueue);
            setResultsQueue(restoredResults);
            setManualEntries(restoredManual);
            setTripPurpose(restoredTripPurpose || "");
            setfrom(restoredfrom || "");
            setto(restoredto || "");
            setStartDate(restoredStartDate ? (typeof restoredStartDate === 'string' ? restoredStartDate : format(new Date(restoredStartDate), 'yyyy-MM-dd')) : "");
            setEndDate(restoredEndDate ? (typeof restoredEndDate === 'string' ? restoredEndDate : format(new Date(restoredEndDate), 'yyyy-MM-dd')) : "");
            setAdvancePaid(restoredAdvance || "");
            setImportedSettlement(restoredImportedSettlement || 0);
            if (restoredImportedIds) {
                setImportedRequestIds(new Set(restoredImportedIds));
            }

            // Restore raw matrix state as well
            if (location.state.restoredMatrix) {
                setMatrixDailyExpenses(location.state.restoredMatrix);
            }
            if (location.state.restoredActiveRows) {
                setActiveRows(location.state.restoredActiveRows);
            }

            setCurrentIndex(0);

            // Re-initialize view for the first item
            if (restoredQueue[0]) {
                safeSetPreview(restoredQueue[0]);
                if (restoredResults[0]) {
                    setExtractedData(restoredResults[0]);
                    setProgress(100);
                }
            }
        }
    }, [location.state]);

    // Synchronize extractedData with resultsQueue whenever extraction data changes
    useEffect(() => {
        if (imageQueue.length > 0 && !loading) {
            setResultsQueue(prev => ({
                ...prev,
                [currentIndex]: extractedData
            }));
        }
    }, [extractedData, currentIndex, loading]);

    // Keep an up-to-date mutable snapshot for async queue operations
    useEffect(() => {
        resultsQueueRef.current = resultsQueue;
    }, [resultsQueue]);

    const normalizeDate = (dateStr) => {
        if (!dateStr || typeof dateStr !== 'string') return "";
        try {
            // Remove OCR noise like extra dots or spaces
            const clean = dateStr.replace(/[|:;]/g, '-').replace(/\.\s/g, ' ').trim();

            // Try standard parser first
            let d = new Date(clean);

            // If invalid OR if the date looks like DD/MM/YYYY (common for OCR results like 18/02/2026)
            // standard Date parser might fail or misinterpret 18 as the month.
            if (isNaN(d.getTime()) || clean.includes('/') || clean.includes('-')) {
                const parts = clean.split(/[\/\-\.]/);
                if (parts.length === 3) {
                    let day, month, year;
                    // Check if it's YYYY-MM-DD
                    if (parts[0].length === 4) {
                        [year, month, day] = parts;
                    } else {
                        // Assume DD/MM/YYYY
                        [day, month, year] = parts;
                    }

                    // Normalize Year (e.g. 26 -> 2026)
                    if (year && year.length === 2) {
                        year = "20" + year;
                    }

                    if (year && month && day) {
                        // Pad to ensure correct ISO format
                        const fYear = year.padStart(4, '0');
                        const fMonth = month.padStart(2, '0');
                        const fDay = day.padStart(2, '0');
                        return `${fYear}-${fMonth}-${fDay}`;
                    }
                }
            }

            if (!isNaN(d.getTime())) {
                const year = d.getFullYear();
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            }
        } catch (e) {
            console.error("Date normalization error:", e);
        }
        return dateStr;
    };

    const handleFiles = async (files) => {
        if (!tripPurpose.trim() || !from.trim() || !to.trim() || !startDate.trim() || !endDate.trim()) {
            setSnackbar({ open: true, message: "Please fill Start Date, End Date, Purpose of Trip, and City / Location before uploading.", severity: "warning" });
            return;
        }
        const fileList = Array.from(files).filter(file => file.type.startsWith('image/') || file.type === 'application/pdf');
        if (fileList.length > 0) {
            setScannerModalOpen(true);
            setShowLiveScanner(false);
            setLoading(true);

            const newScans = [];
            for (let i = 0; i < fileList.length; i++) {
                const file = fileList[i];
                const autoCropPromise = autoCropDocument(file);
                const timeoutPromise = new Promise(resolve =>
                    setTimeout(() => resolve({ file, points: null, previewDataUrl: null }), 6000)
                );

                // Generating the originalDataUrl early for manual crop background
                let originalDataUrl = null;
                try {
                    originalDataUrl = await new Promise((resolve) => {
                        const reader = new FileReader();
                        reader.onload = (e) => resolve(e.target.result);
                        reader.readAsDataURL(file);
                    });
                } catch (e) {
                    try { originalDataUrl = URL.createObjectURL(file); } catch (err) { }
                }

                let { file: croppedFile, points: detectedPoints, previewDataUrl: croppedPreviewUrl } =
                    await Promise.race([autoCropPromise, timeoutPromise]);

                newScans.push({
                    id: Date.now() + i,
                    original: file,
                    originalDataUrl: originalDataUrl,
                    processed: croppedFile || file,
                    preview: croppedPreviewUrl || originalDataUrl,
                    previewDataUrl: croppedPreviewUrl || originalDataUrl,
                    previewBlobUrl: null,
                    detectedPoints: detectedPoints || null
                });
            }
            setPendingScans(prev => [...prev, ...newScans]);
            setLoading(false);
        } else if (files.length > 0) {
            setError("Please upload valid image files.");
        }
    };

    const processSequentialQueue = async (startIndex, queue, existingResults = {}) => {
        const localResults = { ...existingResults };

        for (let i = startIndex; i < queue.length; i++) {
            // Skip only if this index already has extracted payload
            if (localResults[i]?._rawText?.length) continue;

            setCurrentIndex(i);
            const result = await extractData(i, queue);
            if (result) {
                localResults[i] = result;
            }
        }

        // Ensure the view reflects the final item after batch extraction
        const finalIndex = Math.max(queue.length - 1, 0);
        setCurrentIndex(finalIndex);
        updateCurrentView(finalIndex, queue, localResults);
    };

    const handleAddMoreFiles = handleFiles;

    const updateCurrentView = (index, queue = imageQueue, results = resultsQueue) => {
        const file = queue[index];
        if (file) {
            safeSetPreview(file);

            if (results[index] && Object.keys(results[index]).length > 1) {
                setExtractedData(results[index]);
                setProgress(100);
            } else {
                setExtractedData({ _rawText: [] });
                setProgress(0);
            }
            setSubmitted(false);
            setError(null);
        }
    };

    const handleFileChange = (e) => {
        handleFiles(e.target.files);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleFiles(e.dataTransfer.files);
    };

    const extractData = async (index = currentIndex, currentQueue = imageQueue) => {
        const currentImage = currentQueue[index];
        if (!currentImage) return;

        setLoading(true);
        setProgress(10);
        setError(null);

        try {
            const formData = new FormData();
            formData.append('file', currentImage);

            // Use the internal Node.js Gemini endpoint instead of the external Python service
            const response = await api.post('/gemini/extract', formData, {
                timeout: 60000, // Increase timeout to 60 seconds for PDF/AI processing
                onUploadProgress: (progressEvent) => {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setProgress(Math.min(50, percentCompleted / 2 + 10)); // Scale to 10-60% range
                }
            });

            setProgress(60);
            const data = response.data;

            if (!data.success) {
                throw new Error(data.message || "Extraction failed");
            }

            setProgress(100);

            // Robust data mapping (Case-insensitive)
            const getVal = (obj, key) => obj[key] || obj[key.toLowerCase()] || obj[key.charAt(0).toUpperCase() + key.slice(1).toLowerCase()] || "";

            const cleanDetails = Object.fromEntries(
                Object.entries(data.details || {}).filter(([k, v]) => k !== 'gst' && k !== 'pnr' && v !== "" && v !== null && v !== 0)
            );

            const formatKey = (k) => {
                if (k === 'rate_per_liter') return 'Rate per Liter';
                return k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            };

            const dynamicFields = {
                "Category": getVal(data, "Category") || getVal(data, "category") || "Other",
                "Type": getVal(data, "Type") || getVal(data, "type") || "Other",
                "Date": normalizeDate(getVal(data, "Date") || getVal(data, "date")),
                "Time": getVal(data, "Time") || getVal(data, "time") || "",
                "Total Amount": (getVal(data, "Total Amount") || getVal(data, "total_fare") || "").toString(),
            };

            if (data.meal_type || data.Meal_Type) dynamicFields["Meal Type"] = data.meal_type || data.Meal_Type;

            const normalized = normalizeExtractedCategoryType(dynamicFields["Category"], dynamicFields["Type"]);
            dynamicFields["Category"] = normalized.category;
            dynamicFields["Type"] = normalized.type;

            Object.entries(cleanDetails).forEach(([k, v]) => {
                dynamicFields[formatKey(k)] = v;
            });

            // Ensure specific fields for categories like Lodging are present even if in details
            // Ensure specific fields for categories like Accommodation are present even if in details
            if (dynamicFields["Category"] === "Accommodation") {
                if (!dynamicFields["Check In Date"]) dynamicFields["Check In Date"] = normalizeDate(getVal(data.details || {}, "check_in_date"));
                if (!dynamicFields["Check Out Date"]) dynamicFields["Check Out Date"] = normalizeDate(getVal(data.details || {}, "check_out_date"));

                const numDays = daysBetween(dynamicFields["Check In Date"], dynamicFields["Check Out Date"]) || Number(dynamicFields["Total Days"]) || 1;
                dynamicFields["Number of Days"] = numDays;

                const totalAmt = parseFloat(dynamicFields["Total Amount"]) || 0;
                if (!dynamicFields["Rent Per Day"] && totalAmt && numDays) {
                    dynamicFields["Rent Per Day"] = (totalAmt / numDays).toFixed(2);
                }

                if (!dynamicFields["Description"]) {
                    dynamicFields["Description"] = buildAccommodationDescription(dynamicFields);
                }
            }

            if (dynamicFields["Category"] === "Travel" || dynamicFields["Category"] === "Local Travel") {
                if (!dynamicFields["Description"]) {
                    dynamicFields["Description"] = buildTravelDescription(dynamicFields);
                }
            }

            if (dynamicFields["Category"] === "Food" || dynamicFields["Category"] === "Refreshment") {
                if (!dynamicFields["Description"]) {
                    dynamicFields["Description"] = buildFoodDescription(dynamicFields);
                }
            }

            Object.keys(dynamicFields).forEach(k => {
                if (!dynamicFields[k] && dynamicFields[k] !== 0) delete dynamicFields[k];
            });

            const newResult = {
                ...dynamicFields,
                _gst: data.details?.gst || {},
                _rawText: data.raw_text || data.Raw_Text || [],
                _allText: (data.raw_text || data.Raw_Text || []).join('\n')
            };

            // Update current view data while sequential extraction advances
            setExtractedData(newResult);

            // Always store in resultsQueue
            setResultsQueue(prev => ({
                ...prev,
                [index]: newResult
            }));

            return newResult;

        } catch (err) {
            console.error("AI Extraction Error:", err);
            setError(err.response?.data?.message || err.message || "AI Extraction failed. Ensure the server is running.");
        } finally {
            setLoading(false);
        }
    };

    const nextImage = () => {
        if (currentIndex < imageQueue.length - 1) {
            const nextIdx = currentIndex + 1;
            setCurrentIndex(nextIdx);
            updateCurrentView(nextIdx);
        }
    };

    const prevImage = () => {
        if (currentIndex > 0) {
            const prevIdx = currentIndex - 1;
            setCurrentIndex(prevIdx);
            updateCurrentView(prevIdx);
        }
    };

    const resetScanner = () => {
        setImageQueue([]);
        setResultsQueue({});
        setCurrentIndex(0);
        setPreview(null);
        setExtractedData({ _rawText: [] });
        setProgress(0);
        setError(null);
        setSubmitted(false);
    };

    const removeCurrentImage = () => {
        if (imageQueue.length <= 1) {
            resetScanner();
            return;
        }

        const newQueue = imageQueue.filter((_, i) => i !== currentIndex);

        const newResults = {};
        newQueue.forEach((_, newIdx) => {
            const oldIdx = newIdx >= currentIndex ? newIdx + 1 : newIdx;
            if (resultsQueue[oldIdx]) {
                newResults[newIdx] = resultsQueue[oldIdx];
            }
        });

        setImageQueue(newQueue);
        setResultsQueue(newResults);

        const newIdx = currentIndex >= newQueue.length ? newQueue.length - 1 : currentIndex;
        setCurrentIndex(newIdx);

        const file = newQueue[newIdx];
        if (file) {
            safeSetPreview(file);
            if (newResults[newIdx] && Object.keys(newResults[newIdx]).length > 1) {
                setExtractedData(newResults[newIdx]);
                setProgress(100);
            } else {
                setExtractedData({ _rawText: [] });
                setProgress(0);
            }
            setSubmitted(false);
            setError(null);
        }
    };

    // Explicitly sync the current view results to the queue before finalizing
    const syncCurrentToQueue = () => {
        setResultsQueue(prev => ({
            ...prev,
            [currentIndex]: extractedData
        }));
    };


    const addCustomColumn = () => {
        const customFieldCount = Object.keys(extractedData).filter(k => k.startsWith('Custom Field')).length;
        const newFieldName = `Custom Field ${customFieldCount + 1}`;
        setExtractedData(prev => ({
            ...prev,
            [newFieldName]: ""
        }));
    };

    const handleLabelRename = (oldKey, newKey) => {
        const trimmedNewKey = newKey.trim();
        if (trimmedNewKey && trimmedNewKey !== oldKey) {
            setExtractedData(prev => {
                const newData = { ...prev };
                newData[trimmedNewKey] = newData[oldKey];
                delete newData[oldKey];
                return newData;
            });
        }
    };

    const handleRemoveField = (fieldKey) => {
        setExtractedData(prev => {
            const newData = { ...prev };
            delete newData[fieldKey];
            return newData;
        });
    };

    // ── Manual Entry Handlers ──
    const handleManualField = (key, val) => setCurrentManual(prev => ({ ...prev, [key]: val }));

    const handleManualLabelRename = (oldKey, newKey) => {
        const trimmed = newKey.trim();
        if (trimmed && trimmed !== oldKey) {
            setCurrentManual(prev => {
                const n = { ...prev };
                n[trimmed] = n[oldKey];
                delete n[oldKey];
                return n;
            });
        }
    };

    const handleManualRemoveField = (key) => {
        setCurrentManual(prev => { const n = { ...prev }; delete n[key]; return n; });
    };

    const addManualCustomColumn = () => {
        const count = Object.keys(currentManual).filter(k => k.startsWith('Custom Field')).length;
        setCurrentManual(prev => ({ ...prev, [`Custom Field ${count + 1}`]: "" }));
    };

    const handleAddManualEntry = () => {
        const entry = { ...currentManual, _rawText: ['manual'], _isManual: true };
        Object.keys(entry).forEach(k => { if (entry[k] === '' && !['Category', 'Merchant', 'Date'].includes(k)) delete entry[k]; });
        setManualEntries(prev => [...prev, { data: entry, image: manualImage }]);
        setCurrentManual(initManual());
        setManualImage(null);
        setManualImagePreview(null);
        // Do not close so they can add multiple, but they can manually close when done.
    };

    const handleManualFinalizeSync = () => {
        const hasUnsavedData = Object.values(currentManual).some(val => val !== "");

        if (hasUnsavedData) {
            setSnackbar({ open: true, message: "You have an unsaved manual expense. Please click 'Add to Draft Queue' first, or close the manual form to discard it.", severity: 'warning' });
            return;
        }

        if (manualEntries.length === 0) {
            setSnackbar({ open: true, message: "You didn't fill the manual expense form. Please fill and add an expense, or close the manual section.", severity: 'warning' });
            return;
        }

        if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
            setSnackbar({ open: true, message: "End Date cannot be before Start Date.", severity: 'error' });
            return;
        }

        // Validate manual entry amounts: only digits and optional decimal, no special chars or minus
        const amtRegex = /^\d+(?:\.\d+)?$/;
        for (let i = 0; i < manualEntries.length; i++) {
            const entry = manualEntries[i];
            const data = entry?.data || {};
            const amountKey = Object.keys(data).find(k => /amount/i.test(k));
            if (amountKey) {
                const raw = (data[amountKey] ?? '').toString().trim();
                if (!amtRegex.test(raw) || parseFloat(raw) <= 0) {
                    setSnackbar({ open: true, message: `Manual entry #${i + 1}: Invalid value for ${amountKey}. Enter only positive numbers.`, severity: 'error' });
                    return;
                }
            }
        }

        syncCurrentToQueue();
        navigate('/review_expenses', {
            state: {
                resultsQueue,
                manualEntries,
                imageQueue,
                advancePaid: parseFloat(advancePaid) || 0,
                previousBalanceDue: carryForwardBalance,
                tripPurpose: tripPurpose.trim(),
                from: from.trim(),
                to: to.trim(),
                startDate: startDate.trim(),
                endDate: endDate.trim()
            }
        });
    };


    return (

        <div className="bg-[#F1F5F9] min-h-screen p-4 md:p-8 font-sans" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <style>
                {`
                @keyframes laser-scan {
                    0% { top: 5%; opacity: 0.5; }
                    10% { opacity: 1; }
                    50% { top: 95%; opacity: 1; }
                    90% { opacity: 1; }
                    100% { top: 5%; opacity: 0.5; }
                }
            `}
            </style>
            <div className="max-w-[1400px] mx-auto space-y-8">


                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">

                    {/* LEFT SIDE */}
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 md:gap-6 text-center sm:text-left">
                        <div className="w-16 h-16 md:w-20 md:h-20 shrink-0 flex items-center justify-center bg-white rounded-[24px] shadow-sm border border-slate-100 transition-transform hover:scale-105 duration-300">
                            <img
                                src="/assets/onhold_expenses.svg"
                                className="w-10 h-10 md:w-12 md:h-12 object-contain"
                                alt="Scanner Icon"
                                onError={(e) => { e.target.src = "https://cdn-icons-png.flaticon.com/512/3659/3659005.png" }}
                            />
                        </div>
                        <div>
                            <h1 className="text-xl sm:text-2xl md:text-4xl font-black text-[#1E293B] uppercase tracking-tighter leading-tight">
                                Expenses Bill Extraction
                            </h1>
                            <p className="text-[#64748B] text-xs sm:text-sm md:text-lg font-medium mt-1 md:mt-2 max-w-md">
                                Full data fidelity. Renamed labels and custom columns are persisted to DB.
                            </p>
                        </div>
                    </div>

                    {/* RIGHT SIDE BUTTON */}
                    <div className="w-full md:w-auto flex justify-end">
                        {!showManualForm ? (
                            <button
                                onClick={() => setShowManualForm(true)}
                                className="h-12 px-6 rounded-full border-2 border-dashed border-[#0085db] text-[#0085db] font-bold text-sm uppercase tracking-wider flex items-center gap-2 hover:bg-blue-50 transition-all"
                            >
                                <FiPlus size={18} />
                                Add Manual Expense
                            </button>
                        ) : (
                            <button
                                onClick={() => setShowManualForm(false)}
                                className="h-12 px-6 rounded-full border-2 border-dashed border-[#10b981] text-[#10b981] font-bold text-sm uppercase tracking-wider flex items-center gap-2 hover:bg-emerald-50 transition-all"
                            >
                                <FiUpload size={18} />
                                Upload Image Expense
                            </button>
                        )}
                    </div>

                </div>


                <Snackbar
                    open={snackbar.open}
                    autoHideDuration={6000}
                    onClose={() => setSnackbar({ ...snackbar, open: false })}
                    anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                >
                    <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%', borderRadius: '12px', fontWeight: 'bold', mt: 10 }}>
                        {snackbar.message}
                    </Alert>
                </Snackbar>
                <Snackbar
                    open={showFinalizeWarning}
                    autoHideDuration={8000}
                    onClose={() => setShowFinalizeWarning(false)}
                    anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                >
                    <Alert onClose={() => setShowFinalizeWarning(false)} severity={'warning'} sx={{ width: '100%', borderRadius: '12px', fontWeight: 'bold', mt: 10 }}>
                        AI may make mistakes when extracting bills — please cross-check the extracted data before finalizing.
                    </Alert>
                </Snackbar>

                {/* HIDDEN CAMERA INPUT FOR MOBILE Intent */}
                <input
                    type="file"
                    ref={cameraInputRef}
                    className="hidden"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleFileChange(e, true)}
                />
                {/* Always-mounted file input for "Add More" (files source) */}
                <input
                    type="file"
                    ref={addMoreRef}
                    className="hidden"
                    accept="image/jpeg,image/png,application/pdf"
                    multiple
                    onChange={(e) => handleFiles(e.target.files)}
                />

                {/* MOBILE SELECTION MODAL */}
                {scannerModalOpen && (
                    <div className="fixed inset-0 z-[1000] flex items-end justify-center sm:items-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
                        <div className="w-full max-w-sm bg-white rounded-t-[32px] sm:rounded-[32px] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-10 duration-500">
                            <div className="p-6 pb-2 flex justify-between items-center bg-slate-50/50">
                                <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Select Source</h3>
                                <button onClick={() => setScannerModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-colors">
                                    <FiX size={20} />
                                </button>
                            </div>
                            <div className="p-6 space-y-3">
                                <button
                                    onClick={() => {
                                        setScannerModalOpen(false);
                                        setIsCameraCapture(true); // Remember: camera source
                                        startLiveScanner();
                                    }}
                                    className="w-full py-5 px-6 bg-[#0085db] text-white rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-between group active:scale-[0.98] transition-all"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                                            <FiPlus size={20} />
                                        </div>
                                        <span>Scan with Camera</span>
                                    </div>
                                    <FiChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                </button>

                                <button
                                    onClick={() => {
                                        setScannerModalOpen(false);
                                        setIsCameraCapture(false);
                                        addMoreRef.current?.click();
                                    }}
                                    className="w-full py-5 px-6 bg-white border-2 border-slate-100 text-slate-700 rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-between group active:scale-[0.98] transition-all hover:bg-slate-50"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
                                            <FiUpload size={20} />
                                        </div>
                                        <span>Choose from Files</span>
                                    </div>
                                    <FiChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                </button>
                            </div>
                            <div className="px-8 pb-8 text-center text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                {cvLoaded ? "Auto-cropping Engine Ready" : "Loading Scanner Engine..."}
                            </div>
                        </div>
                    </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                    {/* Purpose of Trip Header Input */}
                    <div className="w-full">
                        <InputField icon={FiType} label="Purpose of Trip" required>
                            <TripPurposeCombobox
                                value={tripPurpose}
                                onChange={setTripPurpose}
                                options={approvedTripPurposes}
                            />
                        </InputField>
                    </div>

                    {/* From Header Input */}
                    <div className="w-full">
                        <InputField icon={FiType} label="From" required>
                            <input
                                type="text"
                                required
                                value={from}
                                onChange={(e) => {
                                    setfrom(e.target.value);
                                    setHeaderEdited((prev) => ({ ...prev, from: true }));
                                }}
                                placeholder="e.g., Chennai"
                                className={inputClass}
                            />
                        </InputField>
                    </div>

                    {/* To Header Input */}
                    <div className="w-full">
                        <InputField icon={FiType} label="To" required>
                            <input
                                type="text"
                                required
                                value={to}
                                onChange={(e) => {
                                    setto(e.target.value);
                                    setHeaderEdited((prev) => ({ ...prev, to: true }));
                                }}
                                placeholder="e.g., Mumbai"
                                className={inputClass}
                            />
                        </InputField>
                    </div>

                    {/* Start Date Header Input */}
                    <div className="w-full">
                        <InputField icon={FiType} label="Start Date" required>
                            <input
                                type="date"
                                required
                                value={startDate}
                                onChange={(e) => {
                                    const newStart = e.target.value;
                                    setStartDate(newStart);
                                    setHeaderEdited((prev) => ({ ...prev, startDate: true }));
                                    if (endDate && newStart && new Date(endDate) < new Date(newStart)) {
                                        setDateRangeError("End Date cannot be before Start Date.");
                                    } else {
                                        setDateRangeError("");
                                    }
                                }}
                                lang="en-GB"
                                className={inputClass}
                            />
                        </InputField>
                    </div>

                    {/* End Date Header Input */}
                    <div className="w-full">
                        <InputField icon={FiType} label="End Date" required>
                            <input
                                type="date"
                                required
                                value={endDate}
                                onChange={(e) => {
                                    const newEnd = e.target.value;
                                    setEndDate(newEnd);
                                    setHeaderEdited((prev) => ({ ...prev, endDate: true }));
                                    if (startDate && newEnd && new Date(newEnd) < new Date(startDate)) {
                                        setDateRangeError("End Date cannot be before Start Date.");
                                    } else {
                                        setDateRangeError("");
                                    }
                                }}
                                min={startDate || undefined}
                                lang="en-GB"
                                className={inputClass}
                            />
                            {dateRangeError && (
                                <p className="text-[11px] font-bold text-red-500 mt-1.5 ml-1 flex items-center gap-1">
                                    <FiAlertCircle size={12} /> {dateRangeError}
                                </p>
                            )}
                        </InputField>
                    </div>

                    {/* Advance Paid Header Input */}
                    <div className="w-full">
                        <InputField icon={FiType} label="Advance Paid" required>
                            <input
                                type="number"
                                required
                                min="0"
                                step="0.01"
                                value={advancePaid}
                                onKeyDown={(e) => {
                                    // Prevent e, E, + and -
                                    if (['e', 'E', '+', '-'].includes(e.key)) {
                                        e.preventDefault();
                                    }
                                }}
                                onChange={(e) => {
                                    const value = e.target.value;

                                    // Allow the user to clear the field
                                    if (value === '') {
                                        setAdvancePaid('');
                                        return;
                                    }

                                    // Store only 0 or positive values
                                    if (Number(value) >= 0) {
                                        setAdvancePaid(value);
                                    }
                                }}
                                placeholder="e.g., 1000"
                                readOnly={isAdvanceFetched}
                                className={`${inputClass} ${isAdvanceFetched
                                    ? 'bg-slate-50 text-slate-500 cursor-not-allowed border-blue-200'
                                    : ''
                                    }`}
                            />
                        </InputField>
                    </div>
                </div>

                {/* Match Notifications */}
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {matchedTravelRequest && (
                        <div className="bg-blue-50 border border-blue-100 rounded-3xl p-5 flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-[#0085db] shadow-inner">
                                    <FiFileText size={24} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-[#0085db] uppercase tracking-[0.2em] mb-0.5">Travel Request Match</p>
                                    <h4 className="text-[13px] font-black text-slate-800 tracking-tight">{matchedTravelRequest.TRnumber}</h4>
                                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                                        {parseLineItems(matchedTravelRequest.lineItems).map((it, idx) => (
                                            <div key={idx} className="flex flex-col bg-white/60 border border-blue-100 rounded-lg px-2 py-1">
                                                <span className="text-[8px] font-black text-[#0085db] uppercase tracking-tighter leading-none">{it.category}</span>
                                                <span className="text-[10px] font-black text-slate-700 leading-tight">₹{it.amount}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={() => handleImportTravel(matchedTravelRequest)}
                                disabled={importedRequestIds.has(matchedTravelRequest.id || matchedTravelRequest.TRnumber)}
                                className={`px-5 py-2.5 rounded-xl font-black uppercase tracking-widest text-[10px] transition-all shadow-md active:scale-95 ${importedRequestIds.has(matchedTravelRequest.id || matchedTravelRequest.TRnumber)
                                    ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                    : "bg-[#0085db] text-white hover:bg-blue-600"
                                    }`}
                            >
                                {importedRequestIds.has(matchedTravelRequest.id || matchedTravelRequest.TRnumber) ? "Already Imported" : "Import Items"}
                            </button>
                        </div>
                    )}

                    {matchedAccomRequest && (
                        <div className="bg-emerald-50 border border-emerald-100 rounded-3xl p-5 flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-[#10b981] shadow-inner">
                                    <FiImage size={24} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-[#10b981] uppercase tracking-[0.2em] mb-0.5">Accommodation Match</p>
                                    <h4 className="text-[13px] font-black text-slate-800 tracking-tight">{matchedAccomRequest.requestCode}</h4>
                                </div>
                            </div>
                            <button
                                onClick={() => handleImportAccom(matchedAccomRequest)}
                                disabled={importedRequestIds.has(matchedAccomRequest.id || matchedAccomRequest.requestCode)}
                                className={`px-5 py-2.5 rounded-xl font-black uppercase tracking-widest text-[10px] transition-all shadow-md active:scale-95 ${importedRequestIds.has(matchedAccomRequest.id || matchedAccomRequest.requestCode)
                                    ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                    : "bg-[#10b981] text-white hover:bg-emerald-600"
                                    }`}
                            >
                                {importedRequestIds.has(matchedAccomRequest.id || matchedAccomRequest.requestCode) ? "Already Imported" : "Import Items"}
                            </button>
                        </div>
                    )}
                </div>


                {!showManualForm && (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                        {/* Left Side: Upload & OCR Control */}
                        <div className="xl:col-span-5 space-y-6">
                            {!preview ? (

                                <div
                                    onDragOver={handleDragOver}
                                    onDrop={handleDrop}
                                    onClick={() => {
                                        if (!validateHeader()) return;
                                        if (isMobile) {
                                            setScannerModalOpen(true);
                                        } else {
                                            fileInputRef.current.click();
                                        }
                                    }}
                                    className="border-4 border-dashed border-slate-300 rounded-[48px] p-12 flex flex-col items-center justify-center bg-white hover:bg-slate-50 transition-all cursor-pointer group min-h-[500px] shadow-[0_20px_50px_rgba(0,0,0,0.02)]"
                                >
                                    <input type="file" ref={fileInputRef} className="hidden" accept="image/jpeg,image/png,application/pdf" multiple onChange={handleFileChange} />
                                    <div className="w-28 h-28 bg-slate-50 rounded-full flex items-center justify-center mb-8 group-hover:scale-110 transition-transform duration-500 ease-out shadow-inner">
                                        <FiUpload size={48} className="text-[#94A3B8] group-hover:text-[#0085db]" />
                                    </div>
                                    <h3 className="text-2xl text-[#1E293B] mb-3 tracking-tight font-bold">Upload your Bill</h3>
                                    <p className="text-[#64748B] text-center max-w-xs leading-relaxed"> Drag multiple receipts to start the verified extraction flow. </p>
                                </div>
                            ) : (
                                <div className="bg-white rounded-[48px] border border-slate-100 shadow-2xl overflow-hidden flex flex-col min-h-[500px]">
                                    <div className="p-6 border-b border-slate-50 flex justify-between items-center bg-white/80">
                                        <div className="flex items-center gap-3">
                                            <div className="w-2.5 h-2.5 bg-[#0085db] rounded-full animate-pulse shadow-[0_0_10px_rgba(0,133,219,0.5)]"></div>
                                            <span className="text-xs font-black text-[#1E293B] uppercase tracking-widest">Active Draft</span>
                                        </div>
                                        <div className="flex gap-2">
                                            {/* Add More Images button - ref is at top-level */}
                                            <button
                                                onClick={() => {
                                                    if (!validateHeader()) return;
                                                    // Always open the source selection modal so user can pick fresh
                                                    setScannerModalOpen(true);
                                                }}
                                                disabled={loading}
                                                className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all border ${loading
                                                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                                    : 'bg-blue-50 text-[#0085db] hover:bg-blue-100 border-blue-100'
                                                    }`}
                                                title="Add more images to queue"
                                            >
                                                <FiPlus size={15} /> Add
                                            </button>
                                            {imageQueue.length > 1 && (
                                                <div className="flex items-center bg-slate-50 rounded-2xl mr-2 overflow-hidden border border-slate-100">
                                                    <button
                                                        onClick={prevImage}
                                                        disabled={currentIndex === 0 || loading || !extractedData._rawText?.length}
                                                        className="p-3 hover:bg-white disabled:opacity-20 transition-all"
                                                    >
                                                        <FiChevronLeft size={20} />
                                                    </button>
                                                    <div className="w-px h-6 bg-slate-200"></div>
                                                    <button
                                                        onClick={nextImage}
                                                        disabled={currentIndex === imageQueue.length - 1 || loading || !extractedData._rawText?.length}
                                                        className="p-3 hover:bg-white disabled:opacity-20 transition-all"
                                                    >
                                                        <FiChevronRight size={20} />
                                                    </button>
                                                </div>
                                            )}
                                            <button onClick={removeCurrentImage} disabled={loading} className={`p-3 rounded-2xl transition-all ${loading ? 'opacity-30 cursor-not-allowed text-slate-300' : 'hover:bg-red-50 text-[#94A3B8] hover:text-red-500'}`} title="Remove this image"> <FiTrash2 size={22} /> </button>
                                        </div>
                                    </div>
                                    <div className="flex-1 bg-[#0F172A] flex items-center justify-center p-8 relative">
                                        {imageQueue[currentIndex]?.type?.includes('pdf') ? (
                                            <div className="w-full h-full min-h-[450px] bg-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col items-center justify-center relative">
                                                <iframe src={preview} className="w-full h-full border-none rounded-2xl" title="PDF Preview" />
                                                <div className="absolute top-4 left-4 bg-red-500 text-white px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-lg">PDF Document</div>
                                            </div>
                                        ) : (
                                            <img src={preview} alt="Bill Preview" className="max-w-full max-h-[450px] object-contain rounded-2xl shadow-2xl transition-all" />
                                        )}
                                        {loading && (
                                            <div className="absolute inset-0 bg-[#0F172A]/70 backdrop-blur-[2px] rounded-2xl overflow-hidden flex flex-col items-center justify-center pointer-events-none z-10 transition-all">
                                                {/* Scanning Laser Line */}
                                                <div className="absolute w-[90%] left-[5%] h-1.5 bg-[#0085db] shadow-[0_0_25px_8px_rgba(0,133,219,0.8)] rounded-full"
                                                    style={{ animation: 'laser-scan 2.5s infinite ease-in-out' }}>
                                                </div>

                                                {/* Center HUD Element */}
                                                <div className="relative z-20 flex flex-col items-center p-8 rounded-[32px] border border-[#0085db]/40 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,0.5)]">
                                                    <FiSearch size={36} className="text-[#0085db] animate-pulse" />
                                                    <p className="mt-3 text-[#7DD3FC] text-[11px] font-black uppercase tracking-[0.18em]">
                                                        Extracting {extractionPercent}%
                                                    </p>
                                                    <p className="mt-1 text-[#BAE6FD] text-[10px] font-bold uppercase tracking-[0.14em]">
                                                        Image {Math.min(currentIndex + 1, Math.max(imageQueue.length, 1))} / {Math.max(imageQueue.length, 1)}
                                                    </p>
                                                    <div className="mt-3 w-40 h-1.5 bg-[#1E293B] rounded-full overflow-hidden border border-[#0284C7]/40">
                                                        <div
                                                            className="h-full bg-[#0EA5E9] transition-all duration-300"
                                                            style={{ width: `${extractionPercent}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    {!loading && !extractedData._rawText?.length && (
                                        <div className="p-10 bg-white">
                                            <button onClick={extractData} className="w-full h-18 py-4 bg-[#0085db] hover:bg-[#0070c0] text-white rounded-[24px] font-black text-xl uppercase tracking-widest flex items-center justify-center gap-5 shadow-xl active:scale-[0.97] group">
                                                <FiSearch size={24} className="group-hover:rotate-12 transition-transform" />
                                                Start Extracting
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Right Side: Data Fields with Editable Labels */}
                        <div className="xl:col-span-7 space-y-1">
                            <div className="bg-white rounded-[48px] border border-slate-100 shadow-xl p-8 md:p-12 min-h-[660px] flex flex-col">
                                <div className="flex justify-between items-center mb-4">
                                    <h2 className="text-2xl font-black text-[#1E293B] uppercase tracking-tighter">Draft Expenses</h2>
                                    {extractedData._rawText?.length > 0 && (
                                        <button
                                            onClick={addCustomColumn}
                                            className="h-12 px-6 rounded-full border-2 border-dashed border-[#0085db] text-[#0085db] font-bold text-sm uppercase tracking-wider flex items-center gap-2 hover:bg-blue-50 transition-all"
                                        >
                                            <FiPlus size={18} /> New Column
                                        </button>
                                    )}
                                </div>

                                {!preview && !loading ? (
                                    <div className="flex-1 flex flex-col items-center justify-center text-center py-20 opacity-40">
                                        <FiLayers size={56} className="text-slate-200 mb-8" />
                                        <h3 className="text-2xl font-black text-[#1E293B] uppercase">Waiting for Extraction</h3>
                                        <p className="text-[#64748B] font-medium mt-3 max-w-xs leading-relaxed">Every scanned field and manual edit is tracked per image before synchronization.</p>
                                    </div>
                                ) : extractedData._rawText?.length > 0 ? (
                                    <div className="space-y-8 flex-1 animate-in fade-in slide-in-from-right-10 duration-700">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
                                            {(() => {
                                                const cat = (extractedData.Category || extractedData.category || "").toLowerCase();
                                                const type = (extractedData.Type || extractedData.type || "").toLowerCase();

                                                // Categories/types that genuinely need From-To
                                                const needsFromTo = (cat === 'travel' || cat === 'local travel') ||
                                                    (cat === 'document services' && type === 'courier');

                                                let defaultFields = needsFromTo
                                                    ? ['Date', 'Description', 'Category', 'Type', 'Total Amount', 'From', 'To']
                                                    : ['Date', 'Description', 'Category', 'Type', 'Total Amount'];

                                                if (cat === 'accommodation') {
                                                    defaultFields = ['Check In Date', 'Check Out Date', 'Number of Days', 'Rent Per Day', 'Description', 'Total Amount', 'Location'];
                                                } else if (cat === 'food' || cat === 'refreshment') {
                                                    defaultFields = ['Date', 'Time', 'Description', 'Type', 'Total Amount'];
                                                } else if (cat === 'others' && type === 'petrol') {
                                                    defaultFields = ['Date', 'Time', 'Description', 'Category', 'Type', 'Total Amount', 'Location'];
                                                } else if (cat === 'others' && type === 'toll') {
                                                    defaultFields = ['Date', 'Time', 'Description', 'Category', 'Type', 'Total Amount', 'Toll Location'];
                                                }

                                                // Combine extracted data with default fields
                                                const fieldsToShow = { ...extractedData };
                                                defaultFields.forEach(field => {
                                                    if (!(field in fieldsToShow) && !field.startsWith('_')) {
                                                        fieldsToShow[field] = '';
                                                    }
                                                });

                                                // If formatted date fields exist, hide duplicate raw keys
                                                if (fieldsToShow['Check In Date']) {
                                                    if (fieldsToShow.hasOwnProperty('Check In')) delete fieldsToShow['Check In'];
                                                    if (fieldsToShow.hasOwnProperty('Check-in')) delete fieldsToShow['Check-in'];
                                                }
                                                if (fieldsToShow['Check Out Date']) {
                                                    if (fieldsToShow.hasOwnProperty('Check Out')) delete fieldsToShow['Check Out'];
                                                    if (fieldsToShow.hasOwnProperty('Check-out')) delete fieldsToShow['Check-out'];
                                                }

                                                return Object.entries(fieldsToShow).flatMap(([key, value]) => {
                                                    if (key.startsWith('_')) return null;

                                                    // Special handling for From/To visibility in Lodging/Food
                                                    if ((key === 'From' || key === 'To') && !needsFromTo) {
                                                        return [];
                                                    }

                                                    const fieldEl = (
                                                        <div key={key} className="space-y-3 group/field">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <input
                                                                    className="text-[11px] font-black text-[#64748B] uppercase tracking-[0.3em] bg-transparent outline-none border-b border-transparent hover:border-slate-300 focus:border-[#0085db] transition-all w-full"
                                                                    defaultValue={key}
                                                                    onBlur={(e) => handleLabelRename(key, e.target.value)}
                                                                    placeholder="FIELD LABEL"
                                                                />
                                                                <button
                                                                    onClick={() => handleRemoveField(key)}
                                                                    className="opacity-0 group-hover/field:opacity-100 p-1.5 hover:bg-red-50 text-red-400 rounded-lg transition-all"
                                                                    title="Remove field"
                                                                >
                                                                    <FiX size={14} />
                                                                </button>
                                                            </div>
                                                            <div className="relative">
                                                                {key.toLowerCase() === 'category' ? (
                                                                    <select
                                                                        value={value || ""}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, [key]: e.target.value })}
                                                                        className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] focus:shadow-[0_0_0_5px_rgba\(0,133,219,0.05\)] transition-all outline-none appearance-none"
                                                                    >
                                                                        <option value="">-- Select Category --</option>
                                                                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                                                    </select>
                                                                ) : key.toLowerCase() === 'type' ? (
                                                                    <select
                                                                        value={value || ""}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, [key]: e.target.value })}
                                                                        className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] focus:shadow-[0_0_0_5px_rgba\(0,133,219,0.05\)] transition-all outline-none appearance-none"
                                                                    >
                                                                        <option value="">-- Select Type --</option>
                                                                        {(EXPENSE_OPTIONS[extractedData.Category || extractedData.category] || []).map(t => (
                                                                            <option key={t} value={t}>{t}</option>
                                                                        ))}
                                                                    </select>
                                                                ) : ['date', 'check in date', 'check out date'].includes(key.toLowerCase()) ? (
                                                                    <input
                                                                        type="date"
                                                                        value={value || ""}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, [key]: e.target.value })}
                                                                        className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] focus:shadow-[0_0_0_5px_rgba\(0,133,219,0.05\)] transition-all outline-none"
                                                                    />
                                                                ) : ['description', 'items', 'passengers'].includes(key.toLowerCase()) ? (
                                                                    <textarea
                                                                        value={value || ""}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, [key]: e.target.value })}
                                                                        className="w-full h-32 px-6 py-4 bg-slate-50 border border-slate-100 rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] focus:shadow-[0_0_0_5px_rgba\(0,133,219,0.05\)] transition-all outline-none resize-none"
                                                                        placeholder={`Enter ${key.toLowerCase()}...`}
                                                                        required={key.toLowerCase() === 'description'}
                                                                    />
                                                                ) : (
                                                                    <input
                                                                        type="text"
                                                                        value={value || ""}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, [key]: e.target.value })}
                                                                        className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] focus:shadow-[0_0_0_5px_rgba(0,133,219,0.05)] transition-all outline-none"
                                                                        placeholder="Enter Your Input..."
                                                                    />
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                    if (key.toLowerCase() === 'type') {
                                                        const extras = [];

                                                        if (cat === 'others' && type === 'other') {
                                                            extras.push(
                                                                <div key="other-type-name" className="space-y-3">
                                                                    <div className="flex items-center gap-2 mb-1">
                                                                        <span className="text-[11px] font-black text-[#64748B] uppercase tracking-[0.3em]">
                                                                            Other Type Name <span className="text-red-500">*</span>
                                                                        </span>
                                                                    </div>
                                                                    <input
                                                                        type="text"
                                                                        value={extractedData['Other Type Name'] || ''}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, 'Other Type Name': e.target.value })}
                                                                        className={`w-full h-16 px-6 bg-amber-50 border rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] transition-all outline-none ${!extractedData['Other Type Name'] ? 'border-red-300' : 'border-amber-200'}`}
                                                                        placeholder="Describe the type of this expense..."
                                                                    />
                                                                </div>
                                                            );
                                                        }

                                                        if (cat === 'gift') {
                                                            extras.push(
                                                                <div key="gift-type" className="space-y-3">
                                                                    <div className="flex items-center gap-2 mb-1">
                                                                        <span className="text-[11px] font-black text-[#64748B] uppercase tracking-[0.3em]">
                                                                            Gift Type <span className="text-red-500">*</span>
                                                                        </span>
                                                                    </div>
                                                                    <input
                                                                        type="text"
                                                                        value={extractedData['Gift Type'] || ''}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, 'Gift Type': e.target.value })}
                                                                        className={`w-full h-16 px-6 bg-purple-50 border rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] transition-all outline-none ${!extractedData['Gift Type'] ? 'border-red-300' : 'border-purple-200'}`}
                                                                        placeholder="e.g. Birthday Gift, Corporate Gift..."
                                                                    />
                                                                </div>
                                                            );
                                                        }

                                                        return [fieldEl, ...extras];
                                                    }
                                                    return [fieldEl];
                                                });
                                            })()}
                                        </div>


                                        <div className="flex flex-col md:flex-row gap-4 md:gap-6 border-t border-slate-100 pt-6 mt-6">
                                            <button onClick={resetScanner} className="flex-1 h-16 bg-white border-2 border-slate-100 text-[#64748B] font-black uppercase tracking-[0.2em] text-xs rounded-[24px] hover:bg-slate-50 transition-all flex items-center justify-center gap-3">
                                                <FiTrash2 size={18} /> Clear Batch
                                            </button>

                                            {currentIndex < imageQueue.length - 1 ? (
                                                <button
                                                    onClick={nextImage}
                                                    disabled={loading || !extractedData._rawText?.length}
                                                    className="flex-[2] h-16 bg-[#0085db] text-white font-black uppercase tracking-[0.2em] text-xs rounded-[24px] hover:bg-[#0070c0] transition-all flex items-center justify-center gap-3 active:scale-95 shadow-xl disabled:opacity-50 disabled:grayscale-[0.5]"
                                                >
                                                    Next Queue Item <FiChevronRight size={20} />
                                                </button>
                                            ) : (
                                                <>
                                                    <div className="flex-1 flex flex-col gap-3">
                                                        <button
                                                            onClick={() => setShowManualForm(!showManualForm)}
                                                            className={`w-full h-16 border-2 border-slate-200 text-xs font-bold uppercase tracking-wider rounded-[20px] transition-all flex items-center justify-center gap-2 ${showManualForm ? 'bg-red-50 border-red-200 text-red-500 hover:bg-red-100' : 'bg-white border-dotted border-[#0085db] text-[#0085db] hover:bg-blue-50'}`}
                                                        >
                                                            {showManualForm ? <><FiX size={16} /> Cancel Manual Entry</> : <><FiPlus size={16} /> Add Expense Manually</>}
                                                            {manualEntries.length > 0 && !showManualForm && <span className="ml-1 bg-[#0085db] text-white text-[10px] font-black rounded-full w-5 h-5 flex items-center justify-center">{manualEntries.length}</span>}
                                                        </button>
                                                    </div>
                                                    <div className="flex-1 flex flex-col gap-3">
                                                        {!showManualForm && (
                                                            <button
                                                                onClick={handleFinalizeClick}
                                                                disabled={loading || !extractedData._rawText?.length}
                                                                className="w-full h-16 bg-[#10b981] text-white font-black uppercase tracking-[0.2em] text-xs rounded-[24px] hover:bg-[#059669] transition-all flex items-center justify-center gap-3 active:scale-95 shadow-xl disabled:opacity-50 disabled:grayscale-[0.5]"
                                                            >
                                                                <FiCheckCircle size={20} /> Finalize Sync
                                                            </button>
                                                        )}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex-1 flex flex-col items-center justify-center text-center py-20 opacity-40">
                                        <FiSearch size={56} className="text-slate-200 mb-8" />
                                        <h3 className="text-2xl font-black text-[#1E293B] uppercase">Extract Data First</h3>
                                        <p className="text-[#64748B] font-medium mt-3 max-w-xs leading-relaxed">Click "Start Extracting" to process the image and show editable fields.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {showManualForm && (
                    <>
                        <div ref={manualFormRef} className="mt-12 w-full animate-in fade-in slide-in-from-bottom-6 duration-500">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-3">
                                    <span className="w-1.5 h-6 bg-[#0085db] rounded-full" />
                                    <h2 className="text-[22px] font-black text-[#1E293B] uppercase tracking-tight">Manual Expense Entry (Matrix)</h2>
                                </div>
                                <button onClick={() => setShowManualForm(false)} className="flex items-center gap-2 px-5 py-2.5 bg-red-50 text-red-500 rounded-full font-bold text-xs uppercase tracking-widest hover:bg-red-100 transition-all border border-red-100">
                                    <FiX size={14} /> Close
                                </button>
                            </div>

                            {!startDate || !endDate ? (
                                <div className="bg-amber-50 border border-amber-100 rounded-[24px] p-8 text-center text-amber-700 font-bold max-w-2xl mx-auto shadow-sm">
                                    <FiAlertTriangle size={32} className="mx-auto mb-3 opacity-80" />
                                    <p>Please specify both Start Date and End Date above to initialize the manual expense table.</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {activeRows.length === 0 && (
                                        <div className="bg-blue-50 border border-blue-200 rounded-[24px] p-6 flex items-start gap-4">
                                            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center shrink-0 mt-1">
                                                <FiAlertCircle size={20} className="text-[#0085db]" />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-[#1E293B] mb-2">How to Enter Expenses</h3>
                                                <ol className="text-sm text-[#64748B] space-y-1 list-decimal list-inside">
                                                    <li>Click <strong>"Add Expense Category"</strong> button below the table</li>
                                                    <li>Select an expense type from the dropdown on the left</li>
                                                    <li>Input fields will appear under each date column</li>
                                                    <li>Enter amount, description, and location (if applicable)</li>
                                                </ol>
                                            </div>
                                        </div>
                                    )}
                                    <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-xl overflow-hidden flex flex-col pt-1">
                                        <div className="hidden md:block flex-1 overflow-x-auto">
                                            <style>{`
                                            @keyframes rowSlideIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
                                            .row-enter { animation: rowSlideIn 0.25s ease-out forwards; }
                                            `}</style>
                                            <table className="w-full border-collapse">
                                                <thead>
                                                    <tr className="bg-[#0085db]">
                                                        <th className="sticky left-0 z-20 px-4 py-4 text-left font-bold text-white min-w-[280px] text-[11px] uppercase tracking-wider bg-[#0085db] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.1)]">
                                                            Expense Category
                                                        </th>
                                                        {matrixDates.map((date, idx) => (
                                                            <th key={idx} className="px-5 py-4 text-center font-bold text-white min-w-[170px] text-[11px] uppercase tracking-wider border-l border-white/10">
                                                                <div className="flex flex-col items-center">
                                                                    <span className="text-white/60 mb-0.5">{format(date, 'MMM')}</span>
                                                                    <span className="text-[14px]">{format(date, 'dd')}</span>
                                                                    <span className="text-white/60 mt-0.5">{format(date, 'EEE')}</span>
                                                                </div>
                                                            </th>
                                                        ))}
                                                        <th className="sticky right-0 z-20 px-4 py-4 text-center font-bold text-white min-w-[120px] text-[11px] uppercase tracking-wider border-l-2 border-white/20 bg-[#0085db] shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.1)]">
                                                            Row Total
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {activeRows.map((row) => {
                                                        const maxEntries = Math.max(1, ...matrixDates.map((_, dIdx) => {
                                                            const catData = matrixDailyExpenses[dIdx]?.expenses[row.key];
                                                            return Array.isArray(catData) ? catData.length : 0;
                                                        }));

                                                        return (
                                                            <React.Fragment key={row.id}>
                                                                {Array.from({ length: maxEntries }).map((_, entryIdx) => {
                                                                    const isFirstEntry = entryIdx === 0;
                                                                    return (
                                                                        <tr key={entryIdx} className="row-enter hover:bg-[#FAFBFC] transition-colors border-b border-[#F1F5F9]/50">
                                                                            {isFirstEntry && (
                                                                                <td rowSpan={maxEntries} className="sticky left-0 z-10 bg-white px-4 py-4 border-r border-[#E2E8F0] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.04)] align-top">
                                                                                    <div className="flex items-center gap-2">
                                                                                        <div className="flex-1 min-w-0">
                                                                                            {row.key ? (
                                                                                                <div className="flex items-center justify-between gap-2">
                                                                                                    <span className="text-[13px] font-bold text-[#1E293B] leading-tight">{row.label}</span>
                                                                                                    <button type="button" onClick={() => matrixDates.forEach((_, dIdx) => addEntry(dIdx, row.key))} className="w-6 h-6 bg-[#0085db]/10 text-[#0085db] rounded-lg flex items-center justify-center hover:bg-[#0085db] hover:text-white transition-all shrink-0">
                                                                                                        <FiPlus size={12} />
                                                                                                    </button>
                                                                                                </div>
                                                                                            ) : (
                                                                                                <ExpenseTypeSelect categories={expenseCategories} usedKeys={usedKeys} onSelect={(item) => selectRowType(row.id, item)} />
                                                                                            )}
                                                                                        </div>
                                                                                        <button type="button" onClick={() => removeExpenseRow(row.id, row.key)} className="w-7 h-7 flex items-center justify-center rounded-md text-[#64748B] hover:text-red-500 hover:bg-red-50 transition-all shrink-0">
                                                                                            <FiX size={14} />
                                                                                        </button>
                                                                                    </div>
                                                                                </td>
                                                                            )}
                                                                            {matrixDates.map((_, dIdx) => {
                                                                                const catData = matrixDailyExpenses[dIdx]?.expenses[row.key];
                                                                                const entries = Array.isArray(catData) ? catData : [];
                                                                                const entry = entries[entryIdx];
                                                                                const hasEntry = entryIdx < entries.length;
                                                                                const isObject = typeof entry === 'object' && entry !== null;
                                                                                const showLocations = row.hasDetails;

                                                                                return (
                                                                                    <td key={dIdx} className="px-2 py-4 border-r border-[#F1F5F9]/50 align-top">
                                                                                        {row.key ? (
                                                                                            <div className="flex flex-col gap-2">
                                                                                                {Array.isArray(catData) ? (
                                                                                                    hasEntry ? (
                                                                                                        <>
                                                                                                            <div className="flex items-center gap-1 group/entry">
                                                                                                                <CurrencyInput value={entry.amount} onChange={(e) => handleExpenseChange(dIdx, row.key, e.target.value, entryIdx)} />
                                                                                                                {entries.length > 1 && (
                                                                                                                    <button type="button" onClick={() => removeEntry(dIdx, row.key, entryIdx)} className="w-6 h-6 flex items-center justify-center text-[#94A3B8] hover:text-red-500 hover:bg-red-50 rounded-md transition-all shrink-0 opacity-80">
                                                                                                                        <FiX size={12} />
                                                                                                                    </button>
                                                                                                                )}
                                                                                                            </div>
                                                                                                            <input type="text" value={entry?.details || ''} onChange={(e) => handleDetailsChange(dIdx, row.key, e.target.value, entryIdx)} placeholder="Description..." className="w-full h-[32px] px-3 bg-[#F8FAFC] border border-[#EEF2F7] rounded-lg text-[11px] font-medium placeholder:text-[#CBD5E1] outline-none focus:bg-white focus:border-[#0085db] transition-all" />
                                                                                                            {showLocations && (
                                                                                                                <div className="grid grid-cols-2 gap-1 mt-1">
                                                                                                                    <input type="text" value={entry?.from || ''} onChange={(e) => handleLocationChange(dIdx, row.key, 'from', e.target.value, entryIdx)} placeholder="From *" className={`h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors ${!entry?.from ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                    <input type="text" value={entry?.to || ''} onChange={(e) => handleLocationChange(dIdx, row.key, 'to', e.target.value, entryIdx)} placeholder="To *" className={`h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors ${!entry?.to ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                </div>
                                                                                                            )}

                                                                                                            {row.key === 'toll' && (
                                                                                                                <input
                                                                                                                    type="text"
                                                                                                                    value={typeof catData === 'object' && catData !== null ? (catData.tollLocation || '') : ''}
                                                                                                                    onChange={(e) => handleExtraFieldChange(dIdx, row.key, 'tollLocation', e.target.value)}
                                                                                                                    placeholder="Toll Location *"
                                                                                                                    className={`w-full h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors mt-1 ${!((typeof catData === 'object' && catData !== null) ? catData.tollLocation : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`}
                                                                                                                />
                                                                                                            )}
                                                                                                            {row.key === 'other' && (
                                                                                                                <input
                                                                                                                    type="text"
                                                                                                                    value={typeof catData === 'object' && catData !== null ? (catData.otherTypeName || '') : ''}
                                                                                                                    onChange={(e) => handleExtraFieldChange(dIdx, row.key, 'otherTypeName', e.target.value)}
                                                                                                                    placeholder="Other Type Name *"
                                                                                                                    className={`w-full h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors mt-1 ${!((typeof catData === 'object' && catData !== null) ? catData.otherTypeName : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`}
                                                                                                                />
                                                                                                            )}
                                                                                                            {row.key === 'gift' && (
                                                                                                                <input
                                                                                                                    type="text"
                                                                                                                    value={typeof catData === 'object' && catData !== null ? (catData.giftType || '') : ''}
                                                                                                                    onChange={(e) => handleExtraFieldChange(dIdx, row.key, 'giftType', e.target.value)}
                                                                                                                    placeholder="Gift Type *"
                                                                                                                    className={`w-full h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors mt-1 ${!((typeof catData === 'object' && catData !== null) ? catData.giftType : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`}
                                                                                                                />
                                                                                                            )}

                                                                                                            {row.key === 'hotelRoom' && (
                                                                                                                <div className="mt-1 space-y-1">
                                                                                                                    <div className="grid grid-cols-2 gap-1">
                                                                                                                        <input type="date" value={entry?.checkIn || ''} onChange={(e) => { const val = e.target.value; setMatrixDailyExpenses(prev => { const upd = [...prev]; const cloned = [...(upd[dIdx].expenses[row.key] || [])]; cloned[entryIdx] = { ...cloned[entryIdx], checkIn: val }; upd[dIdx] = { ...upd[dIdx], expenses: { ...upd[dIdx].expenses, [row.key]: cloned } }; return upd; }); }} placeholder="Check-in *" className={`h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors ${!entry?.checkIn ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                        <input type="date" value={entry?.checkOut || ''} onChange={(e) => { const val = e.target.value; setMatrixDailyExpenses(prev => { const upd = [...prev]; const cloned = [...(upd[dIdx].expenses[row.key] || [])]; cloned[entryIdx] = { ...cloned[entryIdx], checkOut: val }; upd[dIdx] = { ...upd[dIdx], expenses: { ...upd[dIdx].expenses, [row.key]: cloned } }; return upd; }); }} placeholder="Check-out *" className={`h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors ${!entry?.checkOut ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                    </div>
                                                                                                                    <input type="text" value={entry?.location || ''} onChange={(e) => { const val = e.target.value; setMatrixDailyExpenses(prev => { const upd = [...prev]; const cloned = [...(upd[dIdx].expenses[row.key] || [])]; cloned[entryIdx] = { ...cloned[entryIdx], location: val }; upd[dIdx] = { ...upd[dIdx], expenses: { ...upd[dIdx].expenses, [row.key]: cloned } }; return upd; }); }} placeholder="Hotel Location *" className={`w-full h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors ${!entry?.location ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                </div>
                                                                                                            )}
                                                                                                            <div className="mt-2 flex items-center gap-2">
                                                                                                                <label className="flex items-center gap-1.5 px-2 py-1 bg-white border border-[#E2E8F0] rounded-md text-[10px] font-bold text-[#64748B] hover:text-[#0085db] hover:border-[#0085db] cursor-pointer transition-all">
                                                                                                                    <FiImage size={12} />
                                                                                                                    {entry.image ? 'Change Bill' : 'Add Bill'}
                                                                                                                    <input
                                                                                                                        type="file"
                                                                                                                        className="hidden"
                                                                                                                        accept="image/*"
                                                                                                                        onChange={(e) => {
                                                                                                                            if (e.target.files?.[0]) {
                                                                                                                                handleMatrixImageChange(dIdx, row.key, e.target.files[0], entryIdx);
                                                                                                                            }
                                                                                                                        }}
                                                                                                                    />
                                                                                                                </label>
                                                                                                                {entry.image && (
                                                                                                                    <div className="flex items-center gap-1">
                                                                                                                        <span className="text-[9px] text-emerald-500 font-bold max-w-[60px] truncate" title={entry.image.name}>{entry.image.name}</span>
                                                                                                                        <button type="button" onClick={() => handleMatrixImageChange(dIdx, row.key, null, entryIdx)} className="text-red-400 hover:text-red-600 transition-colors">
                                                                                                                            <FiX size={10} />
                                                                                                                        </button>
                                                                                                                    </div>
                                                                                                                )}
                                                                                                            </div>
                                                                                                        </>
                                                                                                    ) : (
                                                                                                        <button type="button" onClick={() => addEntry(dIdx, row.key)} className="w-full h-[50px] flex items-center justify-center gap-1 bg-[#F8FAFC] hover:bg-[#F0F7FF] text-[#94A3B8] hover:text-[#0085db] border-2 border-dashed border-[#EEF2F7] hover:border-[#0085db]/30 rounded-lg text-[10px] font-bold uppercase transition-all">
                                                                                                            <FiPlus size={12} /> Split
                                                                                                        </button>
                                                                                                    )
                                                                                                ) : (
                                                                                                    <>
                                                                                                        <div className="flex items-center gap-1 group/entry">
                                                                                                            <CurrencyInput value={typeof catData === 'object' && catData !== null ? catData.amount : (catData || '')} onChange={(e) => handleExpenseChange(dIdx, row.key, e.target.value)} />
                                                                                                            <button type="button" onClick={() => addEntry(dIdx, row.key)} className="w-6 h-6 flex items-center justify-center text-[#94A3B8] hover:text-[#0085db] transition-all" title="Add split">
                                                                                                                <FiPlus size={12} />
                                                                                                            </button>
                                                                                                        </div>
                                                                                                        <input type="text" value={typeof catData === 'object' && catData !== null ? catData.details : (matrixDailyExpenses[dIdx]?.expenses[`${row.key}Details`] || '')} onChange={(e) => handleDetailsChange(dIdx, row.key, e.target.value)} placeholder="Description..." className="w-full h-[32px] px-3 bg-[#F8FAFC] border border-[#EEF2F7] rounded-lg text-[11px] font-medium placeholder:text-[#CBD5E1] outline-none focus:bg-white focus:border-[#0085db] transition-all" />
                                                                                                        {/* Transportation: mandatory From/To */}
                                                                                                        {showLocations && (
                                                                                                            <div className="grid grid-cols-2 gap-1 mt-1">
                                                                                                                <div className="relative">
                                                                                                                    <input type="text" value={typeof catData === 'object' && catData !== null ? catData.from : ''} onChange={(e) => handleLocationChange(dIdx, row.key, 'from', e.target.value)} placeholder="From *" className={`h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none transition-colors focus:border-[#0085db] ${!((typeof catData === 'object' && catData !== null) ? catData.from : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                </div>
                                                                                                                <div className="relative">
                                                                                                                    <input type="text" value={typeof catData === 'object' && catData !== null ? catData.to : ''} onChange={(e) => handleLocationChange(dIdx, row.key, 'to', e.target.value)} placeholder="To *" className={`h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none transition-colors focus:border-[#0085db] ${!((typeof catData === 'object' && catData !== null) ? catData.to : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                </div>
                                                                                                            </div>
                                                                                                        )}
                                                                                                        {/* Lodging: mandatory Check-in, Check-out, Location */}
                                                                                                        {row.key === 'hotelRoom' && (
                                                                                                            <div className="mt-1 space-y-1">
                                                                                                                <div className="grid grid-cols-2 gap-1">
                                                                                                                    <input type="date" value={typeof catData === 'object' && catData !== null ? (catData.checkIn || '') : ''} onChange={(e) => { const val = e.target.value; setMatrixDailyExpenses(prev => { const upd = [...prev]; const expenses = { ...upd[dIdx].expenses }; const cd = expenses[row.key]; expenses[row.key] = typeof cd === 'object' && cd !== null ? { ...cd, checkIn: val } : { amount: Number(cd) || 0, checkIn: val }; upd[dIdx] = { ...upd[dIdx], expenses }; return upd; }); }} placeholder="Check-in *" className={`h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors ${!((typeof catData === 'object' && catData !== null) ? catData.checkIn : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                    <input type="date" value={typeof catData === 'object' && catData !== null ? (catData.checkOut || '') : ''} onChange={(e) => { const val = e.target.value; setMatrixDailyExpenses(prev => { const upd = [...prev]; const expenses = { ...upd[dIdx].expenses }; const cd = expenses[row.key]; expenses[row.key] = typeof cd === 'object' && cd !== null ? { ...cd, checkOut: val } : { amount: Number(cd) || 0, checkOut: val }; upd[dIdx] = { ...upd[dIdx], expenses }; return upd; }); }} placeholder="Check-out *" className={`h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors ${!((typeof catData === 'object' && catData !== null) ? catData.checkOut : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                                </div>
                                                                                                                <input type="text" value={typeof catData === 'object' && catData !== null ? (catData.location || '') : ''} onChange={(e) => { const val = e.target.value; setMatrixDailyExpenses(prev => { const upd = [...prev]; const expenses = { ...upd[dIdx].expenses }; const cd = expenses[row.key]; expenses[row.key] = typeof cd === 'object' && cd !== null ? { ...cd, location: val } : { amount: Number(cd) || 0, location: val }; upd[dIdx] = { ...upd[dIdx], expenses }; return upd; }); }} placeholder="Hotel Location *" className={`w-full h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors ${!((typeof catData === 'object' && catData !== null) ? catData.location : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                                            </div>
                                                                                                        )}
                                                                                                        <div className="mt-2 flex items-center gap-2">
                                                                                                            <label className="flex items-center gap-1.5 px-2 py-1 bg-white border border-[#E2E8F0] rounded-md text-[10px] font-bold text-[#64748B] hover:text-[#0085db] hover:border-[#0085db] cursor-pointer transition-all">
                                                                                                                <FiImage size={12} />
                                                                                                                {(typeof catData === 'object' && catData?.image) ? 'Change Bill' : 'Add Bill'}
                                                                                                                <input
                                                                                                                    type="file"
                                                                                                                    className="hidden"
                                                                                                                    accept="image/*"
                                                                                                                    onChange={(e) => {
                                                                                                                        if (e.target.files?.[0]) {
                                                                                                                            handleMatrixImageChange(dIdx, row.key, e.target.files[0]);
                                                                                                                        }
                                                                                                                    }}
                                                                                                                />
                                                                                                            </label>
                                                                                                            {typeof catData === 'object' && catData?.image && (
                                                                                                                <div className="flex items-center gap-1">
                                                                                                                    <span className="text-[9px] text-emerald-500 font-bold max-w-[60px] truncate" title={catData.image.name}>{catData.image.name}</span>
                                                                                                                    <button type="button" onClick={() => handleMatrixImageChange(dIdx, row.key, null)} className="text-red-400 hover:text-red-600 transition-colors">
                                                                                                                        <FiX size={10} />
                                                                                                                    </button>
                                                                                                                </div>
                                                                                                            )}
                                                                                                        </div>
                                                                                                    </>
                                                                                                )}
                                                                                            </div>
                                                                                        ) : (
                                                                                            <div className="h-[40px] bg-[#F8FAFC] rounded-lg border-2 border-[#EEF2F7] flex items-center justify-center">
                                                                                                <span className="text-[11px] text-[#94A3B8] font-medium">—</span>
                                                                                            </div>
                                                                                        )}
                                                                                    </td>
                                                                                );
                                                                            })}
                                                                            {isFirstEntry && (
                                                                                <td rowSpan={maxEntries} className="sticky right-0 z-10 px-4 py-4 text-right bg-[#F0F7FF] border-l-2 border-[#D0E3F8] shadow-[-4px_0_10px_-4px_rgba(0,0,0,0.02)] align-middle">
                                                                                    <span className="font-bold text-[#0085db]">₹{row.key ? calculateCategoryTotal(row.key).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}</span>
                                                                                </td>
                                                                            )}
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </React.Fragment>
                                                        );
                                                    })}
                                                    <tr className="bg-white">
                                                        <td className="px-6 py-4 border-r border-[#E2E8F0] sticky left-0 z-10 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.04)]">
                                                            <button type="button" onClick={addEmptyRow} className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-dashed border-[#CBD5E1] text-[#64748B] hover:text-[#0085db] hover:border-[#0085db]/40 hover:bg-[#F0F7FF] rounded-xl text-[12px] font-bold uppercase tracking-wider transition-all w-full justify-center">
                                                                <FiPlus size={16} /> Add Expense Category
                                                            </button>
                                                        </td>
                                                        <td colSpan={matrixDates.length + 1} className="bg-[#FAFBFC]"></td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                        <div className="md:hidden p-4 space-y-3 bg-[#FAFBFF] border-t border-[#E2E8F0]">
                                            {activeRows.map((row) => {
                                                const isExpanded = expandedMatrixRowId === row.id;
                                                return (
                                                    <div key={row.id} className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
                                                        <div className="px-3 py-2.5 flex items-center gap-2">
                                                            <div className="flex-1 min-w-0">
                                                                {row.key ? (
                                                                    <div className="text-[12px] font-bold text-[#1E293B] truncate">{row.label}</div>
                                                                ) : (
                                                                    <ExpenseTypeSelect categories={expenseCategories} usedKeys={usedKeys} onSelect={(item) => selectRowType(row.id, item)} />
                                                                )}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => removeExpenseRow(row.id, row.key)}
                                                                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#64748B] hover:text-red-500 hover:bg-red-50 transition-all shrink-0"
                                                            >
                                                                <FiX size={14} />
                                                            </button>
                                                            {row.key && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedMatrixRowId(isExpanded ? null : row.id)}
                                                                    className="w-8 h-8 flex items-center justify-center rounded-lg text-[#0085db] bg-[#F0F7FF] shrink-0"
                                                                >
                                                                    {isExpanded ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
                                                                </button>
                                                            )}
                                                        </div>

                                                        {row.key && isExpanded && (
                                                            <div className="px-3 pb-3 space-y-2 border-t border-[#E2E8F0]">
                                                                {matrixDates.map((date, dIdx) => {
                                                                    const catData = matrixDailyExpenses[dIdx]?.expenses[row.key];
                                                                    const entries = Array.isArray(catData) ? catData : (catData ? [catData] : []);

                                                                    return (
                                                                        <div key={dIdx} className="mt-2 p-2.5 border border-[#E2E8F0] rounded-xl bg-[#F8FAFC]">
                                                                            <div className="flex items-center justify-between mb-2">
                                                                                <p className="text-[11px] font-black text-[#0085db] uppercase tracking-wide">
                                                                                    {format(date, 'dd-MM-yyyy')} ({format(date, 'EEE')})
                                                                                </p>
                                                                                <p className="text-[11px] font-bold text-[#1E293B]">
                                                                                    ₹{entries.reduce((sum, e) => sum + Number(e?.amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                                </p>
                                                                            </div>

                                                                            {entries.length === 0 ? (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => addEntry(dIdx, row.key)}
                                                                                    className="w-full h-[38px] flex items-center justify-center gap-1 bg-white hover:bg-[#F0F7FF] text-[#94A3B8] hover:text-[#0085db] border border-dashed border-[#CBD5E1] hover:border-[#0085db]/40 rounded-lg text-[10px] font-bold uppercase transition-all"
                                                                                >
                                                                                    <FiPlus size={12} /> Add Entry
                                                                                </button>
                                                                            ) : (
                                                                                <div className="space-y-2">
                                                                                    {entries.map((entry, entryIdx) => (
                                                                                        <div key={entryIdx} className="bg-white p-2 rounded-lg border border-[#E2E8F0] space-y-1.5">
                                                                                            <div className="flex items-center gap-1">
                                                                                                <CurrencyInput value={entry?.amount || ''} onChange={(e) => handleExpenseChange(dIdx, row.key, e.target.value, entryIdx)} />
                                                                                                {entries.length > 1 && (
                                                                                                    <button
                                                                                                        type="button"
                                                                                                        onClick={() => removeEntry(dIdx, row.key, entryIdx)}
                                                                                                        className="w-6 h-6 flex items-center justify-center text-[#94A3B8] hover:text-red-500 hover:bg-red-50 rounded-md transition-all"
                                                                                                    >
                                                                                                        <FiX size={12} />
                                                                                                    </button>
                                                                                                )}
                                                                                            </div>
                                                                                            <input
                                                                                                type="text"
                                                                                                value={entry?.details || ''}
                                                                                                onChange={(e) => handleDetailsChange(dIdx, row.key, e.target.value, entryIdx)}
                                                                                                placeholder="Description..."
                                                                                                className="w-full h-[30px] px-2 bg-[#F8FAFC] border border-[#EEF2F7] rounded text-[11px] font-medium placeholder:text-[#CBD5E1] outline-none focus:bg-white focus:border-[#0085db]"
                                                                                            />
                                                                                            {row.hasDetails && (
                                                                                                <div className="grid grid-cols-2 gap-1">
                                                                                                    <input
                                                                                                        type="text"
                                                                                                        value={entry?.from || ''}
                                                                                                        onChange={(e) => handleLocationChange(dIdx, row.key, 'from', e.target.value, entryIdx)}
                                                                                                        placeholder="From *"
                                                                                                        className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold outline-none focus:border-[#0085db]"
                                                                                                    />
                                                                                                    <input
                                                                                                        type="text"
                                                                                                        value={entry?.to || ''}
                                                                                                        onChange={(e) => handleLocationChange(dIdx, row.key, 'to', e.target.value, entryIdx)}
                                                                                                        placeholder="To *"
                                                                                                        className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold outline-none focus:border-[#0085db]"
                                                                                                    />
                                                                                                </div>
                                                                                            )}

                                                                                            {row.key === 'toll' && (
                                                                                                <input type="text" value={typeof catData === 'object' && catData !== null ? (catData.tollLocation || '') : ''} onChange={(e) => handleExtraFieldChange(dIdx, row.key, 'tollLocation', e.target.value)} placeholder="Toll Location *" className={`w-full h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors mt-1 ${!((typeof catData === 'object' && catData !== null) ? catData.tollLocation : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                            )}
                                                                                            {row.key === 'other' && (
                                                                                                <input type="text" value={typeof catData === 'object' && catData !== null ? (catData.otherTypeName || '') : ''} onChange={(e) => handleExtraFieldChange(dIdx, row.key, 'otherTypeName', e.target.value)} placeholder="Other Type Name *" className={`w-full h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors mt-1 ${!((typeof catData === 'object' && catData !== null) ? catData.otherTypeName : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                            )}
                                                                                            {row.key === 'gift' && (
                                                                                                <input type="text" value={typeof catData === 'object' && catData !== null ? (catData.giftType || '') : ''} onChange={(e) => handleExtraFieldChange(dIdx, row.key, 'giftType', e.target.value)} placeholder="Gift Type *" className={`w-full h-[28px] px-2 bg-white border rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors mt-1 ${!((typeof catData === 'object' && catData !== null) ? catData.giftType : '') ? 'border-red-300' : 'border-[#E2E8F0]'}`} />
                                                                                            )}
                                                                                        </div>
                                                                                    ))}
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => addEntry(dIdx, row.key)}
                                                                                        className="w-full h-[32px] flex items-center justify-center gap-1 bg-white hover:bg-[#F0F7FF] text-[#64748B] hover:text-[#0085db] border border-dashed border-[#CBD5E1] hover:border-[#0085db]/40 rounded-lg text-[10px] font-bold uppercase transition-all"
                                                                                    >
                                                                                        <FiPlus size={12} /> Add Split
                                                                                    </button>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })}

                                                                <div className="pt-1 text-right">
                                                                    <span className="text-[12px] font-bold text-[#0085db]">
                                                                        Row Total: ₹{calculateCategoryTotal(row.key).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}

                                            <button
                                                type="button"
                                                onClick={addEmptyRow}
                                                className="w-full h-11 flex items-center justify-center gap-2 px-4 bg-white border-2 border-dashed border-[#CBD5E1] text-[#64748B] hover:text-[#0085db] hover:border-[#0085db]/40 hover:bg-[#F0F7FF] rounded-xl text-[12px] font-bold uppercase tracking-wider transition-all"
                                            >
                                                <FiPlus size={16} /> Add Expense Category
                                            </button>
                                        </div>
                                    </div>

                                    {/* Action Buttons Below the Form */}
                                    <div className="flex flex-col sm:flex-row justify-end gap-4 pt-4 border-t border-[#E2E8F0]">
                                        {/* <button
                                            type="button"
                                            onClick={handleAddMatrixToDraft}
                                            className="px-6 h-14 bg-white border-2 border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-xs rounded-[20px] hover:bg-slate-50 transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                                        >
                                            <FiPlus size={16} /> Add to Draft Queue
                                        </button> */}
                                        <button
                                            type="button"
                                            onClick={handleFinalizeClick}
                                            disabled={loading}
                                            className="px-8 h-14 bg-[#10b981] text-white font-black uppercase tracking-[0.2em] text-xs rounded-[20px] hover:bg-[#059669] transition-all flex items-center justify-center gap-2 active:scale-95 shadow-xl disabled:opacity-50 disabled:grayscale-[0.5] cursor-pointer"
                                        >
                                            <FiCheckCircle size={18} /> Finalize Sync
                                        </button>
                                    </div>

                                </div>
                            )}
                        </div>
                    </>

                )}

                {showLiveScanner && (
                    <div className="fixed inset-0 z-[2000] bg-black flex flex-col items-center justify-center overflow-hidden">
                        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline />
                        <canvas ref={overlayCanvasRef} className="absolute inset-0 w-full h-full z-10 pointer-events-none" />

                        {/* Static alignment guide frame (Crop Lines Guide) */}
                        <div className="absolute inset-0 z-[15] pointer-events-none flex items-center justify-center p-6">
                            <div className="w-[85%] max-w-[400px] aspect-[3/4] border border-dashed border-white/25 rounded-3xl relative flex items-center justify-center">
                                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-[#00ea87] rounded-tl-xl -mt-[2px] -ml-[2px]" />
                                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-[#00ea87] rounded-tr-xl -mt-[2px] -mr-[2px]" />
                                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-[#00ea87] rounded-bl-xl -mb-[2px] -ml-[2px]" />
                                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-[#00ea87] rounded-br-xl -mb-[2px] -mr-[2px]" />
                                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/70 bg-[#1e293b]/95 border border-white/10 px-4 py-2.5 rounded-full backdrop-blur-md shadow-2xl">Align Receipt Here</span>
                            </div>
                        </div>

                        {/* Top Bar */}
                        <div className="absolute top-8 left-0 right-0 z-20 px-6 flex justify-between items-center bg-black/40 backdrop-blur-md py-4">
                            <button onClick={() => { setIsScanning(false); videoRef.current?.srcObject?.getTracks().forEach(t => t.stop()); setShowLiveScanner(false); }} className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white"><FiX size={20} /></button>
                            <div className="flex flex-col items-center">
                                <h3 className="text-white font-black uppercase text-[10px] tracking-widest leading-none">Document Scanner</h3>
                                <span className="text-emerald-400 font-bold text-[9px] mt-1 uppercase">{pendingScans.length} Images Captured</span>
                            </div>
                            {pendingScans.length > 0 ? (
                                <button onClick={stopScannerAndShowReview} className="bg-emerald-500 text-white px-4 py-2 rounded-full font-black text-[10px] uppercase tracking-widest shadow-lg shadow-emerald-500/20 active:scale-95 transition-all">Review ({pendingScans.length})</button>
                            ) : <div className="w-10" />}
                        </div>

                        {/* Camera Controls */}
                        <div className="absolute bottom-12 z-20 flex flex-col items-center gap-8">
                            <p className="text-white/60 text-[9px] font-black uppercase tracking-[0.2em] bg-black/20 px-4 py-2 rounded-full backdrop-blur-sm">Point at receipt to auto-detect</p>
                            <button onClick={captureScannedImage} className="w-20 h-20 rounded-full bg-white border-8 border-white/20 flex items-center justify-center shadow-2xl active:scale-90 transition-transform">
                                <div className="w-14 h-14 rounded-full border-4 border-slate-900 bg-white" />
                            </button>
                        </div>
                    </div>
                )}

                {/* NEW REVIEW & MANUAL CROP OVERLAY */}
                {pendingScans.length > 0 && !showLiveScanner && (
                    <div className="fixed inset-0 z-[1500] bg-slate-50 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-500 pb-10">
                        <div className="pt-10 pb-6 bg-white border-b flex justify-between items-center bg-white/80 backdrop-blur-xl px-6">
                            <div className="mt-4">
                                <h2 className="text-sm font-black text-slate-800 uppercase tracking-widest leading-none">Review Scans</h2>
                                <p className="text-[10px] text-slate-400 font-bold mt-2 tracking-tight">{pendingScans.length} receipts ready</p>
                            </div>
                            <div className="flex gap-2 mt-4">
                                {/* addMoreRef hidden input is at top-level */}
                                <button
                                    onClick={() => {
                                        if (isCameraCapture) {
                                            startLiveScanner();
                                        } else {
                                            addMoreRef.current?.click();
                                        }
                                    }}
                                    className="p-3 bg-slate-100 text-slate-600 rounded-2xl hover:bg-slate-200 transition-colors"
                                    title={isCameraCapture ? 'Scan More' : 'Add More Files'}
                                >
                                    <FiPlus size={20} />
                                </button>
                                <button onClick={startBatchExtraction} className="px-6 py-3 bg-[#0085db] text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:shadow-xl hover:shadow-blue-500/20 transition-all">Extract Data</button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                {pendingScans.map((scan, idx) => (
                                    <div key={scan.id} className="group relative bg-white rounded-3xl p-3 shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
                                        <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-slate-50 border border-slate-50 relative">
                                            <img src={scan.preview} className="w-full h-full object-cover" />
                                            {/* Action overlay: always visible on mobile, hover-triggered on desktop */}
                                            <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex gap-1.5 justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300">
                                                <button onClick={() => startManualCrop(idx)} className="flex-grow py-2 bg-[#0085db] text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-[#0070c0] transition-colors flex items-center justify-center gap-1 border border-blue-400/20">
                                                    <FiEdit size={11} /> Crop
                                                </button>
                                                <button onClick={() => setPendingScans(prev => prev.filter((_, i) => i !== idx))} className="w-8 h-8 bg-red-600 hover:bg-red-700 text-white rounded-xl flex items-center justify-center transition-colors shrink-0 border border-red-500/20">
                                                    <FiTrash2 size={12} />
                                                </button>
                                            </div>
                                        </div>
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-tighter mt-3 text-center">Receipt #{idx + 1}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* MANUAL CROP MODAL */}
                        {reviewingIndex !== -1 && (
                            <div className="fixed inset-0 z-[3000] bg-slate-900" style={{ overflow: 'hidden' }}>
                                {/* Header - fixed height, absolute positioned */}
                                <div
                                    className="absolute top-0 left-0 right-0 px-6 flex justify-between items-center border-b border-white/5"
                                    style={{ height: '110px', paddingTop: '56px', paddingBottom: '24px' }}
                                >
                                    <span className="text-emerald-400 text-[10px] font-black uppercase tracking-[0.2em]">Manual Crop Mode</span>
                                    <div className="w-10" />
                                </div>

                                {/* Middle - absolutely positioned between header and footer, NO flexbox */}
                                <div
                                    className="absolute left-0 right-0 flex items-center justify-center p-6 bg-black"
                                    style={{ top: '110px', bottom: '260px', overflow: 'hidden' }}
                                >
                                    <div
                                        className="relative border border-white/10 shadow-2xl overflow-hidden bg-[#111]"
                                        style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                    >
                                        {cropImageBase64 ? (
                                            <img
                                                key={`img-${reviewingIndex}`}
                                                src={cropImageBase64}
                                                onLoad={(e) => setCropImgNatural({ w: e.target.naturalWidth, h: e.target.naturalHeight })}
                                                onError={(e) => {
                                                    console.error("Crop image failed to load:", cropImageBase64?.substring(0, 100));
                                                    const scan = pendingScans[reviewingIndex];
                                                    if (scan && cropImageBase64 === scan.previewBlobUrl && scan.previewDataUrl) {
                                                        setCropImageBase64(scan.previewDataUrl);
                                                    }
                                                }}
                                                className="w-full h-full object-contain block select-none pointer-events-none"
                                                alt="To Crop"
                                            />
                                        ) : (
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="w-10 h-10 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
                                                <p className="text-white/50 text-[10px] font-bold uppercase tracking-widest">Loading image...</p>
                                            </div>
                                        )}
                                        <div className="absolute inset-0 z-20 pointer-events-auto">
                                            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
                                                <polygon
                                                    points={manualPoints.map(p => `${p.x * 100},${p.y * 100}`).join(' ')}
                                                    className="fill-emerald-400/10 stroke-emerald-400 stroke-[0.5]"
                                                />
                                            </svg>
                                            {manualPoints.map((p, i) => (
                                                <div
                                                    key={i}
                                                    draggable={false}
                                                    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); }}
                                                    onPointerMove={(e) => {
                                                        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                                                        const rect = e.currentTarget.parentElement.getBoundingClientRect();
                                                        const { w: natW, h: natH } = cropImgNatural;
                                                        if (!natW || !natH) return;
                                                        const containerRatio = rect.width / rect.height;
                                                        const imgRatio = natW / natH;
                                                        let dispW, dispH, offX, offY;
                                                        if (imgRatio > containerRatio) {
                                                            dispW = rect.width; dispH = rect.width / imgRatio;
                                                            offX = 0; offY = (rect.height - dispH) / 2;
                                                        } else {
                                                            dispH = rect.height; dispW = rect.height * imgRatio;
                                                            offY = 0; offX = (rect.width - dispW) / 2;
                                                        }
                                                        const localX = e.clientX - rect.left - offX;
                                                        const localY = e.clientY - rect.top - offY;
                                                        const x = Math.max(0, Math.min(1, localX / dispW));
                                                        const y = Math.max(0, Math.min(1, localY / dispH));
                                                        const newPts = [...manualPoints];
                                                        newPts[i] = { x, y };
                                                        setManualPoints(newPts);
                                                    }}
                                                    onPointerUp={(e) => { e.currentTarget.releasePointerCapture(e.pointerId); }}
                                                    style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                                                    className="absolute w-12 h-12 -ml-6 -mt-6 rounded-full border-2 border-white bg-emerald-500 shadow-2xl z-40 flex items-center justify-center cursor-move touch-none"
                                                >
                                                    <div className="w-2.5 h-2.5 bg-white rounded-full shadow-inner" />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Footer - fixed height, absolute positioned at bottom */}
                                <div
                                    className="absolute bottom-0 left-0 right-0 px-8 bg-slate-900 border-t border-white/5 flex flex-col gap-4"
                                    style={{ height: '260px', paddingTop: '32px', paddingBottom: '48px' }}
                                >
                                    <div className="flex flex-col gap-1 items-center mb-3">
                                        <p className="text-white font-bold text-[11px] uppercase tracking-widest leading-none">Perfect Alignment</p>
                                        <p className="text-slate-500 text-[9px] font-medium text-center mt-1">Move the green circles to the paper corners</p>
                                    </div>
                                    <button onClick={applyManualCrop} className="w-full py-5 bg-emerald-500 text-white rounded-2xl font-black text-xs uppercase tracking-[0.1em] shadow-xl shadow-emerald-900/40 active:scale-95 transition-all">Apply Perfect Crop</button>
                                    <button onClick={() => { setReviewingIndex(-1); setCropImageBase64(null); }} className="w-full py-4 bg-slate-800 text-slate-300 rounded-2xl font-black text-xs uppercase tracking-[0.1em] active:scale-95 transition-all">Discard Adjustment</button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div >
    );
};

export default ImageExtractExpenses;
