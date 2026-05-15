import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow, format } from "date-fns";
import { FiAlertTriangle, FiEye, FiEdit, FiSearch, FiClock, FiChevronRight, FiCalendar, FiTrash2, FiDollarSign, FiRefreshCw, FiAlertCircle, FiX, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { expensesAPI } from "../../services/api";
import { Snackbar, Alert } from '@mui/material';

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
    const [filteredExpenses, setFilteredExpenses] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [selectedExpense, setSelectedExpense] = useState(null);
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [showRestoreModal, setShowRestoreModal] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const navigate = useNavigate();
    const [expandedRow, setExpandedRow] = useState(null);

    const toggleRow = (id) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    useEffect(() => {
        fetchDeletedExpenses();
    }, []);

    const fetchDeletedExpenses = async () => {
        try {
            setLoading(true);
            const response = await expensesAPI.getDeletedExpenses({ onlyExtracted: 'true' });
            const data = response.data.expenses || [];
            setExpenses(data);
            setFilteredExpenses(data);
        } catch (error) {
            console.error("Error fetching deleted expenses:", error);
        } finally {
            setLoading(false);
        }
    };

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
                            <h1 className="text-[32px] md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none">Deleted Expenses</h1>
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
                                        <th className="hidden md:table-cell px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider">Original Status</th>
                                        <th className="px-4 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[30%] md:w-auto">Deletion Info</th>
                                        <th className="hidden md:table-cell px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredExpenses.map((expense) => {
                                        const isExpanded = expandedRow === expense.id;
                                        return (
                                            <React.Fragment key={expense.id}>
                                                <tr 
                                                    className={`group hover:bg-page/40 transition-colors border-b border-eef0f8 md:cursor-default cursor-pointer ${isExpanded ? 'bg-page/20' : 'last:border-0'}`}
                                                    onClick={() => { if (window.innerWidth < 768) toggleRow(expense.id); }}
                                                >
                                                    <td className="px-4 md:px-6 py-5">
                                                        <div className="flex items-center gap-2 md:gap-3">
                                                            <div className="w-8 h-8 md:w-10 md:h-10 bg-red-100 text-red-600 rounded-full flex items-center justify-center font-bold text-xs md:text-sm border border-red-200 shrink-0">
                                                                {expense.user?.firstName?.charAt(0) || 'U'}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-[12px] md:text-[13px] font-bold text-card-text group-hover:text-red-600 transition-colors truncate">{expense.title}</p>
                                                                <span className="text-[#64748B] text-[9px] md:text-[11px] font-black uppercase tracking-tight truncate block">
                                                                    {expense.user?.department || 'N/A'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-2 md:px-6 py-5">
                                                        <span className="text-[12px] md:text-[14px] font-extrabold text-card-text whitespace-nowrap">
                                                            ₹{(Number(expense.totalAmount) || Number(expense.total_amount) || 0).toLocaleString()}
                                                        </span>
                                                    </td>
                                                    <td className="hidden md:table-cell px-6 py-5">
                                                        <div className="flex items-center gap-2 text-[#475569] mb-1">
                                                            <FiCalendar className="text-[#0085db]" size={14} />
                                                            <span className="text-[12px] font-black uppercase tracking-tighter">
                                                                {format(new Date(expense.startDate), 'dd MMM')} - {format(new Date(expense.endDate), 'dd MMM')}
                                                            </span>
                                                        </div>
                                                        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border ${
                                                            expense.status === 'draft' ? 'bg-slate-50 text-slate-500 border-slate-200' :
                                                            expense.status === 'pending_manager' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                                            expense.status === 'approved' ? 'bg-green-50 text-green-600 border-green-200' :
                                                            'bg-orange-50 text-orange-600 border-orange-200'
                                                        }`}>
                                                            {(expense.status || 'N/A').replace(/_/g, ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 md:px-6 py-5">
                                                        <div className="flex items-center justify-between md:justify-start gap-2">
                                                            <div className="flex flex-col min-w-0">
                                                                <span className="text-[10px] md:text-[12px] font-bold text-card-text truncate">
                                                                    {expense.deletedAt || expense.deleted_at ? formatDistanceToNow(new Date(expense.deletedAt || expense.deleted_at), { addSuffix: true }) : 'N/A'}
                                                                </span>
                                                                {expense.deletedReason && (
                                                                    <span className="text-[9px] md:text-[10px] text-red-500 font-bold line-clamp-1" title={expense.deletedReason}>
                                                                        <FiAlertCircle className="inline mr-1" />{expense.deletedReason}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="md:hidden text-[#94A3B8] shrink-0">
                                                                {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="hidden md:table-cell px-6 py-5 text-right">
                                                        <div className="flex justify-end gap-2">
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${expense.id}`); }}
                                                                className="w-10 h-10 bg-orange-50 text-[#0085db] hover:bg-[#0085db] hover:text-white rounded-xl flex items-center justify-center shadow-sm transition-all active:scale-95"
                                                                title="View Expense"
                                                            >
                                                                <FiEye size={16} />
                                                            </button>
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); setSelectedExpense(expense); setShowRestoreModal(true); }}
                                                                className="w-10 h-10 bg-green-50 text-green-600 hover:bg-green-600 hover:text-white rounded-xl flex items-center justify-center shadow-sm transition-all active:scale-95"
                                                                title="Restore"
                                                            >
                                                                <FiRefreshCw size={16} />
                                                            </button>
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); setSelectedExpense(expense); setShowConfirmModal(true); }}
                                                                className="w-10 h-10 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-xl flex items-center justify-center shadow-sm transition-all active:scale-95"
                                                                title="Delete Permanently"
                                                            >
                                                                <FiTrash2 size={16} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                                {/* Mobile Expanded Row */}
                                                {isExpanded && (
                                                    <tr className="md:hidden bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                        <td colSpan={4} className="px-4 py-4">
                                                            <div className="flex flex-col gap-3">
                                                                {/* Status Mobile */}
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

                                                                {/* Actions Mobile */}
                                                                <div className="flex justify-end gap-2 mt-2">
                                                                    <button
                                                                        onClick={() => navigate(`/my_expenses/${expense.id}`)}
                                                                        className="flex flex-1 items-center justify-center gap-2 px-4 py-3 bg-orange-50 text-[#0085db] border border-orange-100 rounded-xl text-xs font-bold shadow-sm transition-all"
                                                                    >
                                                                        <FiEye size={14} /> View
                                                                    </button>
                                                                    <button
                                                                        onClick={() => { setSelectedExpense(expense); setShowRestoreModal(true); }}
                                                                        className="flex flex-1 items-center justify-center gap-2 px-4 py-3 bg-green-50 text-green-600 border border-green-100 rounded-xl text-xs font-bold shadow-sm transition-all"
                                                                    >
                                                                        <FiRefreshCw size={14} /> Restore
                                                                    </button>
                                                                    <button
                                                                        onClick={() => { setSelectedExpense(expense); setShowConfirmModal(true); }}
                                                                        className="flex flex-1 items-center justify-center gap-2 px-4 py-3 bg-red-50 text-red-600 border border-red-100 rounded-xl text-xs font-bold shadow-sm transition-all"
                                                                    >
                                                                        <FiTrash2 size={14} /> Permanent Delete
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

                    {/* Footer / Pagination Placeholder */}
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
