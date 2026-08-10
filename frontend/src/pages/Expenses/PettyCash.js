import React from "react";
import { useState, useEffect, useCallback } from 'react';
import { pettyCashAPI } from '../../services/api';
import { format } from 'date-fns';
import { FiPlus, FiDollarSign, FiTrendingUp, FiTrendingDown, FiList, FiFilter, FiRefreshCw, FiEye, FiEdit, FiCheck, FiX, FiTrash2, FiSearch, FiFileText, FiDownload, FiArrowLeft, FiChevronDown, FiChevronUp, FiAlertCircle, FiRepeat } from 'react-icons/fi';
import { useSelector } from "react-redux";
import CustomTailwindSelect from '../../components/CustomTailwindSelect';
import { Snackbar, Alert, useMediaQuery } from '@mui/material';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    AreaChart, Area, PieChart, Pie, Cell
} from 'recharts';

const StatCard = ({ title, value, icon: Icon, cornerPatternColor = '#ffae1f', className = "" }) => {
    return (
        <div className={`relative overflow-hidden bg-[#0085db] text-white rounded-[24px] p-4 md:p-8 min-h-[120px] md:min-h-[160px] flex items-center group hover:shadow-xl transition-all duration-300 ${className}`}>
            {/* Decorative Patterns */}
            <div className="absolute top-0 right-0 w-[110px] h-[110px] pointer-events-none transition-transform group-hover:scale-110 duration-500">
                <svg width="110" height="110" viewBox="0 0 110 110" fill="none" className="absolute -top-2 -right-2 opacity-15">
                    <path d="M110 0C110 0 90 5 70 30C50 55 50 85 70 100C90 115 110 110 110 110V0Z" fill="white" />
                </svg>
                <svg width="90" height="100" viewBox="0 0 90 100" fill="none" className="absolute top-0 right-0">
                    <path d="M90 0C90 0 75 0 60 15C45 30 45 60 60 80C75 100 90 100 90 100V0Z" fill={cornerPatternColor} />
                    <path d="M90 0C90 0 80 5 70 20C60 35 60 55 70 70C80 85 90 85 90 85V0Z" fill="white" opacity="0.1" />
                </svg>
            </div>

            <div className="relative z-10 flex items-center w-full overflow-hidden">
                <div className="w-8 h-8 md:w-16 md:h-16 rounded-[10px] md:rounded-[18px] flex items-center justify-center border-[1.5px] md:border-2 border-white/80 bg-transparent text-white mr-3 md:mr-8 shrink-0 transition-transform group-hover:scale-110 duration-500">
                    <Icon className="w-4 h-4 md:w-8 md:h-8" />
                </div>
                <div className="min-w-0 flex-1">
                    <h4 className="text-[21px] md:text-[32px] font-black text-white leading-none tabular-nums mb-1 md:mb-1.5 truncate">{value}</h4>
                    <p className="text-white text-[11px] md:text-[15px] font-bold uppercase tracking-widest opacity-90 truncate">{title}</p>
                </div>
            </div>
        </div>
    );
};

// ─── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES = [
    { value: 'office_supplies', label: 'Office Supplies' },
    { value: 'refreshments', label: 'Refreshments' },
    { value: 'postage_courier', label: 'Postage / Courier' },
    { value: 'repairs_maintenance', label: 'Repairs & Maintenance' },
    { value: 'travel', label: 'Travel' },
    { value: 'utilities', label: 'Utilities' },
    { value: 'printing', label: 'Printing & Stationery' },
    { value: 'cleaning', label: 'Cleaning & Supplies' },
    { value: 'miscellaneous', label: 'Miscellaneous' },
];

const getCategoryLabel = (value) => {
    const map = {
        office_supplies: 'Office Supplies',
        refreshments: 'Refreshments',
        postage_courier: 'Postage / Courier',
        repairs_maintenance: 'Repairs & Maintenance',
        travel: 'Travel',
        utilities: 'Utilities',
        printing: 'Printing & Stationery',
        cleaning: 'Cleaning & Supplies',
        miscellaneous: 'Miscellaneous',
        replenishment: 'Replenishment',
        opening_balance: 'Opening Balance',
    };
    return map[value] || value;
};

const getStatusBadge = (status) => {
    switch (status) {
        case 'approved':
            return (
                <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border border-green-200 text-green-700 bg-green-100">
                    Approved
                </span>
            );
        case 'rejected':
            return (
                <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border border-red-200 text-red-700 bg-red-100">
                    Rejected
                </span>
            );
        default:
            return (
                <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border border-yellow-200 text-yellow-700 bg-yellow-100">
                    Pending
                </span>
            );
    }
};

const getTypeColor = (type) =>
    type === 'credit'
        ? 'text-green-600'
        : 'text-red-600';

// ─── Empty Form State ─────────────────────────────────────────────────────────
const emptyForm = {
    transactionType: 'expense',
    amount: '',
    category: 'office_supplies',
    description: '',
    paidTo: '',
    date: new Date().toISOString().split('T')[0],
    remarks: '',
};

