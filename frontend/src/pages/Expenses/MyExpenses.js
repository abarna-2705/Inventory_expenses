import React from 'react'
import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { expensesAPI } from '../../services/api';
import { Link } from 'react-router-dom';
import JSZip from 'jszip';
import { format } from 'date-fns';
import { FiArrowLeft, FiEdit, FiPlus, FiTrash, FiCheckCircle, FiFile, FiDownload, FiImage, FiCalendar, FiXCircle, FiClock, FiEye, FiPaperclip, FiChevronDown, FiCheck, FiFileText, FiPrinter, FiTrash2, FiChevronUp, FiX, FiChevronRight, FiAlertCircle, FiCornerUpLeft, FiSearch, FiFilter, FiDollarSign, FiTrendingDown } from 'react-icons/fi';
import { useSelector } from 'react-redux';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Snackbar, Alert, Dialog, DialogTitle, DialogContent, IconButton, Box, Typography, useMediaQuery } from '@mui/material';
import { downloadBlob } from '../../utils/mobileDownload';

const StatCard = ({ title, value, icon: Icon, color = 'blue' }) => {
    // We'll use a consistent premium blue for all cards to match ho_assets,
    // but we can vary the corner pattern color based on the icon's role
    const patternColors = {
        blue: '#ffae1f',
        green: '#10b981',
        orange: '#ff4d4d'
    };
    const patternColor = patternColors[color] || '#ffae1f';

    return (
        <div className="bg-[#0085db] rounded-[24px] p-4 sm:p-5 xl:p-8 flex items-center relative overflow-hidden transition-all duration-300 group hover:translate-y-[-4px] hover:shadow-[0_12px_24px_rgba(0,133,219,0.3)]">
            {/* Decorative SVG Patterns from ho_assets */}
            <div className="absolute top-0 right-0 w-[110px] h-[110px] pointer-events-none">
                <svg width="110" height="110" viewBox="0 0 110 110" fill="none" className="absolute -top-2.5 -right-2.5 opacity-15">
                    <path d="M110 0C110 0 90 5 70 30C50 55 50 85 70 100C90 115 110 110 110 110V0Z" fill="white" />
                </svg>
                <svg width="90" height="100" viewBox="0 0 90 100" fill="none" className="absolute top-0 right-0">
                    <path d="M90 0C90 0 75 0 60 15C45 30 45 60 60 80C75 100 90 100 90 100V0Z" fill={patternColor} />
                    <path d="M90 0C90 0 80 5 70 20C60 35 60 55 70 70C80 85 90 85 90 85V0Z" fill="white" opacity="0.1" />
                </svg>
            </div>

            <div className="relative z-10 flex items-center w-full overflow-hidden">
                <div className="w-8 h-8 xl:w-16 xl:h-16 rounded-[10px] xl:rounded-[18px] flex items-center justify-center border-[1.5px] xl:border-2 border-white/80 bg-transparent text-white mr-3 sm:mr-4 xl:mr-8 shrink-0 transition-transform group-hover:scale-110 duration-500">
                    <Icon className="w-4 h-4 xl:w-8 xl:h-8" />
                </div>
                <div className="min-w-0 flex-1">
                    <h4 className="text-[18px] sm:text-[22px] xl:text-[28px] font-black text-white leading-tight tabular-nums mb-1 xl:mb-1.5 break-words">{value}</h4>
                    <p className="text-white text-[11px] xl:text-[15px] font-bold uppercase tracking-widest opacity-90 truncate" title={title}>{title}</p>
                </div>
            </div>
        </div>
    );
};

