import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { FiAlertTriangle, FiEye, FiEdit, FiSearch, FiClock, FiChevronRight, FiCalendar, FiDownload, FiAlertCircle, FiDollarSign, FiChevronDown, FiChevronUp, FiTrash2 } from 'react-icons/fi';
import { Snackbar, Alert } from '@mui/material';
import { expensesAPI } from '../../services/api';
import CustomTailwindSelect from '../../components/CustomTailwindSelect';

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
                    <p className="text-white text-[10px] md:text-[15px] font-bold uppercase tracking-widest opacity-90 truncate">{title}</p>
                </div>
            </div>
        </div>
    );
};

const OnHoldExpenses = () => {
    const [expenses, setExpenses] = useState([]);
    const [filteredExpenses, setFilteredExpenses] = useState([]);
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate();
    const authUser = useSelector((state) => state.auth.user);
    const [expandedRow, setExpandedRow] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const toggleRow = (id) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    useEffect(() => {
        if (authUser) {
            const isAuthorized = ['ADMIN', 'SUPERADMIN', 'CEO', 'MANAGER', 'STAFF'].includes(authUser.role) || authUser.department === 'Accounts';
            if (!isAuthorized) {
                navigate('/expenses_dashboard');
            }
        }
    }, [navigate, authUser]);

    useEffect(() => {
        fetchOnHoldExpenses();
    }, []);

    const fetchOnHoldExpenses = async () => {
        try {
            setLoading(true);
            const response = await expensesAPI.getExpenses({ onlyExtracted: 'true' });
            const expensesList = (response.data.expenses || []).map(exp => {
                let parsedDaily = exp.dailyExpenses;
                if (typeof parsedDaily === 'string') {
                    try { parsedDaily = JSON.parse(parsedDaily); } catch (e) { parsedDaily = []; }
                }
                return { ...exp, dailyExpenses: Array.isArray(parsedDaily) ? parsedDaily : [] };
            });

            const onHold = expensesList.filter((expense) => expense.status === 'rejected' || expense.status === 'on_hold');
            setExpenses(onHold);
            setFilteredExpenses(onHold);

            const uniqueUsers = Array.from(
                new Map(
                    onHold
                        .filter((exp) => exp.user)
                        .map((exp) => [exp.user.id, exp.user])
                ).values()
            );
            setUsers(uniqueUsers);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to fetch on-hold expenses');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let result = expenses;
        if (selectedUser) {
            result = result.filter(exp => exp.user?.id === Number(selectedUser));
        }
        if (searchTerm) {
            result = result.filter(exp => 
                (exp.purpose || exp.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (`${exp.user?.firstName} ${exp.user?.lastName}`).toLowerCase().includes(searchTerm.toLowerCase())
            );
        }
        setFilteredExpenses(result);
    }, [selectedUser, searchTerm, expenses]);

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this expense? It will be moved to the recycle bin.')) return;
        try {
            await expensesAPI.deleteExpense(id);
            const updated = expenses.filter(exp => exp.id !== id);
            setExpenses(updated);
            setFilteredExpenses(updated);
            setSnackbar({ open: true, message: 'Expense moved to recycle bin.', severity: 'success' });
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to delete expense', severity: 'error' });
        }
    };

    const calculateTotalAmount = (expense) => {
        const total = Number(expense.totalAmount) || Number(expense.total_amount);
        if (total) return total;
        const dailyExpenses = Array.isArray(expense.dailyExpenses) ? expense.dailyExpenses : [];
        return dailyExpenses.reduce((sum, day) => sum + (Number(day.dailyTotal) || 0), 0) || 0;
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
                                src="/assets/onhold_expenses.svg" 
                                className="w-full h-full object-contain" 
                                alt="On Hold Expenses Logo" 
                            />
                        </div>
                        <div>
                            <h1 className="text-[32px] md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none">On Hold Expenses</h1>
                            <p className="text-[#64748B] text-base md:text-lg font-medium mt-2">
                                Expense reports that require further information or corrections.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4 w-full md:w-auto">
                        <button 
                            onClick={() => console.log('Exporting...')}
                            className="flex items-center justify-center gap-2 px-6 py-2.5 bg-white text-card-text border border-eef0f8 rounded-xl text-sm font-bold hover:bg-gray-50 transition-all shadow-sm"
                        >
                            <FiDownload className="text-brand" /> Export Data
                        </button>
                    </div>
                </div>

                {/* KPI Section */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">
                    <StatCard 
                        title="On Hold" 
                        value={filteredExpenses.length} 
                        icon={FiAlertCircle} 
                        cornerPatternColor="#f57c00"
                    />
                    <StatCard 
                        title="Hold Amnt" 
                        value={`₹${filteredExpenses.reduce((sum, exp) => sum + calculateTotalAmount(exp), 0).toLocaleString()}`} 
                        icon={FiDollarSign} 
                        cornerPatternColor="#ffae1f"
                    />
                    <StatCard 
                        title="Recent" 
                        value={filteredExpenses.filter(exp => {
                            const expDate = new Date(exp.created_at);
                            const now = new Date();
                            return expDate.getMonth() === now.getMonth();
                        }).length} 
                        icon={FiClock} 
                        cornerPatternColor="#5D87FF"
                        className="col-span-2 md:col-span-1"
                    />
                </div>

                {/* Main Content Area */}
                <div className="bg-white rounded-card shadow-card overflow-hidden">
                    {/* Toolbar */}
                    <div className="p-8 border-b border-[#E2E8F0] flex flex-col lg:flex-row justify-between gap-6 bg-[#F8FAFC]/50 backdrop-blur-sm">
                        <div className="flex flex-col md:flex-row items-start md:items-center gap-4 flex-1">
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
                            <div className="w-full md:w-72">
                                <CustomTailwindSelect 
                                    value={selectedUser}
                                    onChange={(e) => setSelectedUser(e.target.value)}
                                    label="All Employees"
                                    options={[
                                        { value: '', label: 'All Employees' },
                                        ...users.map(u => ({ value: String(u.id), label: `${u.firstName} ${u.lastName}` }))
                                    ]}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Table Section */}
                    <div className="overflow-x-auto">
                        {filteredExpenses.length === 0 ? (
                            <div className="text-center py-20">
                                <div className="w-20 h-20 bg-page rounded-full flex items-center justify-center mx-auto mb-4">
                                    <FiAlertCircle className="w-10 h-10 text-muted" />
                                </div>
                                <h3 className="text-xl font-bold text-card-text">No expenses found</h3>
                                <p className="text-muted text-sm mt-1">Adjust your filters or check back later.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse min-w-full">
                                <thead className="bg-[#0085db]">
                                    <tr>
                                        <th className="px-4 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[40%] md:w-auto">Employee</th>
                                        <th className="hidden md:table-cell px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider">Purpose</th>
                                        <th className="hidden md:table-cell px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider">Period</th>
                                        <th className="px-2 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[30%] md:w-auto">Amount</th>
                                        <th className="px-4 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[30%] md:w-auto">Hold Reason</th>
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
                                                            <img 
                                                                src={`https://ui-avatars.com/api/?name=${expense.user?.firstName}+${expense.user?.lastName}&background=3d5af1&color=fff`} 
                                                                className="w-10 h-10 md:w-10 md:h-10 rounded-full border-2 border-white shadow-sm shrink-0 object-cover" 
                                                                alt="avatar" 
                                                            />
                                                            <div className="min-w-0">
                                                                <p className="text-[12px] md:text-[13px] font-bold text-card-text group-hover:text-brand transition-colors truncate">
                                                                    {expense.user ? `${expense.user.firstName} ${expense.user.lastName}` : 'N/A'}
                                                                </p>
                                                                <span className="text-[#64748B] text-[9px] md:text-[11px] font-black uppercase tracking-tight truncate block">
                                                                    {expense.user?.department || 'N/A'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="hidden md:table-cell px-6 py-5">
                                                        <p className="text-[13px] font-black text-card-text group-hover:text-[#0085db] transition-colors uppercase leading-none mb-1">{expense.purpose}</p>
                                                        <span className="text-[#64748B] text-[11px] font-black uppercase tracking-wider italic">{expense.city}</span>
                                                    </td>
                                                    <td className="hidden md:table-cell px-6 py-5">
                                                        <div className="flex items-center gap-2 text-[#475569] mb-1">
                                                            <FiCalendar className="text-[#0085db]" size={14} />
                                                            <span className="text-[12px] font-black uppercase tracking-tighter">
                                                                {format(new Date(expense.startDate), 'dd MMM')} - {format(new Date(expense.endDate), 'dd MMM')}
                                                            </span>
                                                        </div>
                                                        <span className="text-[#64748B] text-[11px] font-black uppercase tracking-widest bg-[#F8FAFC] px-2 py-0.5 rounded-md border border-[#E2E8F0]">
                                                            {expense.duration} Days
                                                        </span>
                                                    </td>
                                                    <td className="px-2 md:px-6 py-5">
                                                        <span className="text-[12px] md:text-[14px] font-extrabold text-[#f57c00] bg-[#fff3e0] px-2 md:px-3 py-1 rounded-lg ring-1 ring-[#ffcc80] whitespace-nowrap">
                                                            ₹{calculateTotalAmount(expense).toLocaleString()}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 md:px-6 py-5">
                                                        <div className="flex items-center justify-between md:justify-start gap-2">
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-2 mb-1">
                                                                    <span className="px-1.5 md:px-2.5 py-1 rounded-md text-[8px] md:text-[10px] font-bold uppercase tracking-wider border border-[#ffcc80] text-[#f57c00] bg-[#fff3e0]">
                                                                        On Hold
                                                                    </span>
                                                                </div>
                                                                <p className="text-[10px] md:text-[11px] font-bold text-muted truncate max-w-[120px] md:max-w-[200px]" title={expense.returnComments || expense.managerComments}>
                                                                    {expense.returnComments || expense.managerComments || 'No reason'}
                                                                </p>
                                                            </div>
                                                            <div className="md:hidden text-[#94A3B8] shrink-0">
                                                                {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="hidden md:table-cell px-6 py-5 text-right">
                                                        <div className="flex justify-end gap-3">
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${expense.id}`); }}
                                                                className="p-2.5 bg-white border border-slate-200 text-slate-400 hover:text-[#0085db] hover:border-[#0085db] rounded-xl transition-all shadow-sm"
                                                                title="View Report"
                                                            >
                                                                <FiEye size={18} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); navigate(`/edit_expenses/${expense.id}`); }}
                                                                className="p-2.5 bg-[#0085db]/5 text-[#0085db] hover:bg-[#0085db] hover:text-white rounded-xl transition-all shadow-sm"
                                                                title="Edit Report"
                                                            >
                                                                <FiEdit size={18} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleDelete(expense.id); }}
                                                                className="p-2.5 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-xl transition-all shadow-sm"
                                                                title="Delete Report"
                                                            >
                                                                <FiTrash2 size={18} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                                {/* Mobile Expanded Row */}
                                                {isExpanded && (
                                                    <tr className="md:hidden bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                        <td colSpan={3} className="px-4 py-4">
                                                            <div className="flex flex-col gap-3">
                                                                {/* Purpose Mobile */}
                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Purpose & Space</span>
                                                                    <div className="text-right">
                                                                        <p className="text-[12px] font-extrabold text-[#1E293B] uppercase">{expense.purpose}</p>
                                                                        <span className="text-[10px] font-black text-[#64748B] uppercase italic">{expense.city}</span>
                                                                    </div>
                                                                </div>

                                                                {/* Date Mobile */}
                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Timeline</span>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                                                            {expense.duration}D
                                                                        </span>
                                                                        <span className="text-[12px] font-black text-[#1E293B] uppercase tracking-tighter">
                                                                            {format(new Date(expense.startDate), 'dd MMM')} - {format(new Date(expense.endDate), 'dd MMM')}
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                {/* Actions Mobile */}
                                                                <div className="flex gap-2 mt-2">
                                                                    <button
                                                                        onClick={() => navigate(`/my_expenses/${expense.id}`)}
                                                                        className="flex-1 py-3 bg-white border border-slate-200 text-[#64748B] rounded-xl flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors font-bold text-[11px] uppercase tracking-wider"
                                                                    >
                                                                        <FiEye size={16} /> View
                                                                    </button>
                                                                    <button
                                                                        onClick={() => navigate(`/edit_expenses/${expense.id}`)}
                                                                        className="flex-1 py-3 bg-[#0085db] text-white rounded-xl flex items-center justify-center gap-2 hover:bg-[#FF9F80] transition-colors font-bold text-[11px] uppercase tracking-wider shadow-sm"
                                                                    >
                                                                        <FiEdit size={16} /> Edit
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDelete(expense.id)}
                                                                        className="py-3 px-4 bg-red-50 text-red-600 rounded-xl flex items-center justify-center hover:bg-red-100 transition-colors"
                                                                    >
                                                                        <FiTrash2 size={16} />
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
            <Snackbar 
                open={snackbar.open} 
                autoHideDuration={6000} 
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%', borderRadius: '12px', fontWeight: 'bold' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </div>
    );
};

export default OnHoldExpenses;
