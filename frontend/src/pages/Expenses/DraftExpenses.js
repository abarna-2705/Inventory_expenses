import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiEdit, FiDollarSign, FiClock, FiTrash2, FiEye, FiSearch, FiPlus, FiChevronRight, FiChevronDown, FiChevronUp } from "react-icons/fi";
import { format, parseISO } from 'date-fns';
import { expensesAPI } from "../../services/api";
import { Snackbar, Alert, useMediaQuery } from '@mui/material';
import {
    BarChart, Bar, XAxis, YAxis, Tooltip as ReTooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Legend, CartesianGrid
} from 'recharts';
import { FiCheck, FiRepeat } from "react-icons/fi";

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const CATEGORY_COLORS = {
    Transportation: '#6979f8',
    Food: '#f59e0b',
    Accommodation: '#0085db',
    'Local Travel': '#16a34a',
    Miscellaneous: '#e879f9',
    Other: '#9ca3af',
};

const CATEGORY_ORDER = ['Transportation', 'Food', 'Accommodation', 'Local Travel', 'Miscellaneous', 'Other'];

const getBatchTotalAmount = (batch) => {
    const items = Array.isArray(batch?.items) ? batch.items : [];
    if (items.length > 0) {
        return items.reduce((sum, item) => sum + (parseFloat(item?.totalAmount) || 0), 0);
    }
    return parseFloat(batch?.totalClaim) || 0;
};