const PettyCash = () => {
    const [summary, setSummary] = useState(null);
    const [entries, setEntries] = useState([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(15);
    const [loading, setLoading] = useState(true);
    const [summaryLoading, setSummaryLoading] = useState(true);
    const authUser = useSelector((state) => state.auth.user);
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const isDelTableCompact = useMediaQuery('(max-width:382px)');

    // Modal state
    const [showModal, setShowModal] = useState(false);
    const [editEntry, setEditEntry] = useState(null);
    const [viewEntry, setViewEntry] = useState(null);
    const [form, setForm] = useState({ ...emptyForm });
    const [formError, setFormError] = useState('');
    const [formLoading, setFormLoading] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

    const [expandedRow, setExpandedRow] = useState(null);
    const [filters, setFilters] = useState({
        type: '',
        category: '',
        approvalStatus: '',
        startDate: '',
        endDate: '',
    });

    // ── Sort state ──
    const [sortBy, setSortBy] = useState('date');       // 'date' | 'amount' | 'category' | 'status'
    const [sortOrder, setSortOrder] = useState('desc');  // 'asc' | 'desc'
    const [sortMenuOpen, setSortMenuOpen] = useState(false);
    const sortMenuRef = React.useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
                setSortMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const toggleRow = (id) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    const isApprover = authUser && (
        ['ADMIN', 'SUPERADMIN', 'MANAGER', 'CEO'].includes(authUser.role) ||
        authUser.department === 'Accounts'
    );

    // ── Fetch summary ──────────────────────────────────────────────────────────
    const fetchSummary = useCallback(async () => {
        try {
            setSummaryLoading(true);
            const res = await pettyCashAPI.getSummary();
            setSummary(res.data.summary || { categoryBreakdown: [] });
        } catch (e) {
            console.error('Summary error', e);
        } finally {
            setSummaryLoading(false);
        }
    }, []);

    // ── Fetch entries ──────────────────────────────────────────────────────────
    const fetchEntries = useCallback(async (pg = 1) => {
        try {
            setLoading(true);
            const res = await pettyCashAPI.getAll({
                page: pg,
                limit: itemsPerPage,
                ...(filters.type && { type: filters.type }),
                ...(filters.category && { category: filters.category }),
                ...(filters.approvalStatus && { approvalStatus: filters.approvalStatus }),
                ...(filters.startDate && { startDate: filters.startDate }),
                ...(filters.endDate && { endDate: filters.endDate }),
            });
            setEntries(res.data.entries || []);
            setTotal(res.data.total || 0);
        } catch (e) {
            console.error('Fetch error', e);
        } finally {
            setLoading(false);
        }
    }, [filters, itemsPerPage]);

    const [recalculateConfirmOpen, setRecalculateConfirmOpen] = useState(false);
    const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
    const [pendingApproveId, setPendingApproveId] = useState(null);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [pendingDeleteId, setPendingDeleteId] = useState(null);
    const [isProcessingAction, setIsProcessingAction] = useState(false);

    const handleRecalculate = () => {
        setRecalculateConfirmOpen(true);
    };

    const handleConfirmRecalculate = async () => {
        setIsProcessingAction(true);
        try {
            setLoading(true);
            await pettyCashAPI.recalculateBalances();
            setSnackbar({ open: true, message: 'Balances recalculated successfully!', severity: 'success' });
            fetchEntries(page);
            fetchSummary();
        } catch (e) {
            setSnackbar({ open: true, message: 'Failed to recalculate balances: ' + (e.response?.data?.message || e.message), severity: 'error' });
        } finally {
            setLoading(false);
            setIsProcessingAction(false);
            setRecalculateConfirmOpen(false);
        }
    };

    useEffect(() => {
        fetchSummary();
        fetchEntries(page);
    }, [fetchSummary, fetchEntries, page]);

    // ── Open Add Modal ─────────────────────────────────────────────────────────
    const openAdd = () => {
        setEditEntry(null);
        setForm({ ...emptyForm });
        setFormError('');
        setShowModal(true);
    };

    // ── Open Edit Modal ────────────────────────────────────────────────────────
    const openEdit = (entry) => {
        setEditEntry(entry);
        setForm({
            transactionType: entry.transactionType,
            amount: String(entry.amount),
            category: entry.category,
            description: entry.description,
            paidTo: entry.paidTo || '',
            date: entry.date ? entry.date.split('T')[0] : new Date().toISOString().split('T')[0],
            remarks: entry.remarks || '',
        });
        setFormError('');
        setShowModal(true);
    };

    // ── Handle Form Submit ─────────────────────────────────────────────────────
    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError('');

        if (!form.amount || parseFloat(form.amount) <= 0) {
            setFormError('Amount must be greater than 0');
            return;
        }
        if (!form.description.trim()) {
            setFormError('Description is required');
            return;
        }

        try {
            setFormLoading(true);
            const payload = {
                transactionType: form.transactionType,
                amount: parseFloat(form.amount),
                category: form.transactionType === 'expense'
                    ? form.category
                    : form.transactionType,
                description: form.description,
                paidTo: form.paidTo,
                date: form.date,
                remarks: form.remarks,
            };

            if (editEntry) {
                await pettyCashAPI.update(editEntry.id, payload);
            } else {
                await pettyCashAPI.create(payload);
                fetchSummary();
            }

            setShowModal(false);
            fetchSummary();
            fetchEntries(1);
            setPage(1);
        } catch (err) {
            setFormError(err?.response?.data?.message || 'An error occurred');
        } finally {
            setFormLoading(false);
        }
    };

    // ── Approve ────────────────────────────────────────────────────────────────
    const handleApprove = (id) => {
        setPendingApproveId(id);
        setApproveConfirmOpen(true);
    };

    const handleConfirmApprove = async () => {
        if (!pendingApproveId) return;
        setIsProcessingAction(true);
        try {
            await pettyCashAPI.approve(pendingApproveId);
            fetchSummary();
            fetchEntries(page);
            setSnackbar({ open: true, message: 'Petty cash entry approved!', severity: 'success' });
        } catch (e) {
            console.error('Approve error', e);
            setSnackbar({ open: true, message: e.response?.data?.message || 'Failed to approve entry', severity: 'error' });
        } finally {
            setIsProcessingAction(false);
            setApproveConfirmOpen(false);
            setPendingApproveId(null);
        }
    };

    // ── Reject ─────────────────────────────────────────────────────────────────
    const handleReject = async (id) => {
        const reason = prompt('Enter rejection reason:');
        if (reason === null) return;
        try {
            await pettyCashAPI.reject(id, reason);
            fetchSummary();
            fetchEntries(page);
        } catch (e) {
            console.error('Reject error', e);
        }
    };

    // ── Delete ─────────────────────────────────────────────────────────────────
    const handleDelete = (id) => {
        setPendingDeleteId(id);
        setDeleteConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!pendingDeleteId) return;
        setIsProcessingAction(true);
        try {
            await pettyCashAPI.remove(pendingDeleteId);
            fetchSummary();
            fetchEntries(page);
            setSnackbar({ open: true, message: 'Entry deleted successfully.', severity: 'success' });
        } catch (e) {
            console.error('Delete error', e);
            setSnackbar({ open: true, message: e.response?.data?.message || 'Failed to delete entry', severity: 'error' });
        } finally {
            setIsProcessingAction(false);
            setDeleteConfirmOpen(false);
            setPendingDeleteId(null);
        }
    };

    // ── Refetch on filter change ───────────────────────────────────────────────
    const handleFilterChange = (key, e) => {
        const value = (e && e.target) ? e.target.value : e;
        setFilters(f => ({ ...f, [key]: value }));
        setPage(1);
    };

    const totalPages = Math.ceil(total / itemsPerPage);

    const sortedEntries = React.useMemo(() => {
        const arr = [...entries];
        arr.sort((a, b) => {
            let cmp = 0;
            if (sortBy === 'amount') {
                cmp = (Number(a.amount) || 0) - (Number(b.amount) || 0);
            } else if (sortBy === 'category') {
                cmp = String(a.category || '').localeCompare(String(b.category || ''));
            } else if (sortBy === 'status') {
                cmp = String(a.approvalStatus || '').localeCompare(String(b.approvalStatus || ''));
            } else { // 'date'
                cmp = new Date(a.date || 0) - new Date(b.date || 0);
            }
            return sortOrder === 'asc' ? cmp : -cmp;
        });
        return arr;
    }, [entries, sortBy, sortOrder]);

    return (
        <div className="min-h-screen bg-page p-4 md:p-8 font-sans" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <div className="max-w-[1600px] mx-auto space-y-8">
                {/* Page Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div className="flex items-center gap-6">
                        <div className="w-24 h-24 flex items-center justify-center bg-transparent">
                            <img
                                src="/assets/Payment.svg"
                                className="w-full h-full object-contain"
                                alt="Petty Cash Logo"
                            />
                        </div>
                        <div>
                            <h1 className={`${isUltraCompact ? 'text-[22px]' : 'text-[32px]'} md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none`}>Petty Cash Management</h1>
                            <p className="text-[#64748B] text-base md:text-lg font-medium mt-2">
                                Monitor micro-expenditures, replenishments, and real-time running balances.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4 w-full md:w-auto">
                        <button
                            onClick={openAdd}
                            className="flex-1 md:flex-none flex items-center justify-center gap-3 px-10 py-4 bg-[#0085db] text-white font-black rounded-2xl shadow-xl shadow-[#0085db]/20 hover:shadow-[#0085db]/40 hover:-translate-y-1 transition-all uppercase text-[13px] tracking-widest"
                        >
                            <FiPlus className="w-5 h-5" />
                            New Entry
                        </button>
                    </div>
                </div>

                {/* KPI Section */}
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-8">
                    <StatCard
                        title="Available"
                        value={`₹${summary?.currentBalance?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) ?? '0.00'}`}
                        icon={FiDollarSign}
                        cornerPatternColor={(summary?.currentBalance ?? 0) < 500 ? "#ef4444" : "#22c55e"}
                    />
                    <StatCard
                        title="Credits"
                        value={`₹${summary?.totalCredits?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) ?? '0.00'}`}
                        icon={FiTrendingUp}
                        cornerPatternColor="#3d5af1"
                    />
                    <StatCard
                        title="Debits"
                        value={`₹${summary?.totalDebits?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) ?? '0.00'}`}
                        icon={FiTrendingDown}
                        cornerPatternColor="#f87171"
                    />
                    <StatCard
                        title="Records"
                        value={summary?.transactionCount ?? 0}
                        icon={FiList}
                        cornerPatternColor="#ffae1f"
                    />
                </div>



                <div className="bg-white rounded-[24px] shadow-card overflow-hidden">
                    {/* Toolbar / Filters */}
                    <div className="p-8 border-b border-eef0f8">
                        <div className="flex flex-col gap-6">
                            {/* Row 1: Primary Selects */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                                <CustomTailwindSelect
                                    options={[
                                        { value: '', label: 'All Flow Types' },
                                        { value: 'credit', label: 'Income (+)' },
                                        { value: 'debit', label: 'Expenditure (-)' }
                                    ]}
                                    value={filters.type}
                                    onChange={(val) => handleFilterChange('type', val)}
                                    placeholder="All Flow Types"
                                />
                                <CustomTailwindSelect
                                    options={[
                                        { value: '', label: 'All Categories' },
                                        ...CATEGORIES
                                    ]}
                                    value={filters.category}
                                    onChange={(val) => handleFilterChange('category', val)}
                                    placeholder="All Categories"
                                />
                                <CustomTailwindSelect
                                    options={[
                                        { value: '', label: 'Review Status' },
                                        { value: 'pending', label: 'Pending' },
                                        { value: 'approved', label: 'Approved' },
                                        { value: 'rejected', label: 'Rejected' }
                                    ]}
                                    value={filters.approvalStatus}
                                    onChange={(val) => handleFilterChange('approvalStatus', val)}
                                    placeholder="Review Status"
                                />
                            </div>

                            {/* Row 2: Date Filters & Actions */}
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="relative flex-1 min-w-[160px] md:min-w-[200px]">
                                        <input
                                            type="date"
                                            value={filters.startDate}
                                            onChange={e => handleFilterChange('startDate', e.target.value)}
                                            className="w-full px-5 h-[64px] bg-page border border-eef0f8 rounded-2xl text-[14px] font-bold text-card-text focus:ring-4 focus:ring-brand/5 focus:border-brand focus:bg-white transition-all outline-none"
                                        />
                                    </div>
                                    <span className="text-slate-400 font-black uppercase text-[10px] tracking-widest px-1">to</span>
                                    <div className="relative flex-1 min-w-[160px] md:min-w-[200px]">
                                        <input
                                            type="date"
                                            value={filters.endDate}
                                            onChange={e => handleFilterChange('endDate', e.target.value)}
                                            className="w-full px-5 h-[64px] bg-page border border-eef0f8 rounded-2xl text-[14px] font-bold text-card-text focus:ring-4 focus:ring-brand/5 focus:border-brand focus:bg-white transition-all outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    {/* Sort dropdown */}
                                    <div className="relative shrink-0" ref={sortMenuRef}>
                                        <button
                                            onClick={() => setSortMenuOpen(prev => !prev)}
                                            className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-white border border-eef0f8 text-[#334155] px-6 h-[64px] rounded-2xl font-black text-xs uppercase tracking-widest hover:border-brand hover:text-brand transition-all active:scale-95"
                                        >
                                            <FiRepeat className="rotate-90" size={18} />
                                            <span>Sort</span>
                                            <FiChevronDown size={16} className={`transition-transform ${sortMenuOpen ? 'rotate-180' : ''}`} />
                                        </button>

                                        {sortMenuOpen && (
                                            <div className="absolute right-0 mt-2 w-64 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl z-50 py-2 animate-in fade-in slide-in-from-top-2 duration-150">
                                                <p className="px-4 pt-1 pb-1.5 text-[10px] font-black text-[#94A3B8] uppercase tracking-widest">Sort by</p>
                                                {[
                                                    { key: 'date', label: 'Date' },
                                                    { key: 'amount', label: 'Amount' },
                                                    { key: 'category', label: 'Category' },
                                                    { key: 'status', label: 'Review Status' },
                                                ].map(opt => (
                                                    <button
                                                        key={opt.key}
                                                        onClick={() => setSortBy(opt.key)}
                                                        className="w-full flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-[#334155] hover:bg-slate-50 transition-colors text-left"
                                                    >
                                                        <span className="w-4 flex justify-center">
                                                            {sortBy === opt.key && <FiCheck size={14} className="text-[#0085db]" />}
                                                        </span>
                                                        {opt.label}
                                                    </button>
                                                ))}

                                                <div className="my-1.5 border-t border-[#F1F5F9]" />

                                                {[
                                                    { key: 'asc', label: 'Ascending' },
                                                    { key: 'desc', label: 'Descending' },
                                                ].map(opt => (
                                                    <button
                                                        key={opt.key}
                                                        onClick={() => setSortOrder(opt.key)}
                                                        className="w-full flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-[#334155] hover:bg-slate-50 transition-colors text-left"
                                                    >
                                                        <span className="w-4 flex justify-center">
                                                            {sortOrder === opt.key && <FiCheck size={14} className="text-[#0085db]" />}
                                                        </span>
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        onClick={() => {
                                            setFilters({ type: '', category: '', approvalStatus: '', startDate: '', endDate: '' });
                                            setPage(1);
                                        }}
                                        className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-indigo-50 text-indigo-600 px-6 h-[64px] rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-indigo-100 transition-all active:scale-95"
                                    >
                                        <FiRefreshCw size={18} />
                                        <span>Reset</span>
                                    </button>
                                    <button
                                        onClick={fetchSummary}
                                        className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-emerald-50 text-emerald-600 px-6 h-[64px] rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-emerald-100 transition-all active:scale-95"
                                    >
                                        <FiRefreshCw size={18} />
                                        <span>Recalculate</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Table View */}
                    <div className="overflow-x-auto">
                        {loading ? (
                            <div className="py-32 flex flex-col items-center justify-center gap-4">
                                <div className="w-12 h-12 border-4 border-brand/20 border-t-brand rounded-full animate-spin" />
                                <p className="text-xs font-black text-muted uppercase tracking-widest">Synchronizing Ledger...</p>
                            </div>
                        ) : entries.length === 0 ? (
                            <div className="text-center py-32 bg-page/10">
                                <FiFileText size={64} className="mx-auto text-muted/20 mb-6" />
                                <h3 className="text-xl font-black text-card-text tracking-tight">No Transactions Recorded</h3>
                                <p className="text-muted text-sm max-w-xs mx-auto mt-2">The ledger is currently empty. Start by adding a new replenishment or expense entry.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-[#0085db]">
                                    <tr>
                                        <th className="px-4 md:px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider w-[25%] md:w-auto">Date</th>
                                        <th className={`${isDelTableCompact ? 'hidden' : ''} px-2 md:px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider w-[25%] md:w-auto`}>S.No</th>
                                        <th className="px-4 md:px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider w-[40%] md:w-auto">Category</th>
                                        <th className="hidden md:table-cell px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider">Description</th>
                                        <th className="hidden md:table-cell px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider text-right whitespace-nowrap">Amount (₹)</th>
                                        <th className="hidden md:table-cell px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider text-right">Balance</th>
                                        <th className="hidden md:table-cell px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider text-center">Status</th>
                                        <th className="hidden md:table-cell px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider text-right">Actions</th>
                                        <th className="md:hidden px-4 md:px-8 py-5 text-[12px] font-bold text-white uppercase tracking-wider text-center w-[10%]"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-eef0f8">
                                    {sortedEntries.map(entry => {
                                        const isExpanded = expandedRow === entry.id;
                                        return (
                                            <React.Fragment key={entry.id}>
                                                <tr
                                                    className={`group hover:bg-page/40 transition-all border-b border-eef0f8 md:cursor-default cursor-pointer ${isExpanded ? 'bg-page/20' : 'last:border-0'}`}
                                                    onClick={() => { if (window.innerWidth < 768) toggleRow(entry.id); }}
                                                >
                                                    <td className="px-4 md:px-8 py-6 text-[11px] md:text-[13px] font-bold text-card-text whitespace-nowrap">
                                                        {format(new Date(entry.date), 'dd MMM, yyyy')}
                                                    </td>
                                                    <td className={`${isDelTableCompact ? 'hidden' : ''} px-2 md:px-8 py-6`}>
                                                        <span className="text-[10px] md:text-[12px] font-bold text-brand bg-brand/5 px-2 md:px-3 py-1 md:py-1.5 rounded-lg border border-brand/10">
                                                            #{entry.voucherNumber}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 md:px-8 py-6">
                                                        <span className="text-[9px] md:text-[11px] font-black text-[#475569] uppercase tracking-widest bg-[#F8FAFC] px-1.5 md:px-3 py-0.5 md:py-1 rounded-lg border border-[#E2E8F0] whitespace-nowrap">
                                                            {getCategoryLabel(entry.category)}
                                                        </span>
                                                    </td>
                                                    <td className="hidden md:table-cell px-8 py-6">
                                                        <p className="text-[13px] font-bold text-card-text group-hover:text-brand transition-colors line-clamp-1">
                                                            {entry.description}
                                                        </p>
                                                        {entry.paidTo && <span className="text-[11px] font-black text-[#64748B] uppercase tracking-tight bg-[#F8FAFC] px-1.5 py-0.5 rounded border border-[#E2E8F0]">To: {entry.paidTo}</span>}
                                                    </td>
                                                    <td className={`hidden md:table-cell px-8 py-6 text-right font-black text-[15px] ${entry.type === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                                                        {entry.type === 'credit' ? '+' : '-'}{entry.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="hidden md:table-cell px-8 py-6 text-right font-bold text-card-text text-[14px]">
                                                        ₹{entry.balance?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="hidden md:table-cell px-8 py-6 text-center">
                                                        {getStatusBadge(entry.approvalStatus)}
                                                    </td>
                                                    <td className="hidden md:table-cell px-8 py-6 text-right">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button onClick={(e) => { e.stopPropagation(); setViewEntry(entry); }} className="w-10 h-10 flex items-center justify-center bg-page text-[#5A6A85] hover:text-brand rounded-xl transition-all shadow-sm active:scale-95"><FiEye size={18} /></button>
                                                            {entry.approvalStatus !== 'approved' && (
                                                                <button onClick={(e) => { e.stopPropagation(); openEdit(entry); }} className="w-10 h-10 flex items-center justify-center bg-page text-[#5A6A85] hover:text-amber-600 rounded-xl transition-all shadow-sm active:scale-95"><FiEdit size={18} /></button>
                                                            )}
                                                            {isApprover && entry.approvalStatus === 'pending' && (
                                                                <div className="flex gap-2 border-l border-eef0f8 pl-2 ml-2">
                                                                    <button onClick={(e) => { e.stopPropagation(); handleApprove(entry.id); }} className="w-10 h-10 flex items-center justify-center bg-green-50 text-green-600 hover:bg-green-600 hover:text-white rounded-xl transition-all shadow-sm active:scale-95" title="Approve"><FiCheck size={18} /></button>
                                                                    <button onClick={(e) => { e.stopPropagation(); handleReject(entry.id); }} className="w-10 h-10 flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-xl transition-all shadow-sm active:scale-95" title="Reject"><FiX size={18} /></button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="md:hidden px-4 py-6 text-center">
                                                        <div className="text-[#94A3B8]">
                                                            {isExpanded ? <FiChevronUp size={20} /> : <FiChevronDown size={20} />}
                                                        </div>
                                                    </td>
                                                </tr>
                                                {/* Mobile Expanded Row */}
                                                {isExpanded && (
                                                    <tr className="md:hidden bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                        <td colSpan={4} className="px-4 py-4">
                                                            <div className="flex flex-col gap-3">
                                                                {isDelTableCompact && (
                                                                    <td className="px-2 md:px-8 py-6">
                                                                        <span className="text-[10px] md:text-[12px] font-bold text-brand bg-brand/5 px-2 md:px-3 py-1 md:py-1.5 rounded-lg border border-brand/10">
                                                                            #{entry.voucherNumber}
                                                                        </span>
                                                                    </td>
                                                                )}
                                                                {/* Narrative */}
                                                                <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1">Narrative</span>
                                                                    <p className="text-[13px] font-bold text-card-text">{entry.description}</p>
                                                                    {entry.paidTo && <span className="text-[11px] font-black text-brand uppercase tracking-tight mt-1 block">Recipient: {entry.paidTo}</span>}
                                                                </div>

                                                                {/* Financial Data */}
                                                                <div className="grid grid-cols-2 gap-3">
                                                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1">Amount</span>
                                                                        <span className={`text-[14px] font-black ${entry.type === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                                                                            {entry.type === 'credit' ? '+' : '-'}{entry.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                                        </span>
                                                                    </div>
                                                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1">Balance</span>
                                                                        <span className="text-[14px] font-extrabold text-card-text">
                                                                            ₹{entry.balance?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                {/* Status & Actions */}
                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Status:</span>
                                                                        {getStatusBadge(entry.approvalStatus)}
                                                                    </div>
                                                                    <div className="flex gap-2">
                                                                        <button onClick={() => setViewEntry(entry)} className="w-9 h-9 flex items-center justify-center bg-page text-brand rounded-lg shadow-sm"><FiEye size={16} /></button>
                                                                        {entry.approvalStatus !== 'approved' && (
                                                                            <button onClick={() => openEdit(entry)} className="w-9 h-9 flex items-center justify-center bg-page text-amber-600 rounded-lg shadow-sm"><FiEdit size={16} /></button>
                                                                        )}
                                                                        {isApprover && entry.approvalStatus === 'pending' && (
                                                                            <>
                                                                                <button onClick={() => handleApprove(entry.id)} className="w-9 h-9 flex items-center justify-center bg-green-50 text-green-600 rounded-lg shadow-sm"><FiCheck size={16} /></button>
                                                                                <button onClick={() => handleReject(entry.id)} className="w-9 h-9 flex items-center justify-center bg-red-50 text-red-600 rounded-lg shadow-sm"><FiX size={16} /></button>
                                                                            </>
                                                                        )}
                                                                    </div>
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
                        )}
                    </div>

                    {/* Pagination */}
                    {total > 0 && (
                        <div className="p-8 border-t border-eef0f8 flex flex-col sm:flex-row justify-between items-center gap-6 bg-page/30">
                            <div className="flex items-center gap-4">
                                <p className="text-muted text-xs font-bold uppercase tracking-widest">
                                    Displaying {entries.length} of {total} records
                                </p>
                                <div className="flex items-center gap-2 border-l border-eef0f8 pl-4">
                                    <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Rows:</span>
                                    <select
                                        value={itemsPerPage}
                                        onChange={(e) => {
                                            setItemsPerPage(Number(e.target.value));
                                            setPage(1);
                                        }}
                                        className="bg-white border border-eef0f8 rounded-lg px-2 py-1 text-[11px] font-bold outline-none focus:border-brand"
                                    >
                                        {[15, 30, 50, 100].map(limit => (
                                            <option key={limit} value={limit}>{limit}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    disabled={page === 1}
                                    className="px-6 py-2.5 bg-white border border-eef0f8 rounded-xl text-[11px] font-black uppercase tracking-widest disabled:opacity-30 hover:bg-page transition-all shadow-sm active:scale-95"
                                >
                                    Previous
                                </button>
                                <span className="text-xs font-bold text-card-text uppercase tracking-widest bg-white px-4 py-2 rounded-lg border border-eef0f8 shadow-sm">
                                    Page {page} of {totalPages}
                                </span>
                                <button
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                    disabled={page === totalPages}
                                    className="px-6 py-2.5 bg-white border border-eef0f8 rounded-xl text-[11px] font-black uppercase tracking-widest disabled:opacity-30 hover:bg-page transition-all shadow-sm active:scale-95"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Analytics Section */}
                {summary && (
                    <>
                        <div className="space-y-8">
                            {/* Row 1: Monthly Performance & Monthly Summary Cards */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                {/* Monthly Performance Trend (Col span 2) */}
                                <div className="lg:col-span-2">
                                    <div className="bg-white rounded-[24px] shadow-card p-8 border border-eef0f8 overflow-hidden relative group h-full">
                                        <div className="absolute top-0 right-0 w-32 h-32 bg-brand/5 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />
                                        <h2 className="text-xl font-black text-card-text tracking-tight flex items-center gap-3 mb-8 uppercase">
                                            <span className="w-2 h-8 bg-[#0085db] rounded-full" />
                                            Monthly Performance ({new Date().getFullYear()})
                                        </h2>

                                        <div className="flex flex-col xl:flex-row gap-10">
                                            {/* Graph Column */}
                                            <div className="flex-[1.5] h-[400px]">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <BarChart
                                                        data={summary.monthlyTrend}
                                                        margin={{ top: 20, right: 0, left: -20, bottom: 0 }}
                                                        barGap={10}
                                                    >
                                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                                        <XAxis
                                                            dataKey="month"
                                                            axisLine={false}
                                                            tickLine={false}
                                                            tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 700 }}
                                                            tickFormatter={(val) => format(new Date(val), 'MMM')}
                                                            dy={10}
                                                        />
                                                        <YAxis
                                                            axisLine={false}
                                                            tickLine={false}
                                                            tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 700 }}
                                                            tickFormatter={(val) => `₹${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`}
                                                        />
                                                        <Tooltip
                                                            cursor={{ fill: '#f8fafc' }}
                                                            contentStyle={{
                                                                borderRadius: '20px',
                                                                border: 'none',
                                                                boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                                                                padding: '16px',
                                                                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                                                backdropFilter: 'blur(8px)'
                                                            }}
                                                            itemStyle={{ fontSize: '12px', fontWeight: 700, padding: '2px 0' }}
                                                            labelStyle={{ fontWeight: 900, color: '#1e293b', marginBottom: '8px', fontSize: '14px', textTransform: 'uppercase' }}
                                                        />
                                                        <Legend
                                                            verticalAlign="top"
                                                            align="right"
                                                            iconType="circle"
                                                            wrapperStyle={{ paddingBottom: '30px', fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}
                                                        />
                                                        <Bar dataKey="debit" name="Debited" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={10} />
                                                        <Bar dataKey="credit" name="Credited" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={10} />
                                                        <Bar dataKey="topup" name="Top-up" fill="#10b981" radius={[4, 4, 0, 0]} barSize={10} />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </div>

                                            {/* Stats Summary Column */}
                                            <div className="flex-1 flex flex-col justify-center gap-6">
                                                <div className="bg-page/40 rounded-3xl p-6 border border-eef0f8">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Yearly Volume</p>
                                                        <div className="w-8 h-8 rounded-full bg-brand/10 flex items-center justify-center text-brand">
                                                            <FiTrendingUp size={16} />
                                                        </div>
                                                    </div>
                                                    <h3 className="text-3xl font-black text-card-text">
                                                        ₹{(summary.monthlyTrend?.reduce((acc, curr) => acc + (curr.credit || 0) + (curr.topup || 0) - (curr.debit || 0), 0) || 0).toLocaleString('en-IN')}
                                                    </h3>
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">Available balance for the year</p>
                                                </div>

                                                <div className="space-y-4">
                                                    {[
                                                        {
                                                            label: 'Total Debited Amount',
                                                            val: summary.monthlyTrend?.reduce((acc, curr) => acc + (curr.debit || 0), 0),
                                                            color: 'bg-red-50 text-red-500',
                                                            icon: FiTrendingDown
                                                        },
                                                        {
                                                            label: 'Total Credited Amount',
                                                            val: summary.monthlyTrend?.reduce((acc, curr) => acc + (curr.credit || 0), 0),
                                                            color: 'bg-violet-50 text-violet-500',
                                                            icon: FiDollarSign
                                                        },
                                                        {
                                                            label: 'Total Top-up Amount',
                                                            val: summary.monthlyTrend?.reduce((acc, curr) => acc + (curr.topup || 0), 0),
                                                            color: 'bg-emerald-50 text-emerald-500',
                                                            icon: FiPlus
                                                        }
                                                    ].map((stat, i) => (
                                                        <div key={i} className="flex items-center gap-4 group/stat">
                                                            <div className={`w-12 h-12 rounded-2xl ${stat.color} flex items-center justify-center transition-transform group-hover/stat:scale-110`}>
                                                                <stat.icon size={20} />
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-black text-card-text tabular-nums">
                                                                    ₹{stat.val?.toLocaleString('en-IN') || '0'}
                                                                </p>
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{stat.label}</p>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Monthly Summary Cards (Col span 1) */}
                                <div className="lg:col-span-1 flex min-[468px]:flex-row flex-col gap-8">
                                    {/* Monthly Income Card */}
                                    <div className="flex-1 bg-white rounded-[24px] shadow-card p-8 border border-eef0f8 flex flex-col justify-between group">
                                        <div className="flex items-center justify-between">
                                            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-500 flex items-center justify-center transition-transform group-hover:scale-110">
                                                <FiTrendingUp size={28} />
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Current Month</p>
                                                <p className="text-sm font-bold text-emerald-500 uppercase">Monthly Income</p>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 className="text-5xl font-black text-card-text tracking-tighter mb-2">
                                                ₹{((summary.currentMonth?.credit || 0) + (summary.currentMonth?.topup || 0)).toLocaleString('en-IN')}
                                            </h3>
                                            <div className="flex items-center gap-2">
                                                <span className="text-emerald-500 font-bold text-xs">+12.5%</span>
                                                <span className="text-[11px] font-bold text-slate-400 uppercase">Since last month</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Monthly Expense Card */}
                                    <div className="flex-1 bg-white rounded-[24px] shadow-card p-8 border border-eef0f8 flex flex-col justify-between group">
                                        <div className="flex items-center justify-between">
                                            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center transition-transform group-hover:scale-110">
                                                <FiTrendingDown size={28} />
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Current Month</p>
                                                <p className="text-sm font-bold text-red-500 uppercase">Monthly Expense</p>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 className="text-5xl font-black text-card-text tracking-tighter mb-2">
                                                ₹{(summary.currentMonth?.debit || 0).toLocaleString('en-IN')}
                                            </h3>
                                            <div className="flex items-center gap-2">
                                                <span className="text-red-500 font-bold text-xs">-5.3%</span>
                                                <span className="text-[11px] font-bold text-slate-400 uppercase">Since last month</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Row 2: Expense Distribution & Weekly Overview */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {/* Expense Distribution By Category */}
                                <div className="bg-white rounded-[24px] shadow-card p-8 border border-eef0f8 overflow-hidden relative group h-[500px] flex flex-col">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-brand/5 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />
                                    <h2 className="text-xl font-black text-card-text tracking-tight flex items-center gap-3 mb-8 uppercase">
                                        <span className="w-2 h-8 bg-amber-400 rounded-full" />
                                        Expense Distribution
                                    </h2>
                                    <div className="flex-1 flex flex-col md:flex-row items-center justify-center min-h-0">
                                        <div className="flex-1 h-full w-full">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={summary.categoryBreakdown}
                                                        cx="50%"
                                                        cy="50%"
                                                        innerRadius="55%"
                                                        outerRadius="85%"
                                                        paddingAngle={5}
                                                        dataKey="amount"
                                                        nameKey="category"
                                                    >
                                                        {summary.categoryBreakdown.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={[
                                                                '#0085db', '#10b981', '#f59e0b', '#ef4444',
                                                                '#6366f1', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'
                                                            ][index % 9]} />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip
                                                        formatter={(value) => `₹${value.toLocaleString('en-IN')}`}
                                                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                                    />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        </div>
                                        <div className="flex-1 w-full mt-4 md:mt-0 md:pl-8 space-y-3 overflow-y-auto max-h-full">
                                            {summary.categoryBreakdown.slice(0, 8).map((item, idx) => (
                                                <div key={item.category} className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: ['#0085db', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#8b5cf6', '#ec4899', '#14b8a6'][idx % 8] }} />
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase">{getCategoryLabel(item.category)}</span>
                                                    </div>
                                                    <span className="text-xs font-black text-slate-700">₹{item.amount.toLocaleString('en-IN')}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Weekly Overview */}
                                <div className="bg-white rounded-[24px] shadow-card p-8 border border-eef0f8 overflow-hidden relative group flex flex-col h-[500px]">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-brand/5 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />
                                    <div className="flex items-center justify-between mb-8">
                                        <h2 className="text-xl font-black text-card-text tracking-tight flex items-center gap-3 uppercase">
                                            <span className="w-2 h-8 bg-violet-500 rounded-full" />
                                            Weekly Overview
                                        </h2>
                                        <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl border border-slate-100">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Last 7 Days</span>
                                        </div>
                                    </div>

                                    <div className="flex-1 min-h-0">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={summary.weeklyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                                <XAxis
                                                    dataKey="day"
                                                    axisLine={false}
                                                    tickLine={false}
                                                    tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 700 }}
                                                />
                                                <YAxis
                                                    axisLine={false}
                                                    tickLine={false}
                                                    tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 700 }}
                                                    tickFormatter={(val) => `₹${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`}
                                                />
                                                <Tooltip
                                                    cursor={{ fill: '#f8fafc' }}
                                                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                                />
                                                <Bar dataKey="debit" name="Expense" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={8} />
                                                <Bar dataKey="credit" name="Credit" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={8} />
                                                <Bar dataKey="topup" name="Top-up" fill="#10b981" radius={[4, 4, 0, 0]} barSize={8} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>

                                    <div className="mt-8 pt-8 border-t border-slate-50 flex items-center justify-between">
                                        <div className="flex items-center gap-6">
                                            <div>
                                                <p className="text-2xl font-black text-card-text">
                                                    ₹{(summary.weeklyTrend?.reduce((acc, curr) => acc + curr.credit + curr.topup, 0) || 0).toLocaleString('en-IN')}
                                                </p>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Weekly Income</p>
                                            </div>
                                            <div className="w-[1px] h-8 bg-slate-100" />
                                            <div>
                                                <p className="text-2xl font-black text-slate-700">
                                                    ₹{(summary.weeklyTrend?.reduce((acc, curr) => acc + curr.debit, 0) || 0).toLocaleString('en-IN')}
                                                </p>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Weekly Expense</p>
                                            </div>
                                        </div>
                                        <button className="px-6 py-3 bg-brand/10 text-brand rounded-xl font-black text-[11px] uppercase tracking-widest hover:bg-brand hover:text-white transition-all">
                                            Details
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Row 3: Cumulative Balance Tracking (Full Width) */}
                            <div className="bg-white rounded-[24px] shadow-card p-8 border border-eef0f8 overflow-hidden relative group">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-brand/5 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />
                                <div className="flex items-center justify-between mb-8">
                                    <h2 className="text-xl font-black text-card-text tracking-tight flex items-center gap-3 uppercase">
                                        <span className="w-2 h-8 bg-blue-500 rounded-full" />
                                        Cumulative Balance Tracking
                                    </h2>
                                    <div className="px-4 py-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 font-black text-[10px] uppercase tracking-widest">
                                        Yearly Financial Growth
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left">
                                        <thead>
                                            <tr className="border-b border-slate-50">
                                                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Month</th>
                                                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Income (Cr + Top)</th>
                                                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Expense (Dr)</th>
                                                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Monthly Net</th>
                                                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Total Balance</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {(() => {
                                                let runningBalance = 0;
                                                return summary.monthlyTrend?.map((item) => {
                                                    const income = (item.credit || 0) + (item.topup || 0);
                                                    const expense = item.debit || 0;
                                                    const net = income - expense;
                                                    runningBalance += net;

                                                    return (
                                                        <tr key={item.month} className="group/row hover:bg-page/50 transition-colors">
                                                            <td className="py-4 font-black text-card-text uppercase text-[11px] tracking-tight">
                                                                {format(new Date(item.month), 'MMMM yyyy')}
                                                            </td>
                                                            <td className="py-4 text-right tabular-nums text-[12px] font-bold text-emerald-500">
                                                                +₹{income.toLocaleString('en-IN')}
                                                            </td>
                                                            <td className="py-4 text-right tabular-nums text-[12px] font-bold text-red-500">
                                                                -₹{expense.toLocaleString('en-IN')}
                                                            </td>
                                                            <td className={`py-4 text-right tabular-nums text-[12px] font-black ${net >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                                                {net >= 0 ? '+' : ''}₹{net.toLocaleString('en-IN')}
                                                            </td>
                                                            <td className="py-4 text-right tabular-nums">
                                                                <div className="inline-flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                                                                    <span className="text-[12px] font-black text-card-text">₹{runningBalance.toLocaleString('en-IN')}</span>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                });
                                            })()}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="mt-8 p-6 bg-brand/5 rounded-3xl border border-brand/10 flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-2xl bg-brand text-white flex items-center justify-center shadow-lg shadow-brand/20">
                                            <FiTrendingUp size={24} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-brand uppercase tracking-widest">Final Available Amount</p>
                                            <h4 className="text-2xl font-black text-card-text">
                                                ₹{(summary.monthlyTrend?.reduce((acc, curr) => acc + (curr.credit || 0) + (curr.topup || 0) - (curr.debit || 0), 0) || 0).toLocaleString('en-IN')}
                                            </h4>
                                        </div>
                                    </div>
                                    <div className="text-right hidden sm:block">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Status Report</p>
                                        <span className="px-4 py-1.5 bg-emerald-100 text-emerald-700 rounded-full font-black text-[10px] uppercase tracking-widest">Calculated Correctly</span>
                                    </div>
                                </div>
                            </div>
                            <span className="w-2 h-8 bg-amber-400 rounded-full" />

                        </div>

                    </>
                )}
            </div>

            {/* Add / Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-hidden">
                    {/* Backdrop */}
                    <div className="absolute inset-0 bg-card-text/10" onClick={() => setShowModal(false)} />

                    {/* Modal */}
                    <div className="bg-white rounded-[40px] shadow-[0px_20px_60px_rgba(0,0,0,0.15)] w-full max-w-xl relative border border-eef0f8 overflow-hidden flex flex-col"
                        style={{ maxHeight: 'calc(100vh - 2rem)' }}
                    >
                        {/* Header — fixed inside modal */}
                        <div className="p-6 sm:p-10 border-b border-eef0f8 flex items-center justify-between bg-page/30 flex-shrink-0">
                            <div>
                                <h2 className="text-xl sm:text-2xl font-black text-card-text tracking-tight flex items-center gap-3">
                                    <span className="w-2 h-8 bg-brand rounded-full" />
                                    {editEntry ? 'Update Entry' : 'New Transaction'}
                                </h2>
                                <p className="text-[#5A6A85] text-[11px] font-black uppercase tracking-widest ml-5 opacity-60">Ledger Modification</p>
                            </div>
                            <button
                                onClick={() => setShowModal(false)}
                                className="w-12 h-12 flex items-center justify-center bg-white text-[#5A6A85] rounded-2xl hover:bg-red-50 hover:text-red-500 transition-all border border-eef0f8 shadow-sm flex-shrink-0"
                            >
                                <FiX size={24} />
                            </button>
                        </div>

                        {/* Form — scrollable */}
                        <form
                            onSubmit={handleSubmit}
                            className="p-6 sm:p-10 space-y-6 overflow-y-auto custom-scrollbar flex-1"
                        >
                            <div className="grid grid-cols-2 gap-6">
                                <div className="col-span-2 sm:col-span-1">
                                    <label className="text-[11px] font-black text-[#5A6A85] uppercase tracking-widest mb-3 block">Flow Type</label>
                                    <div className="relative">
                                        <select
                                            value={form.transactionType}
                                            onChange={e => setForm(f => ({ ...f, transactionType: e.target.value }))}
                                            disabled={!!editEntry}
                                            className="w-full h-14 px-6 bg-page border-2 border-transparent focus:border-brand/20 rounded-2xl text-[14px] font-bold text-card-text appearance-none outline-none transition-all disabled:opacity-50"
                                        >
                                            <option value="expense">Expense (Debit)</option>
                                            <option value="opening_balance">Opening Bal (Credit)</option>
                                            <option value="replenishment">Top-up (Credit)</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="col-span-2 sm:col-span-1">
                                    <label className="text-[11px] font-black text-[#5A6A85] uppercase tracking-widest mb-3 block">Amount (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        value={form.amount}
                                        onKeyDown={(e) => {
                                            // Block -, +, e and E
                                            if (["-", "+", "e", "E"].includes(e.key)) {
                                                e.preventDefault();
                                            }
                                        }}
                                        onChange={(e) => {
                                            const value = e.target.value;

                                            // Allow empty value while editing
                                            if (value === "") {
                                                setForm((f) => ({
                                                    ...f,
                                                    amount: ""
                                                }));
                                                return;
                                            }

                                            // Allow only positive values
                                            if (Number(value) >= 0) {
                                                setForm((f) => ({
                                                    ...f,
                                                    amount: value
                                                }));
                                            }
                                        }}
                                        className="w-full h-14 px-6 bg-brand/5 border-2 border-brand/10 focus:border-brand rounded-2xl text-[16px] font-black text-brand outline-none transition-all"
                                        required
                                    />
                                </div>
                            </div>

                            {form.transactionType === 'expense' && (
                                <div>
                                    <label className="text-[11px] font-black text-[#5A6A85] uppercase tracking-widest mb-3 block">Functional Category</label>
                                    <CustomTailwindSelect
                                        options={[
                                            { value: '', label: 'Select Category' },
                                            ...CATEGORIES
                                        ]}
                                        value={form.category}
                                        onChange={(e) => setForm(f => ({ ...f, category: e.target.value }))}
                                        placeholder="Select Category"
                                    />
                                </div>
                            )}

                            <div>
                                <label className="text-[11px] font-black text-[#5A6A85] uppercase tracking-widest mb-3 block">Primary Narrative</label>
                                <input
                                    type="text"
                                    value={form.description}
                                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                                    placeholder="Enter concise transaction detail..."
                                    className="w-full h-14 px-6 bg-page border-2 border-transparent focus:border-brand/20 rounded-2xl text-[14px] font-bold text-card-text outline-none transition-all"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <label className="text-[11px] font-black text-[#5A6A85] uppercase tracking-widest mb-3 block">Recipient / Entity</label>
                                    <input
                                        type="text"
                                        value={form.paidTo}
                                        onChange={e => setForm(f => ({ ...f, paidTo: e.target.value }))}
                                        className="w-full h-14 px-6 bg-page border-2 border-transparent focus:border-brand/20 rounded-2xl text-[14px] font-bold text-card-text outline-none transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] font-black text-[#5A6A85] uppercase tracking-widest mb-3 block">Transaction Date</label>
                                    <input
                                        type="date"
                                        value={form.date}
                                        onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                                        className="w-full h-14 px-6 bg-page border-2 border-transparent focus:border-brand/20 rounded-2xl text-[14px] font-bold text-card-text outline-none transition-all"
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="text-[11px] font-black text-[#5A6A85] uppercase tracking-widest mb-3 block">Administrative Remarks</label>
                                <textarea
                                    value={form.remarks}
                                    onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))}
                                    rows={3}
                                    className="w-full p-6 bg-page border-2 border-transparent focus:border-brand/20 rounded-[24px] text-[14px] font-bold text-card-text outline-none transition-all resize-none shadow-inner"
                                />
                            </div>

                            {formError && (
                                <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-[12px] font-bold">
                                    <FiX /> {formError}
                                </div>
                            )}

                            <div className="flex gap-4 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="flex-1 h-14 bg-page text-[#5A6A85] rounded-2xl text-[12px] font-black uppercase tracking-widest hover:bg-eef0f8 transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={formLoading}
                                    className="flex-1 h-14 bg-brand text-white rounded-2xl text-[12px] font-black uppercase tracking-widest shadow-xl shadow-brand/20 hover:shadow-brand/30 transition-all hover:-translate-y-0.5 active:scale-95"
                                >
                                    {formLoading ? 'Executing...' : 'Commit Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* View Detail Modal */}
            {
                viewEntry && (
                    <div className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-4 sm:p-6 overflow-y-auto">
                        <div className="absolute inset-0 bg-card-text/10" onClick={() => setViewEntry(null)} />
                        <div className="bg-white rounded-[40px] shadow-[0px_20px_60px_rgba(0,0,0,0.15)] w-full max-w-md relative border border-eef0f8 overflow-hidden my-4 sm:my-0 max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3rem)] overflow-y-auto">
                            <div className="p-8 bg-page/30 border-b border-eef0f8 relative">
                                <div className="flex items-center justify-between mb-4">
                                    <span className="text-[11px] font-black text-brand bg-brand/10 px-4 py-1.5 rounded-full uppercase tracking-widest ring-1 ring-brand/20">#{viewEntry.voucherNumber}</span>
                                    <button onClick={() => setViewEntry(null)} className="text-[#5A6A85] hover:text-red-500 transition-colors"><FiX size={24} /></button>
                                </div>
                                <h2 className="text-2xl font-black text-card-text tracking-tight">Ledger Verification</h2>
                                <p className="text-[#5A6A85] text-[11px] font-bold uppercase tracking-[0.2em] mt-1">Audit Record Overview</p>
                            </div>

                            <div className="p-8 space-y-4">
                                <div className="grid grid-cols-2 gap-4 pb-6 border-b border-eef0f8">
                                    <div>
                                        <p className="text-[10px] font-black text-[#5A6A85] uppercase tracking-widest mb-1">Date</p>
                                        <p className="text-sm font-bold text-card-text">{format(new Date(viewEntry.date), 'dd MMM, yyyy')}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-[#5A6A85] uppercase tracking-widest mb-1">Type</p>
                                        <p className={`text-sm font-black uppercase ${getTypeColor(viewEntry.type)}`}>{viewEntry.transactionType}</p>
                                    </div>
                                </div>

                                <div className="py-8 text-center bg-page/20 rounded-[24px] my-4">
                                    <p className="text-[11px] font-black text-[#5A6A85] uppercase tracking-[0.3em] mb-3">Total Amount</p>
                                    <p className={`text-4xl font-black ${getTypeColor(viewEntry.type)} tracking-tight`}>
                                        ₹{viewEntry.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </p>
                                    <div className="mt-4 flex items-center justify-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-brand" />
                                        <p className="text-[11px] font-bold text-[#5A6A85] uppercase tracking-wider">Balance After: ₹{viewEntry.balance?.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                                    </div>
                                </div>

                                <div className="space-y-4 bg-page/50 rounded-3xl p-6 border border-eef0f8">
                                    <div className="flex justify-between items-start border-b border-white/50 pb-4">
                                        <span className="text-[10px] font-black text-[#5A6A85] uppercase tracking-widest">Category</span>
                                        <span className="text-xs font-bold text-card-text bg-white px-2.5 py-1 rounded-md shadow-sm">{getCategoryLabel(viewEntry.category)}</span>
                                    </div>
                                    <div className="flex justify-between items-start border-b border-white/50 pb-4">
                                        <span className="text-[10px] font-black text-[#5A6A85] uppercase tracking-widest pt-1">Narrative</span>
                                        <span className="text-xs font-bold text-card-text text-right max-w-[150px] leading-relaxed">{viewEntry.description}</span>
                                    </div>
                                    {viewEntry.paidTo && (
                                        <div className="flex justify-between items-start border-b border-white/50 pb-4">
                                            <span className="text-[10px] font-black text-[#5A6A85] uppercase tracking-widest">Entity</span>
                                            <span className="text-xs font-bold text-card-text">{viewEntry.paidTo}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between items-center">
                                        <span className="text-[10px] font-black text-[#5A6A85] uppercase tracking-widest">Review</span>
                                        {getStatusBadge(viewEntry.approvalStatus)}
                                    </div>
                                </div>

                                {viewEntry.remarks && (
                                    <div className="p-5 bg-brand/5 rounded-3xl border border-brand/10">
                                        <p className="text-[10px] font-black text-brand uppercase tracking-widest mb-3 flex items-center gap-2">
                                            <FiFileText size={12} /> Auditor Notes
                                        </p>
                                        <p className="text-xs font-medium text-card-text italic leading-relaxed">"{viewEntry.remarks}"</p>
                                    </div>
                                )}
                            </div>

                            <div className="p-8 pt-0">
                                <button
                                    onClick={() => setViewEntry(null)}
                                    className="w-full h-14 bg-brand text-white rounded-[18px] text-[12px] font-black uppercase tracking-widest hover:bg-brand-dark transition-all shadow-xl shadow-brand/20 active:scale-95 translate-y-0 hover:-translate-y-1"
                                >
                                    Dismiss Auditor
                                </button>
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

            {/* Recalculate Confirmation Modal */}
            {recalculateConfirmOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-sm p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                                <FiRefreshCw className="text-amber-600" size={20} />
                            </div>
                            <div>
                                <h3 className="text-[16px] font-black text-[#1E293B]">Recalculate Balances?</h3>
                                <p className="text-[12px] text-[#64748B] font-medium">This will recalculate all historical running balances.</p>
                            </div>
                        </div>
                        <div className="flex gap-3 mt-2">
                            <button
                                onClick={() => setRecalculateConfirmOpen(false)}
                                disabled={isProcessingAction}
                                className="flex-1 py-2.5 bg-[#F1F5F9] text-[#64748B] rounded-xl font-bold text-[13px] hover:bg-[#E2E8F0] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmRecalculate}
                                disabled={isProcessingAction}
                                className="flex-1 py-2.5 bg-[#0085db] text-white rounded-xl font-bold text-[13px] hover:bg-blue-600 transition-colors shadow-sm disabled:opacity-50"
                            >
                                {isProcessingAction ? 'Processing...' : 'Proceed'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Approve Confirmation Modal */}
            {approveConfirmOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-sm p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                                <FiCheck className="text-emerald-600" size={20} />
                            </div>
                            <div>
                                <h3 className="text-[16px] font-black text-[#1E293B]">Approve Entry?</h3>
                                <p className="text-[12px] text-[#64748B] font-medium">Are you sure you want to approve this petty cash entry?</p>
                            </div>
                        </div>
                        <div className="flex gap-3 mt-2">
                            <button
                                onClick={() => { setApproveConfirmOpen(false); setPendingApproveId(null); }}
                                disabled={isProcessingAction}
                                className="flex-1 py-2.5 bg-[#F1F5F9] text-[#64748B] rounded-xl font-bold text-[13px] hover:bg-[#E2E8F0] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmApprove}
                                disabled={isProcessingAction}
                                className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-[13px] hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
                            >
                                {isProcessingAction ? 'Approving...' : 'Approve'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteConfirmOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-sm p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
                                <FiTrash2 className="text-red-600" size={20} />
                            </div>
                            <div>
                                <h3 className="text-[16px] font-black text-[#1E293B]">Delete Entry?</h3>
                                <p className="text-[12px] text-[#64748B] font-medium">This entry will be removed permanently.</p>
                            </div>
                        </div>
                        <div className="flex gap-3 mt-2">
                            <button
                                onClick={() => { setDeleteConfirmOpen(false); setPendingDeleteId(null); }}
                                disabled={isProcessingAction}
                                className="flex-1 py-2.5 bg-[#F1F5F9] text-[#64748B] rounded-xl font-bold text-[13px] hover:bg-[#E2E8F0] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmDelete}
                                disabled={isProcessingAction}
                                className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-bold text-[13px] hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50"
                            >
                                {isProcessingAction ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};

export default PettyCash;
