import React, { useState, useEffect, useMemo } from "react";

import { useNavigate } from "react-router-dom";

import { formatDistanceToNow, format } from "date-fns";

import { FiAlertTriangle, FiEye, FiEdit, FiSearch, FiClock, FiChevronRight, FiCalendar, FiTrash2, FiDollarSign, FiRefreshCw, FiAlertCircle, FiX, FiChevronDown, FiChevronUp, FiRepeat, FiCheck } from 'react-icons/fi';
import { expensesAPI } from "../../services/api";

import { Snackbar, Alert, useMediaQuery } from '@mui/material';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, PieChart, Pie, Cell } from 'recharts';

import { useSelector } from "react-redux";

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

                    <h4 className="text-[28px] md:text-[32px] font-black text-white leading-none tabular-nums mb-1 md:mb-1.5 truncate">{value}</h4>

                    <p className="text-white text-[11px] md:text-[15px] font-bold uppercase tracking-widest opacity-90 truncate">{title}</p>

                </div>

            </div>

        </div>

    );

};



const DeletedExpenses = () => {

    const [expenses, setExpenses] = useState([]);

    const [approvedExpenses, setApprovedExpenses] = useState([]);

    const [filteredExpenses, setFilteredExpenses] = useState([]);

    const [searchTerm, setSearchTerm] = useState('');

    const [loading, setLoading] = useState(true);

    const isUltraCompact = useMediaQuery('(max-width:400px)');

    const isTabletOrMobile = useMediaQuery('(max-width:1000px)');

    const isDelTableCompact = useMediaQuery('(max-width:382px)');

    const [selectedExpense, setSelectedExpense] = useState(null);

    const [showConfirmModal, setShowConfirmModal] = useState(false);

    const [showRestoreModal, setShowRestoreModal] = useState(false);

    const [actionLoading, setActionLoading] = useState(false);

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

    const navigate = useNavigate();

    const [expandedRow, setExpandedRow] = useState(null);

    const user = useSelector(state => state.auth.user);

    const [sortBy, setSortBy] = useState('date');       // 'name' | 'date' | 'amount' | 'status'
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

        fetchDeletedExpenses();

    }, []);



    const fetchDeletedExpenses = async () => {

        try {

            setLoading(true);

            const [deletedResponse, approvedResponse] = await Promise.all([

                expensesAPI.getDeletedExpenses({ onlyExtracted: 'true' }),

                expensesAPI.getExpenses({ status: 'approved', onlyExtracted: 'true', limit: 1000 })

            ]);



            const deletedData = deletedResponse.data.expenses || [];

            const approvedData = approvedResponse.data.expenses || [];



            setExpenses(deletedData);

            setFilteredExpenses(deletedData);

            setApprovedExpenses(approvedData);

        } catch (error) {

            console.error("Error fetching deleted expenses:", error);

        } finally {

            setLoading(false);

        }

    };



    const getExpenseAmount = (expense) => Number(expense?.totalAmount) || Number(expense?.total_amount) || Number(expense?.totalClaim) || 0;

    const sortedExpenses = useMemo(() => {
        const arr = [...filteredExpenses];
        arr.sort((a, b) => {
            let cmp = 0;
            if (sortBy === 'name') {
                cmp = String(a.title || '').localeCompare(String(b.title || ''));
            } else if (sortBy === 'amount') {
                cmp = getExpenseAmount(a) - getExpenseAmount(b);
            } else if (sortBy === 'status') {
                cmp = String(a.status || '').localeCompare(String(b.status || ''));
            } else { // 'date' — sorts by deletion date, falling back to created date
                const dateA = new Date(a.deletedAt || a.deleted_at || a.createdAt || a.created_at || 0);
                const dateB = new Date(b.deletedAt || b.deleted_at || b.createdAt || b.created_at || 0);
                cmp = dateA - dateB;
            }
            return sortOrder === 'asc' ? cmp : -cmp;
        });
        return arr;
    }, [filteredExpenses, sortBy, sortOrder]);

    const monthlyDeletedTrend = useMemo(() => {

        const bucket = {};



        filteredExpenses.forEach((expense) => {

            const rawDate = expense.deletedAt || expense.deleted_at || expense.createdAt || expense.created_at;

            const date = rawDate ? new Date(rawDate) : null;

            if (!date || Number.isNaN(date.getTime())) return;



            const key = format(date, 'MMM yyyy');

            if (!bucket[key]) {

                bucket[key] = { month: key, deletedCount: 0, deletedAmount: 0, sortKey: date.getFullYear() * 12 + date.getMonth() };

            }



            bucket[key].deletedCount += 1;

            bucket[key].deletedAmount += getExpenseAmount(expense);

        });



        return Object.values(bucket)

            .sort((a, b) => a.sortKey - b.sortKey)

            .map(({ month, deletedCount, deletedAmount }) => ({ month, deletedCount, deletedAmount }));

    }, [filteredExpenses]);



    const analytics = useMemo(() => {

        const deletedCount = filteredExpenses.length;

        const approvedCount = approvedExpenses.length;



        const deletedAmount = filteredExpenses.reduce((sum, exp) => sum + getExpenseAmount(exp), 0);

        const approvedAmount = approvedExpenses.reduce((sum, exp) => sum + getExpenseAmount(exp), 0);

        const netApprovedAmount = approvedAmount - deletedAmount;

        const safeNetApprovedAmount = Math.max(netApprovedAmount, 0);

        const lossPercent = approvedAmount > 0 ? Math.min((deletedAmount / approvedAmount) * 100, 100) : 0;



        return {

            deletedCount,

            approvedCount,

            deletedAmount,

            approvedAmount,

            netApprovedAmount,

            safeNetApprovedAmount,

            lossPercent

        };

    }, [filteredExpenses, approvedExpenses]);



    const comparisonPieData = useMemo(() => ([

        { name: 'Deleted Loss Amount', value: analytics.deletedAmount, color: '#ef4444' },

        { name: 'Remaining Approved Amount', value: analytics.safeNetApprovedAmount, color: '#10b981' }

    ]), [analytics]);



    useEffect(() => {

        let result = expenses;

        if (searchTerm) {

            const term = searchTerm.toLowerCase();

            result = result.filter(exp =>

                (exp.title || '').toLowerCase().includes(term) ||

                (exp.user?.firstName || '').toLowerCase().includes(term) ||

                (exp.user?.lastName || '').toLowerCase().includes(term)

            );

        }

        setFilteredExpenses(result);

    }, [searchTerm, expenses]);



    const handlePermanentDelete = async () => {

        if (!selectedExpense?.id) return;

        try {

            setActionLoading(true);

            await expensesAPI.permanentlyDeleteExpense(selectedExpense.id);

            setShowConfirmModal(false);

            setSelectedExpense(null);

            setSnackbar({ open: true, message: 'Expense permanently deleted.', severity: 'success' });

            fetchDeletedExpenses();

        } catch (error) {

            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to permanently delete expense', severity: 'error' });

        } finally {

            setActionLoading(false);

        }

    };



    const handleRestore = async () => {

        if (!selectedExpense?.id) return;

        try {

            setActionLoading(true);

            await expensesAPI.restoreExpense(selectedExpense.id);

            setShowRestoreModal(false);

            setSelectedExpense(null);

            setSnackbar({ open: true, message: `Expense restored to "${selectedExpense.status?.replace(/_/g, ' ').toUpperCase() || 'previous'}" status.`, severity: 'success' });

            fetchDeletedExpenses();

        } catch (error) {

            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to restore expense', severity: 'error' });

        } finally {

            setActionLoading(false);

        }

    };



    if (loading) {

        return (

            <div className="bg-page min-h-screen p-6 flex items-center justify-center">

                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand"></div>

            </div>

        );

    }



    return (

        <div className="bg-page min-h-screen p-4 md:p-8 font-sans" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

            <div className="max-w-[1600px] mx-auto space-y-8">

                {/* Page Header */}

                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">

                    <div className="flex items-center gap-6">

                        <div className="w-24 h-24 flex items-center justify-center bg-transparent">

                            <img

                                src="/assets/Nodata.svg"

                                className="w-full h-full object-contain"

                                alt="Deleted Expenses Logo"

                            />

                        </div>

                        <div>

                            <h1 className={`${isUltraCompact ? 'text-[22px]' : 'text-[32px]'} md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none`}>Deleted Expenses</h1>

                            <p className="text-[#64748B] text-base md:text-lg font-medium mt-2">

                                Review and manage recently removed expense reports.

                            </p>

                        </div>

                    </div>

                </div>



                {/* KPI Section */}

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">

                    <StatCard

                        title="Trash"

                        value={filteredExpenses.length}

                        icon={FiTrash2}

                        cornerPatternColor="#EF4444"

                    />

                    <StatCard

                        title="Lost Amnt"

                        value={`₹${filteredExpenses.reduce((sum, exp) => sum + (Number(exp.totalAmount) || Number(exp.total_amount) || 0), 0).toLocaleString()}`}

                        icon={FiDollarSign}

                        cornerPatternColor="#3b82f6"

                    />

                    <StatCard

                        title="Restorable"

                        value={filteredExpenses.length}

                        icon={FiRefreshCw}

                        cornerPatternColor="#10B981"

                        className="col-span-2 md:col-span-1"

                    />

                </div>



                {/* Main Content Area */}

                <div className="bg-white rounded-card shadow-card overflow-hidden">

                    {/* Toolbar */}

                    <div className="p-8 border-b border-[#E2E8F0] flex flex-col lg:flex-row justify-between gap-6 bg-[#F8FAFC]/50 backdrop-blur-sm">

                        <div className="relative flex-1 max-w-md group">

                            <FiSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-[#64748B] group-focus-within:text-[#0085db] transition-colors" />

                            <input

                                type="text"

                                placeholder="Search by title, category or member name..."

                                value={searchTerm}

                                onChange={(e) => setSearchTerm(e.target.value)}

                                className="w-full h-[60px] pl-14 pr-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text placeholder:text-[#94A3B8]/60 focus:ring-4 focus:ring-[#0085db]/5 focus:border-[#0085db] focus:bg-white transition-all outline-none"
                            />
                        </div>

                        {/* Sort dropdown */}
                        <div className="relative shrink-0" ref={sortMenuRef}>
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
                                        { key: 'name', label: 'Title' },
                                        { key: 'date', label: 'Deleted Date' },
                                        { key: 'amount', label: 'Amount' },
                                        { key: 'status', label: 'Original Status' },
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
                    </div>

                    {/* Table Section */}

                    <div className="overflow-x-auto">

                        {filteredExpenses.length === 0 ? (

                            <div className="text-center py-20">

                                <div className="w-20 h-20 bg-page rounded-full flex items-center justify-center mx-auto mb-4">

                                    <FiTrash2 className="w-10 h-10 text-muted" />

                                </div>
                                <h3 className="text-xl font-bold text-card-text">Recycle bin is empty</h3>
                                <p className="text-muted text-sm mt-1">No deleted expenses found.</p>
                            </div>
                        ) : (

                            <table className="w-full text-left border-collapse min-w-full">
                                <thead className="bg-[#0085db]">

                                    <tr>
                                        <th className="px-4 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[40%] md:w-auto">Expense Details</th>
                                        <th className="px-2 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[30%] md:w-auto">Amount</th>
                                        <th className={`${isTabletOrMobile ? 'hidden' : 'table-cell'} px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider`}>Original Status</th>
                                        <th className={`${isDelTableCompact ? 'hidden' : ''} px-4 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[30%] md:w-auto`}>
                                            Deletion Info
                                        </th>
                                        <th className={`${isTabletOrMobile ? 'hidden' : 'table-cell'} px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider text-right`}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sortedExpenses.map((expense) => {
                                        const isExpanded = expandedRow === expense.id;
                                        return (
                                            <React.Fragment key={expense.id}>
                                                <tr
                                                    className={`group hover:bg-page/40 transition-colors border-b border-eef0f8 ${isTabletOrMobile ? 'cursor-pointer' : 'cursor-default'} ${isExpanded ? 'bg-page/20' : 'last:border-0'}`}
                                                    onClick={() => { if (isTabletOrMobile) toggleRow(expense.id); }}
                                                >
                                                    <td className="px-4 md:px-6 py-5">
                                                        <div className="flex items-center gap-2 md:gap-3">
                                                            <div className="w-8 h-8 md:w-10 md:h-10 bg-red-100 text-red-600 rounded-full flex items-center justify-center font-bold text-xs md:text-sm border border-red-200 shrink-0">
                                                                {expense.user?.firstName?.charAt(0) || 'U'}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-[12px] md:text-[13px] font-bold text-card-text group-hover:text-red-600 transition-colors truncate">{expense.title}</p>
                                                                <span className="text-[#64748B] text-[9px] md:text-[11px] font-black uppercase tracking-tight truncate block">
                                                                    Created By: {expense.user?.firstName || 'N/A'} {expense.user?.lastName || ''}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-2 md:px-6 py-5">
                                                        <span className="text-[12px] md:text-[14px] font-extrabold text-card-text whitespace-nowrap">
                                                            ₹{(Number(expense.totalAmount) || Number(expense.total_amount) || 0).toLocaleString()}
                                                        </span>
                                                    </td>
                                                    <td className={`${isTabletOrMobile ? 'hidden' : 'table-cell'} px-6 py-5`}>
                                                        <div className="flex items-center gap-2 text-[#475569] mb-1">
                                                            <FiCalendar className="text-[#0085db]" size={14} />
                                                            <span className="text-[12px] font-black uppercase tracking-tighter">
                                                                {format(new Date(expense.startDate), 'dd MMM')} - {format(new Date(expense.endDate), 'dd MMM')}
                                                            </span>
                                                        </div>
                                                        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border ${expense.status === 'draft' ? 'bg-slate-50 text-slate-500 border-slate-200' :
                                                            expense.status === 'pending_manager' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                                                expense.status === 'approved' ? 'bg-green-50 text-green-600 border-green-200' :
                                                                    'bg-orange-50 text-orange-600 border-orange-200'
                                                            }`}>
                                                            {(expense.status || 'N/A').replace(/_/g, ' ')}
                                                        </span>
                                                    </td>
                                                    <td className={`${isDelTableCompact ? 'hidden' : ''} px-4 md:px-6 py-5`}>
                                                        <div className="flex items-center justify-between md:justify-start gap-2">
                                                            <div className="bg-red-50/60 border border-red-100 p-2 md:p-3 rounded-xl max-w-[160px] md:max-w-xs min-w-0 flex-1">
                                                                <p className="text-[9px] md:text-[10px] font-black text-red-600 uppercase tracking-wider mb-0.5 md:mb-1">
                                                                    Deleted by: {expense.deleter ? `${expense.deleter.firstName} ${expense.deleter.lastName}` : 'N/A'}
                                                                </p>
                                                                <p className="text-[10px] md:text-[12px] font-bold text-card-text line-clamp-2" title={expense.deletedReason}>
                                                                    {expense.deletedReason || 'No reason provided.'}
                                                                </p>
                                                                <p className="text-[8px] md:text-[9.5px] text-muted mt-1 font-bold">
                                                                    {(() => {
                                                                        const rawDate = expense.deletedAt || expense.deleted_at;
                                                                        if (!rawDate) return 'N/A';
                                                                        try {
                                                                            const d = new Date(rawDate);
                                                                            return isNaN(d.getTime()) ? 'N/A' : format(d, 'dd MMM yyyy, hh:mm a');
                                                                        } catch (e) { return 'N/A'; }
                                                                    })()}
                                                                </p>
                                                            </div>
                                                            <div className={`${isTabletOrMobile ? 'block' : 'hidden'} text-[#94A3B8] shrink-0`}>
                                                                {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className={`${isTabletOrMobile ? 'hidden' : 'table-cell'} px-6 py-5 text-right`}>
                                                        <div className="flex justify-end gap-2">
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${expense.id}`); }}
                                                                className="w-10 h-10 bg-orange-50 text-[#0085db] hover:bg-[#0085db] hover:text-white rounded-xl flex items-center justify-center shadow-sm transition-all active:scale-95"
                                                                title="View Expense"
                                                            >
                                                                <FiEye size={16} />
                                                            </button>
                                                            {user?.role === 'CEO' &&
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); setSelectedExpense(expense); setShowRestoreModal(true); }}
                                                                    className="w-10 h-10 bg-green-50 text-green-600 hover:bg-green-600 hover:text-white rounded-xl flex items-center justify-center shadow-sm transition-all active:scale-95"
                                                                    title="Restore"
                                                                >
                                                                    <FiRefreshCw size={16} />
                                                                </button>
                                                            }
                                                            {user?.role === 'CEO' &&
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); setSelectedExpense(expense); setShowConfirmModal(true); }}
                                                                    className="w-10 h-10 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-xl flex items-center justify-center shadow-sm transition-all active:scale-95"
                                                                    title="Delete Permanently"
                                                                >
                                                                    <FiTrash2 size={16} />
                                                                </button>
                                                            }
                                                        </div>
                                                    </td>
                                                </tr>
                                                {isExpanded && (
                                                    <tr className={`${isTabletOrMobile ? 'table-row' : 'hidden'} bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200`}>
                                                        <td colSpan={isTabletOrMobile ? 3 : 5} className="px-4 py-4">
                                                            <div className="flex flex-col gap-3">
                                                                {isDelTableCompact && (
                                                                    <div className="flex flex-col bg-red-50/60 border border-red-100 p-3 rounded-xl shadow-sm gap-1">
                                                                        <span className="text-[11px] font-black text-red-600 uppercase tracking-wider">Deletion Info</span>
                                                                        <p className="text-[10px] font-black text-red-600 uppercase tracking-wider">
                                                                            Deleted by: {expense.deleter ? `${expense.deleter.firstName} ${expense.deleter.lastName}` : 'N/A'}
                                                                        </p>
                                                                        <p className="text-[11px] font-bold text-card-text">
                                                                            {expense.deletedReason || 'No reason provided.'}
                                                                        </p>
                                                                        <p className="text-[9.5px] text-muted font-bold">
                                                                            {(() => {
                                                                                const rawDate = expense.deletedAt || expense.deleted_at;
                                                                                if (!rawDate) return 'N/A';
                                                                                try {
                                                                                    const d = new Date(rawDate);
                                                                                    return isNaN(d.getTime()) ? 'N/A' : format(d, 'dd MMM yyyy, hh:mm a');
                                                                                } catch (e) { return 'N/A'; }
                                                                            })()}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">

                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Original Period</span>

                                                                    <div className="flex flex-col items-end">

                                                                        <div className="flex items-center gap-1.5 text-card-text">

                                                                            <FiCalendar className="text-brand" size={12} />

                                                                            <span className="text-[11px] font-black uppercase tracking-tighter">

                                                                                {format(new Date(expense.startDate), 'dd MMM')} - {format(new Date(expense.endDate), 'dd MMM')}

                                                                            </span>

                                                                        </div>

                                                                        <span className="text-muted text-[10px] font-bold uppercase tracking-widest mt-0.5">{expense.duration} Days</span>

                                                                    </div>

                                                                </div>

                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">

                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Original Status</span>

                                                                    <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border ${expense.status === 'draft' ? 'bg-slate-50 text-slate-500 border-slate-200' :
                                                                        expense.status === 'pending_manager' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                                                            expense.status === 'approved' ? 'bg-green-50 text-green-600 border-green-200' :
                                                                                'bg-orange-50 text-orange-600 border-orange-200'
                                                                        }`}>
                                                                        {(expense.status || 'N/A').replace(/_/g, ' ')}
                                                                    </span>

                                                                </div>

                                                                {/* Actions Mobile */}

                                                                <div className="flex justify-end gap-2 mt-2">

                                                                    <button

                                                                        onClick={() => navigate(`/my_expenses/${expense.id}`)}

                                                                        className="flex flex-1 items-center justify-center gap-2 px-4 py-3 bg-orange-50 text-[#0085db] border border-orange-100 rounded-xl text-xs font-bold shadow-sm transition-all"

                                                                    >

                                                                        <FiEye size={14} /> View

                                                                    </button>
                                                                    {user?.role === 'CEO' && (
                                                                        <button

                                                                            onClick={() => { setSelectedExpense(expense); setShowRestoreModal(true); }}

                                                                            className="flex flex-1 items-center justify-center gap-2 px-4 py-3 bg-green-50 text-green-600 border border-green-100 rounded-xl text-xs font-bold shadow-sm transition-all"

                                                                        >

                                                                            <FiRefreshCw size={14} /> Restore

                                                                        </button>
                                                                    )}

                                                                    {user?.role === 'CEO' && (

                                                                        <button

                                                                            onClick={() => { setSelectedExpense(expense); setShowConfirmModal(true); }}

                                                                            className="flex flex-1 items-center justify-center gap-2 px-4 py-3 bg-red-50 text-red-600 border border-red-100 rounded-xl text-xs font-bold shadow-sm transition-all"

                                                                        >

                                                                            <FiTrash2 size={14} /> Permanent Delete

                                                                        </button>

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

                        )}

                    </div>



                    {/* Footer / Pagination Placeholder */}

                    <div className="p-6 md:p-8 border-t border-eef0f8 bg-gradient-to-b from-white to-[#F8FAFC]">

                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

                            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 md:p-6 shadow-sm">

                                <div className="flex items-center justify-between mb-4">

                                    <div>

                                        <h3 className="text-[14px] md:text-[16px] font-black uppercase tracking-wide text-card-text">Month-wise Deleted Expenses</h3>

                                        <p className="text-[11px] md:text-[12px] font-semibold text-[#64748B]">Deleted count trend by month</p>

                                    </div>

                                    <span className="text-[11px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-red-50 text-red-600 border border-red-100">

                                        Total {analytics.deletedCount}

                                    </span>

                                </div>



                                <div className="h-[260px]">

                                    {monthlyDeletedTrend.length === 0 ? (

                                        <div className="h-full flex items-center justify-center text-[#94A3B8] text-sm font-bold">No deleted trend data available</div>

                                    ) : (

                                        <ResponsiveContainer width="100%" height="100%">

                                            <BarChart data={monthlyDeletedTrend} margin={{ top: 8, right: 8, left: -24, bottom: 8 }}>

                                                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />

                                                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />

                                                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />

                                                <ReTooltip

                                                    formatter={(value, name) => {

                                                        if (name === 'deletedCount') return [`${value}`, 'Deleted'];

                                                        if (name === 'deletedAmount') return [`₹${Number(value).toLocaleString()}`, 'Amount'];

                                                        return [value, name];

                                                    }}

                                                />

                                                <Bar dataKey="deletedCount" name="deletedCount" fill="#ef4444" radius={[8, 8, 0, 0]} />

                                            </BarChart>

                                        </ResponsiveContainer>

                                    )}

                                </div>

                            </div>



                            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 md:p-6 shadow-sm">

                                <div className="mb-4">

                                    <h3 className="text-[14px] md:text-[16px] font-black uppercase tracking-wide text-card-text">Deleted Loss vs Approved</h3>

                                    <p className="text-[11px] md:text-[12px] font-semibold text-[#64748B]">Deleted amount is reduced from approved total amount</p>

                                </div>



                                <div className="grid grid-cols-2 gap-3 mb-4">

                                    <div className="rounded-xl border border-red-100 bg-red-50 p-3">

                                        <p className="text-[10px] font-black uppercase tracking-widest text-red-600">Deleted Loss Amount</p>

                                        <p className="text-[18px] font-black text-red-700">₹{analytics.deletedAmount.toLocaleString()}</p>

                                        <p className="text-[11px] font-bold text-red-500">{analytics.deletedCount} deleted expenses</p>

                                    </div>

                                    <div className="rounded-xl border border-green-100 bg-green-50 p-3">

                                        <p className="text-[10px] font-black uppercase tracking-widest text-green-600">Approved Total Amount</p>

                                        <p className="text-[18px] font-black text-green-700">₹{analytics.approvedAmount.toLocaleString()}</p>

                                        <p className="text-[11px] font-bold text-green-600">{analytics.approvedCount} approved expenses</p>

                                    </div>

                                </div>



                                <div className="rounded-xl border border-[#dbeafe] bg-[#eff6ff] p-3 mb-4">

                                    <p className="text-[10px] font-black uppercase tracking-widest text-[#1d4ed8]">Net Approved After Deleted</p>

                                    <p className="text-[22px] font-black text-[#1e40af]">₹{analytics.safeNetApprovedAmount.toLocaleString()}</p>

                                    {analytics.netApprovedAmount < 0 && (

                                        <p className="text-[11px] font-bold text-red-600">Deleted loss is higher than approved total by ₹{Math.abs(analytics.netApprovedAmount).toLocaleString()}</p>

                                    )}

                                </div>



                                <div className="h-[190px]">

                                    {(analytics.deletedAmount + analytics.safeNetApprovedAmount) === 0 ? (

                                        <div className="h-full flex items-center justify-center text-[#94A3B8] text-sm font-bold">No comparison data available</div>

                                    ) : (

                                        <ResponsiveContainer width="100%" height="100%">

                                            <PieChart>

                                                <Pie

                                                    data={comparisonPieData}

                                                    dataKey="value"

                                                    nameKey="name"

                                                    innerRadius={50}

                                                    outerRadius={78}

                                                    paddingAngle={4}

                                                >

                                                    {comparisonPieData.map((entry) => (

                                                        <Cell key={entry.name} fill={entry.color} />

                                                    ))}

                                                </Pie>

                                                <ReTooltip formatter={(value, name) => ([`₹${Number(value).toLocaleString()}`, name])} />

                                            </PieChart>

                                        </ResponsiveContainer>

                                    )}

                                </div>



                                <div className="mt-2 text-[11px] font-bold text-[#475569] flex flex-wrap gap-x-4 gap-y-1">

                                    <span className="text-red-600">Deleted Loss Ratio: {analytics.lossPercent.toFixed(1)}%</span>

                                    <span className="text-orange-600">Formula: Approved Total - Deleted Loss = Net Approved</span>

                                </div>

                            </div>

                        </div>

                    </div>



                    <div className="p-6 bg-page/30 border-t border-eef0f8 flex justify-between items-center">

                        <p className="text-muted text-xs font-bold uppercase tracking-widest">

                            Showing {filteredExpenses.length} records

                        </p>

                        <div className="flex gap-2">

                            <button className="w-8 h-8 rounded-lg bg-white border border-eef0f8 flex items-center justify-center text-muted hover:text-brand hover:border-brand transition-all cursor-not-allowed">

                                &lt;

                            </button>

                            <button className="w-8 h-8 rounded-lg bg-brand text-white flex items-center justify-center text-xs font-bold shadow-sm">

                                1

                            </button>

                            <button className="w-8 h-8 rounded-lg bg-white border border-eef0f8 flex items-center justify-center text-muted hover:text-brand hover:border-brand transition-all">

                                &gt;

                            </button>

                        </div>

                    </div>

                </div>

            </div>



            {/* Modals */}

            {(showConfirmModal || showRestoreModal) && (

                <div className="fixed inset-0 bg-card-text/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">

                    <div className="bg-white rounded-[24px] max-w-md w-full p-8 shadow-2xl border border-eef0f8 scale-in-center overflow-hidden relative">

                        <div className={`absolute top-0 left-0 w-full h-1.5 ${showConfirmModal ? 'bg-red-500' : 'bg-green-500'}`} />



                        <div className="flex items-center justify-between mb-6">

                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${showConfirmModal ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>

                                {showConfirmModal ? <FiTrash2 size={24} /> : <FiRefreshCw size={24} />}

                            </div>

                            <button onClick={() => { setShowConfirmModal(false); setShowRestoreModal(false); }} className="p-2 hover:bg-page rounded-xl transition-colors">

                                <FiX className="text-muted" size={20} />

                            </button>

                        </div>



                        <h3 className="text-xl font-black text-card-text mb-2">

                            {showConfirmModal ? 'Delete Permanently?' : 'Restore Expense?'}

                        </h3>

                        <p className="text-muted text-sm font-medium leading-relaxed mb-8">

                            {showConfirmModal

                                ? 'This action is irreversible. All associated data will be removed forever.'

                                : 'This will move the expense report back to its previous status.'}

                        </p>



                        <div className="flex gap-3">

                            <button

                                onClick={() => { setShowConfirmModal(false); setShowRestoreModal(false); }}

                                className="flex-1 px-4 py-3 bg-page text-card-text font-bold rounded-xl hover:bg-eef0f8 transition-colors"

                            >

                                Cancel

                            </button>

                            <button

                                onClick={showConfirmModal ? handlePermanentDelete : handleRestore}

                                disabled={actionLoading}

                                className={`flex-1 px-4 py-3 text-white font-bold rounded-xl transition-all shadow-lg active:scale-95 disabled:opacity-50 ${showConfirmModal ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}`}

                            >

                                {actionLoading ? 'Processing...' : (showConfirmModal ? 'Delete' : 'Restore')}

                            </button>

                        </div>

                    </div>

                </div>

            )}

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

        </div>

    );

};



export default DeletedExpenses;

