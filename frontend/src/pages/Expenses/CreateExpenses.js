import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import ReactDOM from 'react-dom';
import { eachDayOfInterval, format } from 'date-fns';
import { Link, useNavigate } from 'react-router-dom';
import {
    FiPlus, FiSave, FiX, FiTrash2, FiFileText, FiType, FiMapPin,
    FiDownload, FiInfo, FiAlertCircle, FiCheckCircle, FiArrowLeft,
    FiCalendar, FiUpload, FiTrendingDown, FiDollarSign, FiChevronDown, FiSearch,
    FiRefreshCw, FiCheck
} from 'react-icons/fi';
import { FaRupeeSign } from "react-icons/fa";
import { expensesAPI } from '../../services/api';

/* ─── Inline keyframe styles for row animations ─── */
const animationStyles = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700;800&display=swap');
@keyframes rowSlideIn {
  from { opacity: 0; transform: translateY(-8px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes rowSlideOut {
  from { opacity: 1; transform: translateY(0); }
  to   { opacity: 0; transform: translateY(-8px); }
}
.row-enter { animation: rowSlideIn 0.25s ease-out forwards; }
/* Typography standard */
.font-dm { font-family: 'DM Sans', sans-serif; }

/* Gradient scrollbar for dropdown */
.gradient-scrollbar::-webkit-scrollbar { width: 6px; }
.gradient-scrollbar::-webkit-scrollbar-track { background: transparent; }
.gradient-scrollbar::-webkit-scrollbar-thumb {
  background: linear-gradient(to bottom, #7c3aed, #3b82f6);
  border-radius: 999px;
}
.gradient-scrollbar { scrollbar-width: thin; scrollbar-color: #7c3aed transparent; }
`;

/* ─── Reusable InputField component ─── */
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

/* ─── Reusable CurrencyInput for table cells ─── */
const CurrencyInput = ({ value, onChange, placeholder = '0.00' }) => (
    <div className="flex items-center h-[40px] rounded-lg border-2 border-[#D0E3F8] bg-white overflow-hidden group/entry focus-within:border-[#0085db] focus-within:shadow-[0_0_0_3px_rgba(0,133,219,0.15)] transition-all">
        <span className="flex items-center justify-center w-[34px] h-full bg-[#0085db] text-white text-[12px] font-bold shrink-0 ">₹</span>
        <input
            type="number"
            min="0"
            step="0.01"
            value={value || ''}
            onChange={onChange}
            className="flex-1 h-full px-2 bg-transparent text-[13px] font-semibold text-[#1E293B] text-right outline-none placeholder:text-[#CBD5E1]"
            placeholder={placeholder}
        />
    </div>
);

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

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
const CreateExpenses = () => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const [title, setTitle] = useState('');
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://inventory.indianrailwayads.com';
    const [city, setCity] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [advancePaid, setAdvancePaid] = useState(0);
    const [notes, setNotes] = useState('');

    const [dailyExpenses, setDailyExpenses] = useState([]);
    const [dates, setDates] = useState([]);
    const [activeRows, setActiveRows] = useState([]); // { id, key, label, hasDetails } — key=null means unselected
    const [rowIdCounter, setRowIdCounter] = useState(1);
    const [uploadedFiles, setUploadedFiles] = useState(new Map());
    const [viewBillsModal, setViewBillsModal] = useState({ show: false, dateIndex: null });
    const [extractModal, setExtractModal] = useState(false);
    const [extractQueue, setExtractQueue] = useState([]); // [{ file, preview, status, error, data }]
    const [extractLoading, setExtractLoading] = useState(false);
    const extractInputRef = useRef(null);

    const handleExtractSelect = (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const newItems = files.map(file => ({
            file,
            preview: URL.createObjectURL(file),
            status: 'pending', // 'pending', 'loading', 'success', 'error'
            error: null,
            data: null
        }));

        setExtractQueue(prev => [...prev, ...newItems]);
        e.target.value = ''; // reset
    };

    const removeFromQueue = (index) => {
        setExtractQueue(prev => {
            const updated = [...prev];
            URL.revokeObjectURL(updated[index].preview);
            updated.splice(index, 1);
            return updated;
        });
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

    // Keys already selected across rows (for duplicate prevention)
    const usedKeys = useMemo(() => activeRows.filter(r => r.key).map(r => r.key), [activeRows]);

    /* ─── Date range → expenses initialization ─── */
    useEffect(() => {
        if (startDate && endDate) {
            try {
                const start = new Date(startDate);
                const end = new Date(endDate);
                if (end >= start) {
                    const datesArray = eachDayOfInterval({ start, end });
                    setDates(datesArray);

                    // Preserve existing data during expansion/contraction
                    setDailyExpenses(prev => {
                        const oldDataMap = new Map();
                        prev.forEach(day => {
                            const d = new Date(day.date);
                            if (!isNaN(d.getTime())) {
                                oldDataMap.set(format(d, 'yyyy-MM-dd'), day);
                            }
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

                    // Add one default empty row if starting fresh
                    if (activeRows.length === 0) {
                        setActiveRows([{ id: Date.now(), key: null, label: null, hasDetails: false }]);
                        setRowIdCounter(prev => prev + 1);
                    }
                    setError('');
                } else {
                    setError('End date must be after start date');
                }
            } catch (err) {
                console.error("Date init error:", err);
                setError('Invalid date range');
            }
        }
    }, [startDate, endDate]);

    /* ─── Dynamic row management ─── */
    const addEmptyRow = useCallback(() => {
        setActiveRows(prev => [...prev, { id: rowIdCounter, key: null, label: null, hasDetails: false }]);
        setRowIdCounter(prev => prev + 1);
    }, [rowIdCounter]);

    const selectRowType = useCallback((rowId, item) => {
        if (usedKeys.includes(item.key)) return; // prevent duplicate
        setActiveRows(prev => prev.map(row =>
            row.id === rowId ? { ...row, key: item.key, label: item.label, hasDetails: item.hasDetails } : row
        ));
    }, [usedKeys]);

    const removeExpenseRow = useCallback((rowId, key) => {
        setActiveRows(prev => prev.filter(r => r.id !== rowId));
        if (key) {
            setDailyExpenses(prev => prev.map(day => {
                const { [key]: _, [`${key}Details`]: __, ...rest } = day.expenses;
                return { ...day, expenses: rest };
            }));
        }
    }, []);

    /* ─── Entry Object Helper ─── */
    const createNewEntry = useCallback((amount = 0, details = '', from = '', to = '', isExtracted = false) => ({
        amount,
        details,
        from,
        to,
        isExtracted
    }), []);

    /* ─── Expense value handlers (Multi-entry aware) ─── */
    const handleExpenseChange = useCallback((dateIndex, category, value, entryIndex = 0) => {
        const numValue = parseFloat(value) || 0;
        setDailyExpenses(prev => {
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
                // Check if this category hasDetails
                const catItem = expenseCategories.flatMap(s => s.items).find(i => i.key === category);
                if (catItem?.hasDetails) {
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: createNewEntry(numValue) };
                } else {
                    dayUpdates.expenses = { ...dayUpdates.expenses, [category]: numValue };
                }
            }

            // Recalculate daily total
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
    }, [expenseCategories, createNewEntry]);

    const handleDetailsChange = useCallback((dateIndex, category, value, entryIndex = 0) => {
        setDailyExpenses(prev => {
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
                // Check if this category hasDetails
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
    }, [expenseCategories, createNewEntry]);

    const handleLocationChange = useCallback((dateIndex, category, field, value, entryIndex = 0) => {
        setDailyExpenses(prev => {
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
        setDailyExpenses(prev => {
            const updated = [...prev];
            const current = updated[dateIndex].expenses[category];

            if (Array.isArray(current)) {
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: { ...updated[dateIndex].expenses, [category]: [...current, createNewEntry()] }
                };
            } else {
                // Convert single value to array of two entries
                const firstAmount = typeof current === 'number' ? current : 0;
                const firstDetails = updated[dateIndex].expenses[`${category}Details`] || '';
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [category]: [
                            createNewEntry(firstAmount, firstDetails),
                            createNewEntry()
                        ]
                    }
                };
            }
            return updated;
        });
    }, [createNewEntry]);

    const removeEntry = useCallback((dateIndex, category, entryIndex) => {
        setDailyExpenses(prev => {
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

    /* ─── File handling ─── */
    const handleFileUpload = (dateIndex, files) => {
        if (!files) return;
        const newFiles = Array.from(files);
        setUploadedFiles(prev => {
            const updated = new Map(prev);
            const existing = updated.get(dateIndex) || [];
            updated.set(dateIndex, [...existing, ...newFiles]);
            return updated;
        });
    };

    const removeFile = (dateIndex, fileIndex) => {
        setUploadedFiles(prev => {
            const updated = new Map(prev);
            const files = [...(updated.get(dateIndex) || [])];
            files.splice(fileIndex, 1);
            if (files.length === 0) updated.delete(dateIndex);
            else updated.set(dateIndex, files);
            return updated;
        });
    };

    const handleExtract = async () => {
        const pendingItems = extractQueue.filter(item => item.status === 'pending');
        if (pendingItems.length === 0) return;

        setExtractLoading(true);
        setError(null);

        let workingQueue = [...extractQueue];
        let workingDailyExpenses = [...dailyExpenses];
        let workingDates = [...dates];
        let workingActiveRows = [...activeRows];
        
        for (let i = 0; i < workingQueue.length; i++) {
            const item = workingQueue[i];
            if (item.status !== 'pending') continue;

            workingQueue[i] = { ...item, status: 'loading' };
            setExtractQueue([...workingQueue]);

            try {
                const formData = new FormData();
                formData.append('file', item.file);

                const response = await fetch(`${API_BASE}/extract`, {
                    method: 'POST',
                    body: formData,
                });

                if (!response.ok) throw new Error(`Server error: ${response.statusText}`);
                const data = await response.json();
                if (data.error) throw new Error(data.error);

                // 1. Map category labels from Python to Frontend keys
                const mapCategoryToItem = (cat, meal) => {
                    const map = {
                        'Air Travel': 'airTravel', 
                        'Train Travel': 'trainTravel', 
                        'Bus Travel': 'busTravel',
                        'Lodging': 'hotelRoomRent', 
                        'Cab': 'cab', 
                        'Auto': 'auto',
                        'Local Travels': 'taxi', 
                        'Petrol': 'petrol', 
                        'Toll': 'toll', 
                        'Parking': 'other',
                        'Others': 'other'
                    };
                    let key = map[cat] || 'other';
                    if (cat === 'Food') {
                        const mealMap = {
                            'Breakfast': 'breakfast', 'Lunch': 'lunch', 'Dinner': 'dinner',
                            'Snacks': 'snacks', 'Juice': 'juice', 'Tea/Coffee': 'teaCoffee', 'Water Bottle': 'waterBottle'
                        };
                        key = meal ? (mealMap[meal] || 'lunch') : 'lunch';
                    }
                    return expenseCategories.flatMap(s => s.items).find(it => it.key === key);
                };

                const extractedItem = mapCategoryToItem(data.category, data.meal_type);
                if (!extractedItem) throw new Error(`Unsupported category: ${data.category}`);

                // 2. Robust Date Parsing (Handle DD/MM/YYYY and other OCR formats)
                let dIdx = -1;
                if (data.date) {
                    let parsedDate = null;
                    const ds = data.date.trim();
                    
                    // Try DD/MM/YYYY or DD-MM-YYYY
                    const parts = ds.split(/[\/\-\.]/);
                    if (parts.length === 3) {
                        const [d, m, y] = parts.map(p => parseInt(p, 10));
                        if (y > 31) parsedDate = new Date(y < 100 ? 2000 + y : y, m - 1, d);
                        else parsedDate = new Date(d < 100 ? 2000 + d : d, m - 1, y); // fallback for YYYY/MM/DD
                    }
                    
                    if (!parsedDate || isNaN(parsedDate.getTime())) {
                        parsedDate = new Date(ds);
                    }

                    if (!isNaN(parsedDate.getTime())) {
                        const fDate = format(parsedDate, 'yyyy-MM-dd');
                        const curStart = workingDates.length > 0 ? new Date(workingDates[0]) : null;
                        const curEnd = workingDates.length > 0 ? new Date(workingDates[workingDates.length - 1]) : null;

                        if (!curStart || parsedDate < curStart || parsedDate > curEnd) {
                            const newStart = (!curStart || parsedDate < curStart) ? fDate : format(curStart, 'yyyy-MM-dd');
                            const newEnd = (!curEnd || parsedDate > curEnd) ? fDate : format(curEnd, 'yyyy-MM-dd');
                            
                            setStartDate(newStart);
                            setEndDate(newEnd);
                            
                            const interval = eachDayOfInterval({ start: new Date(newStart), end: new Date(newEnd) });
                            const oldMap = new Map(workingDailyExpenses.map(day => [format(new Date(day.date), 'yyyy-MM-dd'), day]));
                            
                            workingDates = interval;
                            workingDailyExpenses = interval.map(dateObj => {
                                const key = format(dateObj, 'yyyy-MM-dd');
                                return oldMap.get(key) || { date: dateObj.toISOString(), expenses: {}, dailyTotal: 0 };
                            });
                        }
                        dIdx = workingDates.findIndex(da => format(da, 'yyyy-MM-dd') === fDate);
                    }
                }

                if (dIdx === -1) dIdx = 0;

                // 3. Update activeRows
                const exists = workingActiveRows.find(r => r.key === extractedItem.key);
                if (!exists) {
                    const emptyRow = workingActiveRows.find(r => r.key === null);
                    if (emptyRow) {
                        workingActiveRows = workingActiveRows.map(r => r.id === emptyRow.id ? { ...r, key: extractedItem.key, label: extractedItem.label, hasDetails: extractedItem.hasDetails } : r);
                    } else {
                        workingActiveRows.push({ id: Date.now() + i, key: extractedItem.key, label: extractedItem.label, hasDetails: extractedItem.hasDetails });
                    }
                    setActiveRows([...workingActiveRows]);
                }

                // 4. Update Matrix Data (Simplified output as requested)
                const dayUpdates = { ...workingDailyExpenses[dIdx] };
                const dayExp = { ...dayUpdates.expenses };
                const catKey = extractedItem.key;
                let entries = dayExp[catKey];

                if (!Array.isArray(entries)) {
                    if (entries && typeof entries === 'object') entries = [entries];
                    else {
                        const oldAmt = typeof entries === 'number' ? entries : 0;
                        const oldDet = dayExp[`${catKey}Details`] || '';
                        entries = oldAmt > 0 || oldDet ? [createNewEntry(oldAmt, oldDet)] : [];
                        delete dayExp[`${catKey}Details`];
                    }
                }

                // Just extract date, from, to and total_fare as requested
                const newEntry = createNewEntry(
                    data.total_fare || 0, 
                    data.merchant || '', 
                    data.details?.from || '', 
                    data.details?.to || '', 
                    true
                );

                const emptyIdx = entries.findIndex(e => !e.isExtracted && (!e.amount || Number(e.amount) === 0) && !e.details);
                
                if (emptyIdx !== -1) entries[emptyIdx] = newEntry;
                else entries.push(newEntry);

                dayExp[catKey] = entries;

                let total = 0;
                Object.values(dayExp).forEach(val => {
                    if (Array.isArray(val)) total += val.reduce((s, e) => s + (Number(e.amount) || 0), 0);
                    else if (typeof val === 'object' && val !== null) total += (Number(val.amount) || 0);
                    else total += (Number(val) || 0);
                });

                dayUpdates.expenses = dayExp;
                dayUpdates.dailyTotal = total;
                workingDailyExpenses[dIdx] = dayUpdates;
                workingQueue[i] = { ...item, status: 'success', data };

            } catch (err) {
                console.error("Extraction failed:", item.file.name, err);
                workingQueue[i] = { ...item, status: 'error', error: err.message };
            }
            
            setExtractQueue([...workingQueue]);

            // Safely sync dailyExpenses and Dates
            setDailyExpenses([...workingDailyExpenses]);
            setDates([...workingDates]);
        }
        setExtractLoading(false);
    };



/* ─── Calculations ─── */
const calculateDailyTotal = useCallback((expenses) => {
    return Object.entries(expenses).reduce((sum, [key, val]) => {
        if (key.endsWith('Details')) return sum;
        if (Array.isArray(val)) return sum + val.reduce((s, e) => s + (e.amount || 0), 0);
        return sum + (typeof val === 'number' ? val : 0);
    }, 0);
}, []);

const calculateCategoryTotal = useCallback((category) => {
    return dailyExpenses.reduce((sum, day) => {
        const val = day.expenses[category];
        if (Array.isArray(val)) {
            return sum + val.reduce((s, e) => s + (e.amount || 0), 0);
        }
        return sum + (typeof val === 'number' ? val : 0);
    }, 0);
}, [dailyExpenses]);

const calculateGrandTotal = useCallback(() => {
    return dailyExpenses.reduce((sum, day) => sum + calculateDailyTotal(day.expenses), 0);
}, [dailyExpenses, calculateDailyTotal]);

const calculateBalance = useCallback(() => {
    return calculateGrandTotal() - advancePaid;
}, [calculateGrandTotal, advancePaid]);

/* ─── Submit ─── */
const handleSubmit = async (status) => {
    if (!title.trim()) { setError("Please enter expense title"); return; }

    // Find if any entries are manual
    let hasManualEntry = false;
    let missingFields = false;

    dailyExpenses.forEach(day => {
        Object.entries(day.expenses).forEach(([cat, val]) => {
            if (cat.endsWith('Details')) return;
            const entries = Array.isArray(val) ? val : [val];
            entries.forEach(e => {
                const isObject = typeof e === 'object' && e !== null;
                const isExtracted = isObject ? e.isExtracted : false;

                if (!isExtracted && (isObject ? (e.amount > 0) : (Number(e) > 0))) {
                    hasManualEntry = true;
                    // For manual entries in travel categories, check from/to
                    const catItem = expenseCategories.flatMap(s => s.items).find(i => i.key === cat);
                    if (catItem?.hasDetails) {
                        if (isObject && (!e.from?.trim() || !e.to?.trim())) {
                            missingFields = true;
                        }
                    }
                }
            });
        });
    });

    if (hasManualEntry && (!startDate || !endDate)) {
        setError("Start and End dates are required for manual entries.");
        return;
    }

    if (missingFields) {
        setError("Please provide From and To locations for all manual travel expenses.");
        return;
    }

    setLoading(true);
    setError("");

    try {
        const resolvedStatus = status === "pending" ? "pending_manager" : status;
        const formData = new FormData();
        formData.append("title", title);
        formData.append("city", city);
        formData.append("startDate", startDate);
        formData.append("endDate", endDate);
        formData.append("advancePaid", advancePaid);
        formData.append("notes", notes);
        formData.append("status", resolvedStatus);
        formData.append("dailyExpenses", JSON.stringify(dailyExpenses));

        dailyExpenses.forEach((_, index) => {
            const files = uploadedFiles.get(index) || [];
            files.forEach(file => formData.append(`expenseBills_${index}`, file));
        });

        await expensesAPI.createExpense(formData);
        navigate("/view_expenses");
    } catch (err) {
        console.error(err);
        setError(err.response?.data?.message || "Failed to create expense");
    } finally {
        setLoading(false);
    }
};

/* ─── Shared input class ─── */
const inputClass = "w-full h-[52px] pl-14 pr-6 bg-white border border-[#E2E8F0] rounded-2xl text-[14px] font-bold text-[#1E293B] placeholder:text-[#94A3B8] hover:border-[#CBD5E1] focus:border-[#0085db] focus:bg-white focus:shadow-[0_0_0_4px_rgba(0,133,219,0.08)] transition-all outline-none shadow-sm";

return (
    <>
        <style>{animationStyles}</style>
        <div className="min-h-screen bg-gradient-to-br from-[#EAF2FB] via-[#F1F5F9] to-[#E8F0FE] p-4 md:p-6 lg:p-8 font-dm">
            <div className="max-w-[1600px] mx-auto space-y-6">

                {/* ─── Header ─── */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
                    <div className="flex items-center gap-6">
                        <div className="w-24 h-24 flex items-center justify-center bg-transparent transition-transform duration-500 hover:scale-110">
                            <img
                                src="/assets/Approved Expenses.svg"
                                className="w-full h-full object-contain"
                                alt="Create Expense Logo"
                            />
                        </div>
                        <div>
                            <h1 className="text-[42px] font-black text-[#2A3547] uppercase tracking-tight leading-none mb-3">
                                Create Expense Report
                            </h1>
                            <p className="text-[#64748B] text-[15px] font-medium opacity-80 max-w-2xl">
                                Initialize and manage your organizational expense submissions with ease.
                            </p>
                        </div>
                    </div>
                </div>

                {/* ─── Trip Information Card ─── */}
                <div className="bg-[#F8FAFC]/50 backdrop-blur-md rounded-[32px] border border-white shadow-xl shadow-black/5 overflow-hidden">
                    <div className="p-10">
                        <div className="flex justify-between items-center mb-8">
                            <h2 className="text-[22px] font-black text-[#2A3547] uppercase tracking-tight">
                                Trip Information
                            </h2>
                            <button
                                type="button"
                                onClick={() => setExtractModal(true)}
                                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#0085db] to-[#00609b] text-white rounded-xl text-[13px] font-bold hover:shadow-lg hover:shadow-[#0085db]/30 transition-all active:scale-[0.98]"
                            >
                                <FiUpload size={16} /> Upload Bill for Auto-Extract
                            </button>
                        </div>

                        {error && (
                            <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2 text-[13px] font-semibold">
                                <FiAlertCircle size={16} className="shrink-0" />
                                {error}
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="md:col-span-2 lg:col-span-1">
                                <InputField icon={FiType} label="Purpose of Trip" required>
                                    <input
                                        type="text"
                                        required
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="e.g., Client Meeting"
                                        className={inputClass}
                                    />
                                </InputField>
                            </div>

                            <InputField icon={FiMapPin} label="City / Location">
                                <input
                                    type="text"
                                    value={city}
                                    onChange={(e) => setCity(e.target.value)}
                                    placeholder="e.g., Mumbai"
                                    className={inputClass}
                                />
                            </InputField>

                            <InputField icon={FiCalendar} label="Start Date" required>
                                <input
                                    type="date"
                                    required
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className={`${inputClass} cursor-pointer`}
                                />
                            </InputField>

                            <InputField icon={FiCalendar} label="End Date" required>
                                <input
                                    type="date"
                                    required
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    min={startDate}
                                    className={`${inputClass} cursor-pointer`}
                                />
                            </InputField>
                            <InputField icon={FaRupeeSign} label="Advance Paid" required>
                                <input
                                    type="number"
                                    required
                                    value={advancePaid || ''}
                                    onChange={(e) => setAdvancePaid(parseFloat(e.target.value) || 0)}
                                    placeholder="0.00"
                                    className={inputClass}
                                />
                            </InputField>
                        </div>
                    </div>
                </div>

                {/* ─── Daily Expense Matrix ─── */}
                {dates.length > 0 ? (
                    <div className="space-y-6">
                        <div className="bg-[#F8FAFC]/50 backdrop-blur-md rounded-[32px] border border-white shadow-xl shadow-black/5 overflow-hidden">
                            {/* Matrix Header */}
                            <div className="px-8 py-6 border-b border-[#EAEFF4] flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <h2 className="text-[22px] font-black text-[#2A3547] uppercase tracking-tight">
                                        Daily Expense Matrix
                                    </h2>
                                    <p className="text-[#64748B] text-[14px] font-medium mt-1">
                                        Logging for {dates.length} scheduled day{dates.length > 1 ? 's' : ''}
                                    </p>
                                </div>

                                {/* + Add Row button */}
                                <button
                                    type="button"
                                    onClick={addEmptyRow}
                                    className="inline-flex items-center gap-2 h-[40px] px-5 bg-[#0085db] text-white rounded-lg text-[13px] font-bold hover:bg-[#FF9F80] active:scale-[0.98] transition-all shadow-md shadow-[#0085db]/25"
                                >
                                    <FiPlus size={16} />
                                    <span>Add Row</span>
                                </button>
                            </div>

                            {/* Table — always shown since there's at least one row */}
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse">
                                    <thead>
                                        <tr className="bg-[#0085db]">
                                            <th className="sticky left-0 z-20 bg-[#0085db] px-6 py-4 text-left text-[11px] font-black text-white uppercase tracking-wider border-r border-white/10 min-w-[300px]">
                                                Expense Category
                                            </th>
                                            {dates.map((date, index) => (
                                                <th key={index} className="px-3 py-4 text-center border-r border-white/10 min-w-[140px]">
                                                    <div className="text-[9px] font-bold text-white/60 uppercase tracking-widest mb-0.5">
                                                        {format(date, 'EEEE')}
                                                    </div>
                                                    <div className="text-[13px] font-bold text-white leading-none">
                                                        {format(date, 'dd MMM')}
                                                    </div>
                                                </th>
                                            ))}

                                            <th className="px-4 py-4 text-center font-bold text-white min-w-[120px] text-[11px] uppercase tracking-wider border-l-2 border-white/20 bg-[#0085db]">
                                                Row Total
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {/* Expense rows */}
                                        {activeRows.map((row) => {
                                            const maxEntries = Math.max(1, ...dates.map((_, dIdx) => {
                                                const catData = dailyExpenses[dIdx]?.expenses[row.key];
                                                return Array.isArray(catData) ? catData.length : 0;
                                            }));

                                            return (
                                                <React.Fragment key={row.id}>
                                                    {Array.from({ length: maxEntries }).map((_, entryIdx) => {
                                                        const isFirstEntry = entryIdx === 0;
                                                        return (
                                                            <tr key={entryIdx} className="row-enter hover:bg-[#FAFBFC] transition-colors border-b border-[#F1F5F9]/50">
                                                                {/* ─── Sticky Category Column ─── */}
                                                                {isFirstEntry && (
                                                                    <td
                                                                        rowSpan={maxEntries}
                                                                        className="sticky left-0 z-10 bg-white px-4 py-4 border-r border-[#E2E8F0] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.04)] align-top"
                                                                    >
                                                                        <div className="flex items-center gap-2">
                                                                            <div className="flex-1 min-w-0">
                                                                                {row.key ? (
                                                                                    <div className="flex items-center justify-between gap-2">
                                                                                        <span className="text-[13px] font-bold text-[#1E293B] leading-tight">{row.label}</span>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => dates.forEach((_, dIdx) => addEntry(dIdx, row.key))}
                                                                                            className="w-6 h-6 bg-[#0085db]/10 text-[#0085db] rounded-lg flex items-center justify-center hover:bg-[#0085db] hover:text-white transition-all shrink-0 shadow-sm"
                                                                                            title="Add split for all days"
                                                                                        >
                                                                                            <FiPlus size={12} />
                                                                                        </button>
                                                                                    </div>
                                                                                ) : (
                                                                                    <ExpenseTypeSelect
                                                                                        categories={expenseCategories}
                                                                                        usedKeys={usedKeys}
                                                                                        onSelect={(item) => selectRowType(row.id, item)}
                                                                                    />
                                                                                )}
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => removeExpenseRow(row.id, row.key)}
                                                                                className="w-7 h-7 flex items-center justify-center rounded-md text-[#64748B] hover:text-red-500 hover:bg-red-50 transition-all shrink-0"
                                                                                title="Remove row"
                                                                            >
                                                                                <FiX size={14} />
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                )}

                                                                {/* ─── Date Columns (Stacked Amount & Details) ─── */}
                                                                {dates.map((_, dIdx) => {
                                                                    const catData = dailyExpenses[dIdx]?.expenses[row.key];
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
                                                                                                {/* Amount Line */}
                                                                                                <div className="flex items-center gap-1 group/entry">
                                                                                                    <CurrencyInput
                                                                                                        value={entry.amount}
                                                                                                        onChange={(e) => handleExpenseChange(dIdx, row.key, e.target.value, entryIdx)}
                                                                                                    />
                                                                                                    {entries.length > 1 && (
                                                                                                        <button
                                                                                                            type="button"
                                                                                                            onClick={() => removeEntry(dIdx, row.key, entryIdx)}
                                                                                                            className="w-6 h-6 flex items-center justify-center text-[#94A3B8] hover:text-red-500 hover:bg-red-50 rounded-md transition-all shrink-0"
                                                                                                        >
                                                                                                            <FiX size={12} />
                                                                                                        </button>
                                                                                                    )}
                                                                                                </div>
                                                                                                {/* Details Line */}
                                                                                                <input
                                                                                                    type="text"
                                                                                                    value={entry?.details || ''}
                                                                                                    onChange={(e) => handleDetailsChange(dIdx, row.key, e.target.value, entryIdx)}
                                                                                                    placeholder="Transaction details..."
                                                                                                    className="w-full h-[32px] px-3 bg-[#F8FAFC] border border-[#EEF2F7] rounded-lg text-[11px] font-medium text-[#475569] placeholder:text-[#CBD5E1] focus:bg-white focus:border-[#0085db] outline-none transition-all"
                                                                                                />
                                                                                                {showLocations && (
                                                                                                    <div className="grid grid-cols-2 gap-1 mt-1 animate-in fade-in duration-300">
                                                                                                        <input
                                                                                                            type="text"
                                                                                                            value={entry?.from || ''}
                                                                                                            onChange={(e) => handleLocationChange(dIdx, row.key, 'from', e.target.value, entryIdx)}
                                                                                                            placeholder="From..."
                                                                                                            className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold text-[#1E293B] outline-none focus:border-[#0085db] transition-colors"
                                                                                                        />
                                                                                                        <input
                                                                                                            type="text"
                                                                                                            value={entry?.to || ''}
                                                                                                            onChange={(e) => handleLocationChange(dIdx, row.key, 'to', e.target.value, entryIdx)}
                                                                                                            placeholder="To..."
                                                                                                            className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold text-[#1E293B] outline-none focus:border-[#0085db] transition-colors"
                                                                                                        />
                                                                                                    </div>
                                                                                                )}
                                                                                            </>
                                                                                        ) : (
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => addEntry(dIdx, row.key)}
                                                                                                className="w-full h-[50px] flex items-center justify-center gap-1 bg-[#F8FAFC] hover:bg-[#F0F7FF] text-[#94A3B8] hover:text-[#0085db] border-2 border-dashed border-[#EEF2F7] hover:border-[#0085db]/30 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all"
                                                                                            >
                                                                                                <FiPlus size={12} /> Split
                                                                                            </button>
                                                                                        )
                                                                                    ) : (
                                                                                        <>
                                                                                            <div className="flex items-center gap-1">
                                                                                                <CurrencyInput
                                                                                                    value={isObject ? entry.amount : catData}
                                                                                                    onChange={(e) => handleExpenseChange(dIdx, row.key, e.target.value)}
                                                                                                />
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={() => addEntry(dIdx, row.key)}
                                                                                                    className="w-6 h-6 flex items-center justify-center text-[#94A3B8] hover:text-[#0085db] transition-all"
                                                                                                    title="Add split"
                                                                                                >
                                                                                                    <FiPlus size={12} />
                                                                                                </button>
                                                                                            </div>
                                                                                            <input
                                                                                                type="text"
                                                                                                value={isObject ? entry.details : (dailyExpenses[dIdx]?.expenses[`${row.key}Details`] || '')}
                                                                                                onChange={(e) => handleDetailsChange(dIdx, row.key, e.target.value)}
                                                                                                placeholder="Transaction details..."
                                                                                                className="w-full h-[32px] px-3 bg-[#F8FAFC] border border-[#EEF2F7] rounded-lg text-[11px] font-medium text-[#475569] placeholder:text-[#CBD5E1] focus:bg-white focus:border-[#0085db] outline-none transition-all"
                                                                                            />
                                                                                            {showLocations && (
                                                                                                <div className="grid grid-cols-2 gap-1 mt-1 animate-in fade-in duration-300">
                                                                                                    <input
                                                                                                        type="text"
                                                                                                        value={isObject ? entry.from : ''}
                                                                                                        onChange={(e) => handleLocationChange(dIdx, row.key, 'from', e.target.value)}
                                                                                                        placeholder="From..."
                                                                                                        className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold text-[#1E293B] outline-none focus:border-[#0085db] transition-colors"
                                                                                                    />
                                                                                                    <input
                                                                                                        type="text"
                                                                                                        value={isObject ? entry.to : ''}
                                                                                                        onChange={(e) => handleLocationChange(dIdx, row.key, 'to', e.target.value)}
                                                                                                        placeholder="To..."
                                                                                                        className="h-[28px] px-2 bg-white border border-[#E2E8F0] rounded text-[10px] font-bold text-[#1E293B] outline-none focus:border-[#0085db] transition-colors"
                                                                                                    />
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

                                                                {/* ─── Sticky Total Column ─── */}
                                                                {isFirstEntry && (
                                                                    <td
                                                                        rowSpan={maxEntries}
                                                                        className="px-4 py-4 text-right bg-[#F0F7FF] border-l-2 border-[#D0E3F8] shadow-[-4px_0_10px_-4px_rgba(0,0,0,0.02)] align-middle"
                                                                    >
                                                                        <span className="font-bold text-[#0085db]">
                                                                            ₹{row.key ? calculateCategoryTotal(row.key).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
                                                                        </span>
                                                                    </td>
                                                                )}
                                                            </tr>
                                                        );
                                                    })}
                                                </React.Fragment>
                                            );
                                        })}

                                        {/* Inline Add Row Action */}
                                        <tr className="bg-white">
                                            <td className="sticky left-0 z-10 bg-white px-6 py-4 border-r border-[#E2E8F0] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.04)]">
                                                <button
                                                    type="button"
                                                    onClick={addEmptyRow}
                                                    className="group flex items-center gap-2 px-4 py-2 bg-[#F0F7FF] text-[#0085db] rounded-xl text-[12px] font-black uppercase tracking-widest hover:bg-[#0085db] hover:text-white transition-all duration-300 shadow-sm border border-[#0085db]/20"
                                                >
                                                    <FiPlus size={14} className="group-hover:rotate-90 transition-transform duration-300" />
                                                    Add Row
                                                </button>
                                            </td>
                                            <td colSpan={dates.length + 1} className="bg-[#F8FAFC]/20"></td>
                                        </tr>

                                        {/* Spacer row */}
                                        <tr><td colSpan={dates.length + 2} className="h-4 bg-transparent border-none" /></tr>

                                        {/* Daily Aggregate Row — light blue */}
                                        <tr className="bg-gradient-to-r from-[#E8F2FE] to-[#F0F7FF] border-t-2 border-[#B8D8F8]">
                                            <td className="sticky left-0 z-10 bg-[#E8F2FE] px-4 py-4 border-r border-[#D0E6FA] text-[11px] font-bold text-[#0085db] uppercase tracking-wider shadow-[2px_0_4px_-2px_rgba(0,0,0,0.04)]" style={{ background: 'linear-gradient(to right, #E8F2FE, #EEF5FF)' }}>
                                                Daily Aggregate
                                            </td>
                                            {dailyExpenses.map((day, index) => (
                                                <td key={index} className="px-3 py-4 text-right border-r border-[#D0E6FA]">
                                                    <div className="text-[9px] text-[#1E293B] font-bold mb-0.5 uppercase tracking-wider">Day Total</div>
                                                    <div className="text-[16px] font-bold text-[#0085db] tracking-tight">₹{calculateDailyTotal(day.expenses).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                                                </td>
                                            ))}
                                            <td className="px-4 py-5 text-right border-l-2 border-[#B8D8F8] rounded-br-lg bg-[#0085db]">
                                                <div className="text-[9px] text-white/70 font-bold mb-1 uppercase tracking-wider">Grand Total</div>
                                                <div className="text-[22px] font-extrabold text-white tracking-tight drop-shadow-sm">₹{calculateGrandTotal().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                                            </td>
                                        </tr>

                                        {/* Bill Upload Row */}
                                        <tr className="bg-white border-t border-[#E2E8F0]">
                                            <td className="sticky left-0 z-10 bg-white px-4 py-4 border-r border-[#E2E8F0] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.04)]">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-7 h-7 bg-gradient-to-br from-[#0085db]/20 to-[#0085db]/10 text-[#0085db] rounded flex items-center justify-center"><FiUpload size={14} /></div>
                                                    <span className="text-[13px] font-semibold text-[#1E293B]">Proof of Expense</span>
                                                </div>
                                            </td>
                                            {dates.map((_, dateIdx) => (
                                                <td key={dateIdx} className="px-2 py-4 border-r border-[#F1F5F9] align-top">
                                                    <label className="flex flex-col items-center justify-center p-3 bg-[#F0F7FF] border-2 border-dashed border-[#0085db] rounded-lg cursor-pointer hover:bg-[#E0EFFF] hover:border-[#006bb3] transition-all group">
                                                        <FiUpload className="text-[#0085db] group-hover:text-[#006bb3] transition-colors mb-1" size={14} />
                                                        <span className="text-[9px] font-bold text-[#0085db] uppercase tracking-wider group-hover:text-[#006bb3]">Upload</span>
                                                        <input type="file" multiple accept="image/*,.pdf" onChange={(e) => handleFileUpload(dateIdx, e.target.files)} className="hidden" />
                                                    </label>
                                                    {uploadedFiles.get(dateIdx)?.length > 0 && (
                                                        <div className="flex flex-wrap gap-1 mt-2">
                                                            {uploadedFiles.get(dateIdx).map((file, fileIdx) => (
                                                                <div key={fileIdx} className="group/file relative w-7 h-7 bg-[#F8FAFC] border border-[#E2E8F0] rounded flex items-center justify-center overflow-hidden hover:border-red-300 transition-all">
                                                                    <div className="text-[7px] font-bold text-[#94A3B8] truncate px-0.5 uppercase">{file.name.split('.').pop()}</div>
                                                                    <button type="button" onClick={() => removeFile(dateIdx, fileIdx)} className="absolute inset-0 bg-red-500/90 text-white flex items-center justify-center opacity-0 group-hover/file:opacity-100 transition-opacity"><FiX size={10} /></button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>
                                            ))}
                                            <td className="bg-[#F0F7FF] text-center align-middle px-4 py-4 border-l-2 border-[#D0E3F8]">
                                                <div className="text-[18px] font-bold text-[#0085db]">{Array.from(uploadedFiles.values()).reduce((sum, files) => sum + files.length, 0)}</div>
                                                <div className="text-[9px] font-semibold text-[#475569] uppercase tracking-wider">Docs</div>
                                            </td>
                                        </tr>

                                        {/* Audit Review Row */}
                                        <tr className="bg-[#FAFBFC]">
                                            <td className="sticky left-0 z-10 bg-[#FAFBFC] px-4 py-3 border-r border-[#E2E8F0] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.04)]">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-7 h-7 bg-green-50 text-green-500 rounded flex items-center justify-center"><FiDownload size={14} /></div>
                                                    <span className="text-[13px] font-semibold text-[#1E293B]">Audit Review</span>
                                                </div>
                                            </td>
                                            {dates.map((_, dateIdx) => (
                                                <td key={dateIdx} className="px-2 py-3 border-r border-[#F1F5F9] text-center">
                                                    {uploadedFiles.get(dateIdx)?.length > 0 ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setViewBillsModal({ show: true, dateIndex: dateIdx })}
                                                            className="px-3 py-1.5 bg-green-50 text-green-600 text-[10px] font-bold rounded-md border border-green-200 hover:bg-green-600 hover:text-white transition-all uppercase tracking-tight"
                                                        >
                                                            Review ({uploadedFiles.get(dateIdx).length})
                                                        </button>
                                                    ) : (
                                                        <span className="inline-block px-2.5 py-1 bg-[#F1F5F9] text-[9px] font-bold text-[#475569] uppercase tracking-wider rounded-md border border-[#E2E8F0]">No Data</span>
                                                    )}
                                                </td>
                                            ))}
                                            <td className="bg-[#FAFBFC] border-l-2 border-[#D0E3F8]" />
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* ─── Report Summary & Actions ─── */}
                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                            <div className="xl:col-span-8 bg-[#F8FAFC]/50 backdrop-blur-md rounded-[32px] p-10 shadow-xl shadow-black/5 border border-white">
                                <h3 className="text-[22px] font-black text-[#2A3547] mb-8 uppercase tracking-tight">
                                    Report Summary
                                </h3>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                                    <div className="p-5 bg-[#F0F7FF] rounded-xl border border-[#0085db]/10 relative overflow-hidden">
                                        <div className="absolute top-0 right-0 w-16 h-16 opacity-5 text-[#0085db] -translate-y-2 translate-x-2">
                                            <FiDollarSign size={64} />
                                        </div>
                                        <p className="text-[0.85rem] font-bold text-[#0085db] mb-1">Total Claim</p>
                                        <p className="text-[24px] font-black text-[#1E293B] tracking-tight">₹{calculateGrandTotal().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                                    </div>

                                    <div className="p-5 bg-white rounded-xl border border-black/40 relative overflow-hidden">
                                        <div className="absolute top-0 right-0 w-16 h-16 opacity-5 text-[#64748B] -translate-y-2 translate-x-2">
                                            <FiTrendingDown size={64} />
                                        </div>
                                        <p className="text-[0.85rem] font-bold text-[#1A335E] mb-1">Advance Paid</p>
                                        <p className="text-[24px] font-black text-[#1E293B] tracking-tight">₹{advancePaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                                        {/* <div className="flex items-center gap-1.5">
                                                <span className="text-[16px] font-bold text-[#0085db]">₹</span>
                                                <input
                                                    type="number"
                                                    value={advancePaid || ''}
                                                    onChange={(e) => setAdvancePaid(parseFloat(e.target.value) || 0)}
                                                    className="w-full bg-transparent border-none text-[24px] font-black text-[#1E293B] tracking-tight focus:ring-0 outline-none p-0"
                                                    placeholder="0.00"
                                                />
                                            </div> */}
                                    </div>

                                    <div className={`p-5 rounded-xl border relative overflow-hidden ${calculateBalance() < 0 ? 'bg-red-50 border-red-100' : 'bg-[#E7F9ED] border-[#00c853]/10'}`}>
                                        <div className="absolute top-0 right-0 w-16 h-16 opacity-5 -translate-y-2 translate-x-2">
                                            <FiCheckCircle size={64} />
                                        </div>
                                        <p className={`text-[0.85rem] font-bold mb-1 ${calculateBalance() < 0 ? 'text-red-600' : 'text-[#00c853]'}`}>
                                            Net {calculateBalance() >= 0 ? 'Claimable' : 'Payable'}
                                        </p>
                                        <p className={`text-[24px] font-black tracking-tight ${calculateBalance() < 0 ? 'text-red-700' : 'text-[#1B5E20]'}`}>
                                            ₹{Math.abs(calculateBalance()).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[0.85rem] font-bold text-[#1A335E] mb-2">Additional Notes</label>
                                    <textarea
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        rows={3}
                                        placeholder="Add any specific context for the finance team..."
                                        className="w-full px-4 py-3 bg-white border border-black/40 rounded-[4px] text-[13px] font-medium text-[#1E293B] placeholder:text-[#94A3B8] hover:border-black/60 focus:shadow-[0_0_0_3px_rgba(0,133,219,0.1)] focus:border-[#0085db] transition-all outline-none resize-none"
                                    />
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="xl:col-span-4 flex flex-col gap-6">
                                <button
                                    onClick={() => handleSubmit('draft')}
                                    disabled={loading}
                                    className="group flex flex-col items-center justify-center p-10 bg-white border border-[#E2E8F0] rounded-[32px] hover:border-brand hover:shadow-xl hover:shadow-brand/5 transition-all disabled:opacity-50"
                                >
                                    <div className="w-14 h-14 bg-page text-[#64748B] rounded-2xl flex items-center justify-center mb-4 group-hover:bg-brand group-hover:text-white transition-all transform group-hover:scale-110 duration-300">
                                        <FiSave size={26} />
                                    </div>
                                    <span className="text-[15px] font-black text-[#2A3547] group-hover:text-brand transition-colors uppercase tracking-widest">Save as Draft</span>
                                    <span className="text-[12px] font-medium text-[#94A3B8] mt-2">Resume editing at any time</span>
                                </button>

                                <button
                                    onClick={() => handleSubmit('pending')}
                                    disabled={loading}
                                    className="group flex flex-col items-center justify-center p-10 bg-brand rounded-[32px] shadow-2xl shadow-brand/20 hover:shadow-brand/40 hover:-translate-y-1 transition-all disabled:opacity-50 relative overflow-hidden"
                                >
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />
                                    <div className="w-14 h-14 bg-white/20 text-white rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 relative z-10">
                                        <FiCheckCircle size={26} />
                                    </div>
                                    <span className="text-[15px] font-black text-white uppercase tracking-[0.2em] relative z-10">Submit Report</span>
                                    <span className="text-[12px] font-medium text-white/60 mt-2 relative z-10">Send for official approval</span>
                                    {loading && (
                                        <div className="mt-4 flex items-center gap-2 relative z-10">
                                            <div className="w-2 h-2 bg-white rounded-full animate-bounce [animation-delay:-0.3s]" />
                                            <div className="w-2 h-2 bg-white rounded-full animate-bounce [animation-delay:-0.15s]" />
                                            <div className="w-2 h-2 bg-white rounded-full animate-bounce" />
                                        </div>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    /* ─── No dates selected state ─── */
                    <div className="bg-[#F8FAFC]/50 backdrop-blur-md rounded-[40px] shadow-2xl shadow-black/5 border border-white p-24 text-center">
                        <div className="w-48 h-48 bg-transparent flex items-center justify-center mx-auto mb-10">
                            <img src="/assets/Date_Picker.svg" className="w-full h-full object-contain" alt="Date Picker" />
                        </div>
                        <h3 className="text-[28px] font-black text-[#2A3547] uppercase tracking-tight">Select Date Range</h3>
                    </div>
                )}
            </div>
        </div>

        {/* ─── View Bills Modal ─── */}
        {viewBillsModal.show && viewBillsModal.dateIndex !== null && (
            <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
                <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] shadow-2xl border border-[#E2E8F0] overflow-hidden flex flex-col">
                    <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#FAFBFC]">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-green-50 text-green-600 rounded-lg flex items-center justify-center">
                                <FiDownload size={18} />
                            </div>
                            <div>
                                <h3 className="text-[15px] font-bold text-[#1E293B]">
                                    Expense Proofs — <span className="text-green-600">{format(dates[viewBillsModal.dateIndex], 'dd MMMM yyyy')}</span>
                                </h3>
                            </div>
                        </div>
                        <button
                            onClick={() => setViewBillsModal({ show: false, dateIndex: null })}
                            className="p-2 hover:bg-[#F1F5F9] rounded-lg transition-all text-[#94A3B8] hover:text-[#1E293B]"
                        >
                            <FiX size={18} />
                        </button>
                    </div>

                    <div className="p-6 overflow-y-auto flex-1">
                        {uploadedFiles.get(viewBillsModal.dateIndex)?.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {uploadedFiles.get(viewBillsModal.dateIndex).map((file, idx) => (
                                    <div key={idx} className="group bg-white rounded-xl border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-all">
                                        <div className="p-3 bg-[#FAFBFC] border-b border-[#E2E8F0] flex items-center justify-between">
                                            <div className="flex items-center gap-2 truncate">
                                                <div className="w-7 h-7 bg-[#F0F7FF] text-[#0085db] rounded flex items-center justify-center shrink-0">
                                                    <FiDownload size={14} />
                                                </div>
                                                <div className="truncate">
                                                    <p className="text-[11px] font-semibold text-[#1E293B] truncate">{file.name}</p>
                                                    <p className="text-[9px] text-[#94A3B8] font-medium">{(file.size / 1024).toFixed(1)} KB</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => removeFile(viewBillsModal.dateIndex, idx)}
                                                className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                                title="Remove"
                                            >
                                                <FiTrash2 size={14} />
                                            </button>
                                        </div>
                                        <div className="aspect-[4/3] bg-[#F8FAFC] flex items-center justify-center p-4">
                                            {file.type.startsWith('image/') ? (
                                                <img
                                                    src={URL.createObjectURL(file)}
                                                    alt={file.name}
                                                    className="max-w-full max-h-full object-contain rounded shadow-sm"
                                                />
                                            ) : file.type === 'application/pdf' ? (
                                                <div className="text-center">
                                                    <div className="w-12 h-12 bg-red-50 text-red-500 rounded-xl flex items-center justify-center mx-auto mb-3">
                                                        <FiDownload size={24} />
                                                    </div>
                                                    <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-wider mb-3">PDF Document</p>
                                                    <a
                                                        href={URL.createObjectURL(file)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="px-4 py-2 bg-[#1E293B] text-white text-[10px] font-bold rounded-lg hover:bg-[#0085db] transition-all uppercase tracking-wider inline-block"
                                                    >
                                                        Open PDF
                                                    </a>
                                                </div>
                                            ) : (
                                                <div className="text-center">
                                                    <FiInfo size={32} className="text-[#CBD5E1] mx-auto mb-2" />
                                                    <p className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider">No Preview</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-16 bg-[#F8FAFC] rounded-xl border border-dashed border-[#E2E8F0]">
                                <div className="w-14 h-14 bg-[#F1F5F9] text-[#CBD5E1] rounded-xl flex items-center justify-center mx-auto mb-4">
                                    <FiUpload size={24} />
                                </div>
                                <h4 className="text-[14px] font-bold text-[#1E293B] mb-1">No Attachments Yet</h4>
                                <p className="text-[12px] text-[#94A3B8] font-medium">Upload bills for this date to appear here.</p>
                            </div>
                        )}
                    </div>

                    <div className="px-6 py-4 border-t border-[#E2E8F0] bg-white flex justify-end">
                        <button
                            onClick={() => setViewBillsModal({ show: false, dateIndex: null })}
                            className="px-6 py-2.5 bg-[#F1F5F9] text-[#1E293B] text-[12px] font-bold rounded-lg hover:bg-[#E2E8F0] transition-all uppercase tracking-wider"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        )}
        {/* ─── Extract Modal ─── */}
        {extractModal && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !extractLoading && setExtractModal(false)}></div>
                <div className="bg-white w-full max-w-2xl rounded-[32px] shadow-2xl relative z-10 flex flex-col overflow-hidden max-h-[90vh]">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                        <div>
                            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Extract Bills</h3>
                            <p className="text-xs font-medium text-slate-500 mt-1">Batch process multiple receipts at once.</p>
                        </div>
                        <button onClick={() => !extractLoading && setExtractModal(false)} className="w-10 h-10 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center hover:bg-red-50 hover:text-red-500 transition-all">
                            <FiX size={20} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                        {extractQueue.length === 0 ? (
                            <div
                                onClick={() => extractInputRef.current?.click()}
                                className="w-full h-80 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center bg-slate-50 hover:bg-orange-50 hover:border-orange-200 transition-all cursor-pointer group"
                            >
                                <input type="file" ref={extractInputRef} onChange={handleExtractSelect} accept="image/*" multiple className="hidden" />
                                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mb-4 shadow-sm group-hover:scale-110 transition-transform">
                                    <FiPlus size={24} className="text-slate-400 group-hover:text-[#0085db]" />
                                </div>
                                <span className="text-sm font-bold text-slate-600">Click or drag images to start bulk extraction</span>
                                <p className="text-[10px] text-slate-400 mt-2 uppercase tracking-widest font-bold">Multiple receipts supported</p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                    {extractQueue.map((item, idx) => (
                                        <div key={idx} className="relative aspect-[4/5] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 group">
                                            <img src={item.preview} alt="Receipt" className="w-full h-full object-cover" />

                                            {/* Status Overlay */}
                                            {item.status === 'loading' && (
                                                <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center">
                                                    <FiRefreshCw className="text-white animate-spin" size={24} />
                                                </div>
                                            )}
                                            {item.status === 'success' && (
                                                <div className="absolute inset-0 bg-green-500/20 backdrop-blur-[1px] flex items-center justify-center">
                                                    <div className="w-10 h-10 bg-green-500 text-white rounded-full flex items-center justify-center shadow-lg transform scale-110">
                                                        <FiCheck size={20} />
                                                    </div>
                                                </div>
                                            )}
                                            {item.status === 'error' && (
                                                <div className="absolute inset-0 bg-red-500/20 backdrop-blur-[1px] flex items-center justify-center">
                                                    <div className="w-10 h-10 bg-red-500 text-white rounded-full flex items-center justify-center shadow-lg" title={item.error}>
                                                        <FiAlertCircle size={20} />
                                                    </div>
                                                </div>
                                            )}

                                            {/* Remove Button */}
                                            {item.status !== 'loading' && (
                                                <button
                                                    onClick={() => removeFromQueue(idx)}
                                                    className="absolute top-2 right-2 w-7 h-7 bg-black/50 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-500 transition-all"
                                                >
                                                    <FiX size={14} />
                                                </button>
                                            )}
                                        </div>
                                    ))}

                                    {/* Add More Card */}
                                    <button
                                        onClick={() => extractInputRef.current?.click()}
                                        disabled={extractLoading}
                                        className="aspect-[4/5] rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center bg-slate-50 hover:bg-orange-50 transition-all group"
                                    >
                                        <input type="file" ref={extractInputRef} onChange={handleExtractSelect} accept="image/*" multiple className="hidden" />
                                        <FiPlus size={24} className="text-slate-300 group-hover:text-[#0085db] transition-colors" />
                                        <span className="text-[10px] font-black text-slate-400 mt-2 uppercase tracking-widest">Add More</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {extractQueue.length > 0 && (
                        <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                            <div className="text-xs font-bold text-slate-500">
                                {extractQueue.filter(i => i.status === 'success').length} / {extractQueue.length} Processed
                            </div>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setExtractQueue([])}
                                    disabled={extractLoading}
                                    className="px-6 h-12 text-slate-500 font-bold text-xs uppercase hover:bg-slate-100 rounded-xl transition-all"
                                >
                                    Clear All
                                </button>
                                <button
                                    onClick={handleExtract}
                                    disabled={extractLoading || extractQueue.every(i => i.status === 'success')}
                                    className="px-8 h-12 bg-[#0085db] text-white rounded-xl font-black uppercase text-xs tracking-wider hover:bg-[#FF9F80] shadow-lg shadow-orange-500/20 disabled:opacity-50 transition-all flex items-center gap-2"
                                >
                                    {extractLoading ? (
                                        <>
                                            <FiRefreshCw className="animate-spin" />
                                            Extracting...
                                        </>
                                    ) : (
                                        <>
                                            <FiSearch />
                                            Start Batch Extraction
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        )}
    </>
);
};

export default CreateExpenses;
