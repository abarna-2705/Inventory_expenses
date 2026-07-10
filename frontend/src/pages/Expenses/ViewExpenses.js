import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { format } from 'date-fns';
import { FiPlus, FiSearch, FiFilter, FiEye, FiEdit, FiTrash2, FiFileText, FiClock, FiCheckCircle, FiCalendar, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { expensesAPI } from "../../services/api";
import CustomTailwindSelect from '../../components/CustomTailwindSelect';
import { useMediaQuery } from "@mui/material";

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const USER_COLORS = ['#FFB399', '#16a34a', '#f59e0b', '#e11d48', '#8b5cf6', '#14b8a6', '#f97316'];

const MonthlyCreatedExpensesCard = ({ expenses }) => {
    const currentYear = new Date().getFullYear();
    const availableYears = [...new Set(expenses.map((e) => {
        const d = new Date(e.startDate || e.start_date || e.date || e.created_at || e.createdAt);
        return isNaN(d) ? null : d.getFullYear();
    }).filter(Boolean))].sort((a, b) => b - a);
    const years = availableYears.length ? availableYears : [currentYear];
    const [selectedYear, setSelectedYear] = useState(years[0]);

    const { data, userNames, yearTotal } = useMemo(() => {
        const userBuckets = {};

        expenses.forEach((exp) => {
            const d = new Date(exp.startDate || exp.start_date || exp.date || exp.created_at || exp.createdAt);
            if (isNaN(d) || d.getFullYear() !== selectedYear) return;

            const month = MONTHS[d.getMonth()];
            const userName = exp.user
                ? `${exp.user.firstName || ''} ${exp.user.lastName || ''}`.trim() || exp.user.username || 'Unknown'
                : 'Unknown';

            if (!userBuckets[userName]) userBuckets[userName] = {};
            userBuckets[userName][month] = (userBuckets[userName][month] || 0) + (Number(exp.totalAmount || exp.total_amount) || 0);
        });

        const users = Object.keys(userBuckets);
        const rows = MONTHS.map((month) => {
            const row = { month };
            users.forEach((u) => { row[u] = userBuckets[u][month] || 0; });
            return row;
        });

        const total = rows.reduce((sum, row) =>
            sum + users.reduce((acc, u) => acc + (row[u] || 0), 0),
            0);

        return { data: rows, userNames: users, yearTotal: total };
    }, [expenses, selectedYear]);

    return (
        <div className="bg-white rounded-[24px] shadow-card p-6 h-full">
            <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                    <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Created Expenses</p>
                    <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-1">₹{yearTotal.toLocaleString()}</h3>
                </div>
                <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="h-9 px-3 pr-8 text-[13px] font-bold text-[#2A3547] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none"
                >
                    {years.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
            </div>

            <div className="flex flex-wrap gap-2 mb-3">
                {userNames.slice(0, 5).map((name, idx) => (
                    <div key={name} className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: USER_COLORS[idx % USER_COLORS.length] }} />
                        <span className="text-[11px] font-bold text-[#64748B]">{name}</span>
                    </div>
                ))}
            </div>

            <div style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 4, right: 4, left: -15, bottom: 0 }} barSize={14}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                        <ReTooltip formatter={(value) => `₹${Number(value).toLocaleString()}`} />
                        {userNames.map((name, idx) => (
                            <Bar key={name} dataKey={name} stackId="a" fill={USER_COLORS[idx % USER_COLORS.length]} radius={idx === userNames.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} />
                        ))}
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