const MyExpenses = () => {
    const params = useParams();
    const router = useNavigate();
    const [expense, setExpense] = useState(null);
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [approving, setApproving] = useState(false);
    const [rejecting, setRejecting] = useState(false);
    const [returning, setReturning] = useState(false);
    const [approvalModal, setApprovalModal] = useState({
        show: false,
        action: null
    });
    const navigate = useNavigate();
    const authUser = useSelector((state) => state.auth.user);
    const [approvalComments, setApprovalComments] = useState('');
    const [transactionRef, setTransactionRef] = useState('');
    const [billsModal, setBillsModal] = useState({
        show: false,
        dateIndex: null,
        date: ''
    });
    const [deleteModal, setDeleteModal] = useState(false);
    const [deleteReason, setDeleteReason] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const [expandedRowItem, setExpandedRowItem] = useState(null);
    const isLaptopOrTablet = useMediaQuery('(max-width:1200px)');
    const isMobile = useMediaQuery('(max-width:899px)');
    const isThreeCardsRow = useMediaQuery('(min-width:900px) and (max-width:1200px)');
    const isSummaryColumn = useMediaQuery('(min-width:1023px) and (max-width:1250px)');
    const [matchingRequests, setMatchingRequests] = useState({
        advance: [],
        travel: [],
        accommodation: []
    });
    const [matchingLoading, setMatchingLoading] = useState(false);

    const toggleRowItem = (id) => {
        setExpandedRowItem(expandedRowItem === id ? null : id);
    };

    // Safe date formatting helper
    const getParsedDate = (dateStr) => {
        if (typeof dateStr === 'string' && dateStr.match(/^\d{2}-\d{2}-\d{4}$/)) {
            const [day, month, year] = dateStr.split('-');
            return new Date(`${year}-${month}-${day}`);
        }
        return new Date(dateStr);
    };

    const safeFormat = (dateValue, formatStr, fallback = 'N/A') => {
        if (!dateValue) return fallback;
        const d = getParsedDate(dateValue);
        if (isNaN(d.getTime())) return fallback;
        try {
            return format(d, formatStr);
        } catch (e) {
            return fallback;
        }
    };

    const parseAmount = (value) => {
        if (value === null || value === undefined || value === '') return 0;
        if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
        const cleaned = String(value).replace(/,/g, '').trim();
        const parsed = Number(cleaned);
        return Number.isFinite(parsed) ? parsed : 0;
    };

    const getAdvancePaidAmount = (exp) => parseAmount(exp?.advancePaid ?? exp?.advance_paid ?? 0);
    const getImportedSettlementAmount = (exp) => parseAmount(exp?.importedSettlement ?? exp?.imported_settlement ?? 0);

    const getRequestAmount = (req) => {
        const candidates = [
            req?.approvedAmount,
            req?.approved_amount,
            req?.totalAmount,
            req?.total_amount,
            req?.amount,
            req?.paymentCleared?.finalAmount,
            req?.paymentCleared?.amount,
        ];

        for (const candidate of candidates) {
            const amount = parseAmount(candidate);
            if (amount > 0) return amount;
        }
        return 0;
    };


    useEffect(() => {
        if (authUser) {
            setUser(authUser);
        }
        if (params.id) {
            fetchExpense();
        }
    }, [params.id, authUser]);
    const [notes, setNotes] = useState('');

    const normalizeBaseApiUrl = (value) => {
        if (!value || typeof value !== 'string') return '';
        let url = value.trim();
        url = url.replace(/^(https?):\/(?!\/)/i, '$1://');
        url = url.replace(/^(https?):\/\/\./i, '$1://');
        if (url.startsWith('//')) url = `https:${url}`;
        return url.replace(/\/$/, '');
    };

    const IMAGE_BASE_URL = normalizeBaseApiUrl(
        process.env.REACT_APP_IMAGE_URL || process.env.IMAGE_URL
    ) || 'https://api.inventory.indianrailwayads.com';
    const BASE_URL = `${IMAGE_BASE_URL}/`;

    const normalizeUrl = (value) => {
        if (!value || typeof value !== 'string') return '';
        let url = value.trim();
        url = url.replace(/^(https?):\/(?!\/)/i, '$1://');
        url = url.replace(/^(https?):\/\/\./i, '$1://');
        if (url.startsWith('//')) url = `https:${url}`;
        return url;
    };

    const getFileUrl = (at) => {
        if (!at) return '';
        const rawValue = typeof at === 'string'
            ? at
            : (at.imagePath || at.image_path || at.path || at.url || '');

        const path = normalizeUrl(rawValue);
        if (!path) return '';

        if (/^https?:\/\//i.test(path)) return path;

        const cleanedPath = path.replace(/^\/+/, '');

        try {
            return new URL(cleanedPath, BASE_URL).toString();
        } catch (error) {
            return `${BASE_URL}${cleanedPath}`;
        }
    };

    const isLikelyImage = (attachment, fileUrl = '') => {
        const toLower = (v) => String(v || '').toLowerCase();
        const stripParams = (v) => String(v || '').split('?')[0].split('#')[0];
        const imageExtPattern = /\.(jpg|jpeg|png|gif|webp|bmp|svg|avif|heic|heif|jfif)$/i;

        const urlPath = stripParams(fileUrl);
        const imagePath = stripParams(toLower(attachment?.imagePath || attachment?.image_path || attachment?.path || attachment?.url || ''));
        const originalName = toLower(attachment?.originalName || attachment?.filename || attachment?.name || '');

        if (imageExtPattern.test(urlPath)) return true;
        if (imageExtPattern.test(imagePath)) return true;
        if (imageExtPattern.test(originalName)) return true;

        // If it's explicitly a PDF path/name, treat as non-image.
        const pdfPattern = /\.pdf$/i;
        if (pdfPattern.test(urlPath) || pdfPattern.test(imagePath) || pdfPattern.test(originalName)) return false;

        // Default to image for uploaded bill evidence when type is unknown (common on mobile APK URLs).
        return true;
    };

    const getBillState = (item, dailyExpense) => {
        const sourceRaw = String(item?.BillSource ?? item?.billSource ?? item?.hasBill ?? '').trim().toLowerCase();
        const itemBills = Array.isArray(item?.billAttachments) ? item.billAttachments : [];
        const dayBills = Array.isArray(dailyExpense?.billAttachments) ? dailyExpense.billAttachments : [];

        const hasBill = itemBills.length > 0
            || dayBills.length > 0
            || ['yes', 'y', 'true', '1', 'available', 'present'].includes(sourceRaw);
        const noBill = !hasBill && ['no', 'n', 'false', '0', 'none', 'missing'].includes(sourceRaw);

        return { hasBill, noBill };
    };

    const getDailyBillAttachments = (dailyExpense) => {
        if (!dailyExpense) return [];

        const list = [];
        const pushUnique = (att) => {
            const url = getFileUrl(att);
            if (!url) return;
            const exists = list.some((x) => getFileUrl(x) === url);
            if (!exists) list.push(att);
        };

        const dayBills = Array.isArray(dailyExpense.billAttachments) ? dailyExpense.billAttachments : [];
        dayBills.forEach(pushUnique);

        const extractedItems = Array.isArray(dailyExpense.extractedItems) ? dailyExpense.extractedItems : [];
        extractedItems.forEach((item, idx) => {
            if (!item?.imagePath) return;
            pushUnique({
                imagePath: item.imagePath,
                originalName: item.originalName || item.filename || `bill_${idx + 1}`,
            });
        });

        return list;
    };

    const openFileForView = (fileUrl) => {
        if (!fileUrl) return;
        // Never use window.location.href — it navigates away
        const opened = window.open(fileUrl, '_blank', 'noopener,noreferrer');
        if (!opened) {
            // Pop-up blocked fallback: create a temporary <a> and click it
            const a = document.createElement('a');
            a.href = fileUrl;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
    };


    const fetchExpense = async () => {
        try {
            const response = await expensesAPI.getExpenseById(params.id);

            console.log('Fetched expense:', response.data.expense);
            console.log('Attachments:', response.data.expense?.attachments);
            console.log('Daily expenses:', response.data.expense?.dailyExpenses);

            const data = response.data.expense;
            if (data) {
                if (typeof data.dailyExpenses === 'string') {
                    try { data.dailyExpenses = JSON.parse(data.dailyExpenses); } catch (e) { data.dailyExpenses = []; }
                }
                if (typeof data.attachments === 'string') {
                    try { data.attachments = JSON.parse(data.attachments); } catch (e) { data.attachments = []; }
                }
                // Parse renewal metadata
                ['renewal_data', 'wifi_plan'].forEach(field => {
                    if (typeof data[field] === 'string') {
                        try { data[field] = JSON.parse(data[field]); } catch (e) { data[field] = null; }
                    }
                });

                // Parse approval stages
                ['managerApproval', 'financeApproval', 'ceoApproval', 'paymentCleared'].forEach(field => {
                    if (typeof data[field] === 'string') {
                        try { data[field] = JSON.parse(data[field]); } catch (e) { data[field] = null; }
                    }
                });
            }
            setExpense(data);
            if (data) {
                fetchMatchingRequests(data);
            }
        } catch (error) {
            console.error('Error fetching expense:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchMatchingRequests = async (expenseData) => {
        try {
            setMatchingLoading(true);
            const params = {
                purpose: expenseData.title,
                city: expenseData.city,
                startDate: expenseData.startDate,
                endDate: expenseData.endDate,
                userId: expenseData.userId
            };
            const response = await expensesAPI.getMatchingRequests(params);
            if (response.data.success) {
                setMatchingRequests({
                    advance: response.data.advanceRequests || [],
                    travel: response.data.travelRequests || [],
                    accommodation: response.data.accommodationRequests || []
                });
            }
        } catch (error) {
            console.error('Error fetching matching requests:', error);
        } finally {
            setMatchingLoading(false);
        }
    };

    const isAlreadyImported = (request, type) => {
        if (!expense || !expense.dailyExpenses) return false;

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

        // Flatten all items from all days
        const allItems = expense.dailyExpenses.flatMap(day => day.extractedItems || []);

        return allItems.some((item) => {
            const importedId = normalize(item?.importedFromId);
            const importedType = normalize(item?.importedFromType);
            const desc = normalize(item?.description || item?.Description || '');

            // Legacy matching with explicit metadata
            if (requestKeys.includes(importedId)) {
                if (!importedType) return true;
                if (validTypeAliases.includes(importedType)) return true;
            }

            // New flow fallback: detect by request code in description text
            if (requestKeys.some((key) => desc.includes(key))) return true;

            // Last fallback by type prefix in description
            return expectedCodePrefixes.some((prefix) => desc.includes(`imported from ${prefix}`));
        });
    };

    const openBillsModal = (dateIndex, date) => {
        const safeIndex = Number.isInteger(Number(dateIndex)) ? Number(dateIndex) : null;
        if (safeIndex === null) return;
        setBillsModal({ show: true, dateIndex: safeIndex, date });
    };

    const closeBillsModal = () => {
        setBillsModal({ show: false, dateIndex: null, date: '' });
    };

    const handleDelete = async () => {
        if (!deleteReason.trim()) {
            setSnackbar({ open: true, message: 'Please provide a reason for deletion', severity: 'warning' });
            return;
        }

        setDeleting(true);
        try {
            await expensesAPI.deleteExpense(expense.id, deleteReason.trim());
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

    const handleExportExcel = () => {
        const data = (expense.dailyExpenses || [])
            .flatMap(d => d.extractedItems || [])
            .map((item, idx) => {
                // Main columns for Excel
                const rowData = {
                    "S.No": idx + 1,
                    "Date": item.date || '',
                    "Description": item.description || '',
                    "Category": item.category || '',
                    "Type": item.type || '',
                    "Travel Route": (item.from && item.to ? `${item.from} -> ${item.to}` : (item.from || item.to || '')),
                    "Total Amount": item.totalAmount || 0
                };

                // Add balance extracted fields (excluding technical fields)
                const mainFields = [
                    'id', 'date', 'description', 'category', 'type', 'amount',
                    'totalamount', 'total_amount', 'from', 'to', 'travelroute',
                    'travel_route', 'source', 'destination', 'imagepath', 'billsource'
                ];

                Object.entries(item).forEach(([k, v]) => {
                    const keyLower = k.toLowerCase().replace(/[\s_]/g, '');
                    if (!mainFields.includes(keyLower) && !k.startsWith('_') && v !== '' && v !== null && v !== '—') {
                        // Create a clean header name (e.g. pnr_no -> Pnr No)
                        const header = k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                        rowData[header] = v;
                    }
                });

                return rowData;
            });

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "Daily Breakdown");

        const excelBuffer = XLSX.write(workbook, {
            bookType: 'xlsx',
            type: 'array'
        });

        const fileData = new Blob([excelBuffer], {
            type: 'application/octet-stream'
        });

        downloadBlob(fileData, 'Daily_Breakdown.xlsx');
    };

    const canApprove = () => {
        if (!user || !expense) return false;
        const role = user.role;           // STAFF | MANAGER | CEO | ADMIN
        const dept = user.department;

        // The expense's creator's department (from included user association)
        const creatorDept = expense.user?.department;

        switch (expense.status) {
            case 'pending_manager':
                // Dept MANAGER of the same dept as the creator, or ADMIN/CEO
                return (
                    (role === 'MANAGER' && dept === creatorDept) ||
                    role === 'ADMIN' ||
                    role === 'CEO'
                );
            case 'pending_finance':
                // Accounts STAFF (Finance) or ADMIN
                return (role === 'STAFF' && dept === 'Accounts') || role === 'ADMIN';
            case 'pending_ceo':
                // CEO or ADMIN
                return role === 'CEO' || role === 'ADMIN';
            case 'pending_payment':
                // Accounts MANAGER (Finance Head) or ADMIN
                return (role === 'MANAGER' && dept === 'Accounts') || role === 'ADMIN';
            default:
                return false;
        }
    };

    const handleApprovalAction = async () => {
        if (!approvalModal.action) return;

        try {
            if (approvalModal.action === 'approve') {
                setApproving(true);
                // For payment clearance, include transaction reference
                if (expense.status === 'pending_payment') {
                    await expensesAPI.approveExpense(expense.id, approvalComments, transactionRef);
                } else {
                    await expensesAPI.approveExpense(expense.id, approvalComments);
                }
                setSnackbar({ open: true, message: 'Expense approved successfully', severity: 'success' });
            } else if (approvalModal.action === 'reject') {
                setRejecting(true);
                await expensesAPI.rejectExpense(expense.id, approvalComments);
                setSnackbar({ open: true, message: 'Expense rejected successfully', severity: 'success' });
            } else if (approvalModal.action === 'return') {
                if (!approvalComments.trim()) {
                    setSnackbar({ open: true, message: 'Please provide remarks for returning the expense', severity: 'warning' });
                    return;
                }
                setReturning(true);
                await expensesAPI.returnExpense(expense.id, approvalComments);
                setSnackbar({ open: true, message: 'Expense returned for correction', severity: 'success' });
            }

            // Refresh expense data
            await fetchExpense();
            setApprovalModal({ show: false, action: null });
            setApprovalComments('');
            setTransactionRef('');
        } catch (error) {
            console.error('Approval action error:', error);
            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to perform action', severity: 'error' });
        } finally {
            setApproving(false);
            setRejecting(false);
            setReturning(false);
        }
    };

    const downloadAllBillsAsZip = async () => {
        if (billsModal.dateIndex === null || !expense.dailyExpenses) return;

        const dailyExpense = expense.dailyExpenses[billsModal.dateIndex];
        const bills = getDailyBillAttachments(dailyExpense);

        if (bills.length === 0) {
            setSnackbar({ open: true, message: 'No bills to download', severity: 'warning' });
            return;
        }

        try {
            const zip = new JSZip();
            const date = new Date(dailyExpense.date).toLocaleDateString().replace(/\//g, '-');

            // Fetch all bills and add to ZIP
            for (let i = 0; i < bills.length; i++) {
                const bill = bills[i];
                const url = getFileUrl(bill);

                try {
                    const response = await fetch(url);
                    const blob = await response.blob();
                    const filename = bill.filename || `bill_${i + 1}.jpg`;
                    zip.file(filename, blob);
                } catch (error) {
                    console.error(`Error downloading bill ${i + 1}:`, error);
                }
            }

            // Generate and download ZIP
            const content = await zip.generateAsync({ type: 'blob' });
            downloadBlob(content, `bills_${date}.zip`);
        } catch (error) {
            console.error('Error creating ZIP:', error);
            setSnackbar({ open: true, message: 'Failed to download bills as ZIP', severity: 'error' });
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'approved': return 'bg-green-100 text-green-800';
            case 'rejected':
            case 'on_hold': return 'bg-red-100 text-red-800';
            case 'returned': return 'bg-orange-100 text-orange-800';
            case 'pending':
            case 'pending_manager':
            case 'pending_finance':
            case 'pending_ceo':
            case 'pending_payment': return 'bg-yellow-100 text-yellow-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const getStatusLabel = (status) => {
        const labels = {
            draft: 'DRAFT',
            pending: 'PENDING APPROVAL',
            pending_manager: 'PENDING MANAGER APPROVAL',
            pending_finance: 'PENDING FINANCE APPROVAL',
            pending_ceo: 'PENDING CEO APPROVAL',
            pending_payment: 'PENDING PAYMENT CLEARANCE',
            approved: 'APPROVED',
            on_hold: 'ON HOLD',
            rejected: 'REJECTED',
            returned: 'RETURNED FOR CORRECTION',
        };
        return labels[status] || status.replace(/_/g, ' ').toUpperCase();
    };

    // ─── Summary Report helpers ────────────────────────────────────────────────
    const getDayCategoryTotals = (day) => {
        let accommodation = 0, food = 0, travel = 0, misc = 0;
        let prepaidAccommodation = 0, prepaidFood = 0, prepaidTravel = 0, prepaidMisc = 0;

        if (day.extractedItems && day.extractedItems.length > 0) {
            // Aggregate from Granular Line Items (AI or Batch process)
            day.extractedItems.forEach(item => {
                const amt = Number(item.totalAmount || item.amount) || 0;
                const cat = (item.category || "").toLowerCase();
                const type = (item.type || "").toLowerCase();
                const desc = (item.description || "").toLowerCase();
                const isPrepaid = item._isImported || item.importedFromId || false;

                // Accommodation: Lodging, Hotel, Room Rent
                if (cat.includes('lodging') || cat.includes('hotel') || cat.includes('accommodation') || type.includes('hotel') || type.includes('lodging')) {
                    accommodation += amt;
                    if (isPrepaid) prepaidAccommodation += amt;
                }
                // Meals: Food, Meal, Breakfast, Lunch, Dinner, Water, Snacks
                else if (
                    cat.includes('meal') || cat.includes('food') || cat.includes('restaurant') ||
                    cat.includes('lunch') || cat.includes('dinner') || cat.includes('breakfast') ||
                    cat.includes('water') || cat.includes('snacks') || cat.includes('beverage') ||
                    type.includes('meal') || type.includes('food') || type.includes('lunch') ||
                    type.includes('dinner') || type.includes('breakfast') || type.includes('water')
                ) {
                    food += amt;
                    if (isPrepaid) prepaidFood += amt;
                }
                // Travel (Inter-city/Main): Flight, Train, Bus (Inter-city), Air Travel
                else if (
                    cat.includes('air') || cat.includes('flight') || cat.includes('train') ||
                    (cat.includes('travel') && !cat.includes('local')) ||
                    type.includes('air') || type.includes('flight') || type.includes('train') ||
                    desc.includes('flight') || desc.includes('ticket')
                ) {
                    // Refine Local check: Even if it says "travel", if it's local transport, it's MISC
                    if (cat.includes('local') || cat.includes('cab') || cat.includes('auto') || cat.includes('metro') || cat.includes('taxi') ||
                        type.includes('cab') || type.includes('auto') || type.includes('metro') || type.includes('taxi')) {
                        misc += amt;
                        if (isPrepaid) prepaidMisc += amt;
                    } else {
                        travel += amt;
                        if (isPrepaid) prepaidTravel += amt;
                    }
                }
                // Everything else: Local travel, Stationary, etc.
                else {
                    misc += amt;
                    if (isPrepaid) prepaidMisc += amt;
                }
            });
        } else {
            // Fallback for Legacy / Pre-aggregated data that relies on specific keys
            const e = day.expenses || {};
            const sumKey = (key) => {
                const val = e[key];
                if (Array.isArray(val)) return val.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
                return Number(val) || 0;
            };

            accommodation = sumKey('hotelRoomRent') + sumKey('Lodging');
            food = ['breakfast', 'lunch', 'dinner', 'snacks', 'teaCoffee', 'juice', 'waterBottle', 'Meals']
                .reduce((sum, k) => sum + sumKey(k), 0);
            travel = ['airTravel', 'busTravel', 'trainTravel', 'Transportation']
                .reduce((sum, k) => sum + sumKey(k), 0);
            misc = ['cab', 'auto', 'taxi', 'metro', 'bus', 'localTrain', 'autoRickshaw', 'bike',
                'petrol', 'toll', 'parking', 'courier', 'other', 'entertainment', 'internetCharges', 'stationary', 'Local Travel', 'Incidental Expenses', 'Miscellaneous']
                .reduce((sum, k) => sum + sumKey(k), 0);
        }

        return {
            accommodation, food, travel, misc,
            prepaidAccommodation, prepaidFood, prepaidTravel, prepaidMisc
        };
    };

    const getSummaryTotals = () => {
        let daily = expense?.dailyExpenses;
        if (typeof daily === 'string') {
            try { daily = JSON.parse(daily); } catch (e) { daily = null; }
        }
        if (!Array.isArray(daily)) return {
            accommodation: 0, food: 0, travel: 0, misc: 0,
            prepaidAccommodation: 0, prepaidFood: 0, prepaidTravel: 0, prepaidMisc: 0
        };

        return daily.reduce(
            (acc, day) => {
                const t = getDayCategoryTotals(day);
                return {
                    accommodation: acc.accommodation + t.accommodation,
                    food: acc.food + t.food,
                    travel: acc.travel + t.travel,
                    misc: acc.misc + t.misc,
                    prepaidAccommodation: acc.prepaidAccommodation + (t.prepaidAccommodation || 0),
                    prepaidFood: acc.prepaidFood + (t.prepaidFood || 0),
                    prepaidTravel: acc.prepaidTravel + (t.prepaidTravel || 0),
                    prepaidMisc: acc.prepaidMisc + (t.prepaidMisc || 0),
                };
            },
            {
                accommodation: 0, food: 0, travel: 0, misc: 0,
                prepaidAccommodation: 0, prepaidFood: 0, prepaidTravel: 0, prepaidMisc: 0
            }
        );
    };

    const formatCurrency = (val) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(val || 0);
    };

    const calculateTotalClaim = () => {
        if (!expense?.dailyExpenses) return 0;

        return expense.dailyExpenses.reduce((total, day) => {
            // Sum from extractedItems if available
            if (day.extractedItems && Array.isArray(day.extractedItems)) {
                const dayTotal = day.extractedItems.reduce((daySum, item) => {
                    return daySum + (Number(item.totalAmount) || Number(item.amount) || 0);
                }, 0);
                return total + dayTotal;
            }

            // Fallback to expenses object
            if (day.expenses) {
                const dayTotal = Object.values(day.expenses).reduce((daySum, expenseValue) => {
                    if (Array.isArray(expenseValue)) {
                        return daySum + expenseValue.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                    }
                    return daySum + (Number(expenseValue) || 0);
                }, 0);
                return total + dayTotal;
            }

            return total;
        }, 0);
    };

    const calculateNetAmount = () => {
        const totalClaim = calculateTotalClaim();
        const advancePaid = getAdvancePaidAmount(expense);
        const importedSettlement = getImportedSettlementAmount(expense);
        return totalClaim - (advancePaid + importedSettlement);
    };

    const handleDownloadPDF = () => {
        if (!expense) return;
        const doc = new jsPDF();
        const totals = getSummaryTotals();
        const employeeName = expense.userId?.firstName + ' ' + expense.userId?.lastName || user?.firstName + ' ' + user?.lastName || 'N/A';
        const department = expense.userId?.department || user?.department || '';

        // Add Header
        doc.setFontSize(20);
        doc.setTextColor(26, 86, 219); // Blue
        doc.text('Expense Summary Report', 105, 15, { align: 'center' });

        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(`Generated on: ${format(new Date(), 'dd MMMM yyyy, hh:mm a')}`, 105, 22, { align: 'center' });

        // Information Grid
        doc.setDrawColor(200);
        doc.rect(14, 28, 182, 35);

        doc.setFontSize(10);
        doc.setTextColor(0);
        doc.setFont('helvetica', 'bold');
        doc.text('Employee Name:', 20, 36);
        doc.text('Department:', 20, 43);
        doc.text('Purpose of Travel:', 20, 50);
        doc.text('City / Destination:', 20, 57);

        doc.setFont('helvetica', 'normal');
        doc.text(user.firstName + ' ' + user.lastName, 60, 36);
        doc.text(user.department || '-', 60, 43);
        doc.text(expense.title, 60, 50);
        doc.text(expense.city || '-', 60, 57);

        doc.setFont('helvetica', 'bold');
        doc.text('Travel Period:', 120, 36);
        doc.text('No. of Days:', 120, 43);

        doc.setFont('helvetica', 'normal');
        doc.text(`${format(new Date(expense.startDate), 'dd-MM-yyyy')} to ${format(new Date(expense.endDate), 'dd-MM-yyyy')}`, 150, 36);
        doc.text(`${(expense.dailyExpenses || []).length} day(s)`, 150, 43);

        const safeDateStr = (dateStr) => {
            if (!dateStr) return 'N/A';
            let d = new Date(dateStr);
            if (isNaN(d.getTime())) {
                const parts = String(dateStr).split('/');
                if (parts.length === 3) d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
            }
            if (!isNaN(d.getTime())) return format(d, 'dd-MM-yyyy');
            return String(dateStr);
        };

        // Daily Expenses Table
        const tableBody = (expense.dailyExpenses || [])
            .sort((a, b) => {
                // Sort by date in ascending order
                const dateA = getParsedDate(a.date);
                const dateB = getParsedDate(b.date);
                return dateA - dateB;
            })
            .map((day) => {
                const t = getDayCategoryTotals(day);
                const dayTotal = t.accommodation + t.food + t.travel + t.misc;
                const dateStr = safeDateStr(day.date);
                return [
                    dateStr && dateStr !== 'N/A' ? dateStr : format(new Date(day.date), 'dd-MM-yyyy'),
                    t.accommodation > 0 ? t.accommodation.toFixed(2) : '-',
                    t.food > 0 ? t.food.toFixed(2) : '-',
                    t.travel > 0 ? t.travel.toFixed(2) : '-',
                    t.misc > 0 ? t.misc.toFixed(2) : '-',
                    dayTotal > 0 ? dayTotal.toFixed(2) : '-'
                ];
            });

        autoTable(doc, {
            startY: 70,
            head: [['Date', 'Accommodation', 'Food', 'Travel', 'Miscellaneous', 'Daily Total']],
            body: tableBody,
            foot: [[
                'TOTAL',
                totals.accommodation.toFixed(2),
                totals.food.toFixed(2),
                totals.travel.toFixed(2),
                totals.misc.toFixed(2),
                calculateTotalClaim().toFixed(2)
            ]],
            headStyles: { fillColor: [26, 86, 219] },
            footStyles: { fillColor: [239, 246, 255], textColor: [26, 86, 219], fontStyle: 'bold' },
            theme: 'striped',
            columnStyles: {
                1: { halign: 'right' },
                2: { halign: 'right' },
                3: { halign: 'right' },
                4: { halign: 'right' },
                5: { halign: 'right', fontStyle: 'bold' }
            }
        });

        // Summary Box
        const finalY = doc.lastAutoTable.finalY + 10;
        const summaryX = 130;

        doc.setFont('helvetica', 'bold');
        doc.text('Financial Summary', summaryX, finalY);

        const totalClaim = calculateTotalClaim();
        const advancePaid = getAdvancePaidAmount(expense);
        const netAmount = calculateNetAmount();

        const summaryData = [
            ['Accommodation Total:', `INR ${totals.accommodation.toFixed(2)}`],
            ['Food Total:', `INR ${totals.food.toFixed(2)}`],
            ['Travel Total:', `INR ${totals.travel.toFixed(2)}`],
            ['Miscellaneous Total:', `INR ${totals.misc.toFixed(2)}`],
            ['Total Claim:', `INR ${totalClaim.toFixed(2)}`],
            ['Advance Paid:', `INR ${advancePaid.toFixed(2)}`],
            ['Pre-paid Requests:', `INR ${getImportedSettlementAmount(expense).toFixed(2)}`],
            [`Net ${netAmount >= 0 ? 'Payable' : 'Claim'}:`, `INR ${Math.abs(netAmount).toFixed(2)}`]
        ];

        autoTable(doc, {
            startY: finalY + 5,
            margin: { left: summaryX },
            body: summaryData,
            theme: 'plain',
            styles: { fontSize: 9, cellPadding: 1 },
            columnStyles: {
                0: { fontStyle: 'bold', cellWidth: 40 },
                1: { halign: 'right' }
            }
        });

        // Footer Signatures
        const footerY = doc.internal.pageSize.height - 30;
        doc.setFontSize(10);
        doc.text('____________________', 25, footerY);
        doc.text('Employee Signature', 25, footerY + 5);

        doc.text('____________________', 85, footerY);
        doc.text('Manager Approval', 85, footerY + 5);

        doc.text('____________________', 145, footerY);
        doc.text('Finance Approval', 145, footerY + 5);

        doc.save(`Expense_Report_${expense.id}.pdf`);
    };

    const handlePrintSummary = () => {
        if (!expense) return;
        const totals = getSummaryTotals();
        const employeeName =
            expense.userId?.firstName + ' ' + expense.userId?.lastName || user?.firstName + ' ' + user?.lastName || 'N/A';
        const department = expense.userId?.department || user?.department || '';

        const safeDateStr = (dateStr) => {
            if (!dateStr) return 'N/A';
            const d = getParsedDate(dateStr);
            if (!isNaN(d.getTime())) return format(d, 'dd-MMM-yyyy');
            return String(dateStr);
        };

        const rows = (expense.dailyExpenses || [])
            .sort((a, b) => {
                // Sort by date in ascending order
                const dateA = getParsedDate(a.date);
                const dateB = getParsedDate(b.date);
                return dateA - dateB;
            })
            .map((day) => {
                const t = getDayCategoryTotals(day);
                const dayTotal = t.accommodation + t.food + t.travel + t.misc;
                const settledAmt = t.prepaidAccommodation + t.prepaidFood + t.prepaidTravel + t.prepaidMisc;
                return `
        <tr>
          <td>${safeDateStr(day.date)}</td>
          <td class="num">${t.accommodation > 0 ? t.accommodation.toFixed(2) : '-'} ${t.prepaidAccommodation > 0 ? `<br/><span style="font-size:8px; color:#9a3412">(P: ${t.prepaidAccommodation.toFixed(2)})</span>` : ''}</td>
          <td class="num">${t.food > 0 ? t.food.toFixed(2) : '-'} ${t.prepaidFood > 0 ? `<br/><span style="font-size:8px; color:#9a3412">(P: ${t.prepaidFood.toFixed(2)})</span>` : ''}</td>
          <td class="num">${t.travel > 0 ? t.travel.toFixed(2) : '-'} ${t.prepaidTravel > 0 ? `<br/><span style="font-size:8px; color:#9a3412">(P: ${t.prepaidTravel.toFixed(2)})</span>` : ''}</td>
          <td class="num">${t.misc > 0 ? t.misc.toFixed(2) : '-'} ${t.prepaidMisc > 0 ? `<br/><span style="font-size:8px; color:#9a3412">(P: ${t.prepaidMisc.toFixed(2)})</span>` : ''}</td>
          <td class="num total-col">${dayTotal > 0 ? dayTotal.toFixed(2) : '-'} ${settledAmt > 0 ? `<br/><span style="font-size:8px; color:#166534">(S: ${settledAmt.toFixed(2)})</span>` : ''}</td>
        </tr>`;
            }).join('');

        const grandTotal = calculateTotalClaim();
        const advance = getAdvancePaidAmount(expense);
        const balance = calculateNetAmount();

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>Expense Summary – ${employeeName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 12px; color: #111; padding: 24px; }
    h1 { font-size: 18px; text-align: center; margin-bottom: 4px; letter-spacing: 1px; text-transform: uppercase; }
    .subtitle { text-align: center; font-size: 11px; color: #555; margin-bottom: 20px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 32px; margin-bottom: 20px; border: 1px solid #ccc; padding: 12px; border-radius: 4px; }
    .info-row { display: flex; gap: 8px; }
    .info-label { font-weight: bold; min-width: 130px; color: #444; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th { background: #1a56db; color: #fff; padding: 8px 10px; text-align: left; font-size: 11px; }
    th.num, td.num { text-align: right; }
    td { padding: 6px 10px; border-bottom: 1px solid #e5e7eb; }
    tr:nth-child(even) td { background: #f9fafb; }
    .total-row td { font-weight: bold; background: #eff6ff !important; border-top: 2px solid #1a56db; border-bottom: 2px solid #1a56db; }
    .total-col { font-weight: bold; }
    .summary-box { margin-top: 8px; border: 1px solid #ccc; border-radius: 4px; overflow: hidden; max-width: 380px; margin-left: auto; }
    .summary-box table { margin-bottom: 0; }
    .summary-box td { padding: 8px 14px; }
    .summary-box .lbl { font-weight: bold; color: #444; }
    .summary-box .val { text-align: right; font-weight: bold; }
    .highlight { background: #1a56db !important; color: #fff; }
    .balance-row td { background: #f0fdf4 !important; color: #166534; }
    .footer { margin-top: 40px; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; }
    .sign-box { border-top: 1px solid #aaa; padding-top: 6px; text-align: center; font-size: 11px; color: #555; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <h1>Expense Summary Report</h1>
  <p class="subtitle">Generated on ${format(new Date(), 'dd MMMM yyyy, hh:mm a')}</p>

  <div class="info-grid">
    <div class="info-row"><span class="info-label">Employee Name:</span><span>${employeeName}</span></div>
    <div class="info-row"><span class="info-label">Department:</span><span>${department || '-'}</span></div>
    <div class="info-row"><span class="info-label">Purpose of Travel:</span><span>${expense.title}</span></div>
    <div class="info-row"><span class="info-label">City / Destination:</span><span>${expense.city || '-'}</span></div>
    <div class="info-row"><span class="info-label">Travel Period:</span><span>${format(new Date(expense.startDate), 'dd-MMM-yyyy')} &nbsp;to&nbsp; ${format(new Date(expense.endDate), 'dd-MMM-yyyy')}</span></div>
    <div class="info-row"><span class="info-label">No. of Days:</span><span>${(expense.dailyExpenses || []).length} day(s)</span></div>
    ${expense.visaNumber ? `<div class="info-row"><span class="info-label">Visa Number:</span><span>${expense.visaNumber}</span></div>` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th class="num">Accommodation (₹)</th>
        <th class="num">Food (₹)</th>
        <th class="num">Travel (₹)</th>
        <th class="num">Miscellaneous (₹)</th>
        <th class="num">Daily Total (₹)</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
        <tr class="total-row">
          <td>TOTAL</td>
          <td class="num">${totals.accommodation > 0 ? totals.accommodation.toFixed(2) : '-'}</td>
          <td class="num">${totals.food > 0 ? totals.food.toFixed(2) : '-'}</td>
          <td class="num">${totals.travel > 0 ? totals.travel.toFixed(2) : '-'}</td>
          <td class="num">${totals.misc > 0 ? totals.misc.toFixed(2) : '-'}</td>
          <td class="num total-col">${grandTotal.toFixed(2)}</td>
        </tr>
                ${getImportedSettlementAmount(expense) > 0 ? `
        <tr style="background:#fff7ed; font-weight:bold; color:#9a3412">
          <td style="font-size:9px">PRE-PAID</td>
          <td class="num">${totals.prepaidAccommodation > 0 ? totals.prepaidAccommodation.toFixed(2) : '-'}</td>
          <td class="num">${totals.prepaidFood > 0 ? totals.prepaidFood.toFixed(2) : '-'}</td>
          <td class="num">${totals.prepaidTravel > 0 ? totals.prepaidTravel.toFixed(2) : '-'}</td>
          <td class="num">${totals.prepaidMisc > 0 ? totals.prepaidMisc.toFixed(2) : '-'}</td>
                    <td class="num">${getImportedSettlementAmount(expense).toFixed(2)}</td>
        </tr>` : ''}
    </tbody>
  </table>

  <div class="summary-box">
    <table>
      <tbody>
        <tr><td class="lbl">Accommodation Total</td><td class="val">₹ ${totals.accommodation.toFixed(2)}</td></tr>
        <tr><td class="lbl">Food Total</td><td class="val">₹ ${totals.food.toFixed(2)}</td></tr>
        <tr><td class="lbl">Travel Total</td><td class="val">₹ ${totals.travel.toFixed(2)}</td></tr>
        ${totals.misc > 0 ? `<tr><td class="lbl">Miscellaneous Total</td><td class="val">₹ ${totals.misc.toFixed(2)}</td></tr>` : ''}
        <tr class="highlight"><td class="lbl" style="color:#fff">Total Claim</td><td class="val" style="color:#fff">₹ ${expense.totalClaim ? expense.totalClaim.toFixed(2) : grandTotal.toFixed(2)}</td></tr>
        <tr><td class="lbl">Advance Received</td><td class="val">₹ ${advance.toFixed(2)}</td></tr>
                ${getImportedSettlementAmount(expense) > 0 ? `<tr><td class="lbl">Pre-paid Requests</td><td class="val">₹ ${getImportedSettlementAmount(expense).toFixed(2)}</td></tr>` : ''}
        <tr class="balance-row"><td class="lbl" style="color:#166534">Net ${balance >= 0 ? 'Payable' : 'Claim'}</td><td class="val" style="color:#166534">₹ ${Math.abs(balance).toFixed(2)}</td></tr>
      </tbody>
    </table>
  </div>

  <div class="footer">
    <div class="sign-box">Employee Signature</div>
    <div class="sign-box">Manager Approval</div>
    <div class="sign-box">Finance Approval</div>
  </div>
</body>
</html>`;

        const win = window.open('', '_blank', 'width=900,height=700');
        if (win) {
            win.document.write(html);
            win.document.close();
            win.focus();
            setTimeout(() => win.print(), 400);
        }
    };
    // ────────────────────────────────────────────────────────────────────────────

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

    const activeCategories = expenseCategories.map(section => ({
        ...section,
        items: section.items.filter(item => {
            const catTotal = (expense?.dailyExpenses || []).reduce((sum, d) => {
                const val = d.expenses?.[item.key];
                if (Array.isArray(val)) return sum + val.reduce((acc, e) => acc + (e.amount || 0), 0);
                return sum + (Number(val) || 0);
            }, 0);
            return catTotal > 0;
        })
    })).filter(section => section.items.length > 0);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
            </div>
        );
    }

    if (!expense) {
        return (
            <div className="text-center">
                <p className="text-gray-500">Expense not found</p>
                <Link href="/dashboard/expenses" className="text-primary-600 hover:text-primary-700 mt-4 inline-block">
                    Back to Expenses
                </Link>
            </div>
        );
    }

    const isRenewal = expense.category === 'Mobile Recharge' || expense.category === 'Wifi Router';
    const renewalMeta = expense.category === 'Mobile Recharge' ? expense.renewal_data : expense.wifi_plan;

    const calculateRemainingDays = () => {
        if (!renewalMeta?.expire_date) return 0;
        const expiry = new Date(renewalMeta.expire_date);
        const now = new Date();
        const diffTime = expiry - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays > 0 ? diffDays : 0;
    };

    const getOriginalValidity = () => {
        if (expense.category === 'Wifi Router') {
            return renewalMeta?.plan_duration
                ? `${renewalMeta.plan_duration}`
                : 'N/A';
        }

        if (expense.category === 'Mobile Recharge') {
            const val = renewalMeta?.validity_days || renewalMeta?.plan_duration;
            return val ? `${val} Days` : 'N/A';
        }

        return 'N/A';
    };

    const isBillsModalMobile = typeof window !== 'undefined' && window.innerWidth < 640;

    return (
        <>
            <div className="min-h-screen bg-[#F8FAFC] pb-24 font-sans text-[#1E293B]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

                {/* Page Header */}
                <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 mb-8 pt-8">
                    <div className="flex flex-col xl:flex-row justify-between items-start gap-8">
                        <div className="space-y-6 flex-1">
                            {/* Heading and Action Buttons Row */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                                <div className="flex items-center gap-4">
                                    <h1 className="text-[28px] font-black text-[#1E293B] uppercase tracking-tight leading-none">
                                        {expense.title}
                                    </h1>
                                    <span className={`px-4 py-1.5 ${expense.status === 'approved' ? 'bg-[#f0fdf4] text-[#16a34a] border-[#dcfce7]' : 'bg-[#fff7ed] text-[#0085db] border-[#ffedd5]'} text-[11px] font-black rounded-full uppercase tracking-widest border shadow-sm`}>
                                        {getStatusLabel(expense.status)}
                                    </span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={handlePrintSummary}
                                        className="h-[44px] px-6 bg-[#0085db] text-white rounded-xl text-[12px] font-black flex items-center gap-3 hover:bg-[#0071bc] transition-all uppercase tracking-widest shadow-md hover:shadow-lg"
                                    >
                                        <FiPrinter size={18} />
                                        PRINT SUMMARY
                                    </button>

                                    <button
                                        onClick={() => setDeleteModal(true)}
                                        className="h-[44px] px-6 bg-[#dc2626]/5 text-[#dc2626] border border-[#dc2626]/20 rounded-xl text-[12px] font-black flex items-center justify-center gap-3 hover:bg-[#dc2626] hover:text-white transition-all uppercase tracking-widest hover:border-transparent"
                                    >
                                        <FiTrash2 size={18} />
                                        Delete
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-4 border-t border-[#E2E8F0]">
                                <div className="md:col-span-1 border-b md:border-b-0 border-[#E2E8F0] pb-4 md:pb-0">
                                    <p className="text-[#64748B] text-[11px] font-black uppercase tracking-[0.2em] mb-2 opacity-60">Employee</p>
                                    <p className="text-[15px] font-black text-card-text leading-tight">{expense.user?.firstName + ' ' + expense.user?.lastName || 'N/A'}</p>
                                    <p className="text-[12px] font-bold text-[#64748B] mt-0.5 uppercase tracking-wide">{expense.user?.department || 'N/A'}</p>
                                </div>
                                <div className="md:col-span-2 grid grid-cols-2 gap-6 md:gap-8 md:border-l md:border-[#E2E8F0] md:pl-12 pt-4 md:pt-0">
                                    <div>
                                        <p className="text-[#64748B] text-[11px] font-black uppercase tracking-[0.2em] mb-2 opacity-60">
                                            {isRenewal ? 'Location' : 'Destination'}
                                        </p>
                                        <p className="text-[13px] md:text-[15px] font-black text-card-text leading-tight truncate">
                                            {isRenewal ? (renewalMeta?.location || 'Infrastructure') : (expense.city || 'N/A')}
                                        </p>
                                        <p className="text-[10px] md:text-[12px] font-bold text-[#64748B] mt-0.5 uppercase tracking-wide truncate">
                                            {isRenewal ? (expense.category || 'RENEWAL') : (expense.state || 'TAMIL NADU, IN')}
                                        </p>
                                    </div>
                                    <div className="border-l border-[#E2E8F0] pl-6 md:pl-12">
                                        <p className="text-[#64748B] text-[11px] font-black uppercase tracking-[0.2em] mb-2 opacity-60">
                                            {isRenewal ? 'Plan Details' : 'Travel Period'}
                                        </p>
                                        <p className="text-[13px] md:text-[15px] font-black text-card-text leading-tight truncate">
                                            {isRenewal
                                                ? `Exp: ${safeFormat(renewalMeta?.expire_date, 'dd MMM yyyy')}`
                                                : `${safeFormat(expense.startDate, 'dd MMM')} — ${safeFormat(expense.endDate, 'dd MMM yyyy')}`}
                                        </p>
                                        <p className="text-[10px] md:text-[12px] font-bold text-[#64748B] mt-0.5 uppercase tracking-wide">
                                            {isRenewal
                                                ? `${getOriginalValidity()} Validity`
                                                : `${expense.dailyExpenses?.length || 0} DAY(S)`}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Intelligent Trip Hints Section */}
                {(() => {
                    const isOwner = authUser && expense && Number(authUser.id) === Number(expense.user?.id);
                    const travelRequestsToShow = matchingRequests.travel;
                    const accommodationRequestsToShow = matchingRequests.accommodation;

                    // Advance requests may already be reflected in expense.advancePaid even when no line items were imported.
                    const advanceRequestsUnmatched = matchingRequests.advance.filter((req) => !isAlreadyImported(req, 'AdvanceRequest'));
                    let remainingAdvancePaid = getAdvancePaidAmount(expense);
                    const advanceRequestsToShow = [];

                    for (const req of advanceRequestsUnmatched) {
                        const reqAmount = getRequestAmount(req);
                        if (reqAmount > 0 && remainingAdvancePaid >= (reqAmount - 0.01)) {
                            remainingAdvancePaid -= reqAmount;
                            continue;
                        }
                        advanceRequestsToShow.push(req);
                    }

                    const totalVisibleMatches = advanceRequestsToShow.length + travelRequestsToShow.length + accommodationRequestsToShow.length;

                    return !isRenewal && totalVisibleMatches > 0 && (
                        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 mt-8 animate-in fade-in slide-in-from-top-4 duration-700">
                            <div className="bg-gradient-to-br from-white to-blue-50/30 rounded-[32px] p-8 border border-blue-100/50 shadow-sm relative overflow-hidden">
                                {/* Decorative background element */}
                                <div className="absolute -right-20 -top-20 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />

                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
                                    <div className="flex items-start sm:items-center gap-3 sm:gap-4">
                                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-[#0085db] rounded-xl sm:rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-200 shrink-0">
                                            <FiAlertCircle size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-[16px] sm:text-[20px] font-black text-slate-800 tracking-tight leading-none uppercase">Intelligent Trip Hints</h3>
                                            <p className="text-[#64748B] text-[11px] font-black uppercase tracking-[0.2em] mt-1.5 opacity-60">Auto-detected related requests for this trip</p>
                                        </div>
                                    </div>
                                    <div className="self-start sm:self-auto px-3 sm:px-4 py-2 bg-blue-100/50 rounded-full">
                                        <p className="text-[10px] font-black text-[#0085db] uppercase tracking-widest">
                                            {totalVisibleMatches} Match(es) Found
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {/* Travel Requests */}
                                    {travelRequestsToShow.map((req) => {
                                        const imported = isAlreadyImported(req, 'TravelRequest');
                                        return (
                                            <div key={req.id} className={`group p-6 rounded-[24px] border transition-all duration-300 ${imported ? 'bg-slate-50 border-slate-200 opacity-80' : 'bg-white border-blue-100 hover:border-blue-400 hover:shadow-xl hover:shadow-blue-500/10'}`}>
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${imported ? 'bg-slate-200 text-slate-500' : 'bg-blue-50 text-[#0085db]'}`}>
                                                        <FiFileText size={20} />
                                                    </div>
                                                    {imported ? (
                                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-700 rounded-full">
                                                            <FiCheckCircle size={12} />
                                                            <span className="text-[9px] font-black uppercase tracking-wider">Already Imported</span>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-blue-100 text-blue-700 rounded-full">
                                                            <FiPlus size={12} />
                                                            <span className="text-[9px] font-black uppercase tracking-wider">Available for Import</span>
                                                        </div>
                                                    )}
                                                </div>
                                                <h4 className="text-[14px] font-black text-slate-800 mb-1">{req.TRnumber}</h4>
                                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-4 line-clamp-1">{req.purpose}</p>

                                                <div className="flex items-center justify-between mt-auto">
                                                    <div className="flex flex-col">
                                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Total Amount</span>
                                                        <span className="text-[13px] font-black text-slate-800">₹{getRequestAmount(req).toLocaleString('en-IN')}</span>
                                                    </div>
                                                    {imported ? (
                                                        <div className="px-4 py-2 bg-slate-100 text-slate-400 border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-not-allowed">
                                                            Already Imported
                                                        </div>
                                                    ) : isOwner ? (
                                                        <Link
                                                            to={`/edit_expenses/${expense.id}`}
                                                            className="px-4 py-2 bg-[#0085db] text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 transition-colors active:scale-95 shadow-md shadow-blue-200"
                                                        >
                                                            Import Items
                                                        </Link>
                                                    ) : (
                                                        <span className="px-3 py-1.5 bg-slate-100 text-slate-400 rounded-xl text-[9px] font-black uppercase tracking-widest border border-slate-200">
                                                            Not Imported
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {/* Accommodation Requests */}
                                    {accommodationRequestsToShow.map((req) => {
                                        const imported = isAlreadyImported(req, 'AccommodationRequest');
                                        return (
                                            <div key={req.id} className={`group p-6 rounded-[24px] border transition-all duration-300 ${imported ? 'bg-slate-50 border-slate-200 opacity-80' : 'bg-white border-emerald-100 hover:border-emerald-400 hover:shadow-xl hover:shadow-emerald-500/10'}`}>
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${imported ? 'bg-slate-200 text-slate-500' : 'bg-emerald-50 text-emerald-600'}`}>
                                                        <FiImage size={20} />
                                                    </div>
                                                    {imported ? (
                                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-700 rounded-full">
                                                            <FiCheckCircle size={12} />
                                                            <span className="text-[9px] font-black uppercase tracking-wider">Already Imported</span>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full">
                                                            <FiPlus size={12} />
                                                            <span className="text-[9px] font-black uppercase tracking-wider">Available for Import</span>
                                                        </div>
                                                    )}
                                                </div>
                                                <h4 className="text-[14px] font-black text-slate-800 mb-1">{req.ACnumber}</h4>
                                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-4 line-clamp-1">{req.purpose}</p>

                                                <div className="flex items-center justify-between mt-auto">
                                                    <div className="flex flex-col">
                                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Total Amount</span>
                                                        <span className="text-[13px] font-black text-slate-800">₹{getRequestAmount(req).toLocaleString('en-IN')}</span>
                                                    </div>
                                                    {imported ? (
                                                        <div className="px-4 py-2 bg-slate-100 text-slate-400 border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-not-allowed">
                                                            Already Imported
                                                        </div>
                                                    ) : isOwner ? (
                                                        <Link
                                                            to={`/edit_expenses/${expense.id}`}
                                                            className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-colors active:scale-95 shadow-md shadow-emerald-200"
                                                        >
                                                            Import Items
                                                        </Link>
                                                    ) : (
                                                        <span className="px-3 py-1.5 bg-slate-100 text-slate-400 rounded-xl text-[9px] font-black uppercase tracking-widest border border-slate-200">
                                                            Not Imported
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {/* Advance Requests */}
                                    {advanceRequestsToShow.map((req) => {
                                        const imported = false;
                                        return (
                                            <div key={req.id} className={`group p-6 rounded-[24px] border transition-all duration-300 ${imported ? 'bg-slate-50 border-slate-200 opacity-80' : 'bg-white border-orange-100 hover:border-orange-400 hover:shadow-xl hover:shadow-orange-500/10'}`}>
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${imported ? 'bg-slate-200 text-slate-500' : 'bg-orange-50 text-orange-600'}`}>
                                                        <FiDollarSign size={20} />
                                                    </div>
                                                    {imported ? (
                                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-700 rounded-full">
                                                            <FiCheckCircle size={12} />
                                                            <span className="text-[9px] font-black uppercase tracking-wider">Already Imported</span>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-orange-100 text-orange-700 rounded-full">
                                                            <FiPlus size={12} />
                                                            <span className="text-[9px] font-black uppercase tracking-wider">Available for Import</span>
                                                        </div>
                                                    )}
                                                </div>
                                                <h4 className="text-[14px] font-black text-slate-800 mb-1">{req.ADnumber}</h4>
                                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-4 line-clamp-1">{req.tripPurpose}</p>

                                                <div className="flex items-center justify-between mt-auto">
                                                    <div className="flex flex-col">
                                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Advance Amount</span>
                                                        <span className="text-[13px] font-black text-slate-800">₹{getRequestAmount(req).toLocaleString('en-IN')}</span>
                                                    </div>
                                                    {imported ? (
                                                        <div className="px-4 py-2 bg-slate-100 text-slate-400 border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-not-allowed">
                                                            Already Imported
                                                        </div>
                                                    ) : isOwner ? (
                                                        <Link
                                                            to={`/edit_expenses/${expense.id}`}
                                                            className="px-4 py-2 bg-orange-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-700 transition-colors active:scale-95 shadow-md shadow-orange-200"
                                                        >
                                                            Import Items
                                                        </Link>
                                                    ) : (
                                                        <span className="px-3 py-1.5 bg-slate-100 text-slate-400 rounded-xl text-[9px] font-black uppercase tracking-widest border border-slate-200">
                                                            Not Imported
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* KPI Section - Aligned with main content */}
                <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 mt-8 sm:mt-12 mb-10 sm:mb-12">
                    <div className={`grid ${isThreeCardsRow ? 'grid-cols-3' : 'grid-cols-2 lg:grid-cols-4'} gap-6 md:gap-8`}>
                        <div className="col-span-1">
                            <StatCard
                                title="Total Claim"
                                value={formatCurrency(isRenewal ? (expense.totalAmount || expense.total_amount) : calculateTotalClaim())}
                                icon={FiDollarSign}
                                color="blue"
                            />
                        </div>
                        <div className="col-span-1">
                            <StatCard
                                title={isRenewal ? "Remaining Validity" : "Advance Paid"}
                                value={isRenewal ? `${calculateRemainingDays()} Days` : formatCurrency(getAdvancePaidAmount(expense))}
                                icon={FiCheckCircle}
                                color="green"
                            />
                        </div>
                        <div className="col-span-1">
                            <StatCard
                                title={isRenewal ? "N/A" : "Pre-paid Amount"}
                                value={isRenewal ? "—" : formatCurrency(getImportedSettlementAmount(expense))}
                                icon={FiTrendingDown}
                                color="blue"
                            />
                        </div>
                        <div className="col-span-1">
                            <StatCard
                                title={isRenewal ? "Original Validity" : "Net Amount"}
                                value={isRenewal ? getOriginalValidity() : formatCurrency(Math.abs(calculateNetAmount()))}
                                icon={FiClock}
                                color="orange"
                            />
                        </div>
                    </div>
                </div>

                <div className="max-w-[1600px] mx-auto px-2 sm:px-6 lg:px-10 xl:px-12 space-y-8 sm:space-y-10 overflow-x-hidden">
                    {/* Upper Row: Summary & Activity Log */}
                    <div className={`grid ${isSummaryColumn ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'} gap-10 items-stretch`}>
                        {/* Summary Report Card */}
                        <div className={`${isSummaryColumn ? '' : 'lg:col-span-8'} flex flex-col`}>

                            {(() => {
                                const totals = getSummaryTotals();
                                const grandTotal = calculateTotalClaim();
                                const advance = getAdvancePaidAmount(expense);
                                const balance = calculateNetAmount();
                                return (
                                    <div className="bg-white rounded-[16px] shadow-[0_2px_12px_rgba(0,0,0,0.06)] border border-[#E2E8F0] overflow-hidden">
                                        <div className="p-[28px] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                                            <div className="flex items-center gap-0">
                                                <div className="w-[4px] h-[24px] bg-[#0085db] rounded-full" />
                                                <div className="pl-4">
                                                    <h2 className="text-[20px] font-black text-card-text uppercase tracking-tight leading-none">Summary Report</h2>
                                                    <p className="text-[#64748B] text-[10px] font-black uppercase tracking-[0.2em] mt-1.5 opacity-60">Audit Trail</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={handleDownloadPDF}
                                                className="h-[44px] px-6 bg-white text-[#0085db] border-2 border-[#0085db] rounded-xl text-[12px] font-black flex items-center gap-2 hover:bg-[#0085db]/5 transition-all uppercase tracking-widest shadow-sm"
                                            >
                                                <FiDownload size={16} />
                                                EXPORT PDF
                                            </button>
                                        </div>

                                        {isRenewal ? (
                                            <div className="p-6 md:p-8 bg-slate-50/50">
                                                {expense.category === 'Mobile Recharge' ? (
                                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Recharge Date</span>
                                                            <span className="text-[15px] font-bold text-card-text">{safeFormat(expense.date, 'dd-MM-yyyy')}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Mobile & SIM</span>
                                                            <span className="text-[15px] font-black text-[#1d4ed8] uppercase tracking-tight leading-tight">{renewalMeta?.mobile_number || renewalMeta?.phone_no || 'N/A'}</span>
                                                            {renewalMeta?.sim_name && <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{renewalMeta.sim_name}</span>}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Validity Days</span>
                                                            <span className="text-[15px] font-semibold text-[#475569]">{renewalMeta?.validity_days ? `${renewalMeta.validity_days} Days` : getOriginalValidity()}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Expire Date</span>
                                                            <span className="text-[15px] font-bold text-card-text">{safeFormat(renewalMeta?.expire_date, 'dd-MM-yyyy')}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Plan Amt</span>
                                                            <span className="text-[15px] font-semibold text-[#475569]">₹{Number(renewalMeta?.plan_amount || 0).toLocaleString('en-IN')}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Platform Fee</span>
                                                            <span className="text-[15px] font-semibold text-[#475569]">{renewalMeta?.platform_fee ? `₹${Number(renewalMeta.platform_fee).toLocaleString('en-IN')}` : '—'}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Total</span>
                                                            <span className="text-[18px] font-black text-[#0085db]">₹{Number(expense.totalAmount || expense.total_amount || 0).toLocaleString('en-IN')}</span>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Billing Date</span>
                                                            <span className="text-[15px] font-bold text-card-text">{safeFormat(expense.date, 'dd-MM-yyyy')}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Incharge To</span>
                                                            <span className="text-[15px] font-semibold text-[#475569]">{renewalMeta?.assigned_to_name || renewalMeta?.incharge_to || 'N/A'}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Internet Provider</span>
                                                            <span className="text-[15px] font-black text-[#1d4ed8] uppercase tracking-tight leading-tight">{renewalMeta?.internet_provider || 'N/A'}</span>
                                                            {renewalMeta?.location && <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{renewalMeta.location}</span>}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Validity</span>
                                                            <span className="text-[15px] font-semibold text-[#475569]">{renewalMeta?.validity_days ? `${renewalMeta.validity_days} Days` : getOriginalValidity()}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Next Billing Date</span>
                                                            <span className="text-[15px] font-bold text-card-text">{safeFormat(renewalMeta?.expire_date || renewalMeta?.next_due_date, 'dd-MM-yyyy')}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Status</span>
                                                            <span className={`self-start mt-1 px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${getStatusColor(expense.status)}`}>
                                                                {getStatusLabel(expense.status)}
                                                            </span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Plan Amt</span>
                                                            <span className="text-[15px] font-semibold text-[#475569]">₹{Number(renewalMeta?.plan_amount || 0).toLocaleString('en-IN')}</span>
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">Total</span>
                                                            <span className="text-[18px] font-black text-[#0085db]">₹{Number(expense.totalAmount || expense.total_amount || 0).toLocaleString('en-IN')}</span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="overflow-x-auto sm:px-[12px]">
                                                <table className="w-full min-w-[760px] border-collapse text-left">
                                                    <thead>
                                                        <tr className="bg-[#0085db] border-b border-[#0085db] h-[48px]">
                                                            <th className="sticky left-0 sm:static z-30 px-6 text-[11px] font-black text-white uppercase tracking-[0.2em] border-r border-white/10 rounded-tl-xl bg-[#0085db]">Date</th>
                                                            <th className="px-6 text-right text-[11px] font-black text-white uppercase tracking-[0.2em] border-r border-white/10">Hotel Room</th>
                                                            <th className="px-6 text-right text-[11px] font-black text-white uppercase tracking-[0.2em] border-r border-white/10">Fooding</th>
                                                            <th className="px-6 text-right text-[11px] font-black text-white uppercase tracking-[0.2em] border-r border-white/10">Travel</th>
                                                            <th className="px-6 text-right text-[11px] font-black text-white uppercase tracking-[0.2em] border-r border-white/10">Misc</th>
                                                            <th className="sticky right-0 sm:static z-30 px-6 text-right text-[11px] font-black text-white uppercase tracking-[0.2em] rounded-tr-xl bg-[#0085db]">Total</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-[#F1F5F9]">
                                                        {(expense.dailyExpenses || [])
                                                            .sort((a, b) => getParsedDate(a.date) - getParsedDate(b.date))
                                                            .map((day, i) => {
                                                                const t = getDayCategoryTotals(day);
                                                                const dayTotal = t.accommodation + t.food + t.travel + t.misc;
                                                                const rowBgClass = i % 2 === 0 ? 'bg-white' : 'bg-[#FAFBFF]';
                                                                return (
                                                                    <tr key={i} className={`h-[56px] transition-all hover:bg-[#F8FAFC] border-b border-[#F1F5F9] ${rowBgClass}`}>
                                                                        <td className={`sticky left-0 sm:static z-20 px-6 ${rowBgClass}`}>
                                                                            <div className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-1 opacity-80">{safeFormat(day.date, 'EEE')}</div>
                                                                            <div className="text-[13px] font-bold text-card-text uppercase tracking-wide leading-none">{safeFormat(day.date, 'dd MMM')}</div>
                                                                        </td>
                                                                        <td className="px-6 text-right text-[14px] font-semibold text-[#475569] tabular-nums">
                                                                            {t.accommodation ? (
                                                                                <div className="flex flex-col items-end">
                                                                                    <span>₹{t.accommodation.toLocaleString('en-IN')}</span>
                                                                                    {t.prepaidAccommodation > 0 && <span className="text-[8px] font-black text-amber-600 uppercase tracking-tighter leading-none mt-0.5">Pre-paid: ₹{t.prepaidAccommodation.toLocaleString('en-IN')}</span>}
                                                                                </div>
                                                                            ) : <span className="text-[#CBD5E1]">−</span>}
                                                                        </td>
                                                                        <td className="px-6 text-right text-[14px] font-semibold text-[#475569] tabular-nums">
                                                                            {t.food ? (
                                                                                <div className="flex flex-col items-end">
                                                                                    <span>₹{t.food.toLocaleString('en-IN')}</span>
                                                                                    {t.prepaidFood > 0 && <span className="text-[8px] font-black text-amber-600 uppercase tracking-tighter leading-none mt-0.5">Pre-paid: ₹{t.prepaidFood.toLocaleString('en-IN')}</span>}
                                                                                </div>
                                                                            ) : <span className="text-[#CBD5E1]">−</span>}
                                                                        </td>
                                                                        <td className="px-6 text-right text-[14px] font-semibold text-[#475569] tabular-nums">
                                                                            {t.travel ? (
                                                                                <div className="flex flex-col items-end">
                                                                                    <span>₹{t.travel.toLocaleString('en-IN')}</span>
                                                                                    {t.prepaidTravel > 0 && <span className="text-[8px] font-black text-amber-600 uppercase tracking-tighter leading-none mt-0.5">Pre-paid: ₹{t.prepaidTravel.toLocaleString('en-IN')}</span>}
                                                                                </div>
                                                                            ) : <span className="text-[#CBD5E1]">−</span>}
                                                                        </td>
                                                                        <td className="px-6 text-right text-[14px] font-semibold text-[#475569] tabular-nums">
                                                                            {t.misc ? (
                                                                                <div className="flex flex-col items-end">
                                                                                    <span>₹{t.misc.toLocaleString('en-IN')}</span>
                                                                                    {t.prepaidMisc > 0 && <span className="text-[8px] font-black text-amber-600 uppercase tracking-tighter leading-none mt-0.5">Pre-paid: ₹{t.prepaidMisc.toLocaleString('en-IN')}</span>}
                                                                                </div>
                                                                            ) : <span className="text-[#CBD5E1]">−</span>}
                                                                        </td>
                                                                        <td className={`sticky right-0 sm:static z-20 px-6 text-right text-[15px] font-black text-[#0085db] tabular-nums ${rowBgClass}`}>
                                                                            <div className="flex flex-col items-end">
                                                                                <span>₹{dayTotal.toLocaleString('en-IN')}</span>
                                                                                {(t.prepaidAccommodation + t.prepaidFood + t.prepaidTravel + t.prepaidMisc) > 0 && (
                                                                                    <span className="text-[8px] font-black text-[#10b981] uppercase tracking-tighter leading-none mt-0.5">Settled: ₹{(t.prepaidAccommodation + t.prepaidFood + t.prepaidTravel + t.prepaidMisc).toLocaleString('en-IN')}</span>
                                                                                )}
                                                                            </div>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        <tr className="h-[60px] bg-[#F8FAFC] border-t-2 border-[#0085db]/20">
                                                            <td className="sticky left-0 sm:static z-20 px-6 text-[11px] font-black text-card-text uppercase tracking-widest border-r border-[#E2E8F0] bg-[#F8FAFC]">NET TOTALS</td>
                                                            <td className="px-6 text-right text-[14px] font-black text-card-text tabular-nums border-r border-[#E2E8F0]">₹{totals.accommodation.toLocaleString('en-IN')}</td>
                                                            <td className="px-6 text-right text-[14px] font-black text-card-text tabular-nums border-r border-[#E2E8F0]">₹{totals.food.toLocaleString('en-IN')}</td>
                                                            <td className="px-6 text-right text-[14px] font-black text-card-text tabular-nums border-r border-[#E2E8F0]">₹{totals.travel.toLocaleString('en-IN')}</td>
                                                            <td className="px-6 text-right text-[14px] font-black text-card-text tabular-nums border-r border-[#E2E8F0]">₹{totals.misc.toLocaleString('en-IN')}</td>
                                                            <td className="sticky right-0 sm:static z-20 px-6 text-right text-[18px] font-black text-[#0085db] tabular-nums underline decoration-2 decoration-[#0085db]/20 underline-offset-4 bg-[#F8FAFC]">₹{grandTotal.toLocaleString('en-IN')}</td>
                                                        </tr>
                                                        {expense.importedSettlement > 0 && (
                                                            <tr className="h-[48px] bg-amber-50/50 border-t border-amber-100">
                                                                <td className="sticky left-0 sm:static z-20 px-6 text-[10px] font-black text-amber-700 uppercase tracking-[0.2em] border-r border-amber-100 bg-amber-50/50">PRE-PAID PORTION</td>
                                                                <td className="px-6 text-right text-[12px] font-bold text-amber-600 tabular-nums border-r border-amber-100">₹{totals.prepaidAccommodation.toLocaleString('en-IN')}</td>
                                                                <td className="px-6 text-right text-[12px] font-bold text-amber-600 tabular-nums border-r border-amber-100">₹{totals.prepaidFood.toLocaleString('en-IN')}</td>
                                                                <td className="px-6 text-right text-[12px] font-bold text-amber-600 tabular-nums border-r border-amber-100">₹{totals.prepaidTravel.toLocaleString('en-IN')}</td>
                                                                <td className="px-6 text-right text-[12px] font-bold text-amber-600 tabular-nums border-r border-amber-100">₹{totals.prepaidMisc.toLocaleString('en-IN')}</td>
                                                                <td className="sticky right-0 sm:static z-20 px-6 text-right text-[13px] font-black text-amber-700 tabular-nums bg-amber-50/50">₹{Number(expense.importedSettlement).toLocaleString('en-IN')}</td>
                                                            </tr>
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                        {!isRenewal && (
                                            <div className="p-10 pt-8 flex flex-col items-end gap-2 border-t border-[#F1F5F9] bg-[#FAFBFF]/50 mt-4">
                                                <div className="w-full max-w-[280px] space-y-3">
                                                    <div className="flex items-center justify-between px-2">
                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Advance Paid</span>
                                                        <span className="text-[14px] font-bold text-slate-600 tabular-nums">₹{getAdvancePaidAmount(expense).toLocaleString('en-IN')}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between px-2">
                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pre-paid Requests</span>
                                                        <span className="text-[14px] font-bold text-slate-600 tabular-nums">₹{getImportedSettlementAmount(expense).toLocaleString('en-IN')}</span>
                                                    </div>
                                                    <div className="bg-[#fff7ed] border border-[#ffedd5] rounded-xl p-4 shadow-sm flex items-center justify-between">
                                                        <span className="text-[10px] font-black text-[#0085db] uppercase tracking-widest">Balance {balance >= 0 ? 'Payable' : 'Recoverable'}</span>
                                                        <span className="text-[20px] font-black text-[#0085db] tabular-nums">₹{Math.abs(balance).toLocaleString('en-IN')}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>

                        {/* Activity Log Sidebar (Restyled to White Theme) */}
                        <div className={`${isSummaryColumn ? '' : 'lg:col-span-4'} flex flex-col`}>
                            <div className="bg-white rounded-[16px] shadow-[0_2px_12px_rgba(0,0,0,0.06)] border border-[#E2E8F0] p-8 flex-1 overflow-hidden relative group">
                                <div className="absolute top-0 right-0 w-48 h-48 bg-[#0085db]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl opacity-40 transition-transform group-hover:scale-125 duration-1000" />

                                <div className="mb-8 relative flex items-center justify-between">
                                    <div>
                                        <h2 className="text-[20px] font-black text-[#1E293B] uppercase tracking-tight flex items-center gap-4">
                                            <span className="w-1.5 h-6 bg-[#0085db] rounded-full" />
                                            Activity Log
                                        </h2>
                                        <p className="text-[#64748B] text-[10px] font-black uppercase tracking-[0.2em] mt-1 opacity-60">Audit History</p>
                                    </div>
                                </div>

                                <div className="relative space-y-7 ml-2">
                                    <div className="absolute left-[19px] top-4 bottom-4 w-px bg-[#E2E8F0] rounded-full" />

                                    {[
                                        {
                                            stage: 'Submission',
                                            data: {
                                                name: `${expense?.user?.firstName} ${expense?.user?.lastName}`,
                                                date: expense?.createdAt || expense?.created_at,
                                                comments: 'Expense report successfully submitted'
                                            },
                                            isDone: true,
                                            label: 'Employee'
                                        },
                                        {
                                            stage: 'Manager Approval',
                                            data: expense?.managerApproval ? {
                                                name: expense.managerApproval.approvedByName || 'Manager User',
                                                date: expense.managerApproval.approvedAt,
                                                comments: expense.managerApproval.comments
                                            } : null,
                                            statusKey: 'pending_manager',
                                            label: 'Dept. Head'
                                        },
                                        {
                                            stage: 'Finance Team Approval',
                                            data: expense?.financeApproval ? {
                                                name: expense.financeApproval.approvedByName || 'Finance User',
                                                date: expense.financeApproval.approvedAt,
                                                comments: `Finance OK: ${expense.financeApproval.comments || ''}`
                                            } : null,
                                            statusKey: 'pending_finance',
                                            label: 'Accounts staff',
                                            hidden: expense?.user?.department === 'Accounts'
                                        },
                                        {
                                            stage: 'CEO Approval',
                                            data: expense?.ceoApproval ? {
                                                name: expense.ceoApproval.approvedByName || 'CEO User',
                                                date: expense.ceoApproval.approvedAt,
                                                comments: 'CEO approved'
                                            } : null,
                                            statusKey: 'pending_ceo',
                                            label: 'CEO/Admin'
                                        },
                                        {
                                            stage: 'Payment Clearance',
                                            data: expense?.paymentCleared ? {
                                                name: expense.paymentCleared.clearedByName || 'Finance Head',
                                                date: expense.paymentCleared.clearedAt,
                                                comments: `Transaction Ref: ${expense.paymentCleared.transactionRef || 'N/A'} - Payment cleared`
                                            } : null,
                                            statusKey: 'pending_payment',
                                            label: 'Accounts Manager'
                                        }
                                    ].filter(s => !s.hidden).map((step, idx, filtered) => {
                                        const isDone = !!step.data;
                                        const isRejected = (expense?.status === 'on_hold' || expense?.status === 'returned' || expense?.status === 'rejected');

                                        // A stage is "current" if it's not done and it's the first one not done
                                        const isFirstPending = !isDone && filtered.slice(0, idx).every(s => !!s.data);
                                        const isCurrent = (expense?.status === step.statusKey) || (isRejected && isFirstPending);

                                        // Special case: if isRejected and isFirstPending, we show it in Red
                                        const showAsRejected = isRejected && isFirstPending;

                                        return (
                                            <div key={idx} className={`relative flex items-start gap-6 transition-all duration-500 ${isDone ? 'opacity-100' : isCurrent ? 'opacity-100' : 'opacity-30'}`}>
                                                <div className={`relative z-10 w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-700 shadow-sm border ${showAsRejected ? 'bg-red-50 text-red-600 border-red-200' :
                                                    isDone ? 'bg-[#f0fdf4] text-[#16a34a] border-[#dcfce7]' :
                                                        isCurrent ? 'bg-[#0085db] text-white animate-pulse border-[#0085db] shadow-lg shadow-[#0085db]/20' :
                                                            'bg-[#F8FAFC] text-[#CBD5E1] border-[#E2E8F0]'
                                                    }`}>
                                                    {showAsRejected ? <FiXCircle size={20} /> :
                                                        isDone ? <FiCheck size={20} /> :
                                                            <span className="text-[10px] font-black italic opacity-40">{idx + 1}</span>}
                                                </div>

                                                <div className="flex-1 min-w-0 pt-0.5">
                                                    <div className="flex items-center gap-2 mb-0.5">
                                                        <h4 className={`text-[11px] font-bold uppercase tracking-widest ${showAsRejected ? 'text-red-600' : isDone ? 'text-[#16a34a]' : isCurrent ? 'text-[#0085db]' : 'text-[#64748B]'}`}>
                                                            {step.stage}
                                                        </h4>
                                                        {isCurrent && !showAsRejected && <span className="w-1.5 h-1.5 bg-[#0085db] rounded-full animate-ping" />}
                                                    </div>

                                                    {isDone ? (
                                                        <div className="space-y-1">
                                                            <div className="text-[13px] font-bold text-[#1E293B]">
                                                                <p className="truncate opacity-80">{step.data.name}</p>
                                                                <p className="text-[9px] font-bold text-[#94A3B8] uppercase tracking-widest mt-0.5 font-mono">
                                                                    {safeFormat(step.data.date, 'dd MMM, HH:mm')}
                                                                </p>

                                                            </div>
                                                            {step.data.comments && (
                                                                <p className="text-[11px] text-[#64748B] italic leading-tight bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]/50 mt-1">
                                                                    "{step.data.comments}"
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : showAsRejected ? (
                                                        <div className="space-y-1">
                                                            <p className="text-[11px] font-black text-red-600 uppercase tracking-widest">Action Required</p>
                                                            <p className="text-[11px] text-red-500 italic leading-tight bg-red-50 p-2 rounded-lg border border-red-100 mt-1">
                                                                {expense.approvalComments || expense.returnComments || 'Clarification requested'}
                                                            </p>
                                                        </div>
                                                    ) : isCurrent ? (
                                                        <p className="text-[11px] font-black text-[#0085db] uppercase tracking-widest">Awaiting Verification</p>
                                                    ) : (
                                                        <p className="text-[11px] font-black text-[#CBD5E1] uppercase tracking-widest">Queued</p>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>


                    {/* Expense Line Items Detail Table */}
                    {((expense.dailyExpenses || []).some(d => d.extractedItems?.length > 0) || isRenewal) && (
                        <div className="w-full">
                            <div className="bg-white rounded-[12px] sm:rounded-[16px] shadow-[0_2px_12px_rgba(0,0,0,0.06)] border border-[#E2E8F0] overflow-hidden">
                                <div className="px-3 py-3 sm:p-8 border-b border-[#E2E8F0] bg-white flex items-center align-center justify-between gap-0">
                                    <div className="w-[4px] h-[24px] bg-[#10b981] rounded-full" />
                                    <div className="pl-2 sm:pl-4">
                                        <h2 className="text-[16px] sm:text-[20px] font-black text-card-text uppercase tracking-tight leading-none">Daily Breakdown</h2>
                                        <p className="text-[#64748B] text-[10px] font-black uppercase tracking-[0.2em] mt-1.5 opacity-60">Filtered Matrix</p>
                                    </div>
                                    {/* Export Button */}
                                    <button
                                        onClick={handleExportExcel}
                                        className="ml-auto px-3 sm:px-5 py-1.5 sm:py-2 bg-[#10b981] text-white text-[10px] sm:text-[12px] font-bold rounded-lg shadow hover:bg-[#059669] transition-all"
                                    >
                                        Export to Excel
                                    </button>
                                </div>
                                <div className="overflow-x-auto overscroll-x-contain">
                                    <table className="w-full border-collapse text-left table-fixed md:table-auto">
                                        <thead>
                                            <tr className="bg-[#f0fdf4] h-[48px] border-b border-[#dcfce7]">
                                                {isRenewal ? (
                                                    <>
                                                        <th className="px-6 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em] whitespace-nowrap">S.No</th>
                                                        <th className="px-6 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em] whitespace-nowrap">Date</th>
                                                        <th className="px-6 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em] whitespace-nowrap">{expense.category === 'Mobile Recharge' ? 'Mobile & SIM' : 'Internet Provider'}</th>
                                                        <th className="px-6 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em] whitespace-nowrap">{expense.category === 'Mobile Recharge' ? 'Assigned To' : 'Incharge To'}</th>
                                                        <th className="px-6 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em] whitespace-nowrap">Validity</th>
                                                        <th className="px-6 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em] whitespace-nowrap">Expiry</th>
                                                        <th className="px-6 text-right text-[11px] font-black text-[#166534] uppercase tracking-[0.2em] whitespace-nowrap">Total Amount</th>
                                                        <th className="px-6 text-center text-[11px] font-black text-[#166534] uppercase tracking-[0.2em] whitespace-nowrap">Status</th>
                                                    </>
                                                ) : (
                                                    <>
                                                        <th className="px-1 md:px-6 py-4 text-[9px] md:text-[11px] font-black text-[#166534] uppercase tracking-[0.12em] w-[8%] md:w-auto">S.No</th>
                                                        <th className="px-1 md:px-6 py-4 text-[9px] md:text-[11px] font-black text-[#166534] uppercase tracking-[0.12em] w-[34%] md:w-auto">Date</th>
                                                        {!isMobile && (
                                                            <th className="px-6 py-4 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em]">Description</th>
                                                        )}
                                                        <th className="px-1 md:px-6 py-4 text-[9px] md:text-[11px] font-black text-[#166534] uppercase tracking-[0.12em] w-[38%] md:w-auto">Category</th>
                                                        {!isMobile && (
                                                            <th className="px-6 py-4 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em]">Travel Route</th>
                                                        )}
                                                        <th className="px-1 md:px-6 py-4 text-right md:text-left text-[9px] md:text-[11px] font-black text-[#166534] uppercase tracking-[0.12em] w-[20%] md:w-auto">Amount</th>
                                                        {!isLaptopOrTablet && (
                                                            <th className="px-6 py-4 text-[11px] font-black text-[#166534] uppercase tracking-[0.2em]">Bill</th>
                                                        )}
                                                        {!isLaptopOrTablet && (
                                                            <th className="px-6 py-4 text-center text-[11px] font-black text-[#166534] uppercase tracking-[0.2em]">Action</th>
                                                        )}
                                                    </>
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#F1F5F9]">
                                            {isRenewal ? (
                                                expense.category === 'Mobile Recharge' ? (
                                                    <tr className="h-[52px] bg-white hover:bg-[#f0fdf4] transition-all">
                                                        <td className="px-6 text-[13px] font-bold text-[#94A3B8]">1</td>
                                                        <td className="px-6 text-[13px] font-bold text-[#1E293B] whitespace-nowrap">{safeFormat(expense.date, 'dd-MM-yyyy')}</td>
                                                        <td className="px-6 py-2">
                                                            <div className="flex flex-col">
                                                                <span className="text-[14px] font-black text-[#1d4ed8] uppercase tracking-tight leading-tight">
                                                                    {renewalMeta?.mobile_number || renewalMeta?.phone_no || 'N/A'}
                                                                </span>
                                                                {renewalMeta?.sim_name && (
                                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                                                        {renewalMeta.sim_name}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 text-[13px] font-semibold text-[#475569] whitespace-nowrap">{renewalMeta?.assigned_to_name || 'N/A'}</td>
                                                        <td className="px-6 text-[13px] font-semibold text-[#475569] whitespace-nowrap">{renewalMeta?.validity_days ? `${renewalMeta.validity_days} Days` : getOriginalValidity()}</td>
                                                        <td className="px-6 text-[13px] font-bold text-[#1E293B] whitespace-nowrap">{safeFormat(renewalMeta?.expire_date, 'dd-MM-yyyy')}</td>
                                                        <td className="px-6 text-right text-[15px] font-black text-[#10b981] tabular-nums whitespace-nowrap">₹{Number(expense.totalAmount || expense.total_amount || 0).toLocaleString('en-IN')}</td>
                                                        <td className="px-6 text-center whitespace-nowrap">
                                                            <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${getStatusColor(expense.status)}`}>
                                                                {getStatusLabel(expense.status)}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    <tr className="h-[52px] bg-white hover:bg-[#f0fdf4] transition-all">
                                                        <td className="px-6 text-[13px] font-bold text-[#94A3B8]">1</td>
                                                        <td className="px-6 text-[13px] font-bold text-[#1E293B] whitespace-nowrap">{safeFormat(expense.date, 'dd-MM-yyyy')}</td>
                                                        <td className="px-6 py-2">
                                                            <div className="flex flex-col">
                                                                <span className="text-[14px] font-black text-[#1d4ed8] uppercase tracking-tight leading-tight">
                                                                    {renewalMeta?.internet_provider || 'N/A'}
                                                                </span>
                                                                {renewalMeta?.location && (
                                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                                                        {renewalMeta.location}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 text-[13px] font-semibold text-[#475569] whitespace-nowrap">{renewalMeta?.assigned_to_name || renewalMeta?.incharge_to || 'N/A'}</td>
                                                        <td className="px-6 text-[13px] font-semibold text-[#475569] whitespace-nowrap">{renewalMeta?.validity_days ? `${renewalMeta.validity_days} Days` : getOriginalValidity()}</td>
                                                        <td className="px-6 text-[13px] font-bold text-[#1E293B] whitespace-nowrap">{safeFormat(renewalMeta?.expire_date || renewalMeta?.next_due_date, 'dd-MM-yyyy')}</td>
                                                        <td className="px-6 text-right text-[15px] font-black text-[#10b981] tabular-nums whitespace-nowrap">₹{Number(expense.totalAmount || expense.total_amount || 0).toLocaleString('en-IN')}</td>
                                                        <td className="px-6 text-center whitespace-nowrap">
                                                            <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${getStatusColor(expense.status)}`}>
                                                                {getStatusLabel(expense.status)}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                )
                                            ) : (
                                                (expense.dailyExpenses || []).flatMap((dailyExpense, dayIndex) => (
                                                    (dailyExpense.extractedItems || []).map((item) => ({ item, dailyExpense, dayIndex }))
                                                )).map(({ item, dailyExpense, dayIndex }, idx) => {
                                                    const catLower = (item.category || '').toLowerCase();
                                                    const typeLower = (item.type || '').toLowerCase();
                                                    const isLodging = (
                                                        catLower.includes('lodging')
                                                        || catLower.includes('loding')
                                                        || catLower.includes('lodge')
                                                        || catLower.includes('hotelrentroom')
                                                        || catLower.includes('hotel room rent')
                                                        || typeLower.includes('lodging')
                                                        || typeLower.includes('loding')
                                                        || typeLower.includes('hotel')
                                                    );
                                                    const isExpanded = expandedRowItem === idx;

                                                    // Identify "Balance" fields (not in main columns or technical fields)
                                                    const mainFields = [
                                                        'id', 'date', 'description', 'category', 'type', 'amount',
                                                        'totalamount', 'total_amount', 'from', 'to', 'travelroute',
                                                        'travel_route', 'source', 'destination', 'imagepath', 'billsource',
                                                        'checkin', 'checkout', 'check-in', 'check-out', 'hotel', 'hotelname', 'hotel_name', 'location'
                                                    ];
                                                    const balanceFields = Object.entries(item).filter(([k, v]) => {
                                                        const keyLower = k.toLowerCase().replace(/[\s_-]/g, '');
                                                        return !mainFields.map(f => f.toLowerCase().replace(/[\s_-]/g, '')).includes(keyLower) && !k.startsWith('_') && v !== '' && v !== null && v !== '—';
                                                    });

                                                    const formatDateCell = (dateStr) => {
                                                        if (!dateStr || dateStr === '—') return '—';
                                                        return safeFormat(dateStr, 'dd-MM-yyyy', dateStr);
                                                    };

                                                    const formatDateCellMobile = (dateStr) => {
                                                        if (!dateStr || dateStr === '—') return '—';
                                                        return safeFormat(dateStr, 'dd-MM-yy', formatDateCell(dateStr));
                                                    };

                                                    let dateDisplayDesktop = formatDateCell(item.date);
                                                    let dateDisplayMobile = formatDateCellMobile(item.date);

                                                    if (isLodging) {
                                                        const ci = item['Check In'] || item['Check-in'] || item.checkIn || item.checkin || item['check in'] || item.check_in || '';
                                                        const co = item['Check Out'] || item['Check-out'] || item.checkOut || item.checkout || item['check out'] || item.check_out || '';
                                                        if (ci && co) {
                                                            const checkIn = formatDateCell(ci);
                                                            const checkOut = formatDateCell(co);
                                                            const checkInMobile = formatDateCellMobile(ci);
                                                            const checkOutMobile = formatDateCellMobile(co);
                                                            dateDisplayDesktop = `${checkIn} - ${checkOut}`;
                                                            dateDisplayMobile = `${checkInMobile} - ${checkOutMobile}`;
                                                        } else if (ci) {
                                                            const checkIn = formatDateCell(ci);
                                                            const checkInMobile = formatDateCellMobile(ci);
                                                            dateDisplayDesktop = checkIn;
                                                            dateDisplayMobile = checkInMobile;
                                                        }
                                                    }

                                                    const fromLoc = item.from || item.From || item.Source || item.source || '';
                                                    const toLoc = item.to || item.To || item.Destination || item.destination || '';
                                                    let routeDisplay = item.TravelRoute || item.travel_route || item.route || (fromLoc && toLoc ? `${fromLoc} → ${toLoc}` : (fromLoc || toLoc || '—'));
                                                    if (isLodging) {
                                                        const hotel = item.Hotel || item.hotel || item['Hotel Name'] || item.hotelName || item.hotel_name || item.Location || item.location || '';
                                                        if (hotel) {
                                                            routeDisplay = hotel;
                                                        }
                                                    }
                                                    const { hasBill, noBill } = getBillState(item, dailyExpense);

                                                    return (
                                                        <React.Fragment key={idx}>
                                                            <tr
                                                                className={`h-[52px] group transition-all ${isLaptopOrTablet ? 'cursor-pointer' : 'md:cursor-default'} ${isExpanded ? 'bg-[#f0fdf4]' : (idx % 2 === 0 ? 'bg-white hover:bg-[#f0fdf4]' : 'bg-[#FAFBFF] hover:bg-[#f0fdf4]')}`}
                                                                onClick={() => { if (isLaptopOrTablet) toggleRowItem(idx); }}
                                                            >
                                                                <td className="px-1 md:px-6 text-[11px] md:text-[13px] font-bold text-[#94A3B8] w-[8%] md:w-auto align-top">{idx + 1}</td>
                                                                <td className="px-1 md:px-6 text-[10px] md:text-[13px] font-bold text-[#1E293B] w-[34%] md:w-auto align-top">
                                                                    <div className="flex flex-col">
                                                                        <span className="hidden md:inline">{dateDisplayDesktop}</span>
                                                                        <span className="md:hidden leading-tight break-words">{dateDisplayMobile}</span>
                                                                        {isMobile && (
                                                                            <span className="text-[9px] font-bold text-[#10b981] flex items-center gap-1 mt-0.5">
                                                                                {hasBill ? <><FiCheckCircle size={10} /> Bill</> : noBill ? <><FiXCircle size={10} className="text-[#dc2626]" /><span className="text-[#dc2626]">No Bill</span></> : <><FiClock size={10} className="text-[#d97706]" /><span className="text-[#d97706]">Pending</span></>}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                {!isMobile && (
                                                                    <td className="px-6 text-[13px] font-medium text-slate-500 whitespace-normal break-words min-w-[120px]" title={item.description}>
                                                                        {item.description || '—'}
                                                                    </td>
                                                                )}
                                                                <td className="px-1 md:px-6 py-2 w-[38%] md:w-auto align-top">
                                                                    <div className="flex flex-col min-w-0">
                                                                        <span className="text-[10px] md:text-[14px] font-black text-[#1d4ed8] uppercase tracking-tight leading-tight md:truncate break-words flex items-center gap-1.5">
                                                                            {item.category || '—'}
                                                                            {(item._isImported || item.importedFromId) && (
                                                                                <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-[8px] font-black rounded uppercase tracking-tighter border border-amber-200">
                                                                                    Pre-paid
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                        {item.type && (
                                                                            <span className="text-[8px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wide mt-0.5 md:truncate break-words">
                                                                                {item.type}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                {!isMobile && (
                                                                    <td className="px-6 text-[13px] font-semibold text-[#475569]">{routeDisplay}</td>
                                                                )}
                                                                <td className="px-1 md:px-6 w-[20%] md:w-auto align-top">
                                                                    <div className="flex items-center justify-end md:justify-start gap-1 md:gap-2">
                                                                        <span className="text-[11px] md:text-[15px] font-black text-[#10b981] tabular-nums whitespace-nowrap">₹{(item.totalAmount || 0).toLocaleString('en-IN')}</span>
                                                                        {isLaptopOrTablet && (
                                                                            <div className="text-[#94A3B8]">
                                                                                {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                {!isLaptopOrTablet && (
                                                                    <td className="px-6 text-center">
                                                                        {hasBill ? (
                                                                            <div className="flex justify-center text-[#16a34a]"><FiCheckCircle size={18} /></div>
                                                                        ) : noBill ? (
                                                                            <div className="flex justify-center text-[#dc2626]"><FiXCircle size={18} /></div>
                                                                        ) : (
                                                                            <div className="flex justify-center text-[#d97706]"><FiClock size={16} /></div>
                                                                        )}
                                                                    </td>
                                                                )}

                                                                {!isLaptopOrTablet && (
                                                                    <td className="px-6 text-center">
                                                                        <div className="flex items-center justify-center gap-2">
                                                                            <button
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    openBillsModal(dayIndex, dailyExpense?.date);
                                                                                }}
                                                                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#10b981]/10 text-[#10b981] hover:bg-[#10b981] hover:text-white transition-all"
                                                                                title="View bill images"
                                                                            >
                                                                                <FiEye size={16} />
                                                                            </button>
                                                                            <button
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    toggleRowItem(idx);
                                                                                }}
                                                                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${isExpanded ? 'bg-[#0085db] text-white rotate-180' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                                                                                title="View balance extracted data"
                                                                            >
                                                                                <FiChevronDown size={18} />
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                )}
                                                            </tr>
                                                            {/* Expanded Row for Laptop/Tablet/Mobile */}
                                                            {isExpanded && isLaptopOrTablet && (
                                                                <tr className="bg-[#f0fdf4]/50 border-b border-[#dcfce7] shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                                    <td colSpan={isMobile ? 4 : 6} className="px-4 py-4">
                                                                        <div className="flex flex-col gap-3">
                                                                            {/* Description and Route for Mobile only */}
                                                                            {isMobile && (
                                                                                <>
                                                                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm flex flex-col gap-1">
                                                                                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Description</span>
                                                                                        <span className="text-[12px] font-bold text-slate-800 break-words">{item.description || '—'}</span>
                                                                                    </div>
                                                                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm flex flex-col gap-1">
                                                                                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Travel Route</span>
                                                                                        <span className="text-[12px] font-bold text-slate-800 break-words">{routeDisplay}</span>
                                                                                    </div>
                                                                                </>
                                                                            )}
                                                                            {/* Bill Status & Action Images */}
                                                                            <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                                <div className="flex flex-col">
                                                                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Bill Status</span>
                                                                                    <span className="text-[12px] font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                                                                                        {hasBill ? <><FiCheckCircle size={14} className="text-[#16a34a]" /> Attached</> : noBill ? <><FiXCircle size={14} className="text-[#dc2626]" /> Missing</> : <><FiClock size={14} className="text-[#d97706]" /> Pending</>}
                                                                                    </span>
                                                                                </div>
                                                                                <button
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        openBillsModal(dayIndex, dailyExpense?.date);
                                                                                    }}
                                                                                    className="flex items-center justify-center gap-2 px-3 py-2 bg-[#10b981] text-white rounded-lg text-[11px] font-bold shadow-md hover:shadow-lg transition-all whitespace-nowrap h-[32px]"
                                                                                >
                                                                                    <FiEye size={14} /> View Images
                                                                                </button>
                                                                            </div>
                                                                            {/* Balance Fields */}
                                                                            {balanceFields.length > 0 && (
                                                                                <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm space-y-3">
                                                                                    <div className="flex items-center gap-2 border-b border-slate-50 pb-2">
                                                                                        <div className="w-1 h-3 bg-[#10b981] rounded-full" />
                                                                                        <span className="text-[9px] font-black text-[#64748B] uppercase tracking-[0.1em]">Extra Details</span>
                                                                                    </div>
                                                                                    <div className="grid grid-cols-2 gap-4">
                                                                                        {balanceFields.map(([k, v]) => (
                                                                                            <div key={k} className="flex flex-col">
                                                                                                <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tight">{k.replace(/_/g, ' ')}</span>
                                                                                                <span className="text-[11px] font-black text-slate-700">{typeof v === 'string' ? v : JSON.stringify(v)}</span>
                                                                                            </div>
                                                                                        ))}
                                                                                    </div>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            )}
                                                            {/* Expanded Row for Balance Data on Desktop/Larger Screens */}
                                                            {isExpanded && !isLaptopOrTablet && (
                                                                <tr className="bg-[#f0fdf4]/30 border-b border-[#dcfce7]">
                                                                    <td colSpan={8} className="px-6 py-4">
                                                                        <div className="bg-white/80 rounded-2xl p-5 border border-[#dcfce7] shadow-sm">
                                                                            <div className="flex items-center gap-2 mb-4">
                                                                                <div className="w-1.5 h-1.5 bg-[#10b981] rounded-full"></div>
                                                                                <span className="text-[10px] font-black text-[#64748B] uppercase tracking-[0.2em]">Balance Extracted Data</span>
                                                                            </div>
                                                                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
                                                                                {balanceFields.length > 0 ? (
                                                                                    balanceFields.map(([k, v]) => (
                                                                                        <div key={k} className="flex flex-col">
                                                                                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">{k.replace(/_/g, ' ')}</span>
                                                                                            <span className="text-[13px] font-black text-slate-700">{typeof v === 'string' ? v : JSON.stringify(v)}</span>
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
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Add Expenses Button below Daily Breakdown */}
                                {expense?.status === 'draft' && (
                                    <div className="p-6 border-t border-[#E2E8F0] bg-slate-50 flex justify-end">
                                        <button
                                            onClick={() => navigate('/add_expenses', { state: { batchId: expense.batchId } })}
                                            className="h-12 px-6 bg-[#0085db] text-white rounded-[16px] text-[12px] font-black uppercase tracking-widest hover:bg-[#FF9F80] transition-all shadow-[0_4px_12px_rgba(0,133,219,0.2)] active:scale-95 flex items-center gap-3"
                                        >
                                            <FiPlus size={16} /> Add More Expenses
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Bottom Row: Notes & Extra Documents */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pb-20">
                        {expense.notes && (
                            <div className="bg-white rounded-[24px] shadow-sm border border-[#E2E8F0] p-8 group overflow-hidden relative">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-[#FFB300]/5 rounded-full -translate-y-1/2 translate-x-1/2 opacity-50 transition-transform group-hover:scale-125 duration-700" />
                                <h2 className="text-[18px] font-black text-[#1E293B] tracking-tight flex items-center gap-3 mb-6 relative uppercase">
                                    <span className="w-1.5 h-6 bg-[#FFB300] rounded-full" />
                                    Internal Notes
                                </h2>
                                <p className="text-[14px] font-bold text-[#475569] leading-relaxed italic relative whitespace-pre-wrap pl-5 border-l-2 border-[#FFB300]/20">{expense.notes}</p>
                            </div>
                        )}

                        {expense.attachments?.length > 0 && (
                            <div className="bg-white rounded-[24px] shadow-sm border border-[#E2E8F0] p-8 group overflow-hidden relative">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-[#0085db]/5 rounded-full -translate-y-1/2 translate-x-1/2 opacity-50 transition-transform group-hover:scale-125 duration-700" />
                                <h2 className="text-[18px] font-black text-[#1E293B] tracking-tight flex items-center gap-3 mb-6 relative uppercase">
                                    <span className="w-1.5 h-6 bg-[#0085db] rounded-full" />
                                    Master Evidence
                                </h2>
                                <div className="flex flex-wrap gap-4 relative">
                                    {expense.attachments.map((at, i) => {
                                        const fileUrl = getFileUrl(at);
                                        const isImage = isLikelyImage(at, fileUrl);
                                        return (
                                            <a key={i} href={fileUrl} target="_blank" rel="noreferrer" className="w-20 h-20 bg-[#F8FAFC] rounded-2xl flex items-center justify-center text-[#64748B] hover:bg-[#0085db] hover:text-white transition-all shadow-sm group/at overflow-hidden border border-[#E2E8F0] hover:border-[#0085db]">
                                                {isImage ?
                                                    <img src={fileUrl} className="w-full h-full object-cover group-hover/at:scale-110 transition-transform" /> :
                                                    <FiFile size={28} />
                                                }
                                            </a>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>


                {/* Bills Modal */}
                {billsModal.show && Number.isInteger(billsModal.dateIndex) && expense.dailyExpenses && (
                    <Dialog
                        open={billsModal.show}
                        onClose={closeBillsModal}
                        fullWidth
                        maxWidth="lg"
                        fullScreen={isBillsModalMobile}
                        PaperProps={{
                            sx: {
                                borderRadius: isBillsModalMobile ? 0 : '24px',
                                overflow: 'hidden',
                                backgroundColor: '#fff',
                                minHeight: isBillsModalMobile ? '70dvh' : 'auto'
                            }
                        }}
                    >
                        <DialogTitle
                            sx={{
                                p: 0,
                                display: 'flex',
                                flexDirection: 'column',
                                background: 'linear-gradient(135deg, #f8fafc 0%, #eef6ff 100%)',
                                borderBottom: '1px solid #E2E8F0'
                            }}
                        >
                            <Box sx={{ p: { xs: 2, sm: 3 }, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
                                <Box sx={{ minWidth: 0, pr: 1 }}>
                                    <Typography sx={{ fontSize: { xs: '1rem', sm: '1.5rem' }, fontWeight: 900, color: '#1E293B', letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                        <Box sx={{ width: 6, height: 28, borderRadius: '999px', backgroundColor: '#0085db', flexShrink: 0 }} />
                                        Evidence Repository
                                    </Typography>
                                    <Typography sx={{ color: '#64748B', fontSize: { xs: '0.65rem', sm: '0.7rem' }, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.18em', ml: 2.75, mt: 0.75 }}>
                                        {safeFormat(billsModal.date, 'dd MMMM yyyy')}
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                                    <button onClick={downloadAllBillsAsZip} className="h-10 sm:h-11 px-4 sm:px-6 bg-[#0085db] text-white rounded-xl text-[10px] sm:text-[12px] font-black uppercase tracking-wider sm:tracking-widest flex items-center justify-center gap-2 hover:bg-[#005fa3] transition-all active:scale-95 shadow-lg shadow-[#0085db]/20">
                                        <FiDownload size={16} /> DOWNLOAD ALL
                                    </button>
                                    <IconButton
                                        onClick={closeBillsModal}
                                        sx={{
                                            color: '#64748B',
                                            border: '1px solid #E2E8F0',
                                            borderRadius: '12px',
                                            backgroundColor: '#fff',
                                            '&:hover': { color: '#ef4444', backgroundColor: '#fef2f2' }
                                        }}
                                    >
                                        <FiX size={20} />
                                    </IconButton>
                                </Box>
                            </Box>
                        </DialogTitle>

                        <DialogContent
                            dividers
                            sx={{
                                p: { xs: 2, sm: 4 },
                                backgroundColor: '#fff',
                                WebkitOverflowScrolling: 'touch',
                                overscrollBehavior: 'contain'
                            }}
                        >
                            {getDailyBillAttachments(expense.dailyExpenses[billsModal.dateIndex]).length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
                                    {getDailyBillAttachments(expense.dailyExpenses[billsModal.dateIndex]).map((attachment, index) => {
                                        const fileUrl = getFileUrl(attachment);
                                        const isImage = isLikelyImage(attachment, fileUrl);
                                        return (
                                            <div
                                                key={index}
                                                className="bg-[#F8FAFC] rounded-2xl overflow-hidden border border-[#E2E8F0] shadow-sm"
                                            >
                                                <div style={{ aspectRatio: isBillsModalMobile ? '4 / 3' : '1 / 1' }} className="bg-[#E2E8F0] overflow-hidden">
                                                    {isImage ? (
                                                        <img src={fileUrl} alt={`Bill ${index + 1}`} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-500">
                                                            <FiFile size={40} className="mb-2 opacity-40" />
                                                            <span className="text-[10px] font-black uppercase tracking-widest">Document</span>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="p-3 sm:p-4 flex items-center justify-between gap-3">
                                                    <span className="text-[10px] sm:text-[11px] font-black text-slate-500 uppercase tracking-widest truncate">
                                                        {attachment?.originalName || attachment?.filename || attachment?.name || `Bill ${index + 1}`}
                                                    </span>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <button type="button" onClick={() => openFileForView(fileUrl)} className="w-9 h-9 bg-white text-[#0085db] border border-[#E2E8F0] rounded-xl flex items-center justify-center shadow-sm">
                                                            <FiEye size={18} />
                                                        </button>
                                                        <a href={fileUrl} download className="w-9 h-9 bg-white text-[#0085db] border border-[#E2E8F0] rounded-xl flex items-center justify-center shadow-sm">
                                                            <FiDownload size={18} />
                                                        </a>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-16 sm:py-20 bg-slate-50 rounded-[28px] border-2 border-dashed border-[#E2E8F0]">
                                    <FiImage size={56} className="mx-auto text-slate-400 opacity-40 mb-4" />
                                    <p className="text-slate-500 font-black uppercase tracking-[0.2em] text-[11px]">No documents attached for this period</p>
                                </div>
                            )}
                        </DialogContent>
                    </Dialog>
                )}

                {/* Approval Action Modal */}
                {
                    approvalModal.show && (
                        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-6" onClick={() => !approving && !rejecting && !returning && setApprovalModal({ show: false, action: null })}>
                            <div className="absolute inset-0 bg-card-dark/60 backdrop-blur-xl" />
                            <div
                                className="bg-white rounded-[40px] shadow-2xl max-w-md w-full p-10 relative border border-eef0f8"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="mb-8 relative">
                                    <h3 className="text-2xl font-black text-card-text tracking-tight flex items-center gap-3">
                                        <span className={`w-2 h-8 rounded-full ${approvalModal.action === 'approve' ? 'bg-[#4ade80]' :
                                            approvalModal.action === 'reject' ? 'bg-[#f87171]' : 'bg-brand'
                                            }`} />
                                        {approvalModal.action === 'approve' ? 'Verify Claim' :
                                            approvalModal.action === 'reject' ? 'Deny Claim' : 'Return Check'}
                                    </h3>
                                    <p className="text-muted text-[11px] font-black uppercase tracking-widest ml-5 opacity-60">Verification Protocol</p>
                                </div>

                                <div className="space-y-6">
                                    <div>
                                        <label className="text-[11px] font-black text-muted uppercase tracking-widest mb-3 block">Reviewer Remarks</label>
                                        <textarea
                                            value={approvalComments}
                                            onChange={(e) => setApprovalComments(e.target.value)}
                                            placeholder="Enter detailed feedback or justification..."
                                            className="w-full px-6 py-4 bg-page rounded-[24px] border-2 border-transparent focus:border-brand/20 outline-none text-[14px] font-bold text-card-text transition-all resize-none shadow-inner"
                                            rows={4}
                                        />
                                    </div>

                                    {approvalModal.action === 'approve' && (expense.status === 'pending_payment' || expense.status === 'pending_ceo') && (
                                        <div className="animate-in slide-in-from-top-4 duration-300">
                                            <label className="text-[11px] font-black text-muted uppercase tracking-widest mb-3 block text-brand">Transaction Reference</label>
                                            <input
                                                type="text"
                                                value={transactionRef}
                                                onChange={(e) => setTransactionRef(e.target.value)}
                                                placeholder="UTR / Ref ID..."
                                                className="w-full px-6 h-14 bg-brand/5 rounded-2xl border-2 border-brand/20 outline-none text-[15px] font-mono font-black text-brand transition-all placeholder:text-brand/30"
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="flex gap-4 mt-10">
                                    <button
                                        onClick={() => setApprovalModal({ show: false, action: null })}
                                        className="flex-1 h-14 bg-page text-muted rounded-[20px] text-[12px] font-black uppercase tracking-widest hover:bg-eef0f8 transition-all"
                                    >
                                        ABORT
                                    </button>
                                    <button
                                        onClick={handleApprovalAction}
                                        disabled={approving || rejecting || returning}
                                        className={`flex-1 h-14 text-white rounded-[20px] text-[12px] font-black uppercase tracking-widest shadow-xl transition-all active:scale-95 ${approvalModal.action === 'approve' ? 'bg-[#22c55e] shadow-green-500/20' :
                                            approvalModal.action === 'reject' ? 'bg-[#ef4444] shadow-red-500/20' : 'bg-brand shadow-brand/20'
                                            }`}
                                    >
                                        {approving || rejecting || returning ? 'PROCESSING...' : 'EXECUTE'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                }

                {/* Delete Modal */}
                {
                    deleteModal && (
                        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-6" onClick={() => !deleting && setDeleteModal(false)}>
                            <div className="absolute inset-0 bg-card-dark/60 backdrop-blur-xl" />
                            <div
                                className="bg-white rounded-[40px] shadow-2xl max-w-md w-full p-10 relative border border-eef0f8"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="mb-8">
                                    <h3 className="text-2xl font-black text-card-text tracking-tight flex items-center gap-3">
                                        <span className="w-2 h-8 bg-red-500 rounded-full" />
                                        Destroy Record?
                                    </h3>
                                    <p className="text-muted text-[11px] font-black uppercase tracking-widest ml-5 opacity-60">System Deletion</p>
                                </div>

                                <div className="space-y-6">
                                    <div className="p-6 bg-red-50 rounded-3xl border border-red-100">
                                        <p className="text-sm font-bold text-red-600 leading-relaxed">This action is irreversible. All associated data and evidence will be moved to the archive.</p>
                                    </div>

                                    <div>
                                        <label className="text-[11px] font-black text-muted uppercase tracking-widest mb-3 block">Reason for Deletion *</label>
                                        <textarea
                                            value={deleteReason}
                                            onChange={(e) => setDeleteReason(e.target.value)}
                                            placeholder="Enter administrative justification..."
                                            className="w-full px-6 py-4 bg-page rounded-[24px] border-2 border-transparent focus:border-red-200 outline-none text-[14px] font-bold text-card-text transition-all resize-none shadow-inner"
                                            rows={4}
                                            disabled={deleting}
                                        />
                                    </div>
                                </div>

                                <div className="flex gap-4 mt-10">
                                    <button
                                        onClick={() => { setDeleteModal(false); setDeleteReason(''); }}
                                        className="flex-1 h-14 bg-page text-muted rounded-[20px] text-[12px] font-black uppercase tracking-widest hover:bg-eef0f8 transition-all"
                                        disabled={deleting}
                                    >
                                        ABORT
                                    </button>
                                    <button
                                        onClick={handleDelete}
                                        disabled={!deleteReason.trim() || deleting}
                                        className="flex-1 h-14 bg-red-600 text-white rounded-[20px] text-[12px] font-black uppercase tracking-widest shadow-xl shadow-red-500/20 transition-all active:scale-95 disabled:opacity-40"
                                    >
                                        {deleting ? 'WIPING...' : 'CONFIRM DELETE'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                }
            </div>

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
                        boxShadow: '0 10px 40px rgba(0,0,0,0.1)',
                        border: '2px solid',
                        borderColor: snackbar.severity === 'success' ? '#10b981' :
                            snackbar.severity === 'error' ? '#ef4444' :
                                snackbar.severity === 'warning' ? '#f59e0b' : '#3b82f6'
                    }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>

    );
};

export default MyExpenses;
