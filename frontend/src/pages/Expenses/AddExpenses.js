import api from "../../services/api";
import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import ReactDOM from "react-dom";
import { eachDayOfInterval, format, isValid } from "date-fns";
import { useNavigate, useLocation } from "react-router-dom";
import { Snackbar, Alert, useMediaQuery } from '@mui/material';
import {
    FiAlertTriangle, FiEye, FiEdit, FiSearch, FiClock, FiChevronRight,
    FiCalendar, FiDownload, FiAlertCircle, FiDollarSign, FiUpload, FiX,
    FiCheckCircle, FiTrash2, FiRefreshCw, FiLoader, FiUser, FiType, FiFileText,
    FiDroplet, FiPlus, FiChevronLeft, FiLayers, FiSave, FiChevronDown, FiCheck
} from 'react-icons/fi';
import { expensesAPI } from "../../services/api";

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
            value={value !== undefined && value !== null ? value : ''}
            onChange={(e) => onChange && onChange(e)}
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

const expenseCategories = [
    {
        section: 'Transportation', items: [
            { key: 'airTravel', label: 'Air Travel', hasDetails: true },
            { key: 'autoRickshaw', label: 'Auto Rickshaw', hasDetails: true },
            { key: 'busTravel', label: 'Bus Travel', hasDetails: true },
            { key: 'trainTravel', label: 'Train Travel', hasDetails: true },
        ]
    },
    {
        section: 'Lodging', items: [
            { key: 'hotelRoomRent', label: 'Hotel Room Rent', hasDetails: false },
        ]
    },
    {
        section: 'Meals', items: [
            { key: 'breakfast', label: 'Breakfast', hasDetails: false },
            { key: 'dinner', label: 'Dinner', hasDetails: false },
            { key: 'juice', label: 'Juice', hasDetails: false },
            { key: 'lunch', label: 'Lunch', hasDetails: false },
            { key: 'snacks', label: 'Snacks', hasDetails: false },
            { key: 'teaCoffee', label: 'Tea/Coffee', hasDetails: false },
            { key: 'waterBottle', label: 'Water Bottle', hasDetails: false },
        ]
    },
    {
        section: 'Local Travel', items: [
            { key: 'auto', label: 'Auto', hasDetails: true },
            { key: 'bike', label: 'Bike', hasDetails: true },
            { key: 'bus', label: 'Bus', hasDetails: true },
            { key: 'cab', label: 'Cab - Ola, Uber & Rapido', hasDetails: true },
            { key: 'localTrain', label: 'Local Train', hasDetails: true },
            { key: 'metro', label: 'Metro', hasDetails: true },
            { key: 'taxi', label: 'Taxi', hasDetails: true },
        ]
    },
    {
        section: 'Miscellaneous', items: [
            { key: 'courier', label: 'Courier', hasDetails: true },
            { key: 'entertainment', label: 'Entertainment', hasDetails: true },
            { key: 'internetCharges', label: 'Internet Charges', hasDetails: true },
            { key: 'stationary', label: 'Stationary', hasDetails: true },
        ]
    },
    {
        section: 'Other', items: [
            { key: 'other', label: 'Other', hasDetails: true },
            { key: 'parking', label: 'Parking', hasDetails: true },
            { key: 'petrol', label: 'Petrol', hasDetails: true },
            { key: 'toll', label: 'Toll', hasDetails: true },
        ]
    },
];