const DraftExpenses = () => {
    const [draftBatches, setDraftBatches] = useState([]);
    const [filteredBatches, setFilteredBatches] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const navigate = useNavigate();
    const [expandedRow, setExpandedRow] = useState(null);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const isMobileOrTablet = useMediaQuery('(max-width: 1071px)');
    const isMobile = useMediaQuery('(max-width: 767px)');
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [pendingDeleteId, setPendingDeleteId] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [sortBy, setSortBy] = useState('date');       // 'name' | 'date' | 'amount'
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

    useEffect(() => {
        fetchDraftBatches();
    }, []);

    const fetchDraftBatches = async () => {
        try {
            setLoading(true);
            const response = await expensesAPI.getExtractedDrafts();
            const batches = response.data.drafts || [];
            setDraftBatches(batches);
            setFilteredBatches(batches);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to fetch draft batches');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let result = draftBatches;
        if (searchTerm) {
            result = result.filter(batch =>
                (batch.tripPurpose || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (batch.fromCity || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (batch.toCity || '').toLowerCase().includes(searchTerm.toLowerCase())
            );
        }
        setFilteredBatches(result);
        setPage(1);
    }, [searchTerm, draftBatches]);

    const sortedBatches = React.useMemo(() => {
        const arr = [...filteredBatches];
        arr.sort((a, b) => {
            let cmp = 0;
            if (sortBy === 'name') {
                cmp = String(a.tripPurpose || '').localeCompare(String(b.tripPurpose || ''));
            } else if (sortBy === 'amount') {
                cmp = getBatchTotalAmount(a) - getBatchTotalAmount(b);
            } else { // 'date' — sorts by Last Saved (updatedAt)
                cmp = new Date(a.updatedAt || 0) - new Date(b.updatedAt || 0);
            }
            return sortOrder === 'asc' ? cmp : -cmp;
        });
        return arr;
    }, [filteredBatches, sortBy, sortOrder]);

    const paginatedBatches = React.useMemo(() => {
        return sortedBatches.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [sortedBatches, page, itemsPerPage]); // ✅ now reads from sortedBatches

    const totalPages = Math.ceil(filteredBatches.length / itemsPerPage);

    // --- Analytics Data Processing ---
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

    const availableYears = React.useMemo(() => {
        const years = [...new Set(draftBatches.map(e => {
            const d = new Date(e.startDate);
            return isNaN(d) ? null : d.getFullYear();
        }).filter(Boolean))].sort((a, b) => b - a);
        return years.length ? years : [new Date().getFullYear()];
    }, [draftBatches]);

    const getMonthWiseData = React.useMemo(() => {
        return MONTH_NAMES.map(month => {
            const amount = draftBatches
                .filter(batch => {
                    const d = new Date(batch.startDate);
                    return !isNaN(d) && d.getFullYear() === selectedYear && MONTH_NAMES[d.getMonth()] === month;
                })
                .reduce((s, b) => s + getBatchTotalAmount(b), 0);
            return { month, amount };
        });
    }, [draftBatches, selectedYear]);

    const totalForYear = React.useMemo(() => {
        return draftBatches
            .filter(e => new Date(e.startDate).getFullYear() === selectedYear)
            .reduce((s, e) => s + getBatchTotalAmount(e), 0);
    }, [draftBatches, selectedYear]);

    const categoryTotals = React.useMemo(() => {
        const totals = { Transportation: 0, Food: 0, Accommodation: 0, 'Local Travel': 0, Miscellaneous: 0, Other: 0 };
        draftBatches.forEach(batch => {
            (batch.items || []).forEach(item => {
                const cat = item.category || 'Other';
                if (totals[cat] !== undefined) {
                    totals[cat] += parseFloat(item.totalAmount) || 0;
                } else {
                    totals['Other'] += parseFloat(item.totalAmount) || 0;
                }
            });
        });
        return totals;
    }, [draftBatches]);

    const grandTotal = React.useMemo(() => Object.values(categoryTotals).reduce((s, v) => s + v, 0), [categoryTotals]);

    const categoryChartData = React.useMemo(() => {
        return CATEGORY_ORDER
            .map(name => ({ name, value: categoryTotals[name] || 0 }))
            .filter(d => d.value > 0);
    }, [categoryTotals]);

    const formatY = (v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`;

    const CustomTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        const total = payload.reduce((s, p) => s + (p.value || 0), 0);
        return (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-lg p-4 min-w-[160px]">
                <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest mb-2">{label}</p>
                {payload.map((p, i) => p.value > 0 && (
                    <div key={i} className="flex items-center justify-between gap-3 mb-1">
                        <div className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#0085db' }}></div>
                            <span className="text-[12px] font-semibold text-[#475569]">Draft Amount</span>
                        </div>
                        <span className="text-[12px] font-black text-[#1E293B]">₹{p.value.toLocaleString()}</span>
                    </div>
                ))}
            </div>
        );
    };

    const RADIAN = Math.PI / 180;
    const renderLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
        if (percent < 0.04) return null;
        const r = innerRadius + (outerRadius - innerRadius) * 0.5;
        const x = cx + r * Math.cos(-midAngle * RADIAN);
        const y = cy + r * Math.sin(-midAngle * RADIAN);
        return (
            <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central"
                style={{ fontSize: 10, fontWeight: 800 }}>
                {`${(percent * 100).toFixed(0)}%`}
            </text>
        );
    };

    const CatTooltip = ({ active, payload }) => {
        if (!active || !payload?.length) return null;
        const { name, value } = payload[0].payload;
        const pct = grandTotal ? ((value / grandTotal) * 100).toFixed(1) : 0;
        return (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-lg p-3">
                <p className="text-[12px] font-black text-[#1E293B]">{name}</p>
                <p className="text-[13px] font-black mt-0.5" style={{ color: CATEGORY_COLORS[name] }}>₹{value.toLocaleString()}</p>
                <p className="text-[10px] font-bold text-[#94A3B8] mt-0.5">{pct}% of total</p>
            </div>
        );
    };

    const calculateDays = (items) => {
        if (!items || items.length === 0) return "1 Day";

        const dates = items
            .map(item => new Date(item.date)) // backend saves date as string, parse it
            .filter(d => !isNaN(d.getTime()));

        if (dates.length === 0) return "N/A";

        const minDate = new Date(Math.min(...dates));
        const maxDate = new Date(Math.max(...dates));

        const diffTime = Math.abs(maxDate - minDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

        return `${diffDays} Day${diffDays > 1 ? 's' : ''}`;
    };

    if (loading) {
        return (
            <div className="bg-page min-h-screen p-6 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand"></div>
            </div>
        );
    }

    const handleDelete = (id) => {
        setPendingDeleteId(id);
        setDeleteConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!pendingDeleteId) return;
        setIsDeleting(true);
        try {
            await expensesAPI.deleteExpense(pendingDeleteId);
            const updatedDrafts = draftBatches.filter(exp => exp.id !== pendingDeleteId);
            setDraftBatches(updatedDrafts);
            setFilteredBatches(updatedDrafts);
            setSnackbar({ open: true, message: 'Draft deleted and moved to recycle bin.', severity: 'success' });
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to delete expense', severity: 'error' });
        } finally {
            setIsDeleting(false);
            setDeleteConfirmOpen(false);
            setPendingDeleteId(null);
        }
    };

    const handleCancelDelete = () => {
        setDeleteConfirmOpen(false);
        setPendingDeleteId(null);
    };

    return (
        <div className="bg-page min-h-screen p-4 md:p-8 font-sans" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <div className="max-w-[1600px] mx-auto space-y-14">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div className="flex items-center gap-6">
                        <div className="w-24 h-24 flex items-center justify-center bg-transparent">
                            <img
                                src="/assets/Approved Expenses.svg"
                                className="w-full h-full object-contain opacity-50 grayscale"
                                alt="Draft Expenses Logo"
                            />
                        </div>
                        <div>
                            <h1 className={`${isUltraCompact ? 'text-[22px]' : 'text-[32px]'} md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none`}>Draft Extraction Reports</h1>
                            <p className="text-[#64748B] text-base md:text-lg font-medium mt-2">
                                Manage and submit your grouped AI extraction batches.
                            </p>
                        </div>
                    </div>
                </div>



                {/* Main Content Area */}
                <div className="bg-white rounded-card shadow-card overflow-hidden border border-slate-100 shadow-xl">
                    {/* Toolbar */}
                    {/* Toolbar */}
                    <div className="p-8 border-b border-[#E2E8F0] flex flex-col lg:flex-row justify-between gap-6 bg-[#F8FAFC]/50 backdrop-blur-sm">
                        <div className="relative flex-1 max-w-md group">
                            <FiSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-[#64748B] group-focus-within:text-[#0085db] transition-colors" />
                            <input
                                type="text"
                                placeholder="Search by purpose or city..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full h-[60px] pl-14 pr-6 bg-white border border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text placeholder:text-[#94A3B8]/60 focus:ring-4 focus:ring-[#0085db]/5 focus:border-[#0085db] transition-all outline-none"
                            />
                        </div>

                        {/* ✅ NEW: Sort dropdown */}
                        <div className="relative" ref={sortMenuRef}>
                            <button
                                onClick={() => setSortMenuOpen(prev => !prev)}
                                className="h-[60px] px-6 flex items-center gap-2 bg-white border border-[#E2E8F0] rounded-[16px] text-[13px] font-bold text-[#334155] hover:border-[#0085db] hover:text-[#0085db] transition-all"
                            >
                                <FiRepeat className="rotate-90" size={16} />
                                Sort
                                <FiChevronDown size={16} className={`transition-transform ${sortMenuOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {sortMenuOpen && (
                                <div className="absolute right-0 mt-2 w-64 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl z-50 py-2 animate-in fade-in slide-in-from-top-2 duration-150">
                                    <p className="px-4 pt-1 pb-1.5 text-[10px] font-black text-[#94A3B8] uppercase tracking-widest">Sort by</p>
                                    {[
                                        { key: 'name', label: 'Trip Purpose (Name)' },
                                        { key: 'date', label: 'Last Saved (Date)' },
                                        { key: 'amount', label: 'Total Amount' },
                                    ].map(opt => (
                                        <button
                                            key={opt.key}
                                            onClick={() => { setSortBy(opt.key); }}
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
                                            onClick={() => { setSortOrder(opt.key); }}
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
                    </div>

                    {/* Table Section */}
                    <div className="overflow-x-auto">
                        {filteredBatches.length === 0 ? (
                            <div className="text-center py-20">
                                <div className="w-20 h-20 bg-page rounded-full flex items-center justify-center mx-auto mb-4">
                                    <FiEdit className="w-10 h-10 text-muted" />
                                </div>
                                <h3 className="text-xl font-bold text-card-text">No grouped drafts found</h3>
                                <p className="text-muted text-sm mt-1">Visit Image Extraction to start a new report.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse min-w-full">
                                <thead className="bg-[#0085db]">
                                    <tr>
                                        <th className="px-4 md:px-8 py-5 text-[12px] font-bold text-white uppercase tracking-[0.2em] w-[40%] md:w-auto">Title & City Detail</th>
                                        {!isMobile && (
                                            <th className="px-8 py-5 text-[12px] font-bold text-white uppercase tracking-[0.2em]">Period</th>
                                        )}
                                        <th className="px-2 md:px-8 py-5 text-[12px] font-bold text-white uppercase tracking-[0.2em] w-[30%] md:w-auto">Amount</th>
                                        {!isMobileOrTablet && (
                                            <th className="px-8 py-5 text-[12px] font-bold text-white uppercase tracking-[0.2em]">Last Saved</th>
                                        )}
                                        <th className="px-4 md:px-8 py-5 text-[12px] font-bold text-white uppercase tracking-[0.2em] w-[30%] md:w-auto">Status</th>
                                        {!isMobileOrTablet && (
                                            <th className="px-8 py-5 text-[12px] font-bold text-white uppercase tracking-[0.2em] text-right">Actions</th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedBatches.map((batch) => {
                                        const isExpanded = expandedRow === batch.id;
                                        return (
                                            <React.Fragment key={batch.id}>
                                                <tr
                                                    className={`group hover:bg-slate-50 transition-colors border-b border-slate-100 ${isMobileOrTablet ? 'cursor-pointer' : 'cursor-default'} ${isExpanded ? 'bg-slate-50' : 'last:border-0'}`}
                                                    onClick={() => { if (isMobileOrTablet) toggleRow(batch.id); }}
                                                >
                                                    <td className="px-4 md:px-8 py-6">
                                                        <div className="flex flex-col min-w-0">
                                                            <p className="text-[13px] md:text-[15px] font-black text-slate-800 uppercase tracking-tight group-hover:text-[#0085db] transition-colors truncate">
                                                                {batch.tripPurpose || "Unnamed Report"}
                                                            </p>
                                                            <span className="text-slate-400 text-[10px] md:text-[12px] font-bold mt-0.5 md:mt-1 italic truncate">
                                                                {batch.from || "Unknown"} - {batch.to || "Unknown"}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    {!isMobile && (
                                                        <td className="px-6 py-5 text-[12px] font-bold text-card-text">
                                                            {format(new Date(batch.startDate), 'dd MMM')} - {format(new Date(batch.endDate), 'dd MMM, yyyy')}
                                                        </td>
                                                    )}
                                                    <td className="px-2 md:px-8 py-6">
                                                        <div className="flex flex-col">
                                                            <span className="text-[14px] md:text-[18px] font-black text-slate-800 tracking-tighter whitespace-nowrap">
                                                                ₹{getBatchTotalAmount(batch).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                            </span>
                                                            <span className="hidden md:block text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Total Claim</span>
                                                        </div>
                                                    </td>
                                                    {!isMobileOrTablet && (
                                                        <td className="px-8 py-6 text-[13px] font-bold text-slate-500">
                                                            {format(new Date(batch.updatedAt), 'dd MMM, yyyy')}
                                                        </td>
                                                    )}
                                                    <td className="px-4 md:px-8 py-6">
                                                        <div className="flex items-center justify-between md:justify-start gap-2">
                                                            <span className="px-2 md:px-3 py-1 rounded-full text-[8px] md:text-[10px] font-black uppercase tracking-widest border-2 border-slate-100 text-slate-400 bg-slate-50 whitespace-nowrap">
                                                                {batch.status}
                                                            </span>
                                                            {isMobileOrTablet && (
                                                                <div className="text-[#94A3B8] shrink-0">
                                                                    {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    {!isMobileOrTablet && (
                                                        <td className="px-8 py-6 text-right">
                                                            <div className="flex justify-end gap-3">
                                                                <button className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-[#0085db] hover:border-[#0085db] rounded-2xl transition-all shadow-sm" onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${batch.id}`); }} title="View Batch"><FiEye size={18} /></button>
                                                                <button className="p-3 bg-[#0085db]/5 text-[#0085db] hover:bg-[#0085db] hover:text-white rounded-2xl transition-all shadow-sm" title="Update Expenses" onClick={(e) => { e.stopPropagation(); navigate(`/edit_expenses/${batch.id}`); }}><FiEdit size={18} /></button>
                                                                <button onClick={(e) => { e.stopPropagation(); handleDelete(batch.id); }} className="p-2 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-lg transition-all" title="Delete Draft"><FiTrash2 size={16} /></button>
                                                            </div>
                                                        </td>
                                                    )}
                                                </tr>
                                                {/* Expanded Row for Mobile & Tablet */}
                                                {isMobileOrTablet && isExpanded && (
                                                    <tr className="bg-slate-50 border-b border-slate-200 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                        <td colSpan={isMobile ? 3 : 4} className="px-4 py-4">
                                                            <div className="flex flex-col gap-3">
                                                                {/* Time Table Mobile/Tablet */}
                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                    {isMobile && (
                                                                        <div className="flex flex-col">
                                                                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Period</span>
                                                                            <span className="text-[12px] font-bold text-slate-800">
                                                                                {format(new Date(batch.startDate), 'dd MMM')} - {format(new Date(batch.endDate), 'dd MMM, yyyy')}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                    <div className="flex flex-col items-start md:items-end">
                                                                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Last Saved</span>
                                                                        <span className="text-[12px] font-bold text-slate-800">
                                                                            {format(new Date(batch.updatedAt), 'dd MMM, yyyy')}
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                {/* Actions Mobile/Tablet */}
                                                                <div className="flex justify-end gap-2 mt-2">
                                                                    <button
                                                                        onClick={() => navigate(`/my_expenses/${batch.id}`)}
                                                                        className="flex flex-1 items-center justify-center gap-2 px-3 py-2.5 bg-white text-[#0085db] border border-slate-200 rounded-xl text-[11px] font-bold shadow-sm transition-all"
                                                                    >
                                                                        <FiEye size={14} /> View
                                                                    </button>
                                                                    <button
                                                                        onClick={() => navigate(`/edit_expenses/${batch.id}`)}
                                                                        className="flex flex-1 items-center justify-center gap-2 px-3 py-2.5 bg-[#0085db] text-white rounded-xl text-[11px] font-bold shadow-md hover:shadow-lg transition-all"
                                                                    >
                                                                        <FiEdit size={14} /> Update
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDelete(batch.id)}
                                                                        className="flex items-center justify-center gap-2 px-3 py-2.5 bg-red-50 text-red-600 rounded-xl text-[11px] font-bold border border-red-100 shadow-sm transition-all"
                                                                    >
                                                                        <FiTrash2 size={14} /> Delete
                                                                    </button>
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

                    {filteredBatches.length > 0 && (
                        <div className="p-8 border-t border-eef0f8 flex flex-col sm:flex-row justify-between items-center gap-6 bg-page/30">
                            <div className="flex items-center gap-4">
                                <p className="text-muted text-xs font-bold uppercase tracking-widest">
                                    Displaying {paginatedBatches.length} of {filteredBatches.length} records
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
                                        {[5, 10, 25, 50, 100].map(limit => (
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
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Month-wise Trend */}
                    <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-4">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Draft Expenses</p>
                                <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-0.5">
                                    ₹{totalForYear.toLocaleString()}
                                </h3>
                            </div>
                            <select
                                value={selectedYear}
                                onChange={e => setSelectedYear(Number(e.target.value))}
                                className="h-9 px-3 pr-8 text-[13px] font-bold text-[#2A3547] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 cursor-pointer"
                            >
                                {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>

                        <div className="flex-1" style={{ minHeight: 240 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={getMonthWiseData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }} barSize={18}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                                    <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                    <YAxis tickFormatter={formatY} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                    <ReTooltip content={<CustomTooltip />} cursor={{ fill: '#F8FAFC' }} />
                                    <Bar dataKey="amount" fill="#0085db" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Category Distribution */}
                    <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-4">
                        <div>
                            <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Expense Categories</p>
                            <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-0.5">
                                ₹{grandTotal.toLocaleString()}
                            </h3>
                        </div>

                        {categoryChartData.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center">
                                <p className="text-[#94A3B8] text-sm font-semibold">No draft category data yet</p>
                            </div>
                        ) : (
                            <>
                                <div style={{ height: 200, position: 'relative' }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={categoryChartData}
                                                cx="50%" cy="85%"
                                                startAngle={180} endAngle={0}
                                                innerRadius={70} outerRadius={110}
                                                paddingAngle={3}
                                                dataKey="value"
                                                labelLine={false}
                                                label={renderLabel}
                                            >
                                                {categoryChartData.map((entry) => (
                                                    <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] || '#9ca3af'} />
                                                ))}
                                            </Pie>
                                            <ReTooltip content={<CatTooltip />} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-center pb-1">
                                        <p className="text-[22px] font-black text-[#1E293B] leading-none">₹{grandTotal >= 1000 ? `${(grandTotal / 1000).toFixed(1)}k` : grandTotal}</p>
                                        <p className="text-[9px] font-black text-[#94A3B8] uppercase tracking-widest">Total</p>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3 mt-2">
                                    {categoryChartData.map(({ name, value }) => {
                                        const pct = grandTotal ? Math.round((value / grandTotal) * 100) : 0;
                                        return (
                                            <div key={name}>
                                                <div className="flex items-center justify-between mb-1">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: CATEGORY_COLORS[name] }}></div>
                                                        <span className="text-[13px] font-bold text-[#475569]">{name}</span>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-[13px] font-black" style={{ color: CATEGORY_COLORS[name] }}>₹{value.toLocaleString()}</span>
                                                        <span className="text-[11px] font-bold text-[#94A3B8] w-8 text-right">{pct}%</span>
                                                    </div>
                                                </div>
                                                <div className="h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                                                    <div className="h-full rounded-full transition-all duration-500"
                                                        style={{ width: `${pct}%`, background: CATEGORY_COLORS[name] }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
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

            {deleteConfirmOpen && (
                <div
                    className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"
                    onClick={handleCancelDelete}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-sm bg-white rounded-[28px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
                    >
                        <div className="p-7 pb-2 flex flex-col items-center text-center">
                            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mb-4">
                                <FiTrash2 size={24} className="text-red-500" />
                            </div>
                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Delete Draft?</h3>
                            <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed">
                                This will move the draft to the recycle bin. You can restore it later if needed.
                            </p>
                        </div>
                        <div className="p-6 pt-4 flex gap-3">
                            <button
                                onClick={handleCancelDelete}
                                disabled={isDeleting}
                                className="flex-1 h-12 rounded-2xl border-2 border-slate-200 text-slate-600 font-black text-xs uppercase tracking-widest hover:bg-slate-50 transition-all disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmDelete}
                                disabled={isDeleting}
                                className="flex-1 h-12 rounded-2xl bg-red-600 text-white font-black text-xs uppercase tracking-widest hover:bg-red-700 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                            >
                                {isDeleting ? (
                                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <FiTrash2 size={14} />
                                )}
                                {isDeleting ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DraftExpenses;
