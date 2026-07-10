import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api, { advanceRequestAPI } from "../../services/api";
import {
    FiChevronLeft, FiLayers, FiDollarSign, FiClock, FiDownload,
    FiCheckCircle, FiSave, FiLoader, FiX, FiCalendar, FiCheck, FiEye, FiChevronDown, FiChevronUp, FiFileText
} from 'react-icons/fi';
import { format, parseISO, isValid } from 'date-fns';
import { Snackbar, Alert } from '@mui/material';
import { useMemo } from 'react';

const ReviewExpenses = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const {
        resultsQueue = {},
        manualEntries = [],
        imageQueue = [],
        advancePaid: initialAdvance = 0,
        tripPurpose = "",
        cityLocation = "",
        startDate = "",
        endDate = "",
        matrixDailyExpenses = [],
        activeRows = [],
        importedRequestIds = [],
        importedSettlement: initialImportedSettlement = 0
    } = location.state || {};

    const [advancePaid, setAdvancePaid] = useState(initialAdvance);
    const [importedSettlement, setImportedSettlement] = useState(initialImportedSettlement);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const [myAdvanceRequests, setMyAdvanceRequests] = useState([]);
    const [currentImageQueue, setCurrentImageQueue] = useState(imageQueue);
    const [currentResultsQueue, setCurrentResultsQueue] = useState(resultsQueue);
    const [currentManualEntries, setCurrentManualEntries] = useState(manualEntries);
    const [expandedMobileExpenseRow, setExpandedMobileExpenseRow] = useState(null);
    const [expandedRows, setExpandedRows] = useState({}); // Track expanded rows for the main table (balance data)
    const [expandedMidRow, setExpandedMidRow] = useState(null); // Track expanded rows for mid-range (768px–1279px)
    const submitLockRef = useRef(false);
    const [submitCompleted, setSubmitCompleted] = useState(false);
    const [isTableCompact, setIsTableCompact] = useState(() => window.innerWidth < 1280);

    useEffect(() => {
        const check = () => setIsTableCompact(window.innerWidth < 1280);
        check(); // ✅ immediate call
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);

    // State for draft batch data (only when appending to existing draft)
    const [draftBatchData, setDraftBatchData] = useState(null);
    const [loadingDraftData, setLoadingDraftData] = useState(false);

    // State for Bill Verification Checklist
    const [billSourceMap, setBillSourceMap] = useState(() => {
        const initialMap = {};
        // Extracted items default to 'yes' (true) if they have an image
        imageQueue.forEach((_, idx) => {
            initialMap[`extracted-${idx}`] = true;
        });
        // Manual items default to 'yes' if they have an image
        manualEntries.forEach((entry, idx) => {
            initialMap[`manual-${idx}`] = !!entry.image;
        });
        return initialMap;
    });

    const handleBillToggle = (key) => {
        setBillSourceMap(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const formatDate = (date) => {
        if (!date) return null;
        return format(new Date(date), 'dd-MM-yyyy'); // date-fns
    };

    const formatExpandedDateValue = (rawVal) => {
        if (!rawVal) return '';
        const raw = String(rawVal).trim();
        try {
            const parsedIso = parseISO(raw);
            if (isValid(parsedIso)) return format(parsedIso, 'dd-MM-yyyy');

            const parsed = new Date(raw);
            if (isValid(parsed)) return format(parsed, 'dd-MM-yyyy');
            return raw;
        } catch {
            return raw;
        }
    };

    // Fetch draft batch data when appending to existing draft
    useEffect(() => {
        const appendBatchId = location.state?.appendBatchId;
        if (appendBatchId) {
            setLoadingDraftData(true);
            api.get(`/expenses/batch/${appendBatchId}`)
                .then(response => {
                    if (response.data.success) {
                        setDraftBatchData(response.data.batch);
                    }
                })
                .catch(err => {
                    console.error('Failed to fetch draft batch data:', err);
                })
                .finally(() => {
                    setLoadingDraftData(false);
                });
        }
    }, [location.state?.appendBatchId]);

    // Fetch Advance Requests for matching logic
    useEffect(() => {
        const fetchAdvance = async () => {
            try {
                const response = await advanceRequestAPI.getMyRequests();
                if (response.data.success) {
                    const validRequests = response.data.data.filter(r =>
                        r.status === 'approved' || r.paymentCleared || r.status === 'pending_payment'
                    );
                    setMyAdvanceRequests(validRequests);
                }
            } catch (err) {
                console.error("Error fetching advance requests:", err);
            }
        };
        fetchAdvance();
    }, []);

    // Match trip purpose and dates to automatically fetch advance paid amount
    useEffect(() => {
        if (tripPurpose && startDate && endDate && myAdvanceRequests.length > 0 && (!advancePaid || parseFloat(advancePaid) === 0)) {
            const match = myAdvanceRequests.find(r => {
                const samePurpose = r.tripPurpose.toLowerCase().trim() === tripPurpose.toLowerCase().trim();
                const sameStart = r.startDate === startDate;
                const sameEnd = r.endDate === endDate;
                return samePurpose && sameStart && sameEnd;
            });

            if (match) {
                const amount = match.paymentCleared?.finalAmount || match.totalAmount;
                setAdvancePaid(amount);
                setSnackbar({
                    open: true,
                    message: `Matched Advance Request: ${match.requestCode}. Advance Paid: ₹${amount}`,
                    severity: 'success'
                });
            }
        }
    }, [tripPurpose, startDate, endDate, myAdvanceRequests, advancePaid]);

    const renumberResultsQueue = (queue, removedIndex) => {
        const newQueue = {};
        Object.entries(queue).forEach(([key, value]) => {
            const idx = parseInt(key, 10);
            if (Number.isNaN(idx)) return;
            if (idx < removedIndex) newQueue[idx] = value;
            else if (idx > removedIndex) newQueue[idx - 1] = value;
        });
        return newQueue;
    };

    const handleRemoveExpense = (type, idx) => {
        if (type === 'ext') {
            setCurrentImageQueue(prev => prev.filter((_, i) => i !== idx));
            setCurrentResultsQueue(prev => renumberResultsQueue(prev, idx));
            setBillSourceMap(prev => {
                const next = {};
                Object.entries(prev).forEach(([key, value]) => {
                    if (key.startsWith('extracted-')) {
                        const split = key.split('-');
                        const keyIdx = parseInt(split[1], 10);
                        if (Number.isNaN(keyIdx)) return;
                        if (keyIdx === idx) return;
                        const newIdx = keyIdx > idx ? keyIdx - 1 : keyIdx;
                        next[`extracted-${newIdx}`] = value;
                    } else {
                        next[key] = value;
                    }
                });
                return next;
            });
        } else {
            setCurrentManualEntries(prev => prev.filter((_, i) => i !== idx));
            setBillSourceMap(prev => {
                const next = {};
                Object.entries(prev).forEach(([key, value]) => {
                    if (key.startsWith('manual-')) {
                        const split = key.split('-');
                        const keyIdx = parseInt(split[1], 10);
                        if (Number.isNaN(keyIdx)) return;
                        if (keyIdx === idx) return;
                        const newIdx = keyIdx > idx ? keyIdx - 1 : keyIdx;
                        next[`manual-${newIdx}`] = value;
                    } else {
                        next[key] = value;
                    }
                });
                return next;
            });
        }
    };

    const categoryMap = useMemo(() => ({
        'airTravel': { category: 'Transportation', type: 'Air Travel' },
        'autoRickshaw': { category: 'Transportation', type: 'Auto Rickshaw' },
        'busTravel': { category: 'Transportation', type: 'Bus Travel' },
        'trainTravel': { category: 'Transportation', type: 'Train Travel' },
        'hotelRoomRent': { category: 'Lodging', type: 'Hotel Room Rent' },
        'breakfast': { category: 'Food', type: 'Breakfast' },
        'dinner': { category: 'Food', type: 'Dinner' },
        'juice': { category: 'Food', type: 'Juice' },
        'lunch': { category: 'Food', type: 'Lunch' },
        'snacks': { category: 'Food', type: 'Snacks' },
        'teaCoffee': { category: 'Food', type: 'Tea/Coffee' },
        'waterBottle': { category: 'Food', type: 'Water Bottle' },
        'auto': { category: 'Local Travel', type: 'Auto' },
        'bike': { category: 'Local Travel', type: 'Bike' },
        'bus': { category: 'Local Travel', type: 'Bus' },
        'cab': { category: 'Local Travel', type: 'Cab - Ola, Uber & Rapido' },
        'localTrain': { category: 'Local Travel', type: 'Local Train' },
        'metro': { category: 'Local Travel', type: 'Metro' },
        'taxi': { category: 'Local Travel', type: 'Taxi' },
        'courier': { category: 'Miscellaneous', type: 'Courier' },
        'entertainment': { category: 'Miscellaneous', type: 'Entertainment' },
        'internetCharges': { category: 'Miscellaneous', type: 'Internet Charges' },
        'stationary': { category: 'Miscellaneous', type: 'Stationary' },
        'other': { category: 'Others', type: 'Other' },
        'parking': { category: 'Others', type: 'Parking' },
        'petrol': { category: 'Others', type: 'Petrol' },
        'toll': { category: 'Others', type: 'Toll' }
    }), []);

    const formatFoodItemsSummary = (rawItems) => {
        const text = String(rawItems || '').replace(/\s+/g, ' ').trim();
        if (!text) return '';

        const itemRegex = /(\d+(?:\.\d+)?)\s*[xXx×]\s*(.*?)\s*-\s*([0-9]+(?:\.[0-9]+)?)(?=\s+\d+(?:\.\d+)?\s*[xXx×]\s*|$)/g;
        const parts = [];
        let match;

        while ((match = itemRegex.exec(text)) !== null) {
            const qty = match[1];
            const itemName = String(match[2] || '').trim();
            const amount = match[3];
            if (!itemName) continue;
            parts.push(`${itemName} * ${qty} = ${amount}`);
        }

        return parts.length ? parts.join(' | ') : text;
    };

    const allExpenses = useMemo(() => {
        const arr = [];
        const seenDescriptions = new Set(); // Deduplicate imported items
        const formatDateSync = (dVal) => {
            if (!dVal) return '';
            try {
                const d = new Date(dVal);
                return isValid(d) ? format(d, 'dd-MM-yyyy') : dVal;
            } catch { return dVal; }
        };

        // ── Extracted (OCR scanned images only, skip _isImported entries to avoid duplicates) ──
        currentImageQueue.forEach((file, index) => {
            const res = currentResultsQueue[index] || {};
            // If this was injected by import (not a real scanned image), skip — it's already in manualEntries
            if (res._isImported) return;

            const cat = (res.Category || res.category || 'Other');
            const type = res.Type || res.type || '';
            let dateStr = formatDateSync(res.Date || res.date) || '—';

            const isLodging = cat.toLowerCase() === 'lodging' || cat.toLowerCase() === 'lodge';
            let location = '';

            if (isLodging) {
                const checkIn = res['Check In'] || res['Check-in'] || res.checkIn || '';
                const checkOut = res['Check Out'] || res['Check-out'] || res.checkOut || '';
                location = res.Location || res.location || '';
                if (checkIn && checkOut) dateStr = `${formatDateSync(checkIn)} - ${formatDateSync(checkOut)}`;
                else if (checkIn) dateStr = formatDateSync(checkIn);
            }

            let description = res.Description || res.description || '';

            arr.push({
                id: `extracted-${index}`,
                isExtracted: true,
                index,
                file,
                dateStr,
                dateSort: res.Date || res.date || '1970-01-01',
                description: description || '—',
                category: cat,
                type: type,
                amount: parseFloat(res['Total Amount'] || res.totalAmount || res.Total || res.total || res['Total Fare'] || 0),
                from: res.From || res.from || '',
                to: res.To || res.to || '',
                location,
                checkIn: res['Check In'] || res['Check-in'] || res.checkIn || '',
                checkOut: res['Check Out'] || res['Check-out'] || res.checkOut || '',
                hasBill: true,
                isLodging
            });
        });

        // ── Manual (includes imported travel items) ──
        currentManualEntries.forEach((entry, index) => {
            const data = entry.data || {};
            let rawCat = data.Category || 'Unknown';
            let cat = rawCat;
            let type = data.Type || '';

            // Map manual matrix categories properly
            if (categoryMap[rawCat]) {
                cat = categoryMap[rawCat].category;
                type = categoryMap[rawCat].type;
            }

            // Deduplicate: skip if exact same description+amount+date already added
            const dedupeKey = `${data.Description || ''}|${data['Total Amount'] || ''}|${data.Date || data['Check In'] || ''}`;
            if (data._isImported && seenDescriptions.has(dedupeKey)) return;
            if (data._isImported) seenDescriptions.add(dedupeKey);

            const isLodging = cat.toLowerCase() === 'lodging' || cat.toLowerCase() === 'lodge' || rawCat === 'hotelRoomRent';

            let dateStr = 'N/A';

            // For lodging: show Check-in → Check-out
            if (isLodging) {
                const checkIn = data['Check In'] || data['Check-in'] || data.checkIn || '';
                const checkOut = data['Check Out'] || data['Check-out'] || data.checkOut || '';
                if (checkIn && checkOut) {
                    dateStr = `${formatDateSync(checkIn)} → ${formatDateSync(checkOut)}`;
                } else if (checkIn) {
                    dateStr = `Check-in: ${formatDateSync(checkIn)}`;
                } else if (data.Date || data.date) {
                    const dVal = data.Date || data.date;
                    try { const d = parseISO(dVal); if (isValid(d)) dateStr = format(d, 'dd-MM-yyyy'); } catch { dateStr = dVal; }
                }
            } else if (data.Date || data.date) {
                const dVal = data.Date || data.date;
                try {
                    const d = parseISO(dVal);
                    if (isValid(d)) dateStr = format(d, 'dd-MM-yyyy');
                } catch { dateStr = dVal; }
            }

            let description = data.Description || data.description || '';

            arr.push({
                id: `manual-${index}`,
                isExtracted: false,
                index,
                file: entry.image || null,
                dateStr,
                dateSort: data.Date || data.date || data['Check In'] || '1970-01-01',
                description: description || '—',
                category: cat,
                type: type,
                amount: parseFloat(data['Total Amount'] || data.totalAmount || data.Total || data['Total Fare'] || 0),
                from: data.From || data.from || '',
                to: data.To || data.to || '',
                location: data.Location || data.location || '',
                checkIn: data['Check In'] || data['Check-in'] || data.checkIn || '',
                checkOut: data['Check Out'] || data['Check-out'] || data.checkOut || '',
                hasBill: !!entry.image,
                isLodging
            });
        });

        arr.sort((a, b) => new Date(a.dateSort) - new Date(b.dateSort));
        return arr;
    }, [currentImageQueue, currentResultsQueue, currentManualEntries, categoryMap]);

    const allBills = useMemo(() => {
        const seen = new Set(); // Track file fingerprints to deduplicate
        const bills = [];

        const addIfUnique = (file, type, index) => {
            if (!file) return;
            // Use filename + size as a fingerprint to detect the same file
            const fingerprint = `${file.name || ''}::${file.size || 0}`;
            if (seen.has(fingerprint)) return;
            seen.add(fingerprint);
            bills.push({ file, type, index });
        };

        // Extracted (OCR) images — skip imported ones (they're already in manualEntries)
        currentImageQueue.forEach((file, i) => {
            const res = currentResultsQueue[i] || {};
            if (res._isImported) return; // Skip — the same file is in manualEntries
            addIfUnique(file, 'ext', i);
        });

        // Manual entries (including imported ticket files)
        currentManualEntries.forEach((entry, i) => {
            if (entry.image) {
                addIfUnique(entry.image, 'man', i);
            }
        });

        return bills;
    }, [currentImageQueue, currentResultsQueue, currentManualEntries]);


    // Use deduplicated allExpenses for totals — avoids counting multiple imports of same request
    const calculateTotalClaim = () => {
        return allExpenses.reduce((sum, exp) => sum + (isNaN(exp.amount) ? 0 : exp.amount), 0);
    };

    const calculateDraftAmount = () => {
        return draftBatchData ? parseFloat(draftBatchData.totalClaim || 0) : 0;
    };

    const calculateNetPayable = () => {
        const appendBatchId = location.state?.appendBatchId;
        const totalDeductions = (parseFloat(advancePaid) || 0) + (parseFloat(importedSettlement) || 0);
        if (appendBatchId && draftBatchData) {
            return calculateTotalClaim() + calculateDraftAmount() - totalDeductions;
        } else {
            return calculateTotalClaim() - totalDeductions;
        }
    };

    const handleFinalBatchSave = async (status = 'pending') => {
        // Synchronous guard: prevents rapid multi-click duplicate submissions
        if (submitLockRef.current || saving || submitCompleted) {
            return;
        }
        submitLockRef.current = true;
        setSaving(true);
        let submitSucceeded = false;
        try {
            const formData = new FormData();
            const batchData = [];
            allExpenses.forEach((exp) => {
                const billSource = billSourceMap[exp.id] ? 'Yes' : 'No';
                const rowData = {
                    date: exp.dateStr,
                    description: exp.description,
                    Category: exp.category,
                    type: exp.type,
                    Amount: exp.amount,
                    From: exp.from || "",
                    To: exp.to || "",
                    "Travel Route": exp.isLodging ? "—" : (exp.from && exp.to ? `${exp.from} -> ${exp.to}` : (exp.from || exp.to || "—")),
                    Location: exp.isLodging ? exp.location : "",
                    "Check In": exp.isLodging ? (exp.checkIn || "") : "",
                    "Check Out": exp.isLodging ? (exp.checkOut || "") : "",
                    BillSource: billSource
                };

                if (exp.isExtracted) {
                    const rawAIData = currentResultsQueue[exp.index] || {};
                    batchData.push({
                        ...rawAIData, // Include all original AI extracted fields
                        ...rowData,    // Overwrite with user-edited/formatted fields
                        _queueIndex: exp.index
                    });
                } else {
                    const manualData = currentManualEntries[exp.index]?.data || {};
                    batchData.push({
                        ...manualData,
                        ...rowData,
                        _manualIndex: exp.index
                    });
                }

                if (exp.file) {
                    formData.append(`file_${batchData.length - 1}`, exp.file);
                }
            });

            formData.append('batchData', JSON.stringify(batchData));
            const resolvedStatus = status === 'pending' ? 'pending_manager' : status;
            formData.append('status', resolvedStatus);
            formData.append('advancePaid', advancePaid);
            formData.append('importedSettlement', importedSettlement);
            formData.append('tripPurpose', tripPurpose);
            formData.append('cityLocation', cityLocation);
            formData.append('startDate', startDate);
            formData.append('endDate', endDate);
            formData.append('totalClaim', calculateTotalClaim());
            formData.append('netAmount', calculateNetPayable());

            const appendBatchId = location.state?.appendBatchId;
            if (appendBatchId) {
                formData.append('batchId', appendBatchId);
            }

            const response = await api.post("/expenses/batch-save-extracted", formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (response.data.success) {
                submitSucceeded = true;
                setSnackbar({
                    open: true,
                    message: status === 'draft' ? "Batch saved as draft successfully!" : "Batch synced to database successfully!",
                    severity: 'success'
                });
                if (resolvedStatus !== 'draft') {
                    setSubmitCompleted(true);
                }
                setTimeout(() => {
                    // Navigate to ViewExpenses for submitted expenses, DraftExpenses for draft only
                    const redirectPath = resolvedStatus === 'draft' ? '/draft_expenses' : '/view_expenses';
                    navigate(redirectPath, { state: { resetBatch: true } });
                }, 2000);
            }
        } catch (err) {
            console.error("Batch Save Error:", err);
            setError(err.response?.data?.message || "Failed to finalize batch save.");
            setSnackbar({ open: true, message: "Save failed. Please try again.", severity: 'error' });
        } finally {
            // Keep lock only for successful final submit to prevent duplicate entries
            if (!submitSucceeded || status === 'draft') {
                submitLockRef.current = false;
            }
            setSaving(false);
        }
    };

    const combinedItems = [
        ...currentImageQueue.map((_, i) => ({ type: 'ext', data: currentResultsQueue[i] || {}, idx: i })),
        ...currentManualEntries.map((m, i) => ({ type: 'man', data: m.data, idx: i }))
    ];

    // Compute dynamic columns by merging case-variants (e.g., "Date" and "date" -> "Date")
    const rawKeys = combinedItems.flatMap(item => Object.keys(item.data).filter(k => !k.startsWith('_') && k !== 'total_fare'));
    const keyMap = {};
    rawKeys.forEach(k => {
        const lower = k.toLowerCase().trim();
        if (!keyMap[lower]) {
            keyMap[lower] = k;
        } else if (k[0] === k[0].toUpperCase() && keyMap[lower][0] !== keyMap[lower][0].toUpperCase()) {
            // Prefer Capitalized version as the canonical name
            keyMap[lower] = k;
        }
    });

    const dynamicColumns = Object.values(keyMap);
    const colOrder = { "category": 1, "date": 2, "merchant": 3, "from": 4, "to": 5, "total amount": 100 };
    dynamicColumns.sort((a, b) => (colOrder[a.toLowerCase()] || 50) - (colOrder[b.toLowerCase()] || 50));

    // Helper to get value case-insensitively
    const getVal = (dataObj, targetKey) => {
        if (!dataObj) return undefined;
        const targetLower = targetKey.toLowerCase().trim();
        const found = Object.keys(dataObj).find(k => k.toLowerCase().trim() === targetLower);
        return found ? dataObj[found] : undefined;
    };

    if (!location.state) {


        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8 text-center">
                <div className="bg-white p-12 rounded-[48px] shadow-xl max-w-md border border-slate-100">
                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                        <FiLayers size={40} className="text-slate-300" />
                    </div>
                    <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter mb-4">No Data for Review</h2>
                    <p className="text-slate-500 font-medium mb-8">Please upload and extract expenses first.</p>
                    <button
                        onClick={() => navigate('/image_extract_expenses')}
                        className="w-full py-4 bg-[#0085db] text-white rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-[#FF9F80] transition-all"
                    >
                        Go to Upload
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-[#F8FAFC] min-h-screen p-4 md:p-10 font-sans" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <div className="max-w-[1400px] mx-auto">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
                    <div>
                        <button
                            onClick={() => {
                                const backState = {
                                    restoredResults: resultsQueue,
                                    restoredManual: manualEntries.filter(m => !m.data?._isMatrix),
                                    restoredQueue: imageQueue,
                                    restoredAdvance: advancePaid,
                                    restoredTripPurpose: tripPurpose,
                                    restoredCityLocation: cityLocation,
                                    restoredStartDate: startDate,
                                    restoredEndDate: endDate,
                                    restoredMatrix: matrixDailyExpenses,
                                    restoredActiveRows: activeRows,
                                    restoredImportedIds: importedRequestIds,
                                    restoredImportedSettlement: importedSettlement,
                                };

                                if (location.state?.appendBatchId) {
                                    navigate('/add_expenses', { state: { ...backState, batchId: location.state.appendBatchId } });
                                } else {
                                    navigate('/image_extract_expenses', { state: backState });
                                }
                            }}
                            className="flex items-center gap-2 text-slate-400 hover:text-[#0085db] font-bold text-sm uppercase tracking-widest transition-colors mb-4"
                        >
                            <FiChevronLeft size={20} /> Back to Editor
                        </button>
                        <h1 className="text-3xl md:text-3xl font-black text-[#1E293B] uppercase tracking-tighter leading-tight">Final sync review</h1>
                        <p className="text-slate-500 font-medium mt-2 text-lg">Verify your edits and dynamic fields before database commit.</p>
                    </div>

                    <div className="flex flex-col min-[350px]:flex-row items-stretch min-[350px]:items-center min-[350px]:justify-center gap-4">
                        <button
                            onClick={() => handleFinalBatchSave('draft')}
                            disabled={saving}
                            className="flex items-center justify-center gap-3 px-8 py-5 bg-white border-2 border-slate-200 text-slate-700 rounded-3xl font-black uppercase tracking-widest text-[13px] hover:bg-slate-50 transition-all hover:shadow-lg disabled:opacity-50 w-full min-[350px]:w-auto"
                        >
                            <FiSave size={18} />
                            Save as Draft
                        </button>

                        <button
                            onClick={() => handleFinalBatchSave('pending_manager')}
                            disabled={saving || submitCompleted}
                            className="flex items-center justify-center gap-3 px-10 py-5 bg-[#0085db] text-white rounded-3xl font-black uppercase tracking-[0.15em] text-[14px] hover:bg-[#FF9F80] transition-all hover:shadow-2xl hover:shadow-orange-100 disabled:opacity-50 w-full min-[350px]:w-auto"
                        >
                            {saving ? (
                                <><FiLoader className="animate-spin" size={18} /> SYNCING...</>
                            ) : submitCompleted ? (
                                <><FiCheckCircle size={18} /> SUBMITTED</>
                            ) : (
                                <><FiCheckCircle size={18} /> Submit Report</>
                            )}
                        </button>
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 gap-10">
                    {/* Daily Breakdown Section */}
                    <div className="lg:col-span-12">
                        <div className="bg-white rounded-[48px] border border-slate-100 shadow-xl overflow-hidden flex flex-col mb-10">
                            <div className="pt-8 pl-8 pr-8 pb-2 border-b border-slate-50 bg-slate-50/30">
                                <span className="text-xs font-black text-[#0085db] uppercase tracking-[0.3em]">
                                    Daily Expense Breakdown
                                </span>
                                <p className="text-slate-500 font-medium mt-1">Review your daily spending and consolidated lodging dates.</p>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-4 pl-8 pb-8">

                                {/* Purpose */}
                                <div className="flex flex-col">
                                    <span className="text-xs text-slate-500 uppercase tracking-wider">
                                        Purpose of Trip
                                    </span>
                                    <span className="text-base font-bold text-slate-800 mt-1">
                                        {tripPurpose || "Extracted Batch Data"}
                                    </span>
                                </div>

                                {/* City */}
                                <div className="flex flex-col">
                                    <span className="text-xs text-slate-500 uppercase tracking-wider">
                                        City / Location
                                    </span>
                                    <span className="text-base font-bold text-slate-800 mt-1">
                                        {cityLocation || "Extracted Batch Data"}
                                    </span>
                                </div>

                                {/* Start Date */}
                                <div className="flex flex-col">
                                    <span className="text-xs text-slate-500 uppercase tracking-wider">
                                        Start Date
                                    </span>
                                    <span className="text-base font-bold text-slate-800 mt-1">
                                        {formatDate(startDate) || "Extracted Batch Data"}
                                    </span>
                                </div>

                                {/* End Date */}
                                <div className="flex flex-col">
                                    <span className="text-xs text-slate-500 uppercase tracking-wider">
                                        End Date
                                    </span>
                                    <span className="text-base font-bold text-slate-800 mt-1">
                                        {formatDate(endDate) || "Extracted Batch Data"}
                                    </span>
                                </div>

                            </div>

                            <div className="hidden md:block overflow-x-auto custom-scrollbar">
                                <table className="w-full border-separate border-spacing-0">
                                    <thead>
                                        <tr className="bg-slate-50">
                                            <th className="px-4 xl:px-8 py-5 text-left font-black text-[#64748B] uppercase text-[11px] tracking-widest border-b border-slate-100">S.No</th>
                                            <th className="px-4 xl:px-8 py-5 text-left font-black text-[#64748B] uppercase text-[11px] tracking-widest border-b border-slate-100">Date</th>
                                            <th className="hidden xl:table-cell px-8 py-5 text-left font-black text-[#64748B] uppercase text-[11px] tracking-widest border-b border-slate-100">Description</th>
                                            <th className="px-4 xl:px-8 py-5 text-left font-black text-[#64748B] uppercase text-[11px] tracking-widest border-b border-slate-100">Category/Type</th>
                                            <th
                                                style={{ display: isTableCompact ? 'none' : '' }}
                                                className="px-4 xl:px-8 py-5 text-right font-black text-[#64748B] uppercase text-[11px] tracking-widest border-b border-slate-100"
                                            >
                                                Amount
                                            </th>
                                            <th className="hidden xl:table-cell px-8 py-5 text-left font-black text-[#64748B] uppercase text-[11px] tracking-widest border-b border-slate-100">From / To</th>
                                            <th className="hidden xl:table-cell px-8 py-5 text-center font-black text-[#64748B] uppercase text-[11px] tracking-widest border-b border-slate-100">Bill</th>
                                            <th className="hidden xl:table-cell px-8 py-5 text-center font-black text-[#64748B] uppercase text-[11px] tracking-widest border-b border-slate-100">Action</th>
                                            {/* Chevron column header: visible md–xl only */}
                                            <th className="hidden md:table-cell xl:hidden px-4 py-5 w-12 border-b border-slate-100" />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {allExpenses.map((exp, idx) => {
                                            const isRowExpanded = expandedRows[exp.id];
                                            const resultData = exp.isExtracted ? (currentResultsQueue[exp.index] || {}) : (currentManualEntries[exp.index]?.data || {});

                                            // Identify "Balance" fields (not in main columns)
                                            const mainFields = ['date', 'description', 'category', 'type', 'amount', 'total amount', 'from', 'to'];
                                            const balanceFields = Object.entries(resultData).filter(([k, v]) => {
                                                const keyLower = k.toLowerCase();
                                                return !mainFields.includes(keyLower) && !k.startsWith('_') && v !== '' && v !== null;
                                            });

                                            const isMidExpanded = expandedMidRow === exp.id;
                                            return (
                                                <React.Fragment key={exp.id}>
                                                    <tr
                                                        className={`hover:bg-slate-50/50 transition-colors cursor-pointer xl:cursor-default ${isRowExpanded ? 'bg-orange-50/30' : isMidExpanded ? 'bg-blue-50/30' : ''
                                                            }`}
                                                        onClick={() => { if (window.innerWidth < 1280) setExpandedMidRow(prev => prev === exp.id ? null : exp.id); }}
                                                    >
                                                        <td className="px-4 xl:px-8 py-5 text-[13px] font-bold text-slate-300">{idx + 1}</td>
                                                        <td className="px-4 xl:px-8 py-5 text-[13px] xl:text-[14px] font-black text-slate-700 whitespace-nowrap">
                                                            <div className="flex items-center gap-1 xl:gap-2">
                                                                <FiCalendar className="text-[#0085db]/40 shrink-0" size={13} />
                                                                {exp.dateStr}
                                                            </div>
                                                        </td>
                                                        <td className="hidden xl:table-cell px-8 py-5 text-[14px] font-medium text-slate-500 max-w-[250px] truncate" title={exp.description}>
                                                            {exp.description}
                                                        </td>
                                                        <td className="px-4 xl:px-8 py-5">
                                                            <div className="flex flex-col">
                                                                <span className="text-[13px] xl:text-[15px] font-black text-slate-800 uppercase tracking-tight leading-tight">
                                                                    {exp.category}
                                                                </span>
                                                                {exp.type && (
                                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                                                        {exp.type}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td
                                                            style={{ display: isTableCompact ? 'none' : '' }}
                                                            className="px-4 xl:px-8 py-5 text-right font-black text-[#0085db] text-[14px] xl:text-[16px] whitespace-nowrap"
                                                        >
                                                            ₹{exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                        </td>
                                                        {/* Desktop-only columns (hidden below xl) */}
                                                        <td className="hidden xl:table-cell px-8 py-5 text-[13px] font-bold text-slate-400">
                                                            {exp.isLodging ? (exp.location || '—') : (exp.from && exp.to ? `${exp.from} → ${exp.to}` : (exp.from || exp.to || '—'))}
                                                        </td>
                                                        <td className="hidden xl:table-cell px-8 py-5 text-center">
                                                            <div className="flex items-center justify-center gap-2">
                                                                <div className="relative inline-flex items-center justify-center">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={billSourceMap[exp.id] || false}
                                                                        onChange={(e) => { e.stopPropagation(); handleBillToggle(exp.id); }}
                                                                        className="w-5 h-5 rounded cursor-pointer accent-[#10b981]"
                                                                    />
                                                                    {!exp.hasBill && !billSourceMap[exp.id] && (
                                                                        <span className="absolute text-red-500" title="Bill missing">
                                                                            <FiX size={14} />
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); setExpandedRows(prev => ({ ...prev, [exp.id]: !prev[exp.id] })); }}
                                                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${isRowExpanded ? 'bg-[#0085db] text-white rotate-180' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                                                                    title="View balance extracted data"
                                                                >
                                                                    <FiChevronDown size={18} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                        <td className="hidden xl:table-cell px-8 py-5 text-center">
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleRemoveExpense(exp.isExtracted ? 'ext' : 'man', exp.index); }}
                                                                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-red-50 text-red-600 hover:bg-red-100 transition-all"
                                                                title="Remove expense"
                                                            >
                                                                <FiX size={18} />
                                                            </button>
                                                        </td>
                                                        {/* Chevron column: visible md–xl only */}
                                                        <td className="hidden md:table-cell xl:hidden px-4 py-5 text-center w-12" onClick={(e) => e.stopPropagation()}>
                                                            <div
                                                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all mx-auto ${isMidExpanded ? 'bg-[#0085db] text-white' : 'bg-slate-100 text-slate-500'
                                                                    }`}
                                                                onClick={() => setExpandedMidRow(prev => prev === exp.id ? null : exp.id)}
                                                            >
                                                                {isMidExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                            </div>
                                                        </td>
                                                    </tr>

                                                    {/* Mid-range expand panel (768px–1279px): shows Amount, Description, From/To, Bill, Actions */}
                                                    {isMidExpanded && (
                                                        <tr className="xl:hidden bg-slate-50/60">
                                                            <td colSpan={isTableCompact ? 4 : 5} className="px-4 py-3">
                                                                <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 space-y-3">
                                                                    {/* Amount always shown in mid-expand panel — at md–xl range the main td shows it only when !isTableCompact */}
                                                                    <div className="flex justify-between items-center gap-4">
                                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">Amount</span>
                                                                        <span className="text-[14px] font-black text-[#0085db]">
                                                                            ₹{exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                        </span>
                                                                    </div>

                                                                    {/* Description */}
                                                                    <div className="flex justify-between items-start gap-4">
                                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">Description</span>
                                                                        <span className="text-[12px] font-medium text-slate-700 text-right">{exp.description || '—'}</span>
                                                                    </div>
                                                                    {/* From / To */}
                                                                    <div className="flex justify-between items-center gap-4">
                                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">From / To</span>
                                                                        <span className="text-[12px] font-bold text-slate-600 text-right">
                                                                            {exp.isLodging ? (exp.location || '—') : (exp.from && exp.to ? `${exp.from} → ${exp.to}` : (exp.from || exp.to || '—'))}
                                                                        </span>
                                                                    </div>
                                                                    {/* Bill */}
                                                                    <div className="flex justify-between items-center gap-4">
                                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">Bill</span>
                                                                        <div className="flex items-center gap-2">
                                                                            <span className={`text-[11px] font-bold ${billSourceMap[exp.id] || exp.hasBill ? 'text-emerald-600' : 'text-red-500'}`}>
                                                                                {billSourceMap[exp.id] || exp.hasBill ? 'Available' : 'Missing'}
                                                                            </span>
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={billSourceMap[exp.id] || false}
                                                                                onChange={() => handleBillToggle(exp.id)}
                                                                                className="w-4 h-4 rounded cursor-pointer accent-[#10b981]"
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                    {/* Actions row */}
                                                                    <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100">
                                                                        <button
                                                                            onClick={() => setExpandedRows(prev => ({ ...prev, [exp.id]: !prev[exp.id] }))}
                                                                            className={`flex-1 h-8 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${isRowExpanded
                                                                                ? 'bg-[#0085db] text-white border-[#0085db]'
                                                                                : 'bg-white text-[#0085db] border-[#D0E3F8]'
                                                                                }`}
                                                                        >
                                                                            {isRowExpanded ? 'Hide Details' : 'View Details'}
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleRemoveExpense(exp.isExtracted ? 'ext' : 'man', exp.index)}
                                                                            className="h-8 px-4 rounded-xl bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-wider hover:bg-red-100 transition-all"
                                                                        >
                                                                            Remove
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}

                                                    {/* Expanded Row for Balance Data (desktop xl+) */}
                                                    {isRowExpanded && (
                                                        <tr>
                                                            <td colSpan={9} className="px-8 py-0">
                                                                <div className="bg-slate-50/80 rounded-3xl p-6 mb-4 border border-slate-100/50 shadow-inner">
                                                                    <div className="flex items-center gap-2 mb-4">
                                                                        <div className="w-1.5 h-1.5 bg-[#0085db] rounded-full"></div>
                                                                        <span className="text-[10px] font-black text-[#64748B] uppercase tracking-[0.2em]">Balance Extracted Data</span>
                                                                    </div>
                                                                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
                                                                        {balanceFields.length > 0 ? (
                                                                            balanceFields.map(([k, v]) => (
                                                                                <div key={k} className="flex flex-col">
                                                                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">{k.replace(/_/g, ' ')}</span>
                                                                                    <span className="text-[13px] font-black text-slate-700">{
                                                                                        (() => {
                                                                                            if (typeof v !== 'string') return JSON.stringify(v);
                                                                                            const normalizedKey = String(k)
                                                                                                .replace(/([a-z])([A-Z])/g, '$1 $2')
                                                                                                .replace(/_/g, ' ')
                                                                                                .toLowerCase()
                                                                                                .trim();
                                                                                            const isDateLikeKey = ['date', 'check in', 'check out'].some((token) => normalizedKey.includes(token));
                                                                                            return isDateLikeKey ? formatExpandedDateValue(v) : v;
                                                                                        })()
                                                                                    }</span>
                                                                                </div>
                                                                            ))
                                                                        ) : (
                                                                            <span className="text-xs text-slate-400 font-medium italic">No additional fields extracted.</span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <div className="md:hidden px-3 py-3 space-y-2">
                                <div className={`grid items-center px-2 py-2 bg-slate-50 rounded-lg border border-slate-100 ${isTableCompact ? 'grid-cols-[42px_88px_1fr_34px]' : 'grid-cols-[42px_88px_1fr_92px_34px]'}`}>
                                    <span className="text-[10px] font-black text-[#64748B] uppercase tracking-wide">S.No</span>
                                    <span className="text-[10px] font-black text-[#64748B] uppercase tracking-wide">Date</span>
                                    <span className="text-[10px] font-black text-[#64748B] uppercase tracking-wide">Category</span>
                                    {!isTableCompact && <span className="text-[10px] font-black text-[#64748B] uppercase tracking-wide text-right">Amount</span>}
                                    <span />
                                </div>

                                {allExpenses.map((exp, idx) => {
                                    const isExpanded = expandedMobileExpenseRow === exp.id;
                                    return (
                                        <div key={exp.id} className="border border-slate-100 rounded-xl bg-white overflow-hidden">
                                            <div className={`grid items-center px-2 py-2 ${isTableCompact ? 'grid-cols-[42px_88px_1fr_34px]' : 'grid-cols-[42px_88px_1fr_92px_34px]'}`}>
                                                <span className="text-[11px] font-bold text-slate-400">{idx + 1}</span>
                                                <span className="text-[11px] font-bold text-slate-700 truncate">{exp.dateStr}</span>
                                                <span className="text-[11px] font-black text-slate-800 truncate">{exp.category}</span>
                                                {!isTableCompact && <span className="text-[11px] font-black text-[#0085db] text-right truncate">₹{exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>}
                                                <button
                                                    type="button"
                                                    onClick={() => setExpandedMobileExpenseRow(isExpanded ? null : exp.id)}
                                                    className="w-7 h-7 flex items-center justify-center rounded-md bg-[#F0F7FF] text-[#0085db]"
                                                >
                                                    {isExpanded ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
                                                </button>
                                            </div>

                                            {isExpanded && (
                                                <div className="px-3 pb-3 pt-1 border-t border-slate-100 bg-slate-50/50 space-y-1.5">
                                                    {isTableCompact && (
                                                        <div className="flex justify-between gap-3 text-[11px]">
                                                            <span className="font-bold text-slate-500">Amount</span>
                                                            <span className="font-black text-[#0085db] text-right">₹{exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        </div>
                                                    )}
                                                    <div className="flex justify-between gap-3 text-[11px]">
                                                        <span className="font-bold text-slate-500">Type</span>
                                                        <span className="font-bold text-slate-700 text-right">{exp.type || '-'}</span>
                                                    </div>
                                                    <div className="flex justify-between gap-3 text-[11px]">
                                                        <span className="font-bold text-slate-500">Description</span>
                                                        <span className="font-medium text-slate-700 text-right">{exp.description || '-'}</span>
                                                    </div>
                                                    <div className="flex justify-between gap-3 text-[11px]">
                                                        <span className="font-bold text-slate-500">From / To</span>
                                                        <span className="font-medium text-slate-700 text-right">{exp.isLodging ? '—' : (exp.from && exp.to ? `${exp.from} → ${exp.to}` : (exp.from || exp.to || '—'))}</span>
                                                    </div>
                                                    <div className="flex justify-between gap-3 text-[11px]">
                                                        <span className="font-bold text-slate-500">Bill</span>
                                                        <span className={`font-bold text-right ${billSourceMap[exp.id] || exp.hasBill ? 'text-emerald-600' : 'text-red-500'}`}>
                                                            {billSourceMap[exp.id] || exp.hasBill ? 'Available' : 'Missing'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-end gap-2 pt-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleBillToggle(exp.id)}
                                                            className="px-3 h-8 rounded-lg border border-[#D0E3F8] text-[#0085db] text-[10px] font-bold uppercase"
                                                        >
                                                            Toggle Bill
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveExpense(exp.isExtracted ? 'ext' : 'man', exp.index)}
                                                            className="px-3 h-8 rounded-lg bg-red-50 text-red-600 text-[10px] font-bold uppercase"
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Uploaded Images Section */}
                    {allBills.length > 0 && (
                        <div className="lg:col-span-12">
                            <div className="bg-white rounded-[48px] border border-slate-100 shadow-xl p-10">
                                <div className="mb-8">
                                    <span className="text-xs font-black text-[#0085db] uppercase tracking-[0.3em]">Uploaded Receipts</span>
                                    <h3 className="text-2xl font-black text-slate-800 mt-1 tracking-tighter">Review Your Bills</h3>
                                    {/* <p className="text-slate-500 font-medium mt-2">Click the X to remove any incorrect or duplicate receipts.</p> */}
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                                    {allBills.map((bill, index) => (
                                        <div key={index} className="relative group">
                                            <div className="aspect-[4/3] bg-slate-50 rounded-[24px] border-2 border-slate-100 overflow-hidden hover:border-[#0085db]/30 transition-all flex items-center justify-center">
                                                {bill.file.type?.includes('pdf') ? (
                                                    <div className="flex flex-col items-center gap-3">
                                                        <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center text-red-500">
                                                            <FiFileText size={36} />
                                                        </div>
                                                        <span className="bg-red-500 text-white px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-lg">PDF Document</span>
                                                    </div>
                                                ) : (
                                                    <img
                                                        src={URL.createObjectURL(bill.file)}
                                                        alt={`Receipt ${index + 1}`}
                                                        className="w-full h-full object-cover"
                                                    />
                                                )}
                                            </div>
                                            <div className="absolute -top-2 -right-2 flex gap-1 items-center opacity-0 group-hover:opacity-100 transition-all">
                                                <button
                                                    onClick={() => window.open(URL.createObjectURL(bill.file), '_blank')}
                                                    className="w-8 h-8 bg-[#0085db] text-white rounded-full flex items-center justify-center hover:bg-[#FF9F80] shadow-lg"
                                                    title="View this receipt"
                                                >
                                                    <FiEye size={16} />
                                                </button>
                                                {/* <button
                                                    onClick={() => handleRemoveExpense(bill.type, bill.index)}
                                                    className="w-8 h-8 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 shadow-lg"
                                                    title="Remove this receipt"
                                                >
                                                    <FiX size={16} />
                                                </button> */}
                                            </div>
                                            <div className="mt-3 text-center">
                                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                                                    {bill.type === 'ext' ? `Scanned Receipt ${index + 1}` : `Manual Receipt ${index + 1}`}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                </div>
                {/* Summary Section */}
                <div className="lg:col-span-4 space-y-8">
                    {/* Report Summary Card */}
                    <div className="bg-white rounded-[48px] border border-slate-100 shadow-xl p-10 flex flex-col gap-8 sticky top-10">
                        <div>
                            <span className="text-xs font-black text-[#0085db] uppercase tracking-[0.3em]">Financial Wrap</span>
                            <h3 className="text-2xl font-black text-slate-800 mt-1 tracking-tighter">Report Summary</h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {/* Total Claim */}
                            <div className="bg-slate-50 rounded-[32px] p-6 border border-slate-100 relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-4 text-slate-200 group-hover:text-orange-100 transition-colors">
                                    <FiDollarSign size={40} />
                                </div>
                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                    Total Claim {location.state?.appendBatchId ? '(+ Advance)' : ''}
                                </p>
                                <p className="text-3xl font-black text-slate-800 tracking-tighter">
                                    ₹{(location.state?.appendBatchId ?
                                        (calculateTotalClaim() + (parseFloat(advancePaid) || 0)) :
                                        calculateTotalClaim()
                                    ).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </p>
                            </div>

                            {/* Draft Amount - Only show when appending to draft */}
                            {location.state?.appendBatchId && (
                                <div className="bg-amber-50 rounded-[32px] p-6 border border-amber-100 relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 p-4 text-amber-200 group-hover:text-amber-100 transition-colors">
                                        <FiSave size={40} />
                                    </div>
                                    <p className="text-[11px] font-black text-amber-600 uppercase tracking-widest mb-1">Draft Amount</p>
                                    <p className="text-3xl font-black text-amber-800 tracking-tighter">
                                        ₹{calculateDraftAmount().toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </p>
                                </div>
                            )}

                            {/* Advance Paid */}
                            <div className="bg-white rounded-[32px] p-6 border-2 border-slate-100 relative overflow-hidden group hover:border-[#0085db]/20 transition-all">
                                <div className="absolute top-0 right-0 p-4 text-slate-100 group-hover:text-amber-50 transition-colors">
                                    <FiClock size={40} />
                                </div>
                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1">Advance Received</p>
                                <div className="flex items-center gap-2">
                                    <span className="text-2xl font-black text-slate-300">₹</span>
                                    <input
                                        type="number"
                                        value={advancePaid || ''}
                                        onChange={(e) => setAdvancePaid(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full bg-transparent border-none text-3xl font-black text-slate-800 tracking-tighter focus:ring-0 p-0 outline-none"
                                    />
                                </div>
                            </div>

                            {/* Imported Requests Deduction */}
                            <div className="bg-white rounded-[32px] p-6 border-2 border-slate-100 relative overflow-hidden group hover:border-[#0085db]/20 transition-all">
                                <div className="absolute top-0 right-0 p-4 text-slate-100 group-hover:text-red-50 transition-colors">
                                    <FiDownload size={40} />
                                </div>
                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1">Pre-paid Requests</p>
                                <div className="flex items-center gap-2">
                                    <span className="text-2xl font-black text-slate-300">₹</span>
                                    <input
                                        type="number"
                                        value={importedSettlement || ''}
                                        onChange={(e) => setImportedSettlement(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full bg-transparent border-none text-3xl font-black text-slate-800 tracking-tighter focus:ring-0 p-0 outline-none"
                                    />
                                </div>
                            </div>

                            {/* Net Payable */}
                            <div className={`rounded-[32px] p-8 border-2 shadow-sm transition-all ${calculateNetPayable() < 0 ? 'bg-red-50 border-red-100' : 'bg-[#DAF5F0] border-[#B2EBDC]'}`}>
                                <p className={`text-[12px] font-black uppercase tracking-widest mb-2 ${calculateNetPayable() < 0 ? 'text-red-500' : 'text-[#10B981]'}`}>
                                    Net {calculateNetPayable() < 0 ? 'Payable (to Co.)' : 'Your Claim'}
                                </p>
                                <p className={`text-4xl font-black tracking-tighter ${calculateNetPayable() < 0 ? 'text-red-700' : 'text-[#065F46]'}`}>
                                    ₹{Math.abs(calculateNetPayable()).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </p>
                                <div className="mt-4 flex items-center gap-2">
                                    <div className={`w-2 h-2 rounded-full animate-pulse ${calculateNetPayable() < 0 ? 'bg-red-400' : 'bg-[#10B981]'}`}></div>
                                    <span className={`text-[11px] font-bold uppercase ${calculateNetPayable() < 0 ? 'text-red-400' : 'text-[#10B981]'}`}>
                                        {calculateNetPayable() < 0 ? 'Settlement Required' : 'Verified Claim'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <p className="text-[11px] text-slate-400 font-medium text-center line-clamp-2 px-4">
                            By clicking submit, you verify that all extracted fields and manual entries are accurate according to the provided bills.
                        </p>
                    </div>
                </div>
            </div>

            {/* Error/Sync Overlays */}
            {saving && (
                <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-md z-[100] flex items-center justify-center">
                    <div className="bg-white p-12 rounded-[56px] shadow-2xl flex flex-col items-center">
                        <div className="relative mb-8">
                            <div className="w-24 h-24 border-4 border-slate-100 border-t-[#0085db] rounded-full animate-spin"></div>
                            <FiLoader size={32} className="absolute inset-0 m-auto text-[#0085db] animate-pulse" />
                        </div>
                        <h3 className="text-2xl font-black text-[#1E293B] uppercase tracking-tighter">Syncing Reports</h3>
                        <p className="text-slate-500 font-medium mt-2">Committing files and metadata to secure ledger...</p>
                    </div>
                </div>
            )}

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar({ ...snackbar, open: false })}
                    severity={snackbar.severity}
                    sx={{
                        borderRadius: '24px',
                        padding: '12px 24px',
                        fontWeight: 'bold',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        boxShadow: '0 20px 40px rgba(0,0,0,0.1)'
                    }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </div>
    );
};

export default ReviewExpenses;