const BillSentAnalyticsCard = ({ expenses }) => {
    const total = expenses.length;
    const sent = expenses.filter((e) => e.billSent === 'Sent').length;
    const pct = total > 0 ? Math.round((sent / total) * 100) : 0;

    return (
        <div className="bg-white rounded-[24px] shadow-card p-6 h-full flex flex-col">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-[36px] font-black text-[#1E293B] leading-none">{sent}/{total}</h3>
                    <p className="text-[#64748B] text-[14px] font-semibold mt-2">Bills sent out of total expenses</p>
                </div>
                <div className="px-4 py-2 rounded-full bg-blue-50 text-[#0085db] text-[22px] font-black">
                    {pct}%
                </div>
            </div>

            <div className="mt-8">
                <div className="h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-[#10b981]" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-[#64748B] text-[22px] font-bold mt-4">
                    Bill coverage: <span className="text-[#1E293B]">{sent}/{total}</span>
                </p>
            </div>
        </div>
    );
};

const PendingDonutAnalyticsCard = ({ expenses }) => {
    const pending = expenses.filter((e) => String(e.status || '').startsWith('pending')).length;
    const completed = Math.max(expenses.length - pending, 0);
    const donutData = [
        { name: 'Pending', value: pending, color: '#ec4899' },
        { name: 'Others', value: completed, color: '#0ea5e9' },
    ].filter((item) => item.value > 0);

    return (
        <div className="bg-white rounded-[24px] shadow-card p-6 h-full flex flex-col items-center">
            <div className="w-full flex items-start justify-between mb-2">
                <div>
                    <h3 className="text-[38px] font-black text-[#1E293B] leading-none">{pending}</h3>
                    <p className="text-[#64748B] text-[14px] font-semibold mt-2">Pending expenses</p>
                </div>
                <div className="px-4 py-2 rounded-full bg-[#d5f5ef] text-[#10b981] text-[22px] font-black">
                    {expenses.length ? `${Math.round((pending / expenses.length) * 100)}%` : '0%'}
                </div>
            </div>

            <div style={{ width: '100%', height: 200 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie data={donutData} dataKey="value" innerRadius={70} outerRadius={95} paddingAngle={2}>
                            {donutData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                        </Pie>
                        <ReTooltip formatter={(value) => `${value}`} />
                    </PieChart>
                </ResponsiveContainer>
            </div>

            <p className="text-[#64748B] text-[26px] font-bold mt-2">Pending more than last period</p>
        </div>
    );
};

const StatCard = ({ title, value, icon: Icon, cornerPatternColor = '#0085db', className = "" }) => {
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

const ViewExpenses = () => {
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [filter, setFilter] = useState({ status: '', category: '' });
    const [expandedRow, setExpandedRow] = useState(null);
    const navigate = useNavigate();
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const isTabletOrMobile = useMediaQuery('(max-width:1000px)');
    const isMobile = useMediaQuery('(max-width:767px)');

    const toggleRow = (id) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    useEffect(() => {
        fetchExpenses();
    }, [filter]);

    const fetchExpenses = async () => {
        try {
            setLoading(true);
            const response = await expensesAPI.getMyExpenses({ onlyExtracted: 'true' });
            let data = response.data.expenses || [];
            // Exclude draft expenses as they have their own page
            data = data.filter((e) => e.status !== "draft");
            setExpenses(data);
        } catch (error) {
            console.error("Error fetching expenses:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this expense?')) return;
        try {
            await expensesAPI.deleteExpense(id);
            fetchExpenses();
        } catch (error) {
            console.error('Error deleting expense:', error);
            window.alert('Failed to delete expense. Please try again.');
        }
    };

    const handleToggleBillSent = async (expense) => {
        const nextValue = expense.billSent === 'Sent' ? 'Not Sent' : 'Sent';

        if (nextValue === 'Sent') {
            const confirmed = window.confirm('Are you sure you sent the bill to the Finance Department?');
            if (!confirmed) return;
        }

        try {
            await expensesAPI.updateBillSent(expense.id, nextValue);
            setExpenses(prevExpenses => prevExpenses.map(item =>
                item.batchId === expense.batchId || item.id === expense.id
                    ? { ...item, billSent: nextValue }
                    : item
            ));
        } catch (error) {
            console.error('Error updating bill sent status:', error);
            window.alert('Failed to update Bill Sent status. Please try again.');
        }
    };

    const filteredExpenses = useMemo(() => {
        let result = expenses;
        if (searchTerm) {
            result = result.filter(exp =>
                (exp.title || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
                (exp.purpose || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
                (exp.city || "").toLowerCase().includes(searchTerm.toLowerCase())
            );
        }
        return result.filter(exp => {
            const matchesStatus = !filter.status || exp.status === filter.status;
            const matchesCategory = !filter.category || exp.category === filter.category;
            return matchesStatus && matchesCategory;
        });
    }, [expenses, searchTerm, filter]);

    const stats = useMemo(() => {
        const total = expenses.length;
        const pending = expenses.filter(e => e.status.startsWith('pending')).length;
        const approved = expenses.filter(e => e.status === 'approved').length;
        return { total, pending, approved };
    }, [expenses]);

    const getStatusStyles = (status) => {
        switch (status) {
            case 'approved':
                return { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-200', label: 'Approved' };
            case 'rejected':
                return { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', label: 'Rejected' };
            case 'on_hold':
            case 'onHold':
                return { bg: 'bg-[#fff3e0]', text: 'text-[#f57c00]', border: 'border-[#ffcc80]', label: 'On Hold' };
            case 'returned':
                return { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200', label: 'Returned' };
            default:
                if (status.startsWith('pending')) {
                    return { bg: 'bg-yellow-100', text: 'text-yellow-700', border: 'border-yellow-200', label: status.replace(/_/g, ' ').toUpperCase() };
                }
                return { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200', label: status.toUpperCase() };
        }
    };

    const getBillSentLabel = (billSent) => (billSent === 'Sent' ? 'Sent' : 'Not Sent');

    const canEditExpense = (status) => {
        const editableStatuses = [
            'draft',
            'returned',
            'on_hold',
            'pending_manager',
            'pending_finance',
            'pending_ceo',
            'pending_payment'
        ];
        return editableStatuses.includes(String(status || '').toLowerCase());
    };

    const calculateDuration = (start, end) => {
        const sDate = start || '';
        const eDate = end || '';
        if (!sDate || !eDate) return 0;
        const s = new Date(sDate);
        const e = new Date(eDate);
        if (isNaN(s.getTime()) || isNaN(e.getTime())) return 0;
        const diffTime = Math.abs(e - s);
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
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
                                src="/assets/Pending_expenses.svg"
                                className="w-full h-full object-contain"
                                alt="Personal Expenses Logo"
                            />
                        </div>
                        <div>
                            <h1 className={`${isUltraCompact ? 'text-[22px]' : 'text-[32px]'} md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none`}>Expense Details</h1>
                            <p className="text-[#64748B] text-base md:text-lg font-medium mt-2">
                                Track and manage your submitted expense reports.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4 w-full md:w-auto">
                        <Link
                            to="/create_expenses"
                            className="flex items-center gap-3 px-10 py-4 bg-[#0085db] text-white font-black rounded-2xl shadow-xl shadow-[#0085db]/20 hover:shadow-[#0085db]/40 hover:-translate-y-1 transition-all uppercase text-[13px] tracking-widest"
                        >
                            <FiPlus className="w-5 h-5" /> CREATE NEW REPORT
                        </Link>
                    </div>
                </div>

                {/* KPI Section */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">
                    <StatCard
                        title="Reports"
                        value={stats.total}
                        icon={FiFileText}
                        cornerPatternColor="#5D87FF"
                    />
                    <StatCard
                        title="Pending"
                        value={stats.pending}
                        icon={FiClock}
                        cornerPatternColor="#ffae1f"
                    />
                    <StatCard
                        title="Cleared"
                        value={stats.approved}
                        icon={FiCheckCircle}
                        cornerPatternColor="#00c853"
                        className="col-span-2 md:col-span-1"
                    />
                </div>

                {/* Main Content Area */}
                <div className="bg-white rounded-card shadow-card overflow-hidden">
                    {/* Toolbar */}
                    <div className="p-8 border-b border-[#E2E8F0] flex flex-col lg:flex-row justify-between gap-6 bg-[#F8FAFC]/50 backdrop-blur-sm">
                        <div className="flex flex-col md:flex-row gap-4 flex-1 items-center">
                            <div className="relative flex-1 max-w-md group">
                                <FiSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-[#64748B] group-focus-within:text-[#0085db] transition-colors" />
                                <input
                                    type="text"
                                    placeholder="Search by purpose, city or category..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full h-[60px] pl-14 pr-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text placeholder:text-[#94A3B8]/60 focus:ring-4 focus:ring-[#0085db]/5 focus:border-[#0085db] focus:bg-white transition-all outline-none"
                                />
                            </div>
                            <div className="w-full md:w-72">
                                <CustomTailwindSelect
                                    value={filter.status}
                                    onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                                    label="All Statuses"
                                    options={[
                                        { value: '', label: 'All Statuses' },
                                        { value: 'pending_manager', label: 'Pending Manager' },
                                        { value: 'pending_finance', label: 'Pending Finance' },
                                        { value: 'approved', label: 'Approved' },
                                        { value: 'returned', label: 'Returned' }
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
                                    <FiFileText className="w-10 h-10 text-[#475569]" />
                                </div>
                                <h3 className="text-xl font-bold text-card-text">No expenses found</h3>
                                <p className="text-[#64748B] text-sm font-bold mt-1">Adjust your filters or start a new report.</p>
                            </div>
                        ) : <table className="w-full text-left border-collapse min-w-full">
                            <thead className="bg-[#0085db]">
                                <tr>
                                    <th className="px-4 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[40%] md:w-auto">Expense Report</th>
                                    <th className="px-2 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider w-[30%] md:w-auto">Duration</th>
                                    {!isMobile && (
                                        <th className="px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider text-right">Total Value</th>
                                    )}
                                    <th className="px-4 md:px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider text-center w-[30%] md:w-auto">Status</th>
                                    {!isMobile && (
                                        <th className="px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider text-center">Bill Sent</th>
                                    )}
                                    {!isTabletOrMobile && (
                                        <th className="px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider text-right">Actions</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {filteredExpenses.map((exp) => {
                                    const status = getStatusStyles(exp.status);
                                    const isExpanded = expandedRow === exp.id;
                                    return (
                                        <React.Fragment key={exp.id}>
                                            <tr
                                                className={`group hover:bg-page/40 transition-colors border-b border-eef0f8 ${isTabletOrMobile ? 'cursor-pointer' : 'md:cursor-default'} ${isExpanded ? 'bg-page/20' : 'last:border-0'}`}
                                                onClick={() => { if (isTabletOrMobile) toggleRow(exp.id); }}
                                            >
                                                <td className="px-4 md:px-6 py-5">
                                                    <div>
                                                        <p className="text-[12px] md:text-[13px] font-black text-card-text group-hover:text-[#0085db] transition-all uppercase leading-tight mb-1 break-words line-clamp-2">
                                                            {exp.category === 'Mobile SIM' || exp.category === 'Wifi Router' ? `${exp.category} Renewal` : (exp.title || 'Expense Report')}
                                                        </p>
                                                        <span className="text-[#64748B] text-[10px] md:text-[11px] font-black uppercase tracking-wider italic line-clamp-1">
                                                            {exp.category === 'Mobile SIM' || exp.category === 'Wifi Router'
                                                                ? (exp.renewal_data?.location || exp.wifi_plan?.location || 'Infrastructure')
                                                                : String(exp.cityLocation ?? '').substring(0, 10).toUpperCase()}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-2 md:px-6 py-5">
                                                    <div className="flex items-center gap-1.5 md:gap-2 text-[#475569] mb-1">
                                                        <FiCalendar className="text-[#0085db] shrink-0" size={14} />
                                                        <span className="text-[10px] md:text-[12px] font-black uppercase tracking-tighter whitespace-nowrap">
                                                            {exp.category === 'Mobile SIM' || exp.category === 'Wifi Router'
                                                                ? (exp.date ? format(new Date(exp.date), 'dd MMM yyyy') : 'N/A')
                                                                : (exp.startDate && exp.endDate
                                                                    ? `${format(new Date(exp.startDate), 'dd MMM')} - ${format(new Date(exp.endDate), 'dd MMM')}`
                                                                    : 'N/A')}
                                                        </span>
                                                    </div>
                                                    <span className="text-[#64748B] text-[9px] md:text-[11px] font-black uppercase tracking-widest bg-[#F8FAFC] px-1.5 md:px-2 py-0.5 rounded-md border border-[#E2E8F0] whitespace-nowrap">
                                                        {exp.category === 'Mobile SIM' || exp.category === 'Wifi Router'
                                                            ? 'Renewal'
                                                            : `${(exp.duration && exp.duration !== 'undefined') ? exp.duration : calculateDuration(exp.startDate || exp.start_date, exp.endDate || exp.end_date)} Days`}
                                                    </span>
                                                </td>
                                                {!isMobile && (
                                                    <td className="px-6 py-5 text-right">
                                                        <span className="text-[14px] font-extrabold text-card-text">
                                                            ₹{Number(exp.totalAmount || exp.total_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                        </span>
                                                    </td>
                                                )}
                                                <td className="px-4 md:px-6 py-5">
                                                    <div className="flex items-center justify-between md:justify-center gap-1">
                                                        <span className={`px-1.5 py-1 md:px-2.5 md:py-1 rounded-md text-[9px] md:text-[10px] font-bold uppercase tracking-wider border ${status.border} ${status.text} ${status.bg} text-center md:whitespace-nowrap lead-none min-w-[50px]`}>
                                                            {status.label}
                                                        </span>
                                                        {isTabletOrMobile && (
                                                            <div className="text-[#94A3B8] shrink-0">
                                                                {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                {!isMobile && (
                                                    <td className="px-6 py-5 text-center">
                                                        {exp.status === 'pending_payment' ? (
                                                            <label className="inline-flex items-center gap-2 cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={exp.billSent === 'Sent'}
                                                                    onChange={(e) => {
                                                                        e.stopPropagation();
                                                                        handleToggleBillSent(exp);
                                                                    }}
                                                                    className="w-4 h-4 accent-[#0085db]"
                                                                />
                                                                <span className="text-[11px] font-black uppercase tracking-wider">
                                                                    {getBillSentLabel(exp.billSent)}
                                                                </span>
                                                            </label>
                                                        ) : (
                                                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">
                                                                {getBillSentLabel(exp.billSent)}
                                                            </span>
                                                        )}
                                                    </td>
                                                )}
                                                {!isTabletOrMobile && (
                                                    <td className="px-6 py-5 text-right">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${exp.id}`); }}
                                                                className="w-10 h-10 bg-page text-brand rounded-xl flex items-center justify-center hover:bg-brand hover:text-white transition-all active:scale-95 shadow-sm"
                                                                title="View Summary"
                                                            >
                                                                <FiEye size={16} />
                                                            </button>
                                                            {canEditExpense(exp.status) && (
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); navigate(`/edit_expenses/${exp.id}`); }}
                                                                    className="w-10 h-10 bg-brand/5 text-brand rounded-xl flex items-center justify-center hover:bg-brand hover:text-white transition-all active:scale-95"
                                                                    title="Edit Submission"
                                                                >
                                                                    <FiEdit size={16} />
                                                                </button>
                                                            )}
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleDelete(exp.id); }}
                                                                className="w-10 h-10 bg-red-50 text-red-500 rounded-xl flex items-center justify-center hover:bg-red-500 hover:text-white transition-all active:scale-95"
                                                                title="Purge Record"
                                                            >
                                                                <FiTrash2 size={16} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                            {/* Tablet/Mobile Expanded Row */}
                                            {isTabletOrMobile && isExpanded && (
                                                <tr className="bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                    <td colSpan={isMobile ? 3 : 5} className="px-4 py-4">
                                                        <div className="flex flex-col gap-3">
                                                            {/* Total Value for Mobile only */}
                                                            {isMobile && (
                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Total Value</span>
                                                                    <span className="text-[14px] font-extrabold text-[#1E293B]">
                                                                        ₹{Number(exp.totalAmount || exp.total_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                    </span>
                                                                </div>
                                                            )}

                                                            {/* Bill Sent for Mobile only */}
                                                            {isMobile && (
                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Bill Sent</span>
                                                                    {exp.status === 'pending_payment' ? (
                                                                        <label className="inline-flex items-center gap-2 cursor-pointer">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={exp.billSent === 'Sent'}
                                                                                onChange={(e) => {
                                                                                    e.stopPropagation();
                                                                                    handleToggleBillSent(exp);
                                                                                }}
                                                                                className="w-4 h-4 accent-[#0085db]"
                                                                            />
                                                                            <span className="text-[11px] font-black uppercase tracking-wider text-[#1E293B]">
                                                                                {getBillSentLabel(exp.billSent)}
                                                                            </span>
                                                                        </label>
                                                                    ) : (
                                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">
                                                                            {getBillSentLabel(exp.billSent)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}

                                                            {/* Actions (Always shown in expand below 1000px) */}
                                                            <div className="flex justify-end items-center gap-2 mt-2">
                                                                <button
                                                                    onClick={() => navigate(`/my_expenses/${exp.id}`)}
                                                                    className="flex-1 py-3 bg-[#0085db] text-white rounded-xl flex items-center justify-center gap-2 hover:bg-brand-light transition-colors font-bold text-[11px] uppercase tracking-wider shadow-sm"
                                                                >
                                                                    <FiEye size={16} /> View Details
                                                                </button>
                                                                {canEditExpense(exp.status) && (
                                                                    <button
                                                                        onClick={() => navigate(`/edit_expenses/${exp.id}`)}
                                                                        className="w-12 h-12 bg-white text-[#0085db] border border-[#0085db] rounded-xl flex items-center justify-center hover:bg-blue-50 transition-colors shadow-sm"
                                                                    >
                                                                        <FiEdit size={16} />
                                                                    </button>
                                                                )}
                                                                <button
                                                                    onClick={() => handleDelete(exp.id)}
                                                                    className="w-12 h-12 bg-red-50 text-red-500 rounded-xl flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors shadow-sm"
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
                        }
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

                {/* Analytics Row */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                    <MonthlyCreatedExpensesCard expenses={filteredExpenses} />
                    <BillSentAnalyticsCard expenses={filteredExpenses} />
                    <PendingDonutAnalyticsCard expenses={filteredExpenses} />
                </div>
            </div>
        </div>
    );
};

export default ViewExpenses;