const AddExpenses = () => {
    const isLaptop = useMediaQuery('(min-width: 900px) and (max-width: 1200px)');
    const isMobileOrTablet = useMediaQuery('(max-width: 899px)');

    // Queue System States
    const [imageQueue, setImageQueue] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [resultsQueue, setResultsQueue] = useState({}); // Stores extracted results keyed by index

    const [preview, setPreview] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [progress, setProgress] = useState(0);
    const [batchLoading, setBatchLoading] = useState(false);
    const [extractedData, setExtractedData] = useState({ _rawText: [] });
    const [tripPurpose, setTripPurpose] = useState("");
    const [advancePaid, setAdvancePaid] = useState();
    const [cityLocation, setCityLocation] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [error, setError] = useState(null);
    const navigate = useNavigate();
    const location = useLocation();
    const fileInputRef = useRef(null);
    const addMoreRef = useRef(null);
    const manualImageRef = useRef(null);

    const API_BASE = 'https://inventory.indianrailwayads.com/python/extract';

    // Nested Categorization Options
    const EXPENSE_OPTIONS = {
        'Transportation': ['Air Travel', 'Auto Rickshaw', 'Bus Travel', 'Train Travel'],
        'Lodging': ['Hotel Room Rent'],
        'Food': ['Breakfast', 'Dinner', 'Juice', 'Lunch', 'Snacks', 'Tea/Coffee', 'Water Bottle'],
        'Local Travel': ['Auto', 'Bike', 'Bus', 'Cab - Ola, Uber & Rapido', 'Local Train', 'Metro', 'Taxi'],
        'Miscellaneous': ['Courier', 'Entertainment', 'Internet Charges', 'Stationary'],
        'Others': ['Other', 'Parking', 'Petrol', 'Toll']
    };

    const CATEGORIES = Object.keys(EXPENSE_OPTIONS);
    const ROUTE_CATS = ["Transportation", "Local Travel", "Train Travel", "Bus", "Flight", "Cab", "Auto"];
    const MEAL_TYPES = EXPENSE_OPTIONS.Food;
    const [showManualForm, setShowManualForm] = useState(false);
    const [showDailyBreakdown, setShowDailyBreakdown] = useState(false);
    const [manualEntries, setManualEntries] = useState([]);
    const [manualImage, setManualImage] = useState(null);
    const [manualImagePreview, setManualImagePreview] = useState(null);
    const initManual = () => ({ Category: "", Type: "", Date: "", Time: "", "Total Amount": "", From: "", To: "" });
    const [currentManual, setCurrentManual] = useState(initManual());
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

    // Matrix UI State
    const [matrixDailyExpenses, setMatrixDailyExpenses] = useState([]);
    const [matrixDates, setMatrixDates] = useState([]);
    const [activeRows, setActiveRows] = useState([]);
    const [rowIdCounter, setRowIdCounter] = useState(1);
    const usedKeys = useMemo(() => activeRows.filter(r => r.key).map(r => r.key), [activeRows]);

    const createNewEntry = useCallback((amount = 0, details = '', from = '', to = '', isExtracted = false) => ({
        amount, details, from, to, isExtracted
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
        const transportationCategories = ['Transportation', 'Local Travel', 'airTravel', 'autoRickshaw', 'busTravel', 'trainTravel', 'auto', 'bike', 'bus', 'cab', 'localTrain', 'metro', 'taxi'];
        const mealCategories = ['Meals', 'Food', 'breakfast', 'dinner', 'juice', 'lunch', 'snacks', 'teaCoffee', 'waterBottle'];
        const lodgingCategories = ['Lodging', 'hotelRoomRent'];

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
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: createNewEntry(numValue) };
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
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: createNewEntry(0, value) };
                } else {
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: value, [`${category}Details`]: value };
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

    const handleFinalizeConfirm = () => {
        // Validation logic
        if (!tripPurpose.trim() || !cityLocation.trim() || !startDate.trim() || !endDate.trim()) {
            setSnackbar({
                open: true,
                message: "Please fill all mandatory header fields: Trip Purpose, City, Start Date, and End Date.",
                severity: "warning"
            });
            return;
        }

        const currentResult = extractedData;
        const tempResults = { ...resultsQueue, [currentIndex]: currentResult };

        // Item-wise Validation for the extracted queue
        for (let i = 0; i < imageQueue.length; i++) {
            const data = tempResults[i];
            if (!data || !data._rawText?.length) continue; // Skip if not extracted / empty

            const cat = (data.Category || data.category || "").trim();
            const lowerCat = cat.toLowerCase();
            const date = data.Date || data.date;
            const desc = data.Description || data.description || data.Notes || data.notes;
            const amount = data['Total Amount'] || data.totalAmount || data.Total || data.total || data['Total Fare'];

            // Basic checks for all scanned items
            const isLodging = lowerCat === 'lodging' || lowerCat === 'lodge';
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
            const travelCats = ['transportation', 'local travel', 'cab', 'auto', 'flight', 'train travel', 'bus', 'travel'];
            if (travelCats.includes(lowerCat)) {
                if (!data.From || !data.To) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat}): From and To locations are compulsory.`, severity: "error" });
                    return;
                }
            } else if (lowerCat === 'lodging' || lowerCat === 'lodge') {
                const checkIn = data['Check In'] || data['Check-in'] || data.checkIn || '';
                const checkOut = data['Check Out'] || data['Check-out'] || data.checkOut || '';
                const location = data.Location || data.location || '';
                if (!checkIn || !checkOut || !location) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat}): Check-in, Check-out, and Location are compulsory.`, severity: "error" });
                    return;
                }
            } else if (lowerCat === 'food' || lowerCat === 'meals') {
                if (!data.Type && !data.type) {
                    setCurrentIndex(i);
                    updateCurrentView(i, imageQueue, tempResults);
                    setSnackbar({ open: true, message: `Image #${i + 1} (${cat}): Meal Type (Type) is compulsory.`, severity: "error" });
                    return;
                }
            }
        }

        // Flatten matrixDailyExpenses into the same format as manualEntries
        const matrixFlatted = [];
        matrixDailyExpenses.forEach(day => {
            if (!day.date) return;
            const dateStr = format(new Date(day.date), 'yyyy-MM-dd');
            Object.entries(day.expenses || {}).forEach(([catKey, catData]) => {
                if (catKey.endsWith('Details') || catKey.endsWith('From') || catKey.endsWith('To')) return;

                const processEntry = (entry) => {
                    if (!entry) return;
                    let amount = 0, details = "", from = "", to = "";
                    if (typeof entry === 'object' && entry !== null) {
                        amount = entry.amount; details = entry.details; from = entry.from; to = entry.to;
                    } else {
                        amount = entry;
                        details = day.expenses[`${catKey}Details`] || "";
                        from = day.expenses[`${catKey}From`] || "";
                        to = day.expenses[`${catKey}To`] || "";
                    }

                    if (parseFloat(amount) > 0) {
                        matrixFlatted.push({
                            data: {
                                Date: dateStr, Category: catKey, Description: details,
                                'Total Amount': amount, From: from, To: to,
                                _rawText: ['manual'], _isManual: true
                            }
                        });
                    }
                };
                if (Array.isArray(catData)) catData.forEach(processEntry);
                else processEntry(catData);
            });
        });

        const dedupeEntries = (entries) => {
            const entryMap = new Map();
            entries.forEach(entry => {
                const data = entry.data || {};
                const category = String(data.Category || data.category || '').trim();
                const type = String(data.Type || data.type || '').trim();
                const date = String(data.Date || data.date || '').trim();
                const from = String(data.From || data.from || '').trim();
                const to = String(data.To || data.to || '').trim();
                const amount = String(data['Total Amount'] || data.totalAmount || data.Total || data.total || '').trim();
                const description = String(data.Description || data.description || data.Notes || data.notes || '').trim();
                const key = `${category}|${type}|${date}|${from}|${to}|${amount}|${entry.image ? 'img' : 'noimg'}`;

                const existing = entryMap.get(key);
                if (!existing) {
                    entryMap.set(key, entry);
                    return;
                }

                const existingDesc = String(existing.data?.Description || existing.data?.description || existing.data?.Notes || existing.data?.notes || '').trim();
                if (!existingDesc && description) {
                    entryMap.set(key, entry);
                } else if (existingDesc && !description) {
                    // keep existing entry
                } else {
                    entryMap.set(key, entry);
                }
            });
            return Array.from(entryMap.values());
        };

        const finalManualEntries = dedupeEntries([
            ...manualEntries.map(m => ({ image: m.image, data: m.data })),
            ...matrixFlatted
        ]);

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
                cityLocation: cityLocation.trim(),
                startDate: startDate.trim(),
                endDate: endDate.trim(),
                appendBatchId: location.state?.batchId || null
            }
        });
    };

    const handleFinalizeClick = handleFinalizeConfirm;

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
                restoredCityLocation,
                restoredStartDate,
                restoredEndDate,
                restoredAdvance
            } = location.state;

            setImageQueue(restoredQueue);
            setResultsQueue(restoredResults);
            setManualEntries(restoredManual);
            setTripPurpose(restoredTripPurpose || "");
            setCityLocation(restoredCityLocation || "");
            setStartDate(restoredStartDate ? (typeof restoredStartDate === 'string' ? restoredStartDate : format(new Date(restoredStartDate), 'yyyy-MM-dd')) : "");
            setEndDate(restoredEndDate ? (typeof restoredEndDate === 'string' ? restoredEndDate : format(new Date(restoredEndDate), 'yyyy-MM-dd')) : "");
            setAdvancePaid(restoredAdvance || "");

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
                setPreview(URL.createObjectURL(restoredQueue[0]));
                if (restoredResults[0]) {
                    setExtractedData(restoredResults[0]);
                    setProgress(100);
                }
            }
        }
    }, [location.state]);

    useEffect(() => {
        const batchId = location.state?.batchId;
        if (!batchId) return;
        if (location.state?.restoredQueue) return; // don't override restored session data
        if (tripPurpose || cityLocation || startDate || endDate || advancePaid) return;

        const loadBatchMetadata = async () => {
            setBatchLoading(true);
            try {
                const response = await expensesAPI.getExpenseBatchById(batchId);
                const batch = response.data.batch;
                if (batch) {
                    setTripPurpose(batch.tripPurpose || batch.title || "");
                    setCityLocation(batch.cityLocation || batch.city || "");
                    setStartDate(batch.startDate || "");
                    setEndDate(batch.endDate || "");
                    setAdvancePaid(batch.advancePaid !== undefined ? String(batch.advancePaid) : "");
                }
            } catch (err) {
                console.error('Batch metadata load failed:', err?.response?.data || err.message);
            } finally {
                setBatchLoading(false);
            }
        };

        loadBatchMetadata();
    }, [location.state, tripPurpose, cityLocation, startDate, endDate, advancePaid]);

    // Synchronize extractedData with resultsQueue whenever extraction data changes
    useEffect(() => {
        if (imageQueue.length > 0 && !loading) {
            setResultsQueue(prev => ({
                ...prev,
                [currentIndex]: extractedData
            }));
        }
    }, [extractedData, currentIndex, loading]);

    const handleFiles = (files) => {
        if (!tripPurpose.trim() || !cityLocation.trim() || !startDate.trim() || !endDate.trim()) {
            setSnackbar({ open: true, message: "Please fill Start Date, End Date, Purpose of Trip, and City / Location before uploading.", severity: "warning" });
            return;
        }
        const fileList = Array.from(files).filter(file => file.type.startsWith('image/'));
        if (fileList.length > 0) {
            setImageQueue(fileList);
            setCurrentIndex(0);
            setResultsQueue({}); // Reset results for new batch
            updateCurrentView(0, fileList);
            setError(null);
        } else if (files.length > 0) {
            setError("Please upload valid image files.");
        }
    };

    const handleAddMoreFiles = (files) => {
        if (!tripPurpose.trim() || !cityLocation.trim() || !startDate.trim() || !endDate.trim()) {
            setSnackbar({ open: true, message: "Please fill Start Date, End Date, Purpose of Trip, and City / Location before uploading more images.", severity: "warning" });
            return;
        }
        const fileList = Array.from(files).filter(file => file.type.startsWith('image/'));
        if (fileList.length > 0) {
            setImageQueue(prev => [...prev, ...fileList]);
            setError(null);
        }
    };

    const updateCurrentView = (index, queue = imageQueue, results = resultsQueue) => {
        const file = queue[index];
        if (file) {
            setPreview(URL.createObjectURL(file));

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

    const extractData = async () => {
        const currentImage = imageQueue[currentIndex];
        if (!currentImage) return;

        setLoading(true);
        setProgress(10);
        setError(null);

        try {
            const formData = new FormData();
            formData.append('file', currentImage);

            const response = await api.post('/gemini/extract', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 60000 // 60 seconds timeout for extraction
            });

            setProgress(60);
            const data = response?.data || {};

            if (data.success === false || data.error) {
                throw new Error(data.message || data.error || 'Extraction failed');
            }

            const getVal = (obj, key) =>
                obj?.[key] ||
                obj?.[key.toLowerCase()] ||
                obj?.[key.charAt(0).toUpperCase() + key.slice(1).toLowerCase()] ||
                '';

            const normalizeDate = (dateStr) => {
                if (!dateStr || typeof dateStr !== 'string') return '';
                try {
                    const clean = dateStr.replace(/[|:;]/g, '-').replace(/\.\s/g, ' ').trim();
                    const parsed = new Date(clean);
                    if (!Number.isNaN(parsed.getTime())) {
                        const y = parsed.getFullYear();
                        const m = String(parsed.getMonth() + 1).padStart(2, '0');
                        const d = String(parsed.getDate()).padStart(2, '0');
                        return `${y}-${m}-${d}`;
                    }
                } catch {
                    // Keep original as fallback
                }
                return dateStr;
            };

            setProgress(100);

            const detailsSource = data.details || {};
            const cleanDetails = Object.fromEntries(
                Object.entries(detailsSource).filter(([k, v]) => {
                    const lowerKey = String(k).toLowerCase().trim();
                    return lowerKey !== 'gst' && v !== "" && v !== null && v !== 0;
                })
            );

            const formatKey = (k) => {
                if (k === 'pnr') return 'PNR Number';
                if (k === 'rate_per_liter') return 'Rate per Liter';
                return k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            };

            const dynamicFields = {
                "Category": getVal(data, 'Category') || 'Other',
                "Type": getVal(data, 'Type') || getVal(data, 'meal_type') || 'Other',
                "Merchant": getVal(data, 'Merchant') || '',
                "Date": normalizeDate(getVal(data, 'Date')),
                "Time": getVal(data, 'Time') || '',
                "Total Amount": String(
                    getVal(data, 'Total Amount') ||
                    getVal(data, 'total_fare') ||
                    getVal(detailsSource, 'total_fare') ||
                    ''
                ),
            };

            if (getVal(data, 'meal_type')) dynamicFields["Meal Type"] = getVal(data, 'meal_type');

            Object.entries(cleanDetails).forEach(([k, v]) => {
                dynamicFields[formatKey(k)] = v;
            });

            Object.keys(dynamicFields).forEach(k => {
                if (!dynamicFields[k] && dynamicFields[k] !== 0) delete dynamicFields[k];
            });

            const newResult = {
                ...dynamicFields,
                _gst: detailsSource?.gst || {},
                _rawText: data.raw_text || data.Raw_Text || [],
                _allText: (data.raw_text || data.Raw_Text || []).join('\n')
            };

            setExtractedData(newResult);

        } catch (err) {
            console.error("AI Extraction Error:", err);
            setError("Python AI Service failed. Ensure the server is running on https://inventory.indianrailwayads.com/python/extract.");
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
            setPreview(URL.createObjectURL(file));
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

        syncCurrentToQueue();
        navigate('/review_expenses', {
            state: {
                resultsQueue,
                manualEntries,
                imageQueue,
                advancePaid: parseFloat(advancePaid) || 0,
                tripPurpose: tripPurpose.trim(),
                cityLocation: cityLocation.trim(),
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
                    <div className="flex items-center gap-6">
                        <div className="w-16 h-16 md:w-20 md:h-20 flex items-center justify-center bg-white rounded-[24px] shadow-sm border border-slate-100 transition-transform hover:scale-105 duration-300">
                            <img
                                src="/assets/onhold_expenses.svg"
                                className="w-12 h-12 object-contain"
                                alt="Scanner Icon"
                                onError={(e) => { e.target.src = "https://cdn-icons-png.flaticon.com/512/3659/3659005.png" }}
                            />
                        </div>
                        <div>
                            <h1 className="text-2xl md:text-4xl font-black text-[#1E293B] uppercase tracking-tighter leading-tight">
                                Expenses Bill Extraction
                            </h1>
                            <p className="text-[#64748B] text-sm md:text-lg font-medium mt-2">
                                Full data fidelity. Renamed labels and custom columns are persisted to DB.
                            </p>
                        </div>
                    </div>

                    {/* RIGHT SIDE BUTTON */}
                    <div className="w-full md:w-auto flex justify-end">
                        {!showManualForm ? (
                            <button
                                onClick={() => setShowManualForm(true)}
                                className="h-12 px-6 rounded-full border-2 border-dashed border-[#0085db] text-[#0085db] font-bold text-sm uppercase tracking-wider flex items-center gap-2 hover:bg-orange-50 transition-all"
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
                <div className={`grid ${isMobileOrTablet ? 'grid-cols-1 sm:grid-cols-2' : isLaptop ? 'grid-cols-3' : 'grid-cols-5'} gap-4`}>
                    {/* Purpose of Trip Header Input */}
                    <div>
                        <InputField icon={FiType} label="Purpose of Trip" required>
                            <input
                                type="text"
                                required
                                value={tripPurpose}
                                onChange={(e) => setTripPurpose(e.target.value)}
                                placeholder="e.g., Client Meeting"
                                className={inputClass}
                            />
                        </InputField>
                    </div>
                    {/* City/Location Header Input */}
                    <div>
                        <InputField icon={FiType} label="City/Location" required>
                            <input
                                type="text"
                                required
                                value={cityLocation}
                                onChange={(e) => setCityLocation(e.target.value)}
                                placeholder="e.g., Mumbai"
                                className={inputClass}
                            />
                        </InputField>
                    </div>
                    {/* Start Date Header Input */}
                    <div>
                        <InputField icon={FiType} label="Start Date" required>
                            <input
                                type="date"
                                required
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                placeholder="e.g., 1000"
                                className={inputClass}
                            />
                        </InputField>
                    </div>
                    {/* End Date Header Input */}
                    <div>
                        <InputField icon={FiType} label="End Date" required>
                            <input
                                type="date"
                                required
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                placeholder="e.g., 1000"
                                className={inputClass}
                            />
                        </InputField>
                    </div>
                    {/* Advance Paid Header Input */}
                    <div>
                        <InputField icon={FiType} label="Advance Paid" required>
                            <input
                                type="text"
                                required
                                value={advancePaid}
                                onChange={(e) => setAdvancePaid(e.target.value)}
                                placeholder="e.g., 1000"
                                className={inputClass}
                            />
                        </InputField>
                    </div>
                </div>


                {!showManualForm && (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                        {/* Left Side: Upload & OCR Control */}
                        <div className="xl:col-span-5 space-y-6">
                            {!preview ? (
                                <div
                                    onDragOver={handleDragOver}
                                    onDrop={handleDrop}
                                    onClick={() => fileInputRef.current.click()}
                                    className="border-4 border-dashed border-slate-300 rounded-[48px] p-12 flex flex-col items-center justify-center bg-white hover:bg-slate-50 transition-all cursor-pointer group min-h-[500px] shadow-[0_20px_50px_rgba(0,0,0,0.02)]"
                                >
                                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" multiple onChange={handleFileChange} />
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
                                            {/* Add More Images button */}
                                            <input
                                                type="file"
                                                ref={addMoreRef}
                                                className="hidden"
                                                accept="image/*"
                                                multiple
                                                onChange={(e) => handleAddMoreFiles(e.target.files)}
                                            />
                                            <button
                                                onClick={() => addMoreRef.current.click()}
                                                className="flex items-center gap-1.5 px-4 py-2 bg-orange-50 text-[#0085db] rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-orange-100 transition-all border border-orange-100"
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
                                            <button onClick={removeCurrentImage} className="p-3 hover:bg-red-50 text-[#94A3B8] hover:text-red-500 rounded-2xl transition-all" title="Remove this image"> <FiTrash2 size={22} /> </button>
                                        </div>
                                    </div>
                                    <div className="flex-1 bg-[#0F172A] flex items-center justify-center p-8 relative">
                                        <img src={preview} alt="Bill Preview" className="max-w-full max-h-[450px] object-contain rounded-2xl shadow-2xl transition-all" />
                                        {loading && (
                                            <div className="absolute inset-0 bg-[#0F172A]/70 backdrop-blur-[2px] rounded-2xl overflow-hidden flex flex-col items-center justify-center pointer-events-none z-10 transition-all">
                                                {/* Scanning Laser Line */}
                                                <div className="absolute w-[90%] left-[5%] h-1.5 bg-[#0085db] shadow-[0_0_25px_8px_rgba(0,133,219,0.8)] rounded-full"
                                                    style={{ animation: 'laser-scan 2.5s infinite ease-in-out' }}>
                                                </div>

                                                {/* Center HUD Element */}
                                                <div className="relative z-20 flex flex-col items-center p-8 rounded-[32px] border border-[#0085db]/40 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,0.5)]">
                                                    <FiSearch size={36} className="text-[#0085db] animate-pulse" />

                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    {!loading && !extractedData._rawText?.length && (
                                        <div className="p-10 bg-white">
                                            <button onClick={extractData} className="w-full h-18 py-4 bg-[#0085db] hover:bg-[#FF9F80] text-white rounded-[24px] font-black text-xl uppercase tracking-widest flex items-center justify-center gap-5 shadow-xl active:scale-[0.97] group">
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
                                            className="h-12 px-6 rounded-full border-2 border-dashed border-[#0085db] text-[#0085db] font-bold text-sm uppercase tracking-wider flex items-center gap-2 hover:bg-orange-50 transition-all"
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
                                                let defaultFields = ['Date', 'Description', 'Category', 'Type', 'Total Amount', 'From', 'To'];

                                                if (cat === 'lodging') {
                                                    defaultFields = ['Description', 'Total Fare', 'Location'];
                                                } else if (cat === 'food' || cat === 'meals') {
                                                    defaultFields = ['Date', 'Time', 'Description', 'Type', 'Total Amount'];
                                                }

                                                // Combine extracted data with default fields
                                                const fieldsToShow = { ...extractedData };
                                                defaultFields.forEach(field => {
                                                    if (!(field in fieldsToShow) && !field.startsWith('_')) {
                                                        fieldsToShow[field] = '';
                                                    }
                                                });

                                                return Object.entries(fieldsToShow).map(([key, value]) => {
                                                    if (key.startsWith('_')) return null;

                                                    // Special handling for From/To visibility in Lodging/Food
                                                    if ((cat === 'lodging' || cat === 'food' || cat === 'meals') && (key === 'From' || key === 'To')) {
                                                        if (!value) return null;
                                                    }

                                                    return (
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
                                                                ) : ['date', 'check in', 'check out'].includes(key.toLowerCase()) ? (
                                                                    <input
                                                                        type="date"
                                                                        value={value || ""}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, [key]: e.target.value })}
                                                                        className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] focus:shadow-[0_0_0_5px_rgba\(0,133,219,0.05\)] transition-all outline-none"
                                                                    />
                                                                ) : key.toLowerCase() === 'description' ? (
                                                                    <textarea
                                                                        value={value || ""}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, [key]: e.target.value })}
                                                                        className="w-full h-24 px-6 py-4 bg-slate-50 border border-slate-100 rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] focus:shadow-[0_0_0_5px_rgba\(0,133,219,0.05\)] transition-all outline-none resize-none"
                                                                        placeholder="Enter expense description..."
                                                                        required
                                                                    />
                                                                ) : (
                                                                    <input
                                                                        type="text"
                                                                        value={value || ""}
                                                                        onChange={(e) => setExtractedData({ ...extractedData, [key]: e.target.value })}
                                                                        className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-[24px] text-lg font-bold text-[#1E293B] focus:bg-white focus:border-[#0085db] focus:shadow-[0_0_0_5px_rgba(0,133,219,0.05)] transition-all outline-none"
                                                                        placeholder="Enter value..."
                                                                    />
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                });
                                            })()}
                                        </div>

                                        <div className="flex flex-col md:flex-row gap-6 border-t border-slate-50">
                                            <button onClick={resetScanner} className="flex-1 h-16 bg-white border-2 border-slate-100 text-[#64748B] font-black uppercase tracking-[0.2em] text-xs rounded-[24px] hover:bg-slate-50 transition-all flex items-center justify-center gap-3">
                                                <FiTrash2 size={18} /> Clear Batch
                                            </button>

                                            {currentIndex < imageQueue.length - 1 ? (
                                                <button
                                                    onClick={nextImage}
                                                    disabled={loading || !extractedData._rawText?.length}
                                                    className="flex-[2] h-16 bg-[#0085db] text-white font-black uppercase tracking-[0.2em] text-xs rounded-[24px] hover:bg-[#FF9F80] transition-all flex items-center justify-center gap-3 active:scale-95 shadow-xl disabled:opacity-50 disabled:grayscale-[0.5]"
                                                >
                                                    Next Queue Item <FiChevronRight size={20} />
                                                </button>
                                            ) : (
                                                <>
                                                    <div className="flex-1 flex flex-col gap-3">
                                                        <button
                                                            onClick={() => setShowManualForm(!showManualForm)}
                                                            className={`w-full h-16 border-2 border-slate-200 text-xs font-bold uppercase tracking-wider rounded-[20px] transition-all flex items-center justify-center gap-2 ${showManualForm ? 'bg-red-50 border-red-200 text-red-500 hover:bg-red-100' : 'bg-white border-dotted border-[#0085db] text-[#0085db] hover:bg-orange-50'}`}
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
                                        <div className="bg-orange-50 border border-orange-200 rounded-[24px] p-6 flex items-start gap-4">
                                            <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center shrink-0 mt-1">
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
                                        <div className="flex-1 overflow-x-auto">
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
                                                        <th className="px-4 py-4 text-center font-bold text-white min-w-[120px] text-[11px] uppercase tracking-wider border-l-2 border-white/20 bg-[#0085db]">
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
                                                                                                                    <input type="text" value={entry?.from || ''} onChange={(e) => handleLocationChange(dIdx, row.key, 'from', e.target.value, entryIdx)} placeholder="From..." className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors" />
                                                                                                                    <input type="text" value={entry?.to || ''} onChange={(e) => handleLocationChange(dIdx, row.key, 'to', e.target.value, entryIdx)} placeholder="To..." className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors" />
                                                                                                                </div>
                                                                                                            )}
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
                                                                                                        {showLocations && (
                                                                                                            <div className="grid grid-cols-2 gap-1 mt-1">
                                                                                                                <input type="text" value={typeof catData === 'object' && catData !== null ? catData.from : ''} onChange={(e) => handleLocationChange(dIdx, row.key, 'from', e.target.value)} placeholder="From..." className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors" />
                                                                                                                <input type="text" value={typeof catData === 'object' && catData !== null ? catData.to : ''} onChange={(e) => handleLocationChange(dIdx, row.key, 'to', e.target.value)} placeholder="To..." className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold outline-none focus:border-[#0085db] transition-colors" />
                                                                                                            </div>
                                                                                                        )}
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
                                                                                <td rowSpan={maxEntries} className="px-4 py-4 text-right bg-[#F0F7FF] border-l-2 border-[#D0E3F8] shadow-[-4px_0_10px_-4px_rgba(0,0,0,0.02)] align-middle">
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
                                        <div className="p-8 border-t border-[#E2E8F0] flex flex-wrap items-center justify-end gap-4 bg-[#FAFBFF]">
                                            <button onClick={handleFinalizeConfirm} className="px-10 h-14 rounded-[20px] bg-[#10b981] text-white font-black text-[13px] uppercase tracking-wider flex items-center gap-3 hover:bg-[#059669] transition-all shadow-[0_10px_20px_rgba(16,185,129,0.2)] active:scale-95 group">
                                                <FiCheckCircle size={18} className="group-hover:scale-110 transition-transform" /> Finalize & Sync
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </>

                )}



            </div>
        </div>
    );
};

export default AddExpenses;
