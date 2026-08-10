import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { expensesAPI, travelRequestAPI, accommodationRequestAPI, advanceRequestAPI } from '../../services/api';
import {
    FiPlus, FiTrash2, FiX, FiUpload, FiDownload,
    FiArrowLeft, FiAlertTriangle, FiCalendar,
    FiMapPin, FiClock, FiDollarSign, FiInfo, FiCheckCircle,
    FiTrendingDown, FiChevronRight, FiType, FiEye, FiSave, FiCheck
} from 'react-icons/fi';
import { eachDayOfInterval, format, isValid, parseISO } from 'date-fns';
import { Snackbar, Alert, Dialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';
import Fade from '@mui/material/Fade';
import { createPortal } from 'react-dom';

const EditExpenses = () => {
    const router = useNavigate();
    const params = useParams();
    const { user } = useSelector((state) => state.auth);
    const location = useLocation();
    const [matchingRequests, setMatchingRequests] = useState({ travel: [], accommodation: [], advance: [] });
    const [matchingLoading, setMatchingLoading] = useState(false);
    const [autoImportRequested, setAutoImportRequested] = useState(false);
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);
    const [error, setError] = useState('');

    const [title, setTitle] = useState('');
    const [city, setCity] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [originalStartDate, setOriginalStartDate] = useState('');
    const [originalEndDate, setOriginalEndDate] = useState('');
    const [originalTripPurpose, setOriginalTripPurpose] = useState('');
    const [extensionReason, setExtensionReason] = useState('');
    const [advancePaid, setAdvancePaid] = useState(0);
    const [notes, setNotes] = useState('');
    const [status, setStatus] = useState('draft');
    const errorRef = useRef(null);

    const [dailyExpenses, setDailyExpenses] = useState([]);
    const [dates, setDates] = useState([]);
    const [totalClaim, setTotalClaim] = useState(0);
    const [previewImage, setPreviewImage] = useState(null);
    const [uploadedFiles, setUploadedFiles] = useState(new Map());
    const [viewBillsModal, setViewBillsModal] = useState({
        show: false,
        dateIndex: null
    });
    const [openDescriptionCells, setOpenDescriptionCells] = useState({});
    const [customRows, setCustomRows] = useState([]);
    const [deleteModal, setDeleteModal] = useState(false);
    const [activeMobileDate, setActiveMobileDate] = useState(0);
    const [deleteBillConfirm, setDeleteBillConfirm] = useState({ show: false, dateIndex: null, attachmentIndex: null, fileName: '', category: '' });
    const [deleteEntryConfirm, setDeleteEntryConfirm] = useState({ show: false, dateIndex: null, category: null, entryIndex: 0, label: '' });
    const [noBillsConfirm, setNoBillsConfirm] = useState(false);
    const [hadBillsInitially, setHadBillsInitially] = useState(false);
    const parseDateValue = (value) => {
        if (!value) return null;

        // Try standard Date parsing
        let parsed = new Date(value);
        if (isValid(parsed) && !isNaN(parsed.getTime())) return parsed;

        // Handle DD-MM-YYYY format from backend
        if (typeof value === 'string' && value.match(/^\d{2}-\d{2}-\d{4}$/)) {
            const [day, month, year] = value.split('-');
            parsed = new Date(`${year}-${month}-${day}T00:00:00`);
            if (isValid(parsed)) return parsed;
        }

        // Try parseISO as fallback
        try {
            const isoParsed = parseISO(value);
            if (isValid(isoParsed)) return isoParsed;
        } catch (e) { }

        return null;
    };

    const downloadFile = async (url, filename) => {
        if (!url) return;
        try {
            // If cross-origin, fetch and create blob URL to force download
            let useBlob = false;
            try {
                const parsed = new URL(url, window.location.href);
                if (parsed.origin !== window.location.origin) useBlob = true;
            } catch (e) {
                // relative URL - same origin
                useBlob = false;
            }

            if (useBlob) {
                const resp = await fetch(url, { mode: 'cors' });
                if (!resp.ok) throw new Error('Network response was not ok');
                const blob = await resp.blob();
                const blobUrl = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = blobUrl;
                a.download = filename || url.split('/').pop();
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(blobUrl);
            } else {
                const a = document.createElement('a');
                a.href = url;
                a.download = filename || url.split('/').pop();
                document.body.appendChild(a);
                a.click();
                a.remove();
            }
        } catch (err) {
            console.error('Download failed:', err);
            setSnackbar({ open: true, message: 'Download failed. Please open and save the file.', severity: 'error' });
        }
    };

    const isAlreadyImported = (request, type) => {
        if (!dailyExpenses || dailyExpenses.length === 0) return false;

        const normalize = (value) => String(value ?? '').trim().toLowerCase();
        const requestKeys = [
            request?.id,
            request?.requestId,
            request?.requestCode,
            request?.TRnumber,
            request?.ACnumber,
            request?.ADnumber,
        ]
            .filter((v) => v !== null && v !== undefined && String(v).trim() !== '')
            .map((v) => normalize(v));

        if (requestKeys.length === 0) return false;

        const normalizedType = normalize(type);
        const expectedTypeAliases = {
            travelrequest: ['travelrequest', 'travel', 'travel_request'],
            accommodationrequest: ['accommodationrequest', 'accommodation', 'accommodation_request'],
            advancerequest: ['advancerequest', 'advance', 'advance_request'],
        };

        const validTypeAliases = expectedTypeAliases[normalizedType] || [normalizedType];

        const expectedCodePrefixes = {
            travelrequest: ['tr-'],
            accommodationrequest: ['acm-', 'ac-'],
            advancerequest: ['ad-'],
        }[normalizedType] || [];

        // Collect items from extractedItems and also from normalized matrix `expenses`
        const allItems = dailyExpenses.flatMap(day => {
            const extracted = Array.isArray(day.extractedItems) ? day.extractedItems : [];
            const fromExpenses = Object.values(day.expenses || {}).flatMap(v => {
                if (Array.isArray(v)) return v;
                if (typeof v === 'object' && v !== null) return [v];
                return [];
            });
            return [...extracted, ...fromExpenses];
        });

        return allItems.some((item) => {
            const importedId = normalize(item?.importedFromId);
            const importedType = normalize(item?.importedFromType);
            const desc = normalize(item?.description || item?.Description || item?.details || '');

            if (requestKeys.includes(importedId)) {
                if (!importedType) return true;
                if (validTypeAliases.includes(importedType)) return true;
            }

            if (requestKeys.some((key) => desc.includes(key))) return true;

            return expectedCodePrefixes.some((prefix) => desc.includes(`imported from ${prefix}`));
        });
    };

    const fetchMatchingRequests = async (expenseData) => {
        try {
            setMatchingLoading(true);
            const params = {
                purpose: expenseData.title,
                city: expenseData.city,
                startDate: expenseData.startDate,
                endDate: expenseData.endDate,
                userId: expenseData.userId || expenseData.user?.id || expenseData.userId
            };
            const response = await expensesAPI.getMatchingRequests(params);
            const data = response?.data || {};
            if (data.success) {
                setMatchingRequests({
                    advance: data.advanceRequests || [],
                    travel: data.travelRequests || [],
                    accommodation: data.accommodationRequests || []
                });
            }
        } catch (err) {
            console.error('Error fetching matching requests:', err);
        } finally {
            setMatchingLoading(false);
        }
    };

    const autoImportRequestToMatrix = async (req, type) => {
        if (!req || !req.id) return;
        // Prevent duplicate imports
        try {
            if (isAlreadyImported(req, type)) {
                setSnackbar({ open: true, message: 'Request already imported into this expense', severity: 'warning' });
                return;
            }
        } catch (e) {
            // If the helper errors for any reason, continue with import attempt
            console.debug('isAlreadyImported check failed', e);
        }
        try {
            setLoading(true);

            // Ensure we have full request details
            let fullReq = req;
            if (!fullReq.items && !fullReq.extractedItems && !fullReq.purpose) {
                try {
                    if (type === 'TravelRequest') {
                        const res = await travelRequestAPI.getRequestById(req.id);
                        fullReq = res.data || res;
                    } else if (type === 'AccommodationRequest') {
                        const res = await accommodationRequestAPI.getRequestById(req.id);
                        fullReq = res.data || res;
                    } else if (type === 'AdvanceRequest') {
                        const res = await advanceRequestAPI.getRequestById(req.id);
                        fullReq = res.data || res;
                    }
                } catch (e) {
                    console.debug('Could not fetch full request, will attempt best-effort import', e);
                }
            }

            // Helper: try to discover an array of item-like objects inside the response
            const extractItemsFromRequest = (obj) => {
                if (!obj) return [];

                // Unwrap common wrappers
                const candidate = obj?.data || obj?.request || obj;

                // If obvious keys exist, return them first
                const preferKeys = ['items', 'extractedItems', 'tickets', 'requestItems', 'travelItems', 'rows', 'entries'];
                for (const k of preferKeys) {
                    if (Array.isArray(candidate?.[k]) && candidate[k].length > 0) return candidate[k];
                }

                // Breadth-first search for arrays of objects that look like items
                const arrays = [];
                const seen = new Set();
                const queue = [candidate];
                while (queue.length) {
                    const cur = queue.shift();
                    if (!cur || typeof cur !== 'object' || seen.has(cur)) continue;
                    seen.add(cur);
                    for (const [k, v] of Object.entries(cur)) {
                        if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object') arrays.push({ key: k, arr: v });
                        else if (v && typeof v === 'object') queue.push(v);
                    }
                }

                // Score arrays by how many item-like fields they contain
                const scoreArray = (arr) => {
                    let score = 0;
                    const sample = arr[0] || {};
                    const fields = Object.keys(sample).map(s => s.toLowerCase());
                    if (fields.includes('amount') || fields.includes('totalamount') || fields.includes('fare') || fields.includes('price')) score += 3;
                    if (fields.includes('date') || fields.includes('ondate') || fields.includes('traveldate')) score += 2;
                    if (fields.includes('type') || fields.includes('category') || fields.includes('description') || fields.includes('details')) score += 1;
                    return score;
                };

                arrays.sort((a, b) => scoreArray(b.arr) - scoreArray(a.arr));
                if (arrays.length > 0 && scoreArray(arrays[0].arr) > 0) return arrays[0].arr;

                return [];
            };

            let items = extractItemsFromRequest(fullReq);

            // If nothing found, try some common top-level fallbacks
            if ((!Array.isArray(items) || items.length === 0)) {
                // direct keys
                items = fullReq.items || fullReq.extractedItems || fullReq.tickets || fullReq.requestItems || fullReq.travelItems || [];
            }

            // If still empty, synthesize a single item from top-level amount fields
            if (!Array.isArray(items) || items.length === 0) {
                const possibleAmount = Number(fullReq.totalAmount || fullReq.amount || fullReq.fare || fullReq.price || fullReq.approvedAmount || 0);
                if (possibleAmount > 0) {
                    items = [{
                        id: fullReq.id || req.id,
                        amount: possibleAmount,
                        totalAmount: possibleAmount,
                        description: fullReq.purpose || fullReq.tripPurpose || fullReq.title || fullReq.description || '',
                        date: fullReq.date || fullReq.startDate || fullReq.onDate || ''
                    }];
                }
            }

            if (!Array.isArray(items) || items.length === 0) {
                console.debug('Auto-import: request payload', req, fullReq);
                setSnackbar({ open: true, message: 'No items found to import from request', severity: 'warning' });
                return;
            }

            const updated = dailyExpenses && dailyExpenses.length ? [...dailyExpenses] : (dates.map(d => ({ date: d.toISOString(), expenses: {} })));

            for (const it of items) {
                const label = it.type || it.category || it.name || it.label || it.title || it.description || '';
                let key = isKnownCategoryKey(it.type) ? it.type : (findKeyByLabel(label) || null);
                if (!key && it.category) key = findKeyByLabel(it.category);
                if (!key) key = 'other';

                const amount = Number(it.totalAmount || it.amount || it.price || it.fare || 0) || 0;
                const dateStr = toInputDateString(it.date || it.onDate || fullReq.date || fullReq.startDate || (dates[0] ? dates[0].toISOString() : ''));

                let targetIndex = 0;
                if (dateStr) {
                    const idx = dates.findIndex(d => toInputDateString(d) === dateStr);
                    if (idx >= 0) targetIndex = idx;
                }

                const existing = Array.isArray(updated[targetIndex].expenses[key]) ? [...updated[targetIndex].expenses[key]] : [];
                const newEntry = {
                    amount,
                    details: it.details || it.description || it.purpose || '',
                    _isMatrix: true,
                    id: it.id || `imp-${type}-${req.id}-${Date.now()}`,
                    date: dateStr,
                    from: it.from || it.source || '',
                    to: it.to || it.destination || '',
                    location: it.location || '',
                    importedFromId: req.id,
                    importedFromType: type,
                };

                // Avoid adding duplicates if same importedFromId already exists in this category/date
                const duplicate = existing.some(e => String(e.importedFromId) === String(newEntry.importedFromId) && (e.id === newEntry.id || String(e.id).includes(String(req.id))));
                if (!duplicate) existing.push(newEntry);

                updated[targetIndex].expenses = { ...(updated[targetIndex].expenses || {}), [key]: existing };
            }

            setDailyExpenses(updated);
            setSnackbar({ open: true, message: 'Imported items added to matrix', severity: 'success' });
            setAutoImportRequested(true);
        } catch (error) {
            console.error('Auto import error:', error);
            setSnackbar({ open: true, message: 'Failed to import items', severity: 'error' });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const autoReq = location?.state?.autoImportRequest;
        if (!autoReq || autoImportRequested) return;

        // Try to find the request in the already-fetched matchingRequests
        let found = null;
        if (autoReq.type === 'TravelRequest') found = matchingRequests.travel?.find(r => String(r.id) === String(autoReq.id));
        else if (autoReq.type === 'AccommodationRequest') found = matchingRequests.accommodation?.find(r => String(r.id) === String(autoReq.id));
        else if (autoReq.type === 'AdvanceRequest') found = matchingRequests.advance?.find(r => String(r.id) === String(autoReq.id));

        if (found) {
            autoImportRequestToMatrix(found, autoReq.type);
        } else {
            // Fallback: attempt to fetch by id via the specific API
            autoImportRequestToMatrix({ id: autoReq.id }, autoReq.type);
        }
    }, [matchingRequests, location, autoImportRequested]);
    useEffect(() => {
        if (error && errorRef.current) {
            errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [error]);

    const toInputDateString = (value) => {
        const parsed = parseDateValue(value);
        return parsed && isValid(parsed) ? format(parsed, 'yyyy-MM-dd') : '';
    };
    const [deleteReason, setDeleteReason] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const isDraftStatus = status?.toLowerCase() === 'draft';
    const canDeleteBills = ['draft', 'returned'].includes(status?.toLowerCase());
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
            section: 'Food', items: [
                { key: 'breakfast', label: 'Breakfast', hasDetails: false },
                { key: 'dinner', label: 'Dinner', hasDetails: false },
                { key: 'juice', label: 'Juice', hasDetails: false },
                { key: 'lunch', label: 'Lunch', hasDetails: false },
                { key: 'snacks', label: 'Snacks', hasDetails: false },
                { key: 'teaCoffee', label: 'Tea/Coffee', hasDetails: false },
                { key: 'waterBottle', label: 'Water Bottle', hasDetails: false }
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

    // Load existing expense data
    useEffect(() => {
        if (params.id) {
            fetchExpense(params.id);
        }
    }, [params.id]);

    const findKeyByLabel = (label) => {
        if (!label) return undefined;
        const normalized = label.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '');

        // 1. Direct item match
        for (const section of expenseCategories) {
            const item = section.items.find(i =>
                i.label.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '') === normalized ||
                i.key.toLowerCase() === normalized
            );
            if (item) return item.key;
        }

        // 2. Section match fallback (pick first item in section)
        for (const section of expenseCategories) {
            if (section.section.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '') === normalized) {
                return section.items[0].key;
            }
        }

        // 3. Common aliases
        if (normalized.includes('hotel') || normalized.includes('lodging') || normalized.includes('stay')) return 'hotelRoomRent';
        if (normalized.includes('food') || normalized.includes('meal') || normalized.includes('restaura') ||
            normalized.includes('breakfast') || normalized.includes('lunch') || normalized.includes('dinner') ||
            normalized.includes('snack') || normalized.includes('juice') || normalized.includes('water')) return 'food';
        if (normalized.includes('transport') || normalized.includes('travel')) return 'other';

        return undefined;
    };

    const findCategoryItem = (lookup) => {
        if (!lookup) return null;
        const normalizedLookup = String(lookup).toLowerCase();
        for (const section of expenseCategories) {
            const item = section.items.find(i => i.key.toLowerCase() === normalizedLookup || i.label.toLowerCase() === normalizedLookup);
            if (item) return item;
        }
        return null;
    };

    const isKnownCategoryKey = (key) => {
        if (!key) return false;
        return expenseCategories.some(section => section.items.some(item => item.key === key));
    };

    const fetchExpense = async (id) => {
        try {
            setInitialLoading(true);
            const response = await expensesAPI.getExpenseById(id);
            const expense = response.data.expense;

            if (!expense) {
                setError('Expense not found');
                return;
            }

            const daily = expense.dailyExpenses || [];

            setTitle(expense.title || '');
            const cityLocation = `${expense.from} -> ${expense.to}`
            setCity(cityLocation);

            const sDate = expense.startDate ? toInputDateString(expense.startDate) : '';
            const eDate = expense.endDate ? toInputDateString(expense.endDate) : '';

            // Defensive date parsing
            if (sDate) setStartDate(sDate);
            if (eDate) setEndDate(eDate);

            const origSDate = expense.originalStartDate ? toInputDateString(expense.originalStartDate) : sDate;
            const origEDate = expense.originalEndDate ? toInputDateString(expense.originalEndDate) : eDate;
            const origPurpose = expense.originalTripPurpose || expense.title || '';

            setOriginalStartDate(origSDate);
            setOriginalEndDate(origEDate);
            setOriginalTripPurpose(origPurpose);
            setExtensionReason(expense.extensionReason || '');

            setAdvancePaid(expense.advancePaid || 0);
            setNotes(expense.notes || '');
            setStatus(expense.status || 'draft');

            if (daily && daily.length > 0) {
                // Pre-fix: Consolidate entries with the same date to prevent duplicate columns
                const dailyGroups = new Map();

                daily.forEach(entry => {
                    const parsed = parseDateValue(entry.date);
                    // Standardize key as YYYY-MM-DD to avoid timezone/string comparison issues
                    const dateKey = parsed && isValid(parsed)
                        ? format(parsed, 'yyyy-MM-dd')
                        : (parseDateValue(expense.startDate) ? format(parseDateValue(expense.startDate), 'yyyy-MM-dd') : 'Invalid');

                    if (!dailyGroups.has(dateKey)) {
                        dailyGroups.set(dateKey, {
                            ...entry,
                            extractedItems: [...(entry.extractedItems || [])],
                            billAttachments: [...(entry.billAttachments || [])],
                            expenses: { ...(entry.expenses || {}) }
                        });
                    } else {
                        const existing = dailyGroups.get(dateKey);
                        existing.extractedItems = [...existing.extractedItems, ...(entry.extractedItems || [])];
                        existing.billAttachments = [...existing.billAttachments, ...(entry.billAttachments || [])];
                        existing.expenses = { ...existing.expenses, ...(entry.expenses || {}) };
                    }
                });

                // Convert back to array and sort by date
                const consolidatedDaily = Array.from(dailyGroups.values()).sort((a, b) => {
                    const da = parseDateValue(a.date);
                    const db = parseDateValue(b.date);
                    if (!da || isNaN(da)) return 1;
                    if (!db || isNaN(db)) return -1;
                    return da - db;
                });

                console.log('Consolidated daily expenses:', consolidatedDaily);

                const normalizedDaily = consolidatedDaily.map(day => {
                    const normalizedExpenses = {};

                    // First, process extractedItems if they exist
                    if (day.extractedItems && Array.isArray(day.extractedItems)) {
                        day.extractedItems.forEach(item => {
                            const type = item.type;
                            const category = item.category;

                            // 1. Try to find key by specific type first (e.g., 'Breakfast', 'Cab')
                            let key = isKnownCategoryKey(type) ? type : (findKeyByLabel(type) || null);

                            // 2. If no type match, try the category (e.g., 'Transportation')
                            if (!key) {
                                key = isKnownCategoryKey(category) ? category : (findKeyByLabel(category) || null);
                            }

                            // 3. Special handling for Food/Meals grouping
                            const isMeal = (type?.toLowerCase().includes('food') ||
                                type?.toLowerCase().includes('meal') ||
                                category?.toLowerCase().includes('food') ||
                                category?.toLowerCase().includes('meal'));

                            if (!key && isMeal) {
                                key = 'food';
                            }

                            // 4. Final fallback
                            if (!key) key = 'other';

                            const amount = Number(item.totalAmount || item.amount || 0);

                            // If it's a food item, add the specific type to details if it's not already 'Food'
                            let itemDetails = item.details || '';
                            if (key === 'food' && type && type.toLowerCase() !== 'food' && !itemDetails.toLowerCase().includes(type.toLowerCase())) {
                                itemDetails = itemDetails ? `${type}: ${itemDetails}` : type;
                            }

                            // We now treat all items as entries in an array to preserve their original IDs
                            normalizedExpenses[key] = [
                                ...(Array.isArray(normalizedExpenses[key]) ? normalizedExpenses[key] : []),
                                {
                                    amount,
                                    details: itemDetails || item.description || item.details || '',
                                    _isMatrix: true,
                                    id: item.id || `ext-${Date.now()}-${Math.random()}`,
                                    imagePath: item.imagePath || item.image_path,
                                    date: toInputDateString(item.date || day.date),
                                    from: item.from || item.From || item.Source || item.source || '',
                                    to: item.to || item.To || item.Destination || item.destination || '',
                                    checkIn: item['Check In'] || item['Check-in'] || item['Check In Date'] || item.checkIn || item.check_in || item.checkin || item.CheckIn || '',
                                    checkOut: item['Check Out'] || item['Check-out'] || item['Check Out Date'] || item.checkOut || item.check_out || item.checkout || item.CheckOut || '',
                                    location: item.Location || item['Hotel Location'] || item.location || item.hotelLocation || item.hotel_location || ''
                                }
                            ];
                        });
                    }

                    // Then, process expenses object ONLY for missing categories or if extractedItems are not available
                    if (day.expenses && (!day.extractedItems || day.extractedItems.length === 0)) {
                        Object.entries(day.expenses).forEach(([rawKey, val]) => {
                            const key = isKnownCategoryKey(rawKey) ? rawKey : findKeyByLabel(rawKey);
                            const itemConfig = findCategoryItem(key);

                            if (val === null || val === undefined || val === '') return;

                            // Handle object values (e.g., lodging with checkIn/checkOut/location)
                            if (typeof val === 'object' && !Array.isArray(val)) {
                                const amount = Number(val.amount || 0);
                                normalizedExpenses[key] = [
                                    ...(Array.isArray(normalizedExpenses[key]) ? normalizedExpenses[key] : []),
                                    {
                                        amount,
                                        details: val.details || val.description || '',
                                        _isMatrix: true,
                                        date: toInputDateString(val.date || day.date),
                                        checkIn: val.checkIn || val.check_in || val.checkin || '',
                                        checkOut: val.checkOut || val.check_out || val.checkout || '',
                                        location: val.location || val.hotelLocation || '',
                                        from: val.from || val.From || '',
                                        to: val.to || val.To || ''
                                    }
                                ];
                                return;
                            }

                            if (itemConfig?.hasDetails) {
                                normalizedExpenses[key] = [
                                    ...(Array.isArray(normalizedExpenses[key]) ? normalizedExpenses[key] : []),
                                    {
                                        amount: Number(val),
                                        details: '',
                                        _isMatrix: true,
                                    }
                                ];
                            } else {
                                normalizedExpenses[key] = (typeof normalizedExpenses[key] === 'number' ? normalizedExpenses[key] : 0) + Number(val);
                            }
                        });
                    }

                    return {
                        ...day,
                        expenses: normalizedExpenses
                    };
                });

                // Fix: Ensure dates and dailyExpenses stay strictly in sync
                const datesArray = normalizedDaily.map((day) => {
                    const parsed = parseDateValue(day.date);
                    // Fallback to startDate or today if the specific day date is invalid
                    return parsed && !isNaN(parsed) ? parsed : (parseDateValue(expense.startDate) || new Date());
                });

                setDailyExpenses(normalizedDaily);
                setDates(datesArray);
                setTotalClaim(expense.totalClaim || 0);
                const anyBillsExisted = normalizedDaily.some(day => Array.isArray(day.billAttachments) && day.billAttachments.length > 0);
                setHadBillsInitially(anyBillsExisted);
                // Fetch matching requests so the auto-import banner can use them
                try {
                    fetchMatchingRequests(expense);
                } catch (e) {
                    console.debug('Matching requests fetch skipped', e);
                }
            } else {
                const fallbackStart = parseDateValue(expense.startDate);
                const fallbackEnd = parseDateValue(expense.endDate);
                if (fallbackStart && fallbackEnd && fallbackEnd >= fallbackStart) {
                    setDates(eachDayOfInterval({ start: fallbackStart, end: fallbackEnd }));
                } else {
                    setDates([]);
                }
            }

        } catch (error) {
            console.error('Error fetching expense:', error);
            setError(error.response?.data?.message || 'Failed to load expense data');
        } finally {
            setInitialLoading(false);
        }
    };

    const activeExpenseCategories = React.useMemo(() => {
        if (!dailyExpenses || dailyExpenses.length === 0) return expenseCategories;

        const hasCategoryData = (day, item) => {
            const catData = day.expenses[item.key];

            if (Array.isArray(catData)) {
                return catData.some(entry => (
                    (parseFloat(entry.amount) || 0) > 0 ||
                    (entry.details && entry.details.toString().trim().length > 0) ||
                    entry._isMatrix
                ));
            }

            if (typeof catData === 'number') {
                return catData > 0;
            }

            if (typeof catData === 'string') {
                return catData.trim().length > 0;
            }

            if (item.hasDetails) {
                const detailValue = day.expenses[`${item.key}Details`];
                return typeof detailValue === 'string' && detailValue.trim().length > 0;
            }

            return false;
        };

        return expenseCategories.map(section => ({
            ...section,
            items: section.items.filter(item => {
                return dailyExpenses.some(day => hasCategoryData(day, item));
            })
        })).filter(section => section.items.length > 0);
    }, [dailyExpenses, expenseCategories]);

    useEffect(() => {
        // Don't run this effect if we have daily expenses from backend (to avoid overwriting)
        if (dailyExpenses.length > 0) {
            return;
        }

        if (startDate && endDate && !initialLoading) {
            try {
                const start = parseDateValue(startDate);
                const end = parseDateValue(endDate);

                if (start && end && end >= start) {
                    const datesArray = eachDayOfInterval({ start, end });

                    // Only update if the dates have actually changed in count
                    // avoids overwriting freshly fetched data on first render after load
                    setDates(prevDates => {
                        const isSameRange = prevDates.length === datesArray.length &&
                            prevDates.length > 0 &&
                            prevDates[0].toDateString() === datesArray[0].toDateString() &&
                            prevDates[prevDates.length - 1].toDateString() === datesArray[datesArray.length - 1].toDateString();

                        if (isSameRange) return prevDates;
                        return datesArray;
                    });

                    setDailyExpenses(prev => {
                        const newExpenses = datesArray.map(date => {
                            const dateStr = date.toDateString();
                            const existingDay = prev.find(
                                day => new Date(day.date).toDateString() === dateStr
                            );
                            return existingDay || {
                                date: date.toISOString(),
                                expenses: {},
                                dailyTotal: 0,
                            };
                        });

                        // Only set if different to avoid infinite loops or unnecessary resets
                        if (JSON.stringify(newExpenses) === JSON.stringify(prev)) return prev;
                        return newExpenses;
                    });

                    setError('');
                } else {
                    setError('End date must be after start date');
                }
            } catch (err) {
                console.error('Date range error:', err);
                setError('Invalid date range');
            }
        }
    }, [startDate, endDate, initialLoading, dailyExpenses.length]);

    const handleExpenseChange = (dateIndex, category, value, entryIndex = 0) => {
        const numValue = parseFloat(value) || 0;

        setDailyExpenses(prev => {
            const updated = [...prev];
            const currentExpenses = updated[dateIndex].expenses[category];

            // If it's an array (multiple entries), update the specific entry
            if (Array.isArray(currentExpenses)) {
                const updatedEntries = [...currentExpenses];
                updatedEntries[entryIndex] = {
                    ...updatedEntries[entryIndex],
                    amount: numValue
                };
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [category]: updatedEntries,
                    },
                };
            } else {
                // Single entry (backward compatibility for non-array categories)
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [category]: numValue,
                    },
                };
            }
            return updated;
        });
    };

    const deleteExpenseEntry = (dateIndex, category, entryIndex = 0) => {
        setDailyExpenses(prev => {
            const updated = [...prev];
            const day = { ...updated[dateIndex] };
            const currentExpenses = day.expenses?.[category];

            if (Array.isArray(currentExpenses)) {
                const isLastOfCategory = currentExpenses.length <= 1;

                // Drop the bill tied to this category if this was its only remaining entry,
                // otherwise a future save would re-attach the "deleted" bill to whatever is left.
                if (isLastOfCategory && day.billAttachments?.length) {
                    day.billAttachments = day.billAttachments.filter(att => {
                        const attCategory = att.category || att.itemKey || att.key;
                        return attCategory !== category;
                    });
                }

                day.expenses = {
                    ...day.expenses,
                    [category]: isLastOfCategory
                        ? []
                        : currentExpenses.filter((_, idx) => idx !== entryIndex),
                };
            } else {
                day.expenses = { ...day.expenses, [category]: 0 };
            }

            updated[dateIndex] = day;
            return updated;
        });
    };

    const requestDeleteExpenseEntry = (dateIndex, category, entryIndex = 0) => {
        const item = findExpenseItemByKey(category);
        setDeleteEntryConfirm({
            show: true,
            dateIndex,
            category,
            entryIndex,
            label: item ? item.label : category,
        });
    };

    const confirmDeleteExpenseEntry = () => {
        const { dateIndex, category, entryIndex } = deleteEntryConfirm;
        if (dateIndex === null || !category) return;
        deleteExpenseEntry(dateIndex, category, entryIndex);
        setDeleteEntryConfirm({ show: false, dateIndex: null, category: null, entryIndex: 0, label: '' });
    };

    const getDescriptionKey = (dateIndex, category) => `${dateIndex}-${category}`;

    const toggleDescriptionCell = (dateIndex, category) => {
        const key = getDescriptionKey(dateIndex, category);
        setOpenDescriptionCells(prev => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const handleDetailsChange = (dateIndex, category, value, entryIndex = 0) => {
        setDailyExpenses(prev => {
            const updated = [...prev];
            const currentExpenses = updated[dateIndex].expenses[category];

            // If it's an array (multiple entries), update the specific entry
            if (Array.isArray(currentExpenses)) {
                const updatedEntries = [...currentExpenses];
                updatedEntries[entryIndex] = {
                    ...updatedEntries[entryIndex],
                    details: value
                };
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [category]: updatedEntries,
                    },
                };
            } else {
                // Single entry (backward compatibility)
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [`${category}Details`]: value,
                    },
                };
            }
            return updated;
        });
    };

    const getCategoryRules = (itemKey) => {
        let sectionName = '';
        for (const section of expenseCategories) {
            if (section.items.some((i) => i.key === itemKey)) {
                sectionName = section.section;
                break;
            }
        }

        const isLodging = sectionName === 'Lodging' || itemKey === 'hotelRoomRent';
        const isTransport = sectionName === 'Transportation' || sectionName === 'Local Travel';
        const isOther = sectionName === 'Other';

        return {
            isLodging,
            isTransport,
            isOther,
        };
    };

    const updateArrayEntryField = (dateIndex, category, entryIndex, field, value) => {
        setDailyExpenses((prev) => {
            const updated = [...prev];
            const arr = [...(updated[dateIndex]?.expenses?.[category] || [])];
            arr[entryIndex] = { ...(arr[entryIndex] || { amount: 0, details: '' }), [field]: value };
            updated[dateIndex] = {
                ...updated[dateIndex],
                expenses: {
                    ...updated[dateIndex].expenses,
                    [category]: arr,
                },
            };
            return updated;
        });
    };

    const updateSingleEntryField = (dateIndex, category, field, value) => {
        setDailyExpenses((prev) => {
            const upd = [...prev];
            const expenses = { ...upd[dateIndex].expenses };
            const catData = expenses[category];

            if (Array.isArray(catData)) {
                const arr = [...catData];
                arr[0] = { ...(arr[0] || { amount: 0, details: '' }), [field]: value };
                expenses[category] = arr;
            } else if (typeof catData === 'object' && catData !== null) {
                expenses[category] = { ...catData, [field]: value };
            } else {
                expenses[category] = { amount: Number(catData) || 0, [field]: value };
            }

            upd[dateIndex] = { ...upd[dateIndex], expenses };
            return upd;
        });
    };

    const validateEntries = (days) => {
        for (let dayIndex = 0; dayIndex < days.length; dayIndex += 1) {
            const day = days[dayIndex];
            const expenses = day?.expenses || {};
            const dateLabel = dates[dayIndex] ? format(dates[dayIndex], 'dd MMM yyyy') : `Day ${dayIndex + 1}`;

            for (const [key, value] of Object.entries(expenses)) {
                if (key.endsWith('Details')) continue;
                const rules = getCategoryRules(key);

                if (Array.isArray(value)) {
                    for (let entryIndex = 0; entryIndex < value.length; entryIndex += 1) {
                        const entry = value[entryIndex] || {};
                        const amount = Number(entry.amount) || 0;
                        const hasAnyData = amount > 0 ||
                            String(entry.details || '').trim() ||
                            String(entry.from || '').trim() ||
                            String(entry.to || '').trim() ||
                            String(entry.date || '').trim() ||
                            String(entry.checkIn || '').trim() ||
                            String(entry.checkOut || '').trim() ||
                            String(entry.location || '').trim();

                        if (!hasAnyData) continue;

                        if (!(amount > 0)) {
                            return `Total amount is required for ${key} on ${dateLabel}.`;
                        }
                        const fallbackDetails = String(expenses[`${key}Details`] || '').trim();
                        if (!String(entry.details || '').trim() && !fallbackDetails) {
                            return `Description is required for ${key} on ${dateLabel}.`;
                        }

                        if (rules.isLodging) {
                            if (!String(entry.checkIn || '').trim()) return `Check-in date is required for Lodging on ${dateLabel}.`;
                            if (!String(entry.checkOut || '').trim()) return `Check-out date is required for Lodging on ${dateLabel}.`;
                            if (!String(entry.location || '').trim()) return `Location is required for Lodging on ${dateLabel}.`;
                        }

                        if (rules.isTransport) {
                            if (!String(entry.from || '').trim()) return `From is required for Transportation/Local Travel on ${dateLabel}.`;
                            if (!String(entry.to || '').trim()) return `To is required for Transportation/Local Travel on ${dateLabel}.`;
                            if (!String(entry.date || '').trim()) return `Date is required for Transportation/Local Travel on ${dateLabel}.`;
                        }

                        if (rules.isOther) {
                            if (!String(entry.location || '').trim()) return `Location is required for Other category on ${dateLabel}.`;
                        }
                    }
                } else {
                    const detailsValue = String(expenses[`${key}Details`] || '').trim();
                    const entryObj = (typeof value === 'object' && value !== null) ? value : {};
                    const amount = typeof value === 'number' ? value : Number(entryObj.amount) || 0;
                    const hasAnyData = amount > 0 || detailsValue ||
                        String(entryObj.from || '').trim() ||
                        String(entryObj.to || '').trim() ||
                        String(entryObj.date || '').trim() ||
                        String(entryObj.checkIn || '').trim() ||
                        String(entryObj.checkOut || '').trim() ||
                        String(entryObj.location || '').trim();

                    if (!hasAnyData) continue;

                    if (!(amount > 0)) return `Total amount is required for ${key} on ${dateLabel}.`;
                    if (!detailsValue) return `Description is required for ${key} on ${dateLabel}.`;

                    if (rules.isLodging) {
                        if (!String(entryObj.checkIn || '').trim()) return `Check-in date is required for Lodging on ${dateLabel}.`;
                        if (!String(entryObj.checkOut || '').trim()) return `Check-out date is required for Lodging on ${dateLabel}.`;
                        if (!String(entryObj.location || '').trim()) return `Location is required for Lodging on ${dateLabel}.`;
                    }

                    if (rules.isTransport) {
                        if (!String(entryObj.from || '').trim()) return `From is required for Transportation/Local Travel on ${dateLabel}.`;
                        if (!String(entryObj.to || '').trim()) return `To is required for Transportation/Local Travel on ${dateLabel}.`;
                        if (!String(entryObj.date || '').trim()) return `Date is required for Transportation/Local Travel on ${dateLabel}.`;
                    }

                    if (rules.isOther) {
                        if (!String(entryObj.location || '').trim()) return `Location is required for Other category on ${dateLabel}.`;
                    }
                }
            }

            for (const row of customRows) {
                const entry = row.entries?.[dayIndex];
                if (!entry) continue;
                const amount = Number(entry.amount) || 0;
                const details = String(entry.details || '').trim();
                const rowRules = getCategoryRules(row.key);
                const hasAnyData = amount > 0 || details ||
                    String(entry.from || '').trim() ||
                    String(entry.to || '').trim() ||
                    String(entry.date || '').trim() ||
                    String(entry.checkIn || '').trim() ||
                    String(entry.checkOut || '').trim() ||
                    String(entry.location || '').trim();

                if (hasAnyData) {
                    if (!(amount > 0)) return `Total amount is required for custom category on ${dateLabel}.`;
                    if (!details) return `Description is required for custom category on ${dateLabel}.`;

                    if (rowRules.isLodging) {
                        if (!String(entry.checkIn || '').trim()) return `Check-in date is required for Lodging on ${dateLabel}.`;
                        if (!String(entry.checkOut || '').trim()) return `Check-out date is required for Lodging on ${dateLabel}.`;
                        if (!String(entry.location || '').trim()) return `Location is required for Lodging on ${dateLabel}.`;
                    }

                    if (rowRules.isTransport) {
                        if (!String(entry.from || '').trim()) return `From is required for Transportation/Local Travel on ${dateLabel}.`;
                        if (!String(entry.to || '').trim()) return `To is required for Transportation/Local Travel on ${dateLabel}.`;
                        if (!String(entry.date || '').trim()) return `Date is required for Transportation/Local Travel on ${dateLabel}.`;
                    }

                    if (rowRules.isOther) {
                        if (!String(entry.location || '').trim()) return `Location is required for Other category on ${dateLabel}.`;
                    }
                }
            }
        }

        return null;
    };

    const addCustomRow = () => {
        setCustomRows(prev => [
            ...prev,
            {
                id: `custom-${Date.now()}`,
                key: '',
                label: '',
                entries: dates.map(() => ({
                    amount: '',
                    details: '',
                    from: '',
                    to: '',
                    date: '',
                    checkIn: '',
                    checkOut: '',
                    location: '',
                    isDescriptionOpen: false,
                })),
            }
        ]);
    };

    const updateCustomRow = (rowId, dateIndex, field, value) => {
        setCustomRows(prev => prev.map(row => {
            if (row.id !== rowId) return row;
            const entries = [...row.entries];
            entries[dateIndex] = {
                ...entries[dateIndex],
                [field]: value,
            };
            return { ...row, entries };
        }));
    };

    const findExpenseItemByKey = (key) => {
        return expenseCategories.flatMap(section => section.items).find(item => item.key === key) || null;
    };

    const updateCustomRowLabel = (rowId, key) => {
        const item = findExpenseItemByKey(key);
        setCustomRows(prev => prev.map(row => row.id === rowId ? { ...row, key, label: item ? item.label : '' } : row));
    };

    const deleteCustomRow = (rowId) => {
        setCustomRows(prev => prev.filter(row => row.id !== rowId));
    };

    const toggleCustomRowDescription = (rowId, dateIndex) => {
        setCustomRows(prev => prev.map(row => {
            if (row.id !== rowId) return row;
            const entries = [...row.entries];
            entries[dateIndex] = {
                ...entries[dateIndex],
                isDescriptionOpen: !entries[dateIndex].isDescriptionOpen,
            };
            return { ...row, entries };
        }));
    };

    useEffect(() => {
        setCustomRows(prev => prev.map(row => ({
            ...row,
            entries: dates.map((_, idx) => row.entries[idx] || {
                amount: '',
                details: '',
                from: '',
                to: '',
                date: '',
                checkIn: '',
                checkOut: '',
                location: '',
                isDescriptionOpen: false,
            }),
        })));
    }, [dates.length]);

    const addEntry = (dateIndex, category) => {
        setDailyExpenses(prev => {
            const updated = [...prev];
            const currentExpenses = updated[dateIndex].expenses[category];

            if (Array.isArray(currentExpenses)) {
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [category]: [...currentExpenses, { amount: 0, details: '' }],
                    },
                };
            } else {
                // Initialize as array with first entry
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [category]: [{ amount: 0, details: '' }],
                    },
                };
            }
            return updated;
        });
    };

    const removeEntry = (dateIndex, category, entryIndex) => {
        setDailyExpenses(prev => {
            const updated = [...prev];
            const currentExpenses = updated[dateIndex].expenses[category];

            if (Array.isArray(currentExpenses) && currentExpenses.length > 1) {
                const updatedEntries = currentExpenses.filter((_, idx) => idx !== entryIndex);
                updated[dateIndex] = {
                    ...updated[dateIndex],
                    expenses: {
                        ...updated[dateIndex].expenses,
                        [category]: updatedEntries,
                    },
                };
            }
            return updated;
        });
    };

    const handleFileUpload = (dateIndex, files, category = null, customRowId = null) => {
        if (!files || !dates[dateIndex]) return;

        const dateStr = dates[dateIndex].toDateString();
        const newFiles = Array.from(files).map(file => ({
            uploadId: `${Date.now()}-${Math.floor(Math.random() * 1e9)}-${file.name}`,
            file,
            category,
            customRowId,
            name: file.name,
            type: file.type,
            uploadedAt: new Date().toISOString(),
        }));
        setUploadedFiles(prev => {
            const updated = new Map(prev);
            const existingFiles = updated.get(dateStr) || [];
            updated.set(dateStr, [...existingFiles, ...newFiles]);
            return updated;
        });
    };

    const removeFile = (dateIndex, fileId, fileIndex) => {
        if (!dates[dateIndex]) return;
        const dateStr = dates[dateIndex].toDateString();
        setUploadedFiles(prev => {
            const updated = new Map(prev);
            const files = updated.get(dateStr) || [];
            const nextFiles = files.filter((file, idx) => {
                if (fileId) return file.uploadId !== fileId;
                return idx !== fileIndex;
            });
            if (nextFiles.length === 0) {
                updated.delete(dateStr);
            } else {
                updated.set(dateStr, nextFiles);
            }
            return updated;
        });
    };

    const requestRemoveExistingBillAttachment = (dateIndex, attachmentIndex, fileName, category) => {
        setDeleteBillConfirm({ show: true, dateIndex, attachmentIndex, fileName: fileName || 'this bill', category: category || 'General' });
    };

    const confirmRemoveExistingBillAttachment = () => {
        const { dateIndex, attachmentIndex } = deleteBillConfirm;
        if (dateIndex === null || attachmentIndex === null) return;

        setDailyExpenses(prev => {
            const updated = [...prev];
            const day = updated[dateIndex];
            if (!day) return prev;
            const existing = Array.isArray(day.billAttachments) ? day.billAttachments : [];
            updated[dateIndex] = {
                ...day,
                billAttachments: existing.filter((_, idx) => idx !== attachmentIndex),
            };
            return updated;
        });

        setSnackbar({ open: true, message: 'Bill removed. Click Update Draft to save.', severity: 'info' });
        setDeleteBillConfirm({ show: false, dateIndex: null, attachmentIndex: null, fileName: '', category: '' });
    };

    const getTotalBillCount = () => {
        const existingCount = dailyExpenses.reduce(
            (sum, day) => sum + (Array.isArray(day.billAttachments) ? day.billAttachments.length : 0),
            0
        );
        let newCount = 0;
        uploadedFiles.forEach(files => { newCount += files.length; });
        return existingCount + newCount;
    };

    const checkIfHasBill = (dIdx, categoryKey, entryIdx = 0, customRowId = null) => {
        if (!dates[dIdx]) return false;
        const dateStr = dates[dIdx].toDateString();

        // 1. Check newly uploaded files in memory
        const dayUploads = uploadedFiles.get(dateStr) || [];
        const hasUploaded = dayUploads.some(f => {
            if (customRowId) return f.customRowId === customRowId;
            if (categoryKey) return f.category === categoryKey;
            return false;
        });
        if (hasUploaded) return true;

        // 2. Check dailyExpenses for existing bill/imagePath in expense object
        const dayData = dailyExpenses[dIdx];
        if (!dayData) return false;

        if (customRowId) {
            const row = customRows.find(r => r.id === customRowId);
            const entry = row?.entries?.[dIdx];
            if (entry && (entry.imagePath || entry.image_path || entry.billPath || entry.url || entry.file)) return true;
        }

        if (categoryKey && dayData.expenses) {
            const catData = dayData.expenses[categoryKey];
            if (Array.isArray(catData)) {
                const entry = catData[entryIdx];
                if (entry && (entry.imagePath || entry.image_path || entry.billPath || entry.bill_path || entry.url || entry.image || entry.bill || entry.billAttachment)) {
                    return true;
                }
            } else if (typeof catData === 'object' && catData !== null) {
                if (catData.imagePath || catData.image_path || catData.billPath || catData.bill_path || catData.url || catData.image || catData.bill || catData.billAttachment) {
                    return true;
                }
            }
        }

        // 3. Check dailyExpenses extractedItems
        if (categoryKey && Array.isArray(dayData.extractedItems)) {
            const matchingExtracted = dayData.extractedItems.filter(item => {
                const key = isKnownCategoryKey(item.type) ? item.type : (findKeyByLabel(item.type) || null);
                return key === categoryKey;
            });
            if (matchingExtracted[entryIdx] && (matchingExtracted[entryIdx].imagePath || matchingExtracted[entryIdx].image_path || matchingExtracted[entryIdx].url)) {
                return true;
            }
        }

        // 4. Check billAttachments array on dayData
        if (categoryKey && Array.isArray(dayData.billAttachments)) {
            const hasAttachment = dayData.billAttachments.some(att => {
                const cat = att.category || att.itemKey || att.key;
                return cat === categoryKey;
            });
            if (hasAttachment) return true;
        }

        return false;
    };


    const calculateDailyTotal = (expenses, dateIndex = null) => {
        const baseTotal = Object.entries(expenses).reduce((sum, [key, val]) => {
            // Skip detail fields (they end with 'Details')
            if (key.endsWith('Details')) return sum;

            // Handle array of entries (multiple entries per category)
            if (Array.isArray(val)) {
                const arraySum = val.reduce((entrySum, entry) => {
                    return entrySum + (entry.amount || 0);
                }, 0);
                return sum + arraySum;
            }

            // Only sum numeric values (backward compatibility)
            const numValue = typeof val === 'number' ? val : 0;
            return sum + numValue;
        }, 0);

        if (dateIndex === null) return baseTotal;

        const customRowTotal = customRows.reduce((sum, row) => {
            const amount = parseFloat(row.entries[dateIndex]?.amount) || 0;
            return sum + amount;
        }, 0);

        return baseTotal + customRowTotal;
    };

    const calculateCategoryTotal = (category) => {
        return dailyExpenses.reduce((sum, day) => {
            const value = day.expenses[category];

            // Handle array of entries
            if (Array.isArray(value)) {
                const arraySum = value.reduce((entrySum, entry) => {
                    return entrySum + (entry.amount || 0);
                }, 0);
                return sum + arraySum;
            }

            // Handle single numeric value (backward compatibility)
            return sum + (typeof value === 'number' ? value : 0);
        }, 0);
    };

    const calculateGrandTotal = () => {
        return dailyExpenses.reduce((sum, day, idx) => {
            return sum + calculateDailyTotal(day.expenses, idx);
        }, 0);
    };

    const calculateBalance = () => {
        return calculateGrandTotal() - advancePaid;
    };

    const viewDateKey = dates[viewBillsModal.dateIndex] instanceof Date ? dates[viewBillsModal.dateIndex].toDateString() : null;

    const convertFileToBase64 = (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    };

    const handleSubmit = async (isCommit = false, skipBillCheck = false) => {
        try {
            if (!title.trim() || !city.trim() || !startDate || !endDate) {
                setError('Please fill in all required fields');
                return;
            }

            if (!isCommit && !skipBillCheck && hadBillsInitially && getTotalBillCount() === 0) {
                setNoBillsConfirm(true);
                return;
            }

            const validationError = validateEntries(dailyExpenses);
            if (validationError) {
                setError(validationError);
                return;
            }

            // Merge Add Category rows into day-wise expenses so backend can persist them.
            const mergedDailyExpenses = dailyExpenses.map((day, dayIndex) => {
                const mergedExpenses = { ...(day.expenses || {}) };

                customRows.forEach((row) => {
                    if (!row?.key) return;
                    const rowEntry = row.entries?.[dayIndex];
                    if (!rowEntry) return;

                    const amount = Number(rowEntry.amount) || 0;
                    const details = String(rowEntry.details || '').trim();
                    const hasAnyData = amount > 0 ||
                        details ||
                        String(rowEntry.from || '').trim() ||
                        String(rowEntry.to || '').trim() ||
                        String(rowEntry.date || '').trim() ||
                        String(rowEntry.checkIn || '').trim() ||
                        String(rowEntry.checkOut || '').trim() ||
                        String(rowEntry.location || '').trim();

                    if (!hasAnyData) return;

                    const customExpenseEntry = {
                        amount,
                        details,
                        from: rowEntry.from || '',
                        to: rowEntry.to || '',
                        date: rowEntry.date || '',
                        checkIn: rowEntry.checkIn || '',
                        checkOut: rowEntry.checkOut || '',
                        location: rowEntry.location || '',
                    };

                    const existing = mergedExpenses[row.key];
                    if (Array.isArray(existing)) {
                        mergedExpenses[row.key] = [...existing, customExpenseEntry];
                    } else if (typeof existing === 'number') {
                        mergedExpenses[row.key] = [
                            { amount: Number(existing) || 0, details: mergedExpenses[`${row.key}Details`] || '' },
                            customExpenseEntry,
                        ];
                        delete mergedExpenses[`${row.key}Details`];
                    } else if (existing && typeof existing === 'object') {
                        mergedExpenses[row.key] = [existing, customExpenseEntry];
                    } else {
                        mergedExpenses[row.key] = [customExpenseEntry];
                    }
                });

                return {
                    ...day,
                    expenses: mergedExpenses,
                };
            });

            setLoading(true);
            setError('');

            const updatedDailyExpenses = await Promise.all(
                mergedDailyExpenses.map(async (day) => {
                    const filesForDate = uploadedFiles.get(new Date(day.date).toDateString()) || [];
                    if (filesForDate.length === 0) return day;

                    const existingBills = day.billAttachments || [];
                    const newBills = [];

                    for (const fileEntry of filesForDate) {
                        try {
                            const fileObj = fileEntry?.file || fileEntry;
                            if (!fileObj) continue;

                            const base64 = await new Promise((resolve, reject) => {
                                const reader = new FileReader();
                                reader.onload = () => resolve(reader.result);
                                reader.onerror = reject;
                                reader.readAsDataURL(fileObj);
                            });

                            newBills.push({
                                filename: fileObj.name || fileEntry?.name,
                                url: base64,
                                category: fileEntry?.category,
                                customRowId: fileEntry?.customRowId,
                                uploadedAt: new Date().toISOString()
                            });
                        } catch (error) {
                            console.error('Error converting file:', fileEntry?.name, error);
                            setError(`Failed to process file: ${fileEntry?.name || 'Unknown file'}`);
                        }
                    }

                    return {
                        ...day,
                        billAttachments: [...existingBills, ...newBills]
                    };
                })
            );

            let nextStatus = undefined;
            if (isCommit) {
                const role = user?.role?.toUpperCase();
                const dept = user?.department;

                if (role === 'CEO') {
                    nextStatus = 'pending_payment';
                } else if (role === 'MANAGER') {
                    if (dept === 'Accounts') {
                        nextStatus = 'pending_ceo';
                    } else {
                        nextStatus = 'pending_finance';
                    }
                } else if (role === 'STAFF') {
                    nextStatus = 'pending_manager';
                } else {
                    nextStatus = 'pending_manager';
                }
            } else {
                // If not committing, move 'returned' or 'rejected' back to 'draft' status
                nextStatus = (status === 'returned' || status === 'rejected') ? 'draft' : status;
            }

            const isTripExtended = Boolean(endDate && originalEndDate && new Date(endDate) > new Date(originalEndDate));

            if (isTripExtended && !extensionReason.trim()) {
                setSnackbar({ open: true, message: 'Please provide a reason for extending the trip duration.', severity: 'warning' });
                setLoading(false);
                return;
            }

            const expenseData = {
                title,
                city,
                startDate,
                endDate,
                originalStartDate: originalStartDate || startDate,
                originalEndDate: originalEndDate || endDate,
                originalTripPurpose: originalTripPurpose || title,
                isExtended: isTripExtended,
                extensionReason: isTripExtended ? extensionReason.trim() : null,
                dailyExpenses: updatedDailyExpenses,
                advancePaid,
                notes,
            };

            if (nextStatus) {
                expenseData.status = nextStatus;
            } else {
                expenseData.status = status; // Keep current status if no transition
            }

            console.log('Updating expense with payload:', expenseData);
            await expensesAPI.updateExpense(params.id, expenseData);

            setSnackbar({
                open: true,
                message: isCommit ? 'Expense committed for approval successfully!' : 'Draft updated successfully!',
                severity: 'success'
            });

            setTimeout(() => {
                router(isCommit ? '/view_expenses' : '/draft_expenses');
            }, 1500);
        } catch (err) {
            console.error('Submission error:', err);
            setError(err.response?.data?.message || err.message || 'Failed to update expense');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteReason.trim()) {
            setSnackbar({ open: true, message: 'Please provide a reason for deletion', severity: 'warning' });
            return;
        }

        setDeleting(true);
        try {
            await expensesAPI.deleteExpense(params.id, deleteReason.trim());
            setSnackbar({ open: true, message: 'Expense deleted successfully', severity: 'success' });
            router('/view_expenses');
        } catch (error) {
            console.error('Error deleting expense:', error);
            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to delete expense', severity: 'error' });
        } finally {
            setDeleting(false);
            setDeleteModal(false);
            setDeleteReason('');
        }
    };

    const hasEntryAnyDay = (category, entryIdx) => {
        return dailyExpenses.some(day => {
            const catData = day.expenses[category];
            return Array.isArray(catData) && catData[entryIdx];
        });
    };

    if (initialLoading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="flex flex-col items-center gap-6">
                    <div className="w-16 h-16 border-4 border-brand/10 border-t-brand rounded-full animate-spin" />
                    <p className="text-sm font-black text-muted uppercase tracking-widest animate-pulse">Synchronizing Record...</p>
                </div>
            </div>
        );
    }


    return (
        <div className="min-h-screen bg-page pb-20 px-4 md:px-8 pt-8">
            {/* Header Navigation */}
            <div className="max-w-[1600px] mx-auto mb-10">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex flex-row md:flex-row md:items-center gap-6 md:gap-8">
                        <Link
                            to="/view_expenses"
                            className="w-[56px] h-[56px] bg-white rounded-2xl flex items-center justify-center border border-[#E2E8F0] text-[#64748B] hover:text-[#0085db] hover:border-[#0085db]/30 transition-all shadow-sm active:scale-95 group shrink-0"
                        >
                            <FiArrowLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
                        </Link>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 text-[11px] font-black text-[#64748B] uppercase tracking-[0.2em] mb-2 bg-[#F8FAFC] px-3 py-1 rounded-full border border-[#E2E8F0] w-fit">
                                <span>Ref: #{params.id?.substring(0, 8).toUpperCase()}</span>
                                <FiChevronRight size={12} className="mx-1 text-[#CBD5E1]" />
                                <span className="text-[#0085db]">Edit Record</span>
                            </div>
                            <h1 className="text-[28px] md:text-[36px] font-black text-card-text uppercase tracking-tight flex flex-wrap items-center gap-x-4 gap-y-2 leading-none">
                                Refine <span className="text-[#0085db]">Expense Report</span>
                            </h1>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 justify-end">
                        <button
                            onClick={() => setDeleteModal(true)}
                            className="h-[56px] px-8 bg-red-50 text-red-600 border-2 border-red-100 rounded-[18px] text-[13px] font-black flex items-center gap-3 hover:bg-red-600 hover:text-white transition-all active:scale-95 shadow-sm"
                        >
                            <FiTrash2 size={18} />
                            DELETE RECORD
                        </button>
                    </div>
                </div>
            </div>

            <div className="max-w-[1600px] mx-auto space-y-14">
                {error && (
                    <div
                        ref={errorRef}
                        className="bg-red-50 border border-red-100 p-6 rounded-[24px] flex items-center gap-4 animate-in slide-in-from-top duration-500"
                    >
                        <div className="w-10 h-10 bg-red-100 text-red-600 rounded-xl flex items-center justify-center shrink-0">
                            <FiAlertTriangle size={20} />
                        </div>
                        <p className="text-red-700 font-bold text-sm">{error}</p>
                    </div>
                )}

                {/* Trip Information Card */}
                <div className="bg-white rounded-[32px] shadow-sm border border-[#E2E8F0] overflow-hidden group/trip">
                    <div className="p-10 border-b border-[#E2E8F0] bg-[#F8FAFC]/50">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 bg-[#0085db] text-white rounded-2xl flex items-center justify-center shadow-lg shadow-[#0085db]/20 group-hover/trip:scale-110 transition-transform duration-500">
                                <FiMapPin size={28} />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-card-text tracking-tight uppercase">Trip <span className="text-[#0085db]">Information</span></h2>
                                <p className="text-[#64748B] text-[11px] font-black uppercase tracking-[0.2em] mt-1 opacity-60">Deployment Matrix Core</p>
                            </div>
                        </div>
                    </div>

                    <div className="p-10">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                            <div className="lg:col-span-3 space-y-4">
                                <label className="flex items-center gap-2 text-[13px] font-black text-[#475569] uppercase tracking-widest ml-1">
                                    PURPOSE OF TRIP <span className="text-red-500 font-black">*</span>
                                </label>
                                <div className="relative group/input">
                                    <FiType className="absolute left-5 top-1/2 -translate-y-1/2 text-[#0085db] group-focus-within/input:scale-110 transition-transform" />
                                    <input
                                        type="text"
                                        required
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="e.g., Strategic Client Review & SER Implementation"
                                        className="w-full h-[60px] pl-14 pr-6 bg-[#F8FAFC] border-2 border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text placeholder:text-[#94A3B8] focus:border-[#0085db] focus:bg-white transition-all outline-none"
                                    />
                                </div>
                            </div>

                            <div className="lg:col-span-3 space-y-4">
                                <label className="flex items-center gap-2 text-[13px] font-black text-[#475569] uppercase tracking-widest ml-1">
                                    CITY LOCATION
                                </label>
                                <div className="relative group/input">
                                    <FiMapPin className="absolute left-5 top-1/2 -translate-y-1/2 text-[#0085db] group-focus-within/input:scale-110 transition-transform" />
                                    <input
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="Enter city..."
                                        className="w-full h-[60px] pl-14 pr-6 bg-[#F8FAFC] border-2 border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text placeholder:text-[#94A3B8]/60 focus:border-[#0085db] focus:bg-white transition-all outline-none"
                                    />
                                </div>
                            </div>

                            <div className="lg:col-span-3 space-y-4">
                                <label className="flex items-center gap-2 text-[13px] font-black text-[#475569] uppercase tracking-widest ml-1">
                                    START DATE <span className="text-red-500 font-black">*</span>
                                </label>
                                <div className="relative group/input">
                                    <FiCalendar className="absolute left-5 top-1/2 -translate-y-1/2 text-[#0085db] group-focus-within/input:scale-110 transition-transform" />
                                    <input
                                        type="date"
                                        required
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="w-full h-[60px] pl-14 pr-6 bg-[#F8FAFC] border-2 border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text focus:border-[#0085db] focus:bg-white transition-all outline-none cursor-pointer"
                                    />
                                </div>
                            </div>

                            <div className="lg:col-span-3 space-y-4">
                                <label className="flex items-center gap-2 text-[13px] font-black text-[#475569] uppercase tracking-widest ml-1">
                                    END DATE <span className="text-red-500 font-black">*</span>
                                </label>
                                <div className="relative group/input">
                                    <FiCalendar className="absolute left-5 top-1/2 -translate-y-1/2 text-[#0085db] group-focus-within/input:scale-110 transition-transform" />
                                    <input
                                        type="date"
                                        required
                                        value={endDate}
                                        min={startDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="w-full h-[60px] pl-14 pr-6 bg-[#F8FAFC] border-2 border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text focus:border-[#0085db] focus:bg-white transition-all outline-none cursor-pointer"
                                    />
                                </div>
                            </div>

                            {Boolean(endDate && originalEndDate && new Date(endDate) > new Date(originalEndDate)) && (
                                <div className="lg:col-span-12 mt-6 bg-indigo-50/70 border-2 border-indigo-200/80 p-6 rounded-[24px] space-y-3">
                                    <div className="flex items-center gap-3">
                                        <span className="bg-indigo-600 text-white font-black px-3 py-1 rounded-full text-[11px] uppercase tracking-wider shadow-sm">
                                            Trip Extended
                                        </span>
                                        <span className="text-[12px] font-black text-indigo-900 uppercase tracking-widest">
                                            Original End Date: {originalEndDate}
                                        </span>
                                        {Boolean(originalTripPurpose && title && originalTripPurpose.trim() !== title.trim()) && (
                                            <span className="bg-amber-100 text-amber-800 text-[11px] font-black px-3 py-1 rounded-full border border-amber-200 uppercase tracking-wider">
                                                Purpose Modified (Was: {originalTripPurpose})
                                            </span>
                                        )}
                                    </div>
                                    <div className="space-y-2">
                                        <label className="block text-[12px] font-extrabold text-indigo-950 uppercase tracking-wider">
                                            Reason for Extension <span className="text-red-500">*</span>
                                        </label>
                                        <textarea
                                            value={extensionReason}
                                            onChange={(e) => setExtensionReason(e.target.value)}
                                            required
                                            rows={2}
                                            placeholder="Please provide the specific reason why this trip was extended..."
                                            className="w-full p-4 bg-white border border-indigo-200 rounded-[16px] text-[14px] font-bold text-card-text placeholder:text-indigo-300 focus:border-indigo-500 focus:outline-none transition-all shadow-sm"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Daily Expense Logging Matrix */}
                {dates.length > 0 ? (
                    <div className="bg-white rounded-[40px] shadow-card border border-eef0f8 overflow-hidden transition-all hover:shadow-2xl hover:border-brand/10 duration-700 group/table">
                        {/* Header Section */}
                        <div className="p-6 md:p-10 border-b border-[#E2E8F0] bg-[#F8FAFC]/50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 md:w-14 md:h-14 bg-white text-[#0085db] rounded-2xl flex items-center justify-center shadow-sm border border-[#E2E8F0] group-hover/matrix:scale-110 transition-transform duration-500">
                                    <FiClock size={24} className="md:w-7 md:h-7" />
                                </div>
                                <div>
                                    <h3 className="text-lg md:text-2xl font-black text-card-text tracking-tight uppercase">Expense <span className="text-[#0085db]">Matrix</span></h3>
                                    <p className="text-[#64748B] text-[10px] font-black uppercase tracking-[0.2em] mt-1 opacity-60">Automated Financial Engine</p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-4 bg-white p-2 md:p-3 rounded-2xl border border-[#E2E8F0] shadow-sm">
                                <div className="px-4 md:px-6 py-2 md:py-3 bg-[#0085db]/5 text-[10px] md:text-[12px] font-black text-[#0085db] rounded-xl uppercase tracking-widest border border-[#0085db]/10">
                                    {dates.length} Days Activity
                                </div>
                                <div className="hidden md:block h-8 w-[2px] bg-[#E2E8F0]" />
                                <div className="px-4 md:px-6 py-2 md:py-3 bg-green-50 text-[10px] md:text-[12px] font-black text-green-700 rounded-xl uppercase tracking-widest border border-green-100 italic">
                                    Total: ₹{totalClaim.toLocaleString('en-IN')}
                                </div>
                            </div>
                        </div>

                        {/* Mobile Optimized Matrix View */}
                        <div className="md:hidden">
                            <div className="flex overflow-x-auto p-4 gap-3 bg-white border-b border-eef0f8 excel-scrollbar">
                                {dates.map((date, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => setActiveMobileDate(idx)}
                                        className={`flex flex-col items-center min-w-[60px] p-2 rounded-2xl transition-all ${activeMobileDate === idx
                                            ? 'bg-[#0085db] text-white shadow-lg shadow-[#0085db]/20'
                                            : 'bg-page/50 text-[#64748B] hover:bg-page'}`}
                                    >
                                        <span className="text-[10px] uppercase font-bold tracking-tighter mb-1 opacity-70">
                                            {format(date, 'eee')}
                                        </span>
                                        <span className="text-[16px] font-black">
                                            {format(date, 'dd')}
                                        </span>
                                    </button>
                                ))}
                            </div>

                            <div className="p-6 space-y-8 bg-white min-h-[400px]">
                                {activeExpenseCategories.map((section, sIdx) => (
                                    <div key={sIdx} className="space-y-4">
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="w-1.5 h-4 bg-brand rounded-full" />
                                            <h4 className="text-[11px] font-black text-card-text uppercase tracking-widest">{section.section}</h4>
                                        </div>

                                        {section.items.map((item, iIdx) => {
                                            const catData = dailyExpenses[activeMobileDate]?.expenses[item.key];
                                            const entries = Array.isArray(catData) ? catData : (catData ? [{ amount: catData, details: dailyExpenses[activeMobileDate]?.expenses[`${item.key}Details`] || '' }] : []);
                                            const rules = getCategoryRules(item.key);

                                            return (
                                                <div key={iIdx} className="p-5 bg-[#F8FAFC] rounded-[24px] border border-eef0f8 space-y-4">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[13px] font-black text-card-text">{item.label}</span>
                                                        {item.hasDetails && (
                                                            <button
                                                                onClick={() => addEntry(activeMobileDate, item.key)}
                                                                className="w-8 h-8 rounded-full bg-brand/10 text-brand flex items-center justify-center hover:bg-brand hover:text-white transition-all"
                                                            >
                                                                <FiPlus size={16} />
                                                            </button>
                                                        )}
                                                    </div>

                                                    {(entries.length > 0 ? entries : [{ amount: 0, details: '' }]).map((entry, eIdx) => (
                                                        <div key={eIdx} className="space-y-3 bg-white p-4 rounded-2xl border border-eef0f8/30 shadow-sm relative overflow-hidden">
                                                            {entries.length > 1 && (
                                                                <button
                                                                    onClick={() => removeEntry(activeMobileDate, item.key, eIdx)}
                                                                    className="absolute top-2 right-2 w-7 h-7 bg-red-50 text-red-500 rounded-lg flex items-center justify-center hover:bg-red-500 hover:text-white transition-all z-10"
                                                                >
                                                                    <FiX size={14} />
                                                                </button>
                                                            )}

                                                            <div className="space-y-1.5">
                                                                <label className="text-[10px] font-black text-[#94A3B8] uppercase tracking-widest ml-1 text-center block">Amount (₹)</label>
                                                                <div className="relative">
                                                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted/30 font-black">₹</span>
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        step="0.01"
                                                                        value={entry.amount || ''}
                                                                        onKeyDown={(e) => {
                                                                            if (["-", "+", "e", "E"].includes(e.key)) {
                                                                                e.preventDefault();
                                                                            }
                                                                        }}
                                                                        onChange={(e) => {
                                                                            const value = e.target.value;

                                                                            if (value === '' || Number(value) >= 0) {
                                                                                handleExpenseChange(
                                                                                    activeMobileDate,
                                                                                    item.key,
                                                                                    value,
                                                                                    eIdx
                                                                                );
                                                                            }
                                                                        }}
                                                                        className="w-full h-14 pl-8 pr-4 bg-page/30 border-transparent rounded-xl text-lg font-black text-card-text text-center focus:bg-white focus:border-brand transition-all outline-none"
                                                                        placeholder="0.00"
                                                                    />
                                                                </div>
                                                            </div>

                                                            <div className="space-y-1.5 pt-2">
                                                                <label className="text-[10px] font-black text-[#94A3B8] uppercase tracking-widest ml-1">Notes / Destination</label>
                                                                <input
                                                                    type="text"
                                                                    value={entry.details || ''}
                                                                    onChange={(e) => handleDetailsChange(activeMobileDate, item.key, e.target.value, eIdx)}
                                                                    className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[13px] font-bold text-card-text outline-none focus:bg-white focus:border-brand transition-all"
                                                                    placeholder="Enter details..."
                                                                />
                                                            </div>

                                                            {rules.isTransport && (
                                                                <div className="grid grid-cols-1 gap-2 pt-2">
                                                                    <input
                                                                        type="text"
                                                                        value={entry.from || ''}
                                                                        onChange={(e) => updateArrayEntryField(activeMobileDate, item.key, eIdx, 'from', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[13px] font-bold text-card-text outline-none focus:bg-white focus:border-brand transition-all"
                                                                        placeholder="From"
                                                                    />
                                                                    <input
                                                                        type="text"
                                                                        value={entry.to || ''}
                                                                        onChange={(e) => updateArrayEntryField(activeMobileDate, item.key, eIdx, 'to', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[13px] font-bold text-card-text outline-none focus:bg-white focus:border-brand transition-all"
                                                                        placeholder="To"
                                                                    />
                                                                    <input
                                                                        type="date"
                                                                        value={entry.date || ''}
                                                                        onChange={(e) => updateArrayEntryField(activeMobileDate, item.key, eIdx, 'date', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[13px] font-bold text-card-text outline-none focus:bg-white focus:border-brand transition-all"
                                                                    />
                                                                </div>
                                                            )}

                                                            {rules.isLodging && (
                                                                <div className="grid grid-cols-1 gap-2 pt-2">
                                                                    <input
                                                                        type="date"
                                                                        value={entry.checkIn || ''}
                                                                        onChange={(e) => updateArrayEntryField(activeMobileDate, item.key, eIdx, 'checkIn', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[13px] font-bold text-card-text outline-none focus:bg-white focus:border-brand transition-all"
                                                                    />
                                                                    <input
                                                                        type="date"
                                                                        value={entry.checkOut || ''}
                                                                        onChange={(e) => updateArrayEntryField(activeMobileDate, item.key, eIdx, 'checkOut', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[13px] font-bold text-card-text outline-none focus:bg-white focus:border-brand transition-all"
                                                                    />
                                                                    <input
                                                                        type="text"
                                                                        value={entry.location || ''}
                                                                        onChange={(e) => updateArrayEntryField(activeMobileDate, item.key, eIdx, 'location', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[13px] font-bold text-card-text outline-none focus:bg-white focus:border-brand transition-all"
                                                                        placeholder="Location"
                                                                    />
                                                                </div>
                                                            )}

                                                            {rules.isOther && (
                                                                <div className="pt-2">
                                                                    <input
                                                                        type="text"
                                                                        value={entry.location || ''}
                                                                        onChange={(e) => updateArrayEntryField(activeMobileDate, item.key, eIdx, 'location', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[13px] font-bold text-card-text outline-none focus:bg-white focus:border-brand transition-all"
                                                                        placeholder="Location"
                                                                    />
                                                                </div>
                                                            )}

                                                            <div className="pt-2 space-y-3">
                                                                <label className="flex items-center justify-center gap-3 w-full py-3 bg-brand/5 text-brand border border-brand/10 rounded-xl text-[11px] font-black uppercase tracking-widest cursor-pointer hover:bg-brand hover:text-white transition-all">
                                                                    <FiUpload size={16} />
                                                                    Upload Proof
                                                                    <input type="file" multiple accept="image/*,.pdf" onChange={(e) => handleFileUpload(activeMobileDate, e.target.files, item.key)} className="hidden" />
                                                                </label>

                                                                {/* Category specific proofs archive inside matrix */}
                                                                {(() => {
                                                                    const dateStr = dates[activeMobileDate]?.toDateString();
                                                                    const newUps = uploadedFiles.get(dateStr)?.filter(f => f.category === item.key) || [];
                                                                    const existingUps = dailyExpenses[activeMobileDate]?.billAttachments?.filter(f => f.category === item.key) || [];
                                                                    const totalCategoryProofs = newUps.length + existingUps.length;

                                                                    if (totalCategoryProofs > 0) {
                                                                        return (
                                                                            <div className="bg-page/50 rounded-xl p-3 border border-eef0f8">
                                                                                <div className="flex items-center justify-between mb-2">
                                                                                    <span className="text-[9px] font-black text-muted uppercase tracking-widest">Category Proofs ({totalCategoryProofs})</span>
                                                                                    <button
                                                                                        onClick={() => setViewBillsModal({ show: true, dateIndex: activeMobileDate })}
                                                                                        className="text-[9px] font-black text-brand uppercase tracking-widest hover:underline"
                                                                                    >
                                                                                        View All
                                                                                    </button>
                                                                                </div>
                                                                                <div className="flex gap-2 overflow-x-auto pb-1 excel-scrollbar">
                                                                                    {[...existingUps, ...newUps].map((proof, pIdx) => (
                                                                                        <div key={pIdx} className="w-10 h-10 rounded-lg bg-white border border-eef0f8 flex-shrink-0 flex items-center justify-center overflow-hidden">
                                                                                            <FiDownload size={14} className="text-brand/40" />
                                                                                        </div>
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    }
                                                                    return null;
                                                                })()}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ))}

                                {/* Custom Rows on Mobile (Simplified) */}
                                {customRows.length > 0 && (
                                    <div className="pt-8 border-t border-eef0f8">
                                        <h4 className="text-[11px] font-black text-[#64748B] uppercase tracking-[0.2em] mb-6">Custom Expenditures</h4>
                                        <div className="space-y-6">
                                            {customRows.map((row) => {
                                                const entry = row.entries[activeMobileDate] || { amount: '', details: '' };
                                                const rowRules = getCategoryRules(row.key);
                                                return (
                                                    <div key={row.id} className="p-5 bg-amber-50/30 rounded-[28px] border border-amber-100 shadow-sm space-y-4">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex-1 max-w-[80%]">
                                                                <select
                                                                    value={row.key}
                                                                    onChange={(e) => updateCustomRowLabel(row.id, e.target.value)}
                                                                    className="w-full bg-white px-3 py-2 border border-amber-200 rounded-xl text-[12px] font-black text-card-text outline-none"
                                                                >
                                                                    <option value="">Select Class</option>
                                                                    {expenseCategories.map(section => (
                                                                        <optgroup key={section.section} label={section.section}>
                                                                            {section.items.map(item => (
                                                                                <option key={item.key} value={item.key}>{item.label}</option>
                                                                            ))}
                                                                        </optgroup>
                                                                    ))}
                                                                </select>
                                                            </div>
                                                            <button onClick={() => deleteCustomRow(row.id)} className="w-8 h-8 rounded-full bg-red-100 text-red-500 flex items-center justify-center"><FiTrash2 size={14} /></button>
                                                        </div>
                                                        <div className="grid grid-cols-1 gap-3">
                                                            <div className="relative">
                                                                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-amber-500">₹</span>
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    step="0.01"
                                                                    value={entry.amount || ''}
                                                                    onKeyDown={(e) => {
                                                                        if (["-", "+", "e", "E"].includes(e.key)) {
                                                                            e.preventDefault();
                                                                        }
                                                                    }}
                                                                    onChange={(e) => {
                                                                        const value = e.target.value;

                                                                        if (value === '' || Number(value) >= 0) {
                                                                            updateCustomRow(row.id, activeMobileDate, 'amount', value);
                                                                        }
                                                                    }}
                                                                    className="w-full h-12 pl-8 pr-4 bg-white border border-amber-100 rounded-xl text-[14px] font-black text-card-text outline-none focus:border-amber-400"
                                                                    placeholder="0.00"
                                                                />
                                                            </div>
                                                            <input
                                                                type="text"
                                                                value={entry.details || ''}
                                                                onChange={(e) => updateCustomRow(row.id, activeMobileDate, 'details', e.target.value)}
                                                                className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl text-[12px] font-bold text-card-text outline-none"
                                                                placeholder="Notes..."
                                                            />

                                                            {rowRules.isTransport && (
                                                                <>
                                                                    <input
                                                                        type="text"
                                                                        value={entry.from || ''}
                                                                        onChange={(e) => updateCustomRow(row.id, activeMobileDate, 'from', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl text-[12px] font-bold text-card-text outline-none"
                                                                        placeholder="From"
                                                                    />
                                                                    <input
                                                                        type="text"
                                                                        value={entry.to || ''}
                                                                        onChange={(e) => updateCustomRow(row.id, activeMobileDate, 'to', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl text-[12px] font-bold text-card-text outline-none"
                                                                        placeholder="To"
                                                                    />
                                                                    <input
                                                                        type="date"
                                                                        value={entry.date || ''}
                                                                        onChange={(e) => updateCustomRow(row.id, activeMobileDate, 'date', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl text-[12px] font-bold text-card-text outline-none"
                                                                    />
                                                                </>
                                                            )}

                                                            {rowRules.isLodging && (
                                                                <>
                                                                    <input
                                                                        type="date"
                                                                        value={entry.checkIn || ''}
                                                                        onChange={(e) => updateCustomRow(row.id, activeMobileDate, 'checkIn', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl text-[12px] font-bold text-card-text outline-none"
                                                                    />
                                                                    <input
                                                                        type="date"
                                                                        value={entry.checkOut || ''}
                                                                        onChange={(e) => updateCustomRow(row.id, activeMobileDate, 'checkOut', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl text-[12px] font-bold text-card-text outline-none"
                                                                    />
                                                                    <input
                                                                        type="text"
                                                                        value={entry.location || ''}
                                                                        onChange={(e) => updateCustomRow(row.id, activeMobileDate, 'location', e.target.value)}
                                                                        className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl text-[12px] font-bold text-card-text outline-none"
                                                                        placeholder="Location"
                                                                    />
                                                                </>
                                                            )}

                                                            {rowRules.isOther && (
                                                                <input
                                                                    type="text"
                                                                    value={entry.location || ''}
                                                                    onChange={(e) => updateCustomRow(row.id, activeMobileDate, 'location', e.target.value)}
                                                                    className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl text-[12px] font-bold text-card-text outline-none"
                                                                    placeholder="Location"
                                                                />
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                <button
                                    onClick={addCustomRow}
                                    className="w-full py-5 bg-brand text-white rounded-3xl text-[12px] font-black uppercase tracking-[0.2em] flex items-center justify-center gap-3 shadow-xl shadow-brand/20 active:scale-95 transition-all mt-10"
                                >
                                    <FiPlus size={20} /> Add New Entry
                                </button>

                                <div className="mt-14 p-6 bg-card-text rounded-[32px] text-white shadow-2xl">
                                    <div className="flex items-center justify-between mb-4 pb-4 border-b border-white/10">
                                        <span className="text-[11px] font-black text-white/50 uppercase tracking-widest">Aggregate (Today)</span>
                                        <span className="text-[18px] font-black text-green-400 tracking-tight">
                                            ₹{calculateDailyTotal(dailyExpenses[activeMobileDate]?.expenses, activeMobileDate).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-black text-white/50 uppercase tracking-widest">Grand Total</span>
                                        <span className="text-[24px] font-black text-white tracking-tighter">
                                            ₹{calculateGrandTotal().toLocaleString()}
                                        </span>
                                    </div>
                                </div>

                                {/* Mobile Proofs Grid */}
                                <div className="mt-10 pt-10 border-t border-eef0f8">
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-10 h-10 bg-green-50 text-green-600 rounded-xl flex items-center justify-center">
                                            <FiDownload size={20} />
                                        </div>
                                        <div>
                                            <h4 className="text-[11px] font-black uppercase tracking-widest text-card-text">Proofs Archive</h4>
                                            <p className="font-bold text-muted text-[10px]">Verify Expenditures</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        {dates.map((_, dIdx) => {
                                            const dateStr = dates[dIdx]?.toDateString();
                                            const totalFiles = (dailyExpenses[dIdx]?.billAttachments?.length || 0) + (dateStr ? (uploadedFiles.get(dateStr)?.length || 0) : 0);

                                            return (
                                                <button
                                                    key={dIdx}
                                                    onClick={() => setViewBillsModal({ show: true, dateIndex: dIdx })}
                                                    className={`flex flex-col items-center p-4 rounded-2xl border transition-all ${totalFiles > 0
                                                        ? 'bg-white border-green-200 shadow-sm'
                                                        : 'bg-page/50 border-dashed border-muted/10 opacity-40'}`}
                                                >
                                                    <span className="text-[10px] font-black text-muted uppercase mb-1">{format(dates[dIdx], 'dd MMM')}</span>
                                                    <div className="flex items-center gap-2">
                                                        <FiDownload size={12} className={totalFiles > 0 ? 'text-green-600' : 'text-muted/30'} />
                                                        <span className={`text-[12px] font-black ${totalFiles > 0 ? 'text-card-text' : 'text-muted/20'}`}>{totalFiles}</span>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>


                        {/* Auto Import Banner */}
                        {(() => {
                            const unimportedTravel = matchingRequests.travel?.filter(req => !isAlreadyImported(req, 'TravelRequest')) || [];
                            const unimportedAcc = matchingRequests.accommodation?.filter(req => !isAlreadyImported(req, 'AccommodationRequest')) || [];
                            const unimportedAdv = matchingRequests.advance?.filter(req => !isAlreadyImported(req, 'AdvanceRequest')) || [];
                            const totalUnimported = unimportedTravel.length + unimportedAcc.length + unimportedAdv.length;

                            if (totalUnimported === 0) return null;

                            return (
                                <div className="mb-8 p-6 bg-slate-50 border border-brand/20 rounded-2xl shadow-sm">
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="w-8 h-8 rounded-full bg-brand/10 flex items-center justify-center text-brand">
                                            <FiInfo size={16} />
                                        </div>
                                        <h3 className="text-[14px] font-black text-slate-800 uppercase tracking-wide">Available Related Requests</h3>
                                    </div>
                                    <div className="flex flex-row gap-4 overflow-x-auto pb-4 excel-scrollbar">
                                        {unimportedTravel.map(req => (
                                            <div key={req.id} className="min-w-[280px] p-4 bg-white border border-blue-100 rounded-xl flex flex-col hover:shadow-md transition-shadow">
                                                <div className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-1">{req.TRnumber}</div>
                                                <div className="text-[13px] font-bold text-slate-800 line-clamp-1 mb-3">{req.purpose}</div>
                                                <button onClick={() => autoImportRequestToMatrix(req, 'TravelRequest')} className="mt-auto px-4 py-2 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2">
                                                    <FiPlus size={12} /> Add to Matrix
                                                </button>
                                            </div>
                                        ))}
                                        {unimportedAcc.map(req => (
                                            <div key={req.id} className="min-w-[280px] p-4 bg-white border border-emerald-100 rounded-xl flex flex-col hover:shadow-md transition-shadow">
                                                <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-1">{req.ACnumber}</div>
                                                <div className="text-[13px] font-bold text-slate-800 line-clamp-1 mb-3">{req.purpose}</div>
                                                <button onClick={() => autoImportRequestToMatrix(req, 'AccommodationRequest')} className="mt-auto px-4 py-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2">
                                                    <FiPlus size={12} /> Add to Matrix
                                                </button>
                                            </div>
                                        ))}
                                        {unimportedAdv.map(req => (
                                            <div key={req.id} className="min-w-[280px] p-4 bg-white border border-orange-100 rounded-xl flex flex-col hover:shadow-md transition-shadow">
                                                <div className="text-[10px] font-bold text-orange-600 uppercase tracking-widest mb-1">{req.ADnumber}</div>
                                                <div className="text-[13px] font-bold text-slate-800 line-clamp-1 mb-3">{req.tripPurpose}</div>
                                                <button onClick={() => autoImportRequestToMatrix(req, 'AdvanceRequest')} className="mt-auto px-4 py-2 bg-orange-50 text-orange-600 hover:bg-orange-600 hover:text-white rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2">
                                                    <FiDollarSign size={12} /> Bind Advance
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })()}

                        <div className="hidden md:block overflow-x-auto excel-scrollbar">
                            <table className="w-full border-collapse table-fixed">
                                <thead>
                                    <tr>
                                        <th className="sticky left-0 bg-[#0085db] px-6 py-5 text-left border-r border-white/10 w-[220px] z-30 rounded-tl-xl shadow-lg">
                                            <span className="text-[11px] font-black text-white uppercase tracking-widest">Classification</span>
                                        </th>
                                        {dates.map((date, index) => (
                                            <th key={index} className="px-3 py-5 text-center border-r border-[#E2E8F0] w-[130px] bg-white group/th transition-colors hover:bg-[#F8FAFC]">
                                                <div className="text-[10px] font-black text-[#64748B] uppercase tracking-widest mb-0.5 group-hover/th:text-[#0085db] transition-colors opacity-40">
                                                    {date ? format(date, 'EEE') : 'Invalid'}
                                                </div>
                                                <div className="text-[13px] font-black text-card-text group-hover/th:scale-110 transition-transform uppercase tracking-tight">
                                                    {date ? format(date, 'dd MMM') : 'Invalid'}
                                                </div>
                                            </th>
                                        ))}
                                        <th className="px-6 py-5 text-right bg-[#005fa3] text-white w-[150px] sticky right-0 z-20 shadow-[-10px_0_15px_rgba(0,0,0,0.1)] rounded-tr-xl">
                                            <span className="text-[11px] font-black uppercase tracking-widest">Total</span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {activeExpenseCategories.map((section, sIdx) => (
                                        <React.Fragment key={sIdx}>
                                            <tr className="bg-page/10">
                                                <td colSpan={dates.length + 2} className="px-8 py-3.5 border-y border-eef0f8">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-2 h-2 bg-brand rounded-full animate-pulse" />
                                                        <span className="text-[11px] font-black text-card-text uppercase tracking-[0.3em]">{section.section} Distribution</span>
                                                    </div>
                                                </td>
                                            </tr>
                                            {section.items.map((item, iIdx) => {
                                                const supportsMultiple = item.hasDetails;
                                                const maxEntries = Math.max(1, ...dates.map((_, dIdx) => {
                                                    const catData = dailyExpenses[dIdx]?.expenses[item.key];
                                                    return Array.isArray(catData) ? catData.length : 0;
                                                }));

                                                return (
                                                    <React.Fragment key={iIdx}>
                                                        {Array.from({ length: maxEntries }).map((_, entryIdx) => {
                                                            const isFirstEntry = entryIdx === 0;
                                                            return (
                                                                <React.Fragment key={entryIdx}>
                                                                    <tr className="group/row bg-white hover:bg-brand/[0.02] transition-colors border-b border-eef0f8/50">
                                                                        {isFirstEntry && (
                                                                            <td
                                                                                rowSpan={supportsMultiple ? maxEntries * 2 : maxEntries}
                                                                                className="sticky left-0 bg-white group-hover/row:bg-page transition-colors px-8 py-4 border-r border-eef0f8 z-10"
                                                                            >
                                                                                <div className="flex items-center justify-between gap-3">
                                                                                    <span className="text-[13px] font-bold text-card-text group-hover/row:text-brand transition-colors">{item.label}</span>
                                                                                    {supportsMultiple && (
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => dates.forEach((_, dIdx) => addEntry(dIdx, item.key))}
                                                                                            className="w-7 h-7 bg-brand/10 text-brand rounded-lg flex items-center justify-center hover:bg-brand hover:text-white transition-all active:scale-90"
                                                                                            title="Add entry split"
                                                                                        >
                                                                                            <FiPlus size={14} />
                                                                                        </button>
                                                                                    )}
                                                                                </div>
                                                                            </td>
                                                                        )}

                                                                        {dates.map((_, dIdx) => {
                                                                            const catData = dailyExpenses[dIdx]?.expenses[item.key];
                                                                            const entries = Array.isArray(catData) ? catData : [];
                                                                            const entry = entries[entryIdx] || { amount: 0, details: '' };
                                                                            const hasEntry = entryIdx < entries.length;

                                                                            return (
                                                                                <td key={dIdx} className="px-3 py-4 border-r border-eef0f8/50">
                                                                                    <div className="flex flex-col gap-2">
                                                                                        {supportsMultiple ? (
                                                                                            hasEntry ? (
                                                                                                <div className="relative group/input flex items-center gap-2">
                                                                                                    <span className="absolute left-3 text-[10px] font-black text-muted/30 group-focus-within/input:text-brand transition-colors">₹</span>
                                                                                                    <input
                                                                                                        type="number"
                                                                                                        min="0"
                                                                                                        step="0.01"
                                                                                                        value={entry.amount || ''}
                                                                                                        onKeyDown={(e) => {
                                                                                                            if (["-", "+", "e", "E"].includes(e.key)) {
                                                                                                                e.preventDefault();
                                                                                                            }
                                                                                                        }}
                                                                                                        onChange={(e) => {
                                                                                                            const value = e.target.value;

                                                                                                            if (value === '' || Number(value) >= 0) {
                                                                                                                handleExpenseChange(dIdx, item.key, value, entryIdx);
                                                                                                            }
                                                                                                        }}
                                                                                                        placeholder="0.00"
                                                                                                        className="w-full pl-7 pr-4 py-3 bg-page/30 border border-transparent rounded-[14px] text-[13px] font-black text-card-text text-right focus:bg-white focus:border-brand focus:ring-4 focus:ring-brand/5 outline-none transition-all placeholder:text-muted/20"
                                                                                                    />
                                                                                                    {entries.length > 1 && (
                                                                                                        <button
                                                                                                            onClick={() => removeEntry(dIdx, item.key, entryIdx)}
                                                                                                            className="w-6 h-6 bg-red-50 text-red-400 rounded-lg flex items-center justify-center opacity-0 group-hover/input:opacity-100 transition-opacity hover:bg-red-500 hover:text-white"
                                                                                                        >
                                                                                                            <FiX size={12} />
                                                                                                        </button>
                                                                                                    )}
                                                                                                    {canDeleteBills && hasEntry && (
                                                                                                        <button
                                                                                                            type="button"
                                                                                                            onClick={() => requestDeleteExpenseEntry(dIdx, item.key, entryIdx)}
                                                                                                            className="w-6 h-6 bg-red-50 text-red-400 rounded-lg flex items-center justify-center opacity-0 group-hover/input:opacity-100 transition-opacity hover:bg-red-500 hover:text-white"
                                                                                                            title="Delete expense entry"
                                                                                                        >
                                                                                                            <FiTrash2 size={12} />
                                                                                                        </button>
                                                                                                    )}
                                                                                                </div>
                                                                                            ) : (
                                                                                                <button
                                                                                                    onClick={() => addEntry(dIdx, item.key)}
                                                                                                    className="w-full py-3 text-[10px] font-black text-muted/30 hover:text-brand hover:bg-brand/5 border border-dashed border-eef0f8 rounded-[14px] transition-all uppercase tracking-widest"
                                                                                                >
                                                                                                    + Split
                                                                                                </button>
                                                                                            )
                                                                                        ) : (
                                                                                            <div className="space-y-3">
                                                                                                <div className="relative group/input">
                                                                                                    <span className="absolute left-3 text-[10px] font-black text-muted/30 group-focus-within/input:text-brand transition-colors top-1/2 -translate-y-1/2">₹</span>
                                                                                                    <input
                                                                                                        type="number"
                                                                                                        min="0"
                                                                                                        step="0.01"
                                                                                                        value={
                                                                                                            Array.isArray(dailyExpenses[dIdx]?.expenses[item.key])
                                                                                                                ? (dailyExpenses[dIdx]?.expenses[item.key][0]?.amount || '')
                                                                                                                : (dailyExpenses[dIdx]?.expenses[item.key] || '')
                                                                                                        }
                                                                                                        onKeyDown={(e) => {
                                                                                                            if (["-", "+", "e", "E"].includes(e.key)) {
                                                                                                                e.preventDefault();
                                                                                                            }
                                                                                                        }}
                                                                                                        onChange={(e) => {
                                                                                                            const value = e.target.value;

                                                                                                            if (value === '' || Number(value) >= 0) {
                                                                                                                handleExpenseChange(dIdx, item.key, value);
                                                                                                            }
                                                                                                        }}
                                                                                                        placeholder="0.00"
                                                                                                        className="w-full pl-7 pr-10 py-3 bg-page/30 border border-transparent rounded-[14px] text-[13px] font-black text-card-text text-right focus:bg-white focus:border-brand focus:ring-4 focus:ring-brand/5 outline-none transition-all placeholder:text-muted/20"
                                                                                                    />
                                                                                                    {canDeleteBills && ((typeof dailyExpenses[dIdx]?.expenses[item.key] === 'number' && dailyExpenses[dIdx]?.expenses[item.key] > 0) ||
                                                                                                        (Array.isArray(dailyExpenses[dIdx]?.expenses[item.key]) && (dailyExpenses[dIdx]?.expenses[item.key][0]?.amount > 0 || dailyExpenses[dIdx]?.expenses[item.key][0]?.id))) && (
                                                                                                            <button
                                                                                                                type="button"
                                                                                                                onClick={() => requestDeleteExpenseEntry(dIdx, item.key)}
                                                                                                                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-red-50 text-red-400 rounded-lg flex items-center justify-center hover:bg-red-500 hover:text-white transition-all"
                                                                                                                title="Delete expense"
                                                                                                            >
                                                                                                                <FiTrash2 size={14} />
                                                                                                            </button>
                                                                                                        )}
                                                                                                </div>
                                                                                                <div>
                                                                                                    {(() => {
                                                                                                        const detailsKey = getDescriptionKey(dIdx, item.key);
                                                                                                        const detailsValue = Array.isArray(dailyExpenses[dIdx]?.expenses[item.key])
                                                                                                            ? (dailyExpenses[dIdx]?.expenses[item.key][0]?.details || '')
                                                                                                            : (dailyExpenses[dIdx]?.expenses[`${item.key}Details`] || '');
                                                                                                        const fromVal = Array.isArray(dailyExpenses[dIdx]?.expenses[item.key]) ? (dailyExpenses[dIdx]?.expenses[item.key][0]?.from || '') : (dailyExpenses[dIdx]?.expenses[item.key]?.from || '');
                                                                                                        const toVal = Array.isArray(dailyExpenses[dIdx]?.expenses[item.key]) ? (dailyExpenses[dIdx]?.expenses[item.key][0]?.to || '') : (dailyExpenses[dIdx]?.expenses[item.key]?.to || '');
                                                                                                        const dateVal = Array.isArray(dailyExpenses[dIdx]?.expenses[item.key]) ? (dailyExpenses[dIdx]?.expenses[item.key][0]?.date || '') : (dailyExpenses[dIdx]?.expenses[item.key]?.date || '');
                                                                                                        const checkInVal = Array.isArray(dailyExpenses[dIdx]?.expenses[item.key]) ? (dailyExpenses[dIdx]?.expenses[item.key][0]?.checkIn || '') : (dailyExpenses[dIdx]?.expenses[item.key]?.checkIn || '');
                                                                                                        const checkOutVal = Array.isArray(dailyExpenses[dIdx]?.expenses[item.key]) ? (dailyExpenses[dIdx]?.expenses[item.key][0]?.checkOut || '') : (dailyExpenses[dIdx]?.expenses[item.key]?.checkOut || '');
                                                                                                        const locationVal = Array.isArray(dailyExpenses[dIdx]?.expenses[item.key]) ? (dailyExpenses[dIdx]?.expenses[item.key][0]?.location || '') : (dailyExpenses[dIdx]?.expenses[item.key]?.location || '');
                                                                                                        const isTransportSection = (section.section === 'Transportation' || section.section === 'Local Travel');
                                                                                                        const isLodgingSection = section.section === 'Lodging' || item.key === 'hotelRoomRent';
                                                                                                        const isOtherSection = section.section === 'Other';
                                                                                                        const showDetails = openDescriptionCells[detailsKey] ||
                                                                                                            Boolean(detailsValue) ||
                                                                                                            (isTransportSection && (Boolean(fromVal) || Boolean(toVal) || Boolean(dateVal))) ||
                                                                                                            (isLodgingSection && (Boolean(checkInVal) || Boolean(checkOutVal) || Boolean(locationVal))) ||
                                                                                                            (isOtherSection && Boolean(locationVal));
                                                                                                        return showDetails ? (
                                                                                                            <div className="space-y-2">
                                                                                                                <input
                                                                                                                    type="text"
                                                                                                                    value={detailsValue}
                                                                                                                    onChange={(e) => handleDetailsChange(dIdx, item.key, e.target.value)}
                                                                                                                    placeholder="Add description..."
                                                                                                                    className="w-full px-3 py-2 bg-white/70 border border-[#E2E8F0] rounded-[14px] text-[12px] font-black text-card-text outline-none focus:border-brand focus:ring-2 focus:ring-brand/10 transition-all"
                                                                                                                />

                                                                                                                {/* Travel Route Inputs */}
                                                                                                                {(section.section === 'Transportation' || section.section === 'Local Travel') && (
                                                                                                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                                                                                                        <div className="relative">
                                                                                                                            <input
                                                                                                                                type="text"
                                                                                                                                value={fromVal}
                                                                                                                                onChange={(e) => updateSingleEntryField(dIdx, item.key, 'from', e.target.value)}
                                                                                                                                placeholder="From"
                                                                                                                                className="w-full px-3 py-2 bg-white/70 border border-[#E2E8F0] rounded-[14px] text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                                            />
                                                                                                                        </div>
                                                                                                                        <div className="relative">
                                                                                                                            <input
                                                                                                                                type="text"
                                                                                                                                value={toVal}
                                                                                                                                onChange={(e) => updateSingleEntryField(dIdx, item.key, 'to', e.target.value)}
                                                                                                                                placeholder="To"
                                                                                                                                className="w-full px-3 py-2 bg-white/70 border border-[#E2E8F0] rounded-[14px] text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                                            />
                                                                                                                        </div>
                                                                                                                    </div>
                                                                                                                )}

                                                                                                                {(section.section === 'Transportation' || section.section === 'Local Travel') && (
                                                                                                                    <input
                                                                                                                        type="date"
                                                                                                                        value={dateVal}
                                                                                                                        onChange={(e) => updateSingleEntryField(dIdx, item.key, 'date', e.target.value)}
                                                                                                                        className="w-full px-3 py-2 bg-white/70 border border-[#E2E8F0] rounded-[14px] text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                                    />
                                                                                                                )}

                                                                                                                {(section.section === 'Lodging' || item.key === 'hotelRoomRent') && (
                                                                                                                    <div className="space-y-2">
                                                                                                                        <div className="grid grid-cols-2 gap-2 mt-2">
                                                                                                                            <input
                                                                                                                                type="date"
                                                                                                                                value={checkInVal}
                                                                                                                                onChange={(e) => updateSingleEntryField(dIdx, item.key, 'checkIn', e.target.value)}
                                                                                                                                className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                                            />
                                                                                                                            <input
                                                                                                                                type="date"
                                                                                                                                value={checkOutVal}
                                                                                                                                onChange={(e) => updateSingleEntryField(dIdx, item.key, 'checkOut', e.target.value)}
                                                                                                                                className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                                            />
                                                                                                                        </div>
                                                                                                                        <input
                                                                                                                            type="text"
                                                                                                                            value={locationVal}
                                                                                                                            onChange={(e) => updateSingleEntryField(dIdx, item.key, 'location', e.target.value)}
                                                                                                                            placeholder="Location"
                                                                                                                            className="w-full h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                                        />
                                                                                                                    </div>
                                                                                                                )}

                                                                                                                {section.section === 'Other' && (
                                                                                                                    <input
                                                                                                                        type="text"
                                                                                                                        value={locationVal}
                                                                                                                        onChange={(e) => updateSingleEntryField(dIdx, item.key, 'location', e.target.value)}
                                                                                                                        placeholder="Location"
                                                                                                                        className="w-full h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                                    />
                                                                                                                )}
                                                                                                                {(() => {
                                                                                                                    const hasBill = checkIfHasBill(dIdx, item.key, 0);
                                                                                                                    return hasBill ? (
                                                                                                                        <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 text-emerald-600 border border-emerald-200/80 rounded-xl text-[11px] font-black uppercase tracking-widest cursor-pointer hover:bg-emerald-100 transition-all">
                                                                                                                            <FiCheck size={14} className="text-emerald-600 stroke-[3]" />
                                                                                                                            Bill
                                                                                                                            <input type="file" multiple accept="image/*,.pdf" onChange={(e) => handleFileUpload(dIdx, e.target.files, item.key)} className="hidden" />
                                                                                                                        </label>
                                                                                                                    ) : (
                                                                                                                        <label className="inline-flex items-center gap-2 px-3 py-2 bg-[#0085db]/10 text-[#0085db] rounded-xl text-[11px] font-black uppercase tracking-widest cursor-pointer hover:bg-[#0085db]/15 transition-all">
                                                                                                                            <FiUpload size={14} />
                                                                                                                            Add Bill
                                                                                                                            <input type="file" multiple accept="image/*,.pdf" onChange={(e) => handleFileUpload(dIdx, e.target.files, item.key)} className="hidden" />
                                                                                                                        </label>
                                                                                                                    );
                                                                                                                })()}
                                                                                                            </div>
                                                                                                        ) : (
                                                                                                            <button
                                                                                                                type="button"
                                                                                                                onClick={() => toggleDescriptionCell(dIdx, item.key)}
                                                                                                                className="w-full px-3 py-2 bg-[#f8fafc] text-[#475569] border border-[#d1d5db] rounded-[14px] text-[12px] font-black uppercase tracking-widest hover:bg-[#e2e8f0] transition-all"
                                                                                                            >
                                                                                                                + Add description
                                                                                                            </button>
                                                                                                        );
                                                                                                    })()}
                                                                                                </div>
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                </td>
                                                                            );
                                                                        })}

                                                                        {isFirstEntry && (
                                                                            <td rowSpan={supportsMultiple ? maxEntries * 2 : maxEntries} className="px-8 py-4 text-right bg-brand/[0.03] border-l border-brand/5 sticky right-0 z-10 backdrop-blur-md">
                                                                                <span className="text-[14px] font-black text-brand tracking-tight">₹{calculateCategoryTotal(item.key).toLocaleString()}</span>
                                                                            </td>
                                                                        )}
                                                                    </tr>

                                                                    {supportsMultiple && hasEntryAnyDay(item.key, entryIdx) && (
                                                                        <tr className="bg-page/5 border-b border-eef0f8/50">
                                                                            {dates.map((_, dIdx) => {
                                                                                const catData = dailyExpenses[dIdx]?.expenses[item.key];
                                                                                const entries = Array.isArray(catData) ? catData : [];
                                                                                const entry = entries[entryIdx];
                                                                                const isTransportRow = section.section === 'Transportation' || section.section === 'Local Travel';
                                                                                const isLodgingRow = item.key === 'hotelRoomRent';
                                                                                const isOtherRow = section.section === 'Other';
                                                                                return (
                                                                                    <td key={dIdx} className="px-3 py-2">
                                                                                        {entry && (
                                                                                            <div className="space-y-2">
                                                                                                <div className="relative flex items-center group/memo">
                                                                                                    <input
                                                                                                        type="text"
                                                                                                        value={entry.details || ''}
                                                                                                        onChange={(e) => handleDetailsChange(dIdx, item.key, e.target.value, entryIdx)}
                                                                                                        placeholder="Add details memo..."
                                                                                                        className="w-full px-3 py-2 bg-white/40 border border-transparent rounded-lg text-[11px] font-bold text-muted placeholder:text-muted/20 outline-none focus:bg-white focus:border-brand/20 transition-all"
                                                                                                    />
                                                                                                </div>

                                                                                                {/* From / To for Transport rows */}
                                                                                                {isTransportRow && (
                                                                                                    <div className="grid grid-cols-2 gap-1">
                                                                                                        <input
                                                                                                            type="text"
                                                                                                            value={entry.from || ''}
                                                                                                            onChange={(e) => updateArrayEntryField(dIdx, item.key, entryIdx, 'from', e.target.value)}
                                                                                                            placeholder="From..."
                                                                                                            className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                        />
                                                                                                        <input
                                                                                                            type="text"
                                                                                                            value={entry.to || ''}
                                                                                                            onChange={(e) => updateArrayEntryField(dIdx, item.key, entryIdx, 'to', e.target.value)}
                                                                                                            placeholder="To..."
                                                                                                            className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                        />
                                                                                                    </div>
                                                                                                )}

                                                                                                {isTransportRow && (
                                                                                                    <input
                                                                                                        type="date"
                                                                                                        value={entry.date || ''}
                                                                                                        onChange={(e) => updateArrayEntryField(dIdx, item.key, entryIdx, 'date', e.target.value)}
                                                                                                        className="w-full h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                    />
                                                                                                )}

                                                                                                {/* Check-in / Check-out / Location for Lodging */}
                                                                                                {isLodgingRow && (
                                                                                                    <div className="space-y-1">
                                                                                                        <div className="grid grid-cols-2 gap-1">
                                                                                                            <input
                                                                                                                type="date"
                                                                                                                value={entry.checkIn || ''}
                                                                                                                onChange={(e) => updateArrayEntryField(dIdx, item.key, entryIdx, 'checkIn', e.target.value)}
                                                                                                                placeholder="Check-in"
                                                                                                                className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                            />
                                                                                                            <input
                                                                                                                type="date"
                                                                                                                value={entry.checkOut || ''}
                                                                                                                onChange={(e) => updateArrayEntryField(dIdx, item.key, entryIdx, 'checkOut', e.target.value)}
                                                                                                                placeholder="Check-out"
                                                                                                                className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                            />
                                                                                                        </div>
                                                                                                        <input
                                                                                                            type="text"
                                                                                                            value={entry.location || ''}
                                                                                                            onChange={(e) => updateArrayEntryField(dIdx, item.key, entryIdx, 'location', e.target.value)}
                                                                                                            placeholder="Hotel Location"
                                                                                                            className="w-full h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                        />
                                                                                                    </div>
                                                                                                )}

                                                                                                {isOtherRow && (
                                                                                                    <input
                                                                                                        type="text"
                                                                                                        value={entry.location || ''}
                                                                                                        onChange={(e) => updateArrayEntryField(dIdx, item.key, entryIdx, 'location', e.target.value)}
                                                                                                        placeholder="Location"
                                                                                                        className="w-full h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                                    />
                                                                                                )}

                                                                                                <label className="inline-flex items-center gap-2 px-3 py-2 bg-[#0085db]/10 text-[#0085db] rounded-xl text-[11px] font-black uppercase tracking-widest cursor-pointer hover:bg-[#0085db]/15 transition-all">
                                                                                                    <FiUpload size={14} />
                                                                                                    Add Bill
                                                                                                    <input type="file" multiple accept="image/*,.pdf" onChange={(e) => handleFileUpload(dIdx, e.target.files, item.key)} className="hidden" />
                                                                                                </label>
                                                                                            </div>
                                                                                        )}
                                                                                    </td>
                                                                                );
                                                                            })}
                                                                        </tr>
                                                                    )}
                                                                </React.Fragment>
                                                            );
                                                        })}
                                                    </React.Fragment>
                                                );
                                            })}
                                        </React.Fragment>
                                    ))}

                                    {customRows.length > 0 && customRows.map((row) => {
                                        const rowTotal = row.entries.reduce((sum, entry) => sum + (parseFloat(entry.amount) || 0), 0);
                                        return (
                                            <React.Fragment key={row.id}>
                                                <tr className="group/row bg-[#f8fafc] hover:bg-[#eff6ff] transition-colors border-b border-eef0f8/50">
                                                    <td className="sticky left-0 bg-[#f8fafc] px-8 py-4 border-r border-eef0f8 z-10">
                                                        <div className="flex items-center justify-between gap-3">
                                                            <select
                                                                value={row.key}
                                                                onChange={(e) => updateCustomRowLabel(row.id, e.target.value)}
                                                                className="w-full bg-white px-4 py-3 border border-[#E2E8F0] rounded-[14px] text-[13px] font-black text-card-text outline-none focus:border-brand focus:ring-2 focus:ring-brand/10 transition-all"
                                                            >
                                                                <option value="">Select category</option>
                                                                {expenseCategories.map(section => (
                                                                    <optgroup key={section.section} label={section.section}>
                                                                        {section.items.map(item => (
                                                                            <option key={item.key} value={item.key}>{item.label}</option>
                                                                        ))}
                                                                    </optgroup>
                                                                ))}
                                                            </select>
                                                            <button
                                                                type="button"
                                                                onClick={() => deleteCustomRow(row.id)}
                                                                className="w-9 h-9 bg-red-50 text-red-500 rounded-full flex items-center justify-center hover:bg-red-500 hover:text-white transition-all"
                                                            >
                                                                <FiTrash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                    {dates.map((_, dIdx) => {
                                                        const entry = row.entries[dIdx] || { amount: '', details: '', isDescriptionOpen: false };
                                                        const rowRules = getCategoryRules(row.key);
                                                        return (
                                                            <td key={dIdx} className="px-3 py-4 border-r border-eef0f8/50">
                                                                <div className="space-y-3">
                                                                    <div className="relative group/input">
                                                                        <span className="absolute left-3 text-[10px] font-black text-muted/30 group-focus-within/input:text-brand transition-colors top-1/2 -translate-y-1/2">₹</span>
                                                                        <input
                                                                            type="number"
                                                                            min="0"
                                                                            step="0.01"
                                                                            value={entry.amount || ''}
                                                                            onKeyDown={(e) => {
                                                                                if (["-", "+", "e", "E"].includes(e.key)) {
                                                                                    e.preventDefault();
                                                                                }
                                                                            }}
                                                                            onChange={(e) => {
                                                                                const value = e.target.value;

                                                                                if (value === '' || Number(value) >= 0) {
                                                                                    updateCustomRow(row.id, dIdx, 'amount', value);
                                                                                }
                                                                            }}
                                                                            placeholder="0.00"
                                                                            className="w-full pl-7 pr-10 py-3 bg-page/30 border border-transparent rounded-[14px] text-[13px] font-black text-card-text text-right focus:bg-white focus:border-brand focus:ring-4 focus:ring-brand/5 outline-none transition-all placeholder:text-muted/20"
                                                                        />
                                                                    </div>
                                                                    {entry.isDescriptionOpen || entry.details ? (
                                                                        <div className="space-y-2">
                                                                            <input
                                                                                type="text"
                                                                                value={entry.details}
                                                                                onChange={(e) => updateCustomRow(row.id, dIdx, 'details', e.target.value)}
                                                                                placeholder="Add description..."
                                                                                className="w-full px-3 py-2 bg-white/70 border border-[#E2E8F0] rounded-[14px] text-[12px] font-black text-card-text outline-none focus:border-brand focus:ring-2 focus:ring-brand/10 transition-all"
                                                                            />

                                                                            {rowRules.isTransport && (
                                                                                <div className="grid grid-cols-2 gap-1">
                                                                                    <input
                                                                                        type="text"
                                                                                        value={entry.from || ''}
                                                                                        onChange={(e) => updateCustomRow(row.id, dIdx, 'from', e.target.value)}
                                                                                        placeholder="From"
                                                                                        className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                    />
                                                                                    <input
                                                                                        type="text"
                                                                                        value={entry.to || ''}
                                                                                        onChange={(e) => updateCustomRow(row.id, dIdx, 'to', e.target.value)}
                                                                                        placeholder="To"
                                                                                        className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                    />
                                                                                    <input
                                                                                        type="date"
                                                                                        value={entry.date || ''}
                                                                                        onChange={(e) => updateCustomRow(row.id, dIdx, 'date', e.target.value)}
                                                                                        className="col-span-2 h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                    />
                                                                                </div>
                                                                            )}

                                                                            {rowRules.isLodging && (
                                                                                <div className="space-y-1">
                                                                                    <div className="grid grid-cols-2 gap-1">
                                                                                        <input
                                                                                            type="date"
                                                                                            value={entry.checkIn || ''}
                                                                                            onChange={(e) => updateCustomRow(row.id, dIdx, 'checkIn', e.target.value)}
                                                                                            className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                        />
                                                                                        <input
                                                                                            type="date"
                                                                                            value={entry.checkOut || ''}
                                                                                            onChange={(e) => updateCustomRow(row.id, dIdx, 'checkOut', e.target.value)}
                                                                                            className="h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                        />
                                                                                    </div>
                                                                                    <input
                                                                                        type="text"
                                                                                        value={entry.location || ''}
                                                                                        onChange={(e) => updateCustomRow(row.id, dIdx, 'location', e.target.value)}
                                                                                        placeholder="Location"
                                                                                        className="w-full h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                    />
                                                                                </div>
                                                                            )}

                                                                            {rowRules.isOther && (
                                                                                <input
                                                                                    type="text"
                                                                                    value={entry.location || ''}
                                                                                    onChange={(e) => updateCustomRow(row.id, dIdx, 'location', e.target.value)}
                                                                                    placeholder="Location"
                                                                                    className="w-full h-[30px] px-3 bg-white/70 border border-[#E2E8F0] rounded-lg text-[11px] font-bold text-card-text outline-none focus:border-brand transition-all"
                                                                                />
                                                                            )}
                                                                            {(() => {
                                                                                const hasBill = checkIfHasBill(dIdx, row.label || 'Custom', 0, row.id);
                                                                                return hasBill ? (
                                                                                    <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 text-emerald-600 border border-emerald-200/80 rounded-xl text-[11px] font-black uppercase tracking-widest cursor-pointer hover:bg-emerald-100 transition-all">
                                                                                        <FiCheck size={14} className="text-emerald-600 stroke-[3]" />
                                                                                        Bill
                                                                                        <input type="file" multiple accept="image/*,.pdf" onChange={(e) => handleFileUpload(dIdx, e.target.files, row.label || 'Custom', row.id)} className="hidden" />
                                                                                    </label>
                                                                                ) : (
                                                                                    <label className="inline-flex items-center gap-2 px-3 py-2 bg-[#0085db]/10 text-[#0085db] rounded-xl text-[11px] font-black uppercase tracking-widest cursor-pointer hover:bg-[#0085db]/15 transition-all">
                                                                                        <FiUpload size={14} />
                                                                                        Add Bill
                                                                                        <input type="file" multiple accept="image/*,.pdf" onChange={(e) => handleFileUpload(dIdx, e.target.files, row.label || 'Custom', row.id)} className="hidden" />
                                                                                    </label>
                                                                                );
                                                                            })()}
                                                                        </div>
                                                                    ) : (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => toggleCustomRowDescription(row.id, dIdx)}
                                                                            className="w-full px-3 py-2 bg-[#f8fafc] text-[#475569] border border-[#d1d5db] rounded-[14px] text-[12px] font-black uppercase tracking-widest hover:bg-[#e2e8f0] transition-all"
                                                                        >
                                                                            + Add description
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        );
                                                    })}
                                                    <td className="px-8 py-4 text-right bg-brand/[0.03] border-l border-brand/5 sticky right-0 z-10 backdrop-blur-md">
                                                        <span className="text-[14px] font-black text-brand tracking-tight">₹{rowTotal.toLocaleString()}</span>
                                                    </td>
                                                </tr>
                                            </React.Fragment>
                                        );
                                    })}

                                    {!isDraftStatus && (
                                        <tr className="bg-white border-t border-[#E2E8F0]">
                                            <td colSpan={dates.length + 2} className="px-8 py-6">
                                                <button
                                                    type="button"
                                                    onClick={addCustomRow}
                                                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#0085db] text-white rounded-2xl text-[12px] font-black uppercase tracking-widest hover:bg-[#FF9F80] transition-all"
                                                >
                                                    <FiPlus size={14} />
                                                    Add Category
                                                </button>
                                            </td>
                                        </tr>
                                    )}
                                    <tr className="bg-card-text text-white">
                                        <td className="sticky left-0 bg-card-text px-6 py-6 border-r border-white/10 z-20">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-brand rounded-xl flex items-center justify-center shadow-lg shadow-brand/20">
                                                    <FiDollarSign size={20} />
                                                </div>
                                                <div>
                                                    <h4 className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">Aggregate</h4>
                                                    <p className="text-[13px] font-black tracking-tight">Daily Sum</p>
                                                </div>
                                            </div>
                                        </td>
                                        {dailyExpenses.map((day, idx) => (
                                            <td key={idx} className="px-3 py-6 text-right border-r border-white/10 transition-colors hover:bg-white/5">
                                                <p className="text-[10px] font-black opacity-40 uppercase tracking-widest mb-1">
                                                    {dates[idx] ? format(dates[idx], 'dd MMM') : 'Invalid'}
                                                </p>
                                                <p className="text-[14px] font-black tracking-tight text-green-400">₹{calculateDailyTotal(day.expenses, idx).toLocaleString()}</p>
                                            </td>
                                        ))}
                                        <td className="px-6 py-6 text-right bg-brand sticky right-0 z-20 shadow-[-20px_0_40_px_-20px_rgba(0,0,0,0.5)]">
                                            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] opacity-70 mb-1">Settlement</h4>
                                            <p className="text-[20px] font-black tracking-tighter">₹{calculateGrandTotal().toLocaleString()}</p>
                                        </td>
                                    </tr>

                                    {/* Attachment Control & Action Row */}
                                    <tr className="bg-white border-t-2 border-brand/20 shadow-[0_-10px_30px_-15px_rgba(61,90,241,0.1)]">
                                        <td className="sticky left-0 bg-white px-6 py-6 border-r border-eef0f8 z-10">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-green-50 text-green-600 rounded-xl flex items-center justify-center">
                                                    <FiDownload size={20} />
                                                </div>
                                                <div>
                                                    <h4 className="text-[10px] font-black uppercase tracking-widest text-card-text">Proofs</h4>
                                                    <p className="font-bold text-muted text-[9px]">Archive</p>
                                                </div>
                                            </div>
                                        </td>
                                        {dates.map((_, dIdx) => {
                                            const dateStr = dates[dIdx]?.toDateString();
                                            const hasExBills = dailyExpenses[dIdx]?.billAttachments?.length > 0;
                                            const hasNewUps = dateStr && uploadedFiles.get(dateStr)?.length > 0;
                                            const totalFiles = (dailyExpenses[dIdx]?.billAttachments?.length || 0) + (dateStr ? (uploadedFiles.get(dateStr)?.length || 0) : 0);

                                            return (
                                                <td key={dIdx} className="px-3 py-6 border-r border-eef0f8/50">
                                                    <div className="flex flex-col gap-3 items-center">
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); setViewBillsModal({ show: true, dateIndex: dIdx }); }}
                                                            disabled={!hasExBills && !hasNewUps}
                                                            className={`w-full py-2.5 px-2 rounded-xl flex items-center justify-center gap-2 transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 group/btn ${hasExBills || hasNewUps
                                                                ? 'bg-green-50 text-green-600 hover:bg-green-600 hover:text-white shadow-sm'
                                                                : 'bg-page text-muted/30 cursor-not-allowed border border-dashed border-muted/10'
                                                                }`}
                                                        >
                                                            <FiDownload size={12} className="group-hover/btn:translate-y-0.5 transition-transform" />
                                                            {totalFiles > 0 ? totalFiles : 'Empty'}
                                                        </button>
                                                        <label className="w-full h-9 bg-brand/[0.03] text-brand border border-brand/10 rounded-xl flex items-center justify-center gap-2 cursor-pointer hover:bg-brand hover:text-white transition-all text-[9px] font-black uppercase tracking-widest group/up">
                                                            <FiUpload size={12} />
                                                            ADD
                                                            <input type="file" multiple accept="image/*,.pdf" onChange={(e) => handleFileUpload(dIdx, e.target.files)} className="hidden" />
                                                        </label>
                                                    </div>
                                                </td>
                                            );
                                        })}
                                        <td className="bg-page/20 sticky right-0 z-10 px-6">
                                            <div className="flex flex-col items-center">
                                                <p className="text-[10px] font-black text-muted uppercase tracking-widest mb-1">Status</p>
                                                <div className="w-3 h-3 bg-green-500 rounded-full shadow-[0_0_10px_rgba(34,197,94,0.3)]" />
                                            </div>
                                        </td>
                                    </tr>

                                    {/* Mobile Proofs Archive View */}
                                    <tr className="md:hidden bg-green-50/10">
                                        <td colSpan={dates.length + 2} className="px-6 py-8">
                                            <div className="flex flex-col gap-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 bg-green-100 text-green-600 rounded-xl flex items-center justify-center">
                                                        <FiDownload size={20} />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-[11px] font-black uppercase tracking-widest text-card-text">Quick Proofs Archive</h4>
                                                        <p className="font-bold text-muted text-[10px]">Tap date to view bills</p>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-3">
                                                    {dates.map((_, dIdx) => {
                                                        const dateStr = dates[dIdx]?.toDateString();
                                                        const hasExBills = dailyExpenses[dIdx]?.billAttachments?.length > 0;
                                                        const hasNewUps = dateStr && uploadedFiles.get(dateStr)?.length > 0;
                                                        const totalFiles = (dailyExpenses[dIdx]?.billAttachments?.length || 0) + (dateStr ? (uploadedFiles.get(dateStr)?.length || 0) : 0);

                                                        return (
                                                            <button
                                                                key={dIdx}
                                                                onClick={() => setViewBillsModal({ show: true, dateIndex: dIdx })}
                                                                className={`flex flex-col items-center p-4 rounded-2xl border transition-all ${totalFiles > 0
                                                                    ? 'bg-white border-green-200 shadow-sm'
                                                                    : 'bg-page/50 border-dashed border-muted/10 opacity-40'}`}
                                                            >
                                                                <span className="text-[10px] font-black text-muted uppercase mb-1">{format(dates[dIdx], 'dd MMM')}</span>
                                                                <div className="flex items-center gap-2">
                                                                    <FiDownload size={12} className={totalFiles > 0 ? 'text-green-600' : 'text-muted/30'} />
                                                                    <span className={`text-[12px] font-black ${totalFiles > 0 ? 'text-card-text' : 'text-muted/20'}`}>{totalFiles}</span>
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                ) : (
                    <div className="bg-white rounded-[40px] shadow-card border border-eef0f8 p-16 text-center animate-in zoom-in duration-500">
                        <div className="w-24 h-24 bg-page text-brand/20 rounded-[32px] flex items-center justify-center mx-auto mb-8">
                            <FiCalendar size={48} />
                        </div>
                        <h3 className="text-2xl font-black text-card-text mb-4">Select Date Range</h3>
                        <p className="text-muted text-sm max-w-xs mx-auto font-medium leading-relaxed">
                            Please choose a start and end date above to generate your daily expense logging matrix.
                        </p>
                    </div>
                )
                }

                {/* Summary & Settlement Section */}
                {
                    dates.length > 0 && (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                            <div className="lg:col-span-8 space-y-8">
                                <div className="bg-white rounded-[40px] shadow-card border border-eef0f8 p-10 overflow-hidden relative">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-brand/5 rounded-bl-[100px] -mr-10 -mt-10" />
                                    <div className="flex items-center gap-4 mb-8">
                                        <div className="w-12 h-12 bg-page text-card-text rounded-2xl flex items-center justify-center">
                                            <FiInfo size={24} />
                                        </div>
                                        <h3 className="text-xl font-extrabold text-card-text tracking-tight uppercase tracking-widest">Additional <span className="text-brand">Remarks</span></h3>
                                    </div>
                                    <textarea
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        rows={5}
                                        placeholder="Annotate specific expense spikes or policy deviations here..."
                                        className="w-full px-8 py-6 bg-page border border-transparent rounded-[32px] text-[15px] font-bold text-card-text placeholder:text-muted/30 focus:bg-white focus:border-brand focus:ring-4 focus:ring-brand/5 outline-none transition-all resize-none"
                                    />
                                </div>

                                <div className="flex flex-col sm:flex-row gap-4 mt-8 md:mt-12 pt-8 md:pt-12 border-t border-eef0f8">
                                    <button
                                        onClick={() => handleSubmit(false)}
                                        disabled={loading || !isDraftStatus}
                                        className="flex-1 h-[60px] p-3 md:h-[72px] bg-white text-card-text border-2 border-eef0f8 rounded-[20px] md:rounded-[24px] text-[13px] md:text-[15px] font-black flex items-center justify-center gap-4 hover:bg-page hover:border-brand/20 transition-all active:scale-[0.98] disabled:opacity-50 group font-['Plus_Jakarta_Sans'] uppercase tracking-widest"
                                    >
                                        <FiSave size={20} className="group-hover:rotate-12 transition-transform" />
                                        {loading ? 'SYNCHRONIZING...' : 'UPDATE DRAFT'}
                                    </button>

                                    <button
                                        onClick={() => handleSubmit(true)}
                                        disabled={loading}
                                        className="flex-[1.5] p-3 h-[60px] md:h-[72px] bg-brand text-white rounded-[20px] md:rounded-[24px] text-[13px] md:text-[15px] font-black flex items-center justify-center gap-4 hover:bg-brand-dark shadow-xl shadow-brand/20 hover:shadow-2xl hover:shadow-brand/30 transition-all active:scale-[0.98] disabled:opacity-50 group tracking-widest font-['Plus_Jakarta_Sans'] uppercase"
                                    >
                                        <FiCheckCircle size={20} className="group-hover:scale-110 transition-transform" />
                                        {loading ? 'PROCESSING...' : 'Commit for Approval'}
                                    </button>

                                </div>
                            </div>

                            <div className="lg:col-span-4 space-y-6">
                                <div className="bg-white rounded-[40px] shadow-card border border-eef0f8 p-10 space-y-8">
                                    <div className="space-y-6">
                                        <div className="flex items-center justify-between p-6 bg-page rounded-[32px] border border-eef0f8/50">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 bg-white text-card-text rounded-2xl flex items-center justify-center shadow-sm">
                                                    <FiTrendingDown size={24} />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black text-muted uppercase tracking-widest">Total Claim</p>
                                                    <p className="text-lg font-black text-card-text">₹{calculateGrandTotal().toLocaleString('en-IN')}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between p-6 bg-orange-50/50 rounded-[32px] border border-orange-100/50">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 bg-white text-orange-600 rounded-2xl flex items-center justify-center shadow-sm">
                                                    <FiDollarSign size={24} />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black text-orange-400 uppercase tracking-widest">Adv Paid</p>
                                                    <div className="relative mt-1">
                                                        <span className="absolute left-0 top-1/2 -translate-y-1/2 text-orange-600 font-black">₹</span>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            value={advancePaid}
                                                            onKeyDown={(e) => {
                                                                if (["-", "+", "e", "E"].includes(e.key)) {
                                                                    e.preventDefault();
                                                                }
                                                            }}
                                                            onChange={(e) => {
                                                                const value = e.target.value;

                                                                if (value === '' || Number(value) >= 0) {
                                                                    setAdvancePaid(parseFloat(value) || 0);
                                                                }
                                                            }}
                                                            className="bg-transparent border-none outline-none pl-4 text-lg font-black text-orange-600 w-full"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className={`p-8 rounded-[32px] border-2 transition-all duration-500 shadow-sm ${calculateBalance() >= 0 ? 'bg-green-50 border-green-200' : 'bg-orange-50 border-orange-200'}`}>
                                            <p className="text-[11px] font-black uppercase tracking-[0.25em] text-muted mb-4 opacity-60">Net Settlement</p>
                                            <div className="flex flex-wrap items-end gap-3">
                                                <span className="text-3xl md:text-4xl font-black text-card-text tracking-tighter">₹{Math.abs(calculateBalance()).toLocaleString('en-IN')}</span>
                                                <span className={`text-[12px] font-black uppercase tracking-widest pb-1.5 px-3 py-1 rounded-lg ${calculateBalance() >= 0 ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                                                    {calculateBalance() >= 0 ? 'To Pay' : 'To Receive'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )
                }
            </div >

            {/* View Bills Modal */}
            <Dialog
                open={viewBillsModal.show && viewBillsModal.dateIndex !== null}
                onClose={() => setViewBillsModal({ show: false, dateIndex: null })}
                fullWidth
                maxWidth="lg"
                TransitionComponent={Fade}          // avoid the Grow/scale animation
                TransitionProps={{ timeout: 200 }}
                keepMounted={false}
                PaperProps={{ sx: { borderRadius: '16px' } }}
            >
                <DialogTitle sx={{ px: 3, py: 2.5 }}>
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-green-50 text-green-600 rounded-2xl flex items-center justify-center shadow-sm">
                            <FiDownload size={24} />
                        </div>
                        <div>
                            <h3 className="text-xl font-extrabold text-card-text tracking-tight">Expense Proofs <span className="text-green-600">Archive</span></h3>
                            <p className="text-muted text-[11px] font-bold uppercase tracking-wider mt-0.5">{dates[viewBillsModal.dateIndex] ? format(dates[viewBillsModal.dateIndex], 'EEEE, dd MMMM yyyy') : 'Unknown Date'}</p>
                        </div>
                    </div>
                </DialogTitle>
                <DialogContent dividers sx={{ p: 0 }}>
                    <div className="p-8 overflow-y-auto excel-scrollbar flex-1 bg-page/5">
                        {/* Existing Bills */}
                        {dailyExpenses[viewBillsModal.dateIndex]?.billAttachments?.length > 0 && (
                            <div className="mb-10">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-1.5 h-6 bg-green-500 rounded-full" />
                                    <h4 className="text-[13px] font-black text-card-text uppercase tracking-widest">Cloud Synchronized Proofs</h4>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {dailyExpenses[viewBillsModal.dateIndex].billAttachments.map((att, idx) => {
                                        let fileUrl = att.url || att.imagePath || att.image_path || att.path || att;
                                        if (typeof fileUrl === 'string' && !fileUrl.startsWith('http') && !fileUrl.startsWith('blob') && !fileUrl.startsWith('data')) {
                                            const host = (process.env.REACT_APP_API_URL || 'https://api.inventory.indianrailwayads.com').replace(/\/$/, '').replace(/\/api$/, '');
                                            fileUrl = `${host}/${fileUrl.startsWith('/') ? fileUrl.slice(1) : fileUrl}`;
                                        }

                                        const fileName = att.filename || att.name || `Archived-Bill-${idx + 1}`;
                                        const isImage = typeof fileUrl === 'string' && (
                                            fileUrl.match(/\.(jpg|jpeg|png|gif|webp|heic|raw|tiff|jfif)/i) ||
                                            fileUrl.includes('image') ||
                                            fileUrl.startsWith('data:image') ||
                                            fileUrl.startsWith('blob:')
                                        );
                                        const isPdf = typeof fileUrl === 'string' && fileUrl.match(/\.pdf/i);

                                        return (
                                            <div key={idx} className="group bg-white rounded-[24px] border border-eef0f8 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                                                <div className="p-4 bg-page/30 border-b border-eef0f8 flex items-center justify-between">
                                                    <div className="truncate shrink-0 max-w-[70%]">
                                                        <p className="text-[12px] font-bold text-card-text truncate">{fileName}</p>
                                                        <p className="text-[10px] text-muted font-black uppercase tracking-widest mt-0.5">Verified</p>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.stopPropagation(); setPreviewImage(fileUrl); }}
                                                            className="p-2 bg-white text-slate-600 rounded-xl hover:bg-slate-600 hover:text-white transition-all"
                                                        >
                                                            <FiEye size={14} />
                                                        </button>
                                                        <button onClick={() => downloadFile(fileUrl, fileName)} className="p-2 bg-white text-brand rounded-xl hover:bg-brand hover:text-white transition-all">
                                                            <FiDownload size={14} />
                                                        </button>
                                                        {canDeleteBills && (
                                                            <button
                                                                type="button"
                                                                onClick={() => requestRemoveExistingBillAttachment(viewBillsModal.dateIndex, idx, fileName, att.category || att.itemKey || att.key)}
                                                                className="p-2 bg-white text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all"
                                                            >
                                                                <FiTrash2 size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="aspect-[16/10] bg-page/20 flex items-center justify-center p-4">
                                                    {isImage ? (
                                                        <img
                                                            src={fileUrl}
                                                            alt={fileName}
                                                            className="max-w-full max-h-full object-contain rounded-lg shadow-md group-hover:scale-105 transition-transform duration-700"
                                                            onError={(e) => {
                                                                try {
                                                                    const img = e.target;
                                                                    if (!img.dataset?.fallbackTried) {
                                                                        img.dataset.fallbackTried = '1';
                                                                        const alt = typeof fileUrl === 'string' ? fileUrl.replace('/upload/', '/uploads/') : fileUrl;
                                                                        if (alt && alt !== fileUrl) img.src = alt;
                                                                    }
                                                                } catch (err) { /* swallow */ }
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className="text-center">
                                                            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 ${isPdf ? 'bg-red-50 text-red-500' : 'bg-gray-100 text-gray-500'}`}>
                                                                <FiDownload size={32} />
                                                            </div>
                                                            <p className="text-[11px] font-black text-muted uppercase tracking-wider">{isPdf ? 'PDF DOCUMENT' : 'GENERIC FILE'}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* New Uploads */}
                        {uploadedFiles.get(viewDateKey)?.length > 0 && (
                            <div>
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-1.5 h-6 bg-brand rounded-full" />
                                    <h4 className="text-[13px] font-black text-card-text uppercase tracking-widest">Pending Uploads <span className="text-brand">(NEW)</span></h4>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {uploadedFiles.get(viewDateKey).map((item, idx) => {
                                        const file = item.file || item;
                                        const fileName = item.name || file.name;
                                        const fileType = item.type || file.type;

                                        return (
                                            <div key={idx} className="group bg-white rounded-[24px] border-2 border-dashed border-brand/20 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
                                                <div className="p-4 bg-brand/[0.02] border-b border-brand/10 flex items-center justify-between">
                                                    <div className="truncate shrink-0 max-w-[70%]">
                                                        <p className="text-[12px] font-bold text-card-text truncate">{fileName}</p>
                                                        <p className="text-[10px] text-brand font-black uppercase tracking-widest mt-0.5">Ready to sync</p>
                                                    </div>
                                                    <button onClick={() => removeFile(viewBillsModal.dateIndex, item.uploadId, idx)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all">
                                                        <FiTrash2 size={16} />
                                                    </button>
                                                </div>
                                                <div className="aspect-[16/10] bg-page/20 flex items-center justify-center p-4">
                                                    {fileType.startsWith('image/') ? (
                                                        <img src={URL.createObjectURL(file)} alt={fileName} className="max-w-full max-h-full object-contain rounded-lg shadow-md group-hover:scale-105 transition-transform duration-700" />
                                                    ) : (
                                                        <div className="text-center">
                                                            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                                                <FiDownload size={32} />
                                                            </div>
                                                            <p className="text-[11px] font-black text-muted uppercase tracking-wider">PDF DOCUMENT</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {!(dailyExpenses[viewBillsModal.dateIndex]?.billAttachments?.length > 0) && !(uploadedFiles.get(viewDateKey)?.length > 0) && (
                            <div className="text-center py-20 bg-white rounded-[32px] border border-dashed border-eef0f8">
                                <div className="w-20 h-20 bg-page text-muted/20 rounded-3xl flex items-center justify-center mx-auto mb-6">
                                    <FiUpload size={32} />
                                </div>
                                <h4 className="text-lg font-black text-card-text mb-2">No Proofs Found</h4>
                                <p className="text-sm text-muted font-medium max-w-[240px] mx-auto">Upload bills or scan copies for this date to appear here.</p>
                            </div>
                        )}
                    </div>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2.5 }}>
                    <Button onClick={() => setViewBillsModal({ show: false, dateIndex: null })} variant="outlined">Close Archive</Button>
                </DialogActions>
            </Dialog>

            {
                deleteEntryConfirm.show && (
                    <div className="fixed inset-0 bg-card-text/60 backdrop-blur-md flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-300">
                        <div className="bg-white rounded-[40px] max-w-md w-full shadow-2xl border border-eef0f8 overflow-hidden scale-in-center relative">
                            <div className="absolute top-0 left-0 w-full h-2 bg-red-600" />

                            <div className="p-10">
                                <div className="w-20 h-20 bg-red-50 text-red-600 rounded-[32px] flex items-center justify-center mb-8 shadow-sm">
                                    <FiTrash2 size={40} />
                                </div>
                                <h3 className="text-2xl font-black text-card-text tracking-tight mb-4">Delete Entry?</h3>
                                <p className="text-muted font-bold text-sm leading-relaxed mb-8">
                                    Are you sure you want to delete <span className="text-card-text">{deleteEntryConfirm.label}</span>? This expense entry and its attached bill will be removed once you click Update Draft.
                                </p>

                                <div className="flex gap-4">
                                    <button
                                        onClick={() => setDeleteEntryConfirm({ show: false, dateIndex: null, category: null, entryIndex: 0, label: '' })}
                                        className="flex-1 h-14 bg-page text-card-text rounded-[20px] text-[13px] font-black uppercase tracking-widest hover:bg-eef0f8 transition-all active:scale-95"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={confirmDeleteExpenseEntry}
                                        className="flex-[1.5] h-14 bg-red-600 text-white rounded-[20px] text-[13px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:shadow-xl hover:shadow-red-600/30 transition-all active:scale-95"
                                    >
                                        Confirm Delete
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            {
                noBillsConfirm && (
                    <div className="fixed inset-0 bg-card-text/60 backdrop-blur-md flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-300">
                        <div className="bg-white rounded-[40px] max-w-md w-full shadow-2xl border border-eef0f8 overflow-hidden scale-in-center relative">
                            <div className="absolute top-0 left-0 w-full h-2 bg-red-600" />

                            <div className="p-10">
                                <div className="w-20 h-20 bg-red-50 text-red-600 rounded-[32px] flex items-center justify-center mb-8 shadow-sm">
                                    <FiAlertTriangle size={40} />
                                </div>
                                <h3 className="text-2xl font-black text-card-text tracking-tight mb-4">All Bills Removed</h3>
                                <p className="text-muted font-bold text-sm leading-relaxed mb-8">
                                    All bills for this trip have been deleted. Are you sure you want to save this draft with no proofs attached to this entire trip expense?
                                </p>

                                <div className="flex gap-4">
                                    <button
                                        onClick={() => setNoBillsConfirm(false)}
                                        className="flex-1 h-14 bg-page text-card-text rounded-[20px] text-[13px] font-black uppercase tracking-widest hover:bg-eef0f8 transition-all active:scale-95"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={() => {
                                            setNoBillsConfirm(false);
                                            handleSubmit(false, true);
                                        }}
                                        className="flex-[1.5] h-14 bg-red-600 text-white rounded-[20px] text-[13px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:shadow-xl hover:shadow-red-600/30 transition-all active:scale-95"
                                    >
                                        Remove & Save
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Delete Confirmation Modal */}
            {
                deleteModal && (
                    <div className="fixed inset-0 bg-card-text/60 backdrop-blur-md flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-300">
                        <div className="bg-white rounded-[40px] max-w-lg w-full shadow-2xl border border-eef0f8 overflow-hidden scale-in-center relative">
                            <div className="absolute top-0 left-0 w-full h-2 bg-red-600" />

                            <div className="p-10">
                                <div className="w-20 h-20 bg-red-50 text-red-600 rounded-[32px] flex items-center justify-center mb-8 shadow-sm">
                                    <FiTrash2 size={40} />
                                </div>
                                <h3 className="text-2xl font-black text-card-text tracking-tight mb-4">Delete Record?</h3>
                                <p className="text-muted font-bold text-sm leading-relaxed mb-8">
                                    This action is irreversible. The expense report will be permanently purged from the active records. Please specify a reason.
                                </p>

                                <div className="space-y-4 mb-10">
                                    <label className="text-[10px] font-black text-muted uppercase tracking-widest ml-1">REASON FOR DELETION <span className="text-red-500">*</span></label>
                                    <textarea
                                        value={deleteReason}
                                        onChange={(e) => setDeleteReason(e.target.value)}
                                        placeholder="e.g., Erroneous duplicate or policy mismatch..."
                                        className="w-full px-6 py-4 bg-page border border-transparent rounded-[24px] text-sm font-bold text-card-text focus:bg-white focus:border-red-600 focus:ring-4 focus:ring-red-600/5 outline-none transition-all resize-none"
                                        rows={4}
                                        disabled={deleting}
                                    />
                                </div>

                                <div className="flex gap-4">
                                    <button
                                        onClick={() => { setDeleteModal(false); setDeleteReason(''); }}
                                        className="flex-1 h-14 bg-page text-card-text rounded-[20px] text-[13px] font-black uppercase tracking-widest hover:bg-eef0f8 transition-all active:scale-95"
                                        disabled={deleting}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleDelete}
                                        disabled={!deleteReason.trim() || deleting}
                                        className="flex-[1.5] h-14 bg-red-600 text-white rounded-[20px] text-[13px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:shadow-xl hover:shadow-red-600/30 transition-all active:scale-95 disabled:opacity-50"
                                    >
                                        {deleting ? 'PURGING...' : 'Confirm Purge'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            {
                deleteBillConfirm.show && (
                    <div className="fixed inset-0 bg-card-text/60 backdrop-blur-md flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-300">
                        <div className="bg-white rounded-[40px] max-w-md w-full shadow-2xl border border-eef0f8 overflow-hidden scale-in-center relative">
                            <div className="absolute top-0 left-0 w-full h-2 bg-red-600" />

                            <div className="p-10">
                                <div className="w-20 h-20 bg-red-50 text-red-600 rounded-[32px] flex items-center justify-center mb-8 shadow-sm">
                                    <FiTrash2 size={40} />
                                </div>
                                <h3 className="text-2xl font-black text-card-text tracking-tight mb-4">Delete Bill?</h3>
                                <p className="text-muted font-bold text-sm leading-relaxed mb-8">
                                    Are you sure you want to delete <span className="text-card-text">{deleteBillConfirm.fileName}</span> ({deleteBillConfirm.category})? This will be removed once you click Update Draft.
                                </p>

                                <div className="flex gap-4">
                                    <button
                                        onClick={() => setDeleteBillConfirm({ show: false, dateIndex: null, attachmentIndex: null, fileName: '', category: '' })}
                                        className="flex-1 h-14 bg-page text-card-text rounded-[20px] text-[13px] font-black uppercase tracking-widest hover:bg-eef0f8 transition-all active:scale-95"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={confirmRemoveExistingBillAttachment}
                                        className="flex-[1.5] h-14 bg-red-600 text-white rounded-[20px] text-[13px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:shadow-xl hover:shadow-red-600/30 transition-all active:scale-95"
                                    >
                                        Confirm Delete
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar({ ...snackbar, open: false })}
                    severity={snackbar.severity}
                    sx={{
                        width: '100%',
                        borderRadius: '24px',
                        fontWeight: 'bold',
                        textTransform: 'uppercase',
                        fontSize: '0.75rem',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                        border: `2px solid ${snackbar.severity === 'success' ? '#4caf50' : snackbar.severity === 'error' ? '#f44336' : snackbar.severity === 'warning' ? '#ff9800' : '#2196f3'}`
                    }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
            {previewImage && createPortal(
                <div
                    className="fixed inset-0 bg-black/60 flex items-center justify-center p-4"
                    style={{ zIndex: 2000 }}
                    onClick={() => setPreviewImage(null)}
                >
                    <div
                        className="relative bg-transparent"
                        style={{
                            width: '100%',
                            height: '100%',
                            maxWidth: '98vw',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={() => setPreviewImage(null)}
                            className="absolute right-2 top-2 z-20 p-2 bg-white rounded-full shadow"
                        >
                            <FiX />
                        </button>
                        <img
                            src={previewImage}
                            alt="Preview"
                            style={{
                                maxWidth: '100%',
                                maxHeight: '100%',
                                objectFit: 'contain',
                                borderRadius: '8px',
                                boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
                            }}
                            onError={(e) => console.error('Preview image failed:', previewImage, e)}
                            onLoad={() => console.log('Preview image loaded OK')}
                        />
                    </div>
                </div>,
                document.body
            )}
        </div >
    );
};

export default EditExpenses;
