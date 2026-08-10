import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { FiAlertTriangle, FiEye, FiCheckCircle, FiSearch, FiClock, FiChevronRight, FiCalendar, FiDownload, FiAlertCircle, FiDollarSign, FiChevronDown, FiChevronUp, FiTrash2, FiRepeat, FiCheck } from 'react-icons/fi';
import { Snackbar, Alert, useMediaQuery } from '@mui/material';
import { expensesAPI } from '../../services/api';
import { BarChart, Bar, XAxis, YAxis, Tooltip as ReTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, CartesianGrid } from 'recharts';
import CustomTailwindSelect from '../../components/CustomTailwindSelect';

const canApproveExpense = (expense, authUser) => {
    if (!authUser) return false;
    if (expense.user?.id === authUser.id) return false; // creator never sees Approve

    // Only the person who put it on hold (the approver) can approve it to resume
    return expense.approver?.id === authUser.id;
};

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

const RejectedExpenses = () => {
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
    const [approveModal, setApproveModal] = useState({ open: false, expense: null, reason: '', loading: false });
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const [RejectExpenseCount, setRejectExpenseCount] = useState([]);
    const [userWiseData, setUserWiseData] = useState([]);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    // ── Responsive table breakpoints ────────────────────────────────────────────
    // Tier 1: 1000-1150px → Employee, Purpose, Period, Amount, Status (5 cols)
    const isWideTablet = useMediaQuery('(min-width:1000px) and (max-width:1150px)');
    // Tier 2: 700-999px  → Employee, Purpose, Amount, Status (4 cols)
    const isMedTablet = useMediaQuery('(min-width:700px) and (max-width:999px)');
    // Tier 3: 400-699px  → Employee, Purpose, Amount (3 cols)
    const isMobileView = useMediaQuery('(min-width:400px) and (max-width:699px)');
    // Tier 4: < 400px    → Employee, Amount (2 cols)
    const isUltraSmall = useMediaQuery('(max-width:399px)');
    const isReasonExpanded = useMediaQuery('(max-width:999px)');
    // Combined: any sub-1150px viewport activates expand rows
    const isTableExpanded = isWideTablet || isMedTablet || isMobileView || isUltraSmall;

    // ── Sort state ──
    const [sortBy, setSortBy] = useState('date');       // 'name' | 'date' | 'amount' | 'purpose'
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

    const sortedExpenses = React.useMemo(() => {
        const arr = [...filteredExpenses];
        arr.sort((a, b) => {
            let cmp = 0;
            if (sortBy === 'name') {
                const nameA = a.user ? `${a.user.firstName} ${a.user.lastName}` : '';
                const nameB = b.user ? `${b.user.firstName} ${b.user.lastName}` : '';
                cmp = nameA.localeCompare(nameB);
            } else if (sortBy === 'amount') {
                cmp = calculateTotalAmount(a) - calculateTotalAmount(b);
            } else if (sortBy === 'purpose') {
                cmp = String(a.purpose || '').localeCompare(String(b.purpose || ''));
            } else { // 'date' — sorts by rejection date, falling back to start date
                const dateA = new Date(a.rejectedOn || a.startDate || 0);
                const dateB = new Date(b.rejectedOn || b.startDate || 0);
                cmp = dateA - dateB;
            }
            return sortOrder === 'asc' ? cmp : -cmp;
        });
        return arr;
    }, [filteredExpenses, sortBy, sortOrder]);

    // New states for lifecycle chart
    const [allActiveExpenses, setAllActiveExpenses] = useState([]);
    const [deletedExpenses, setDeletedExpenses] = useState([]);

    const [deleteModal, setDeleteModal] = useState({ open: false, expense: null, loading: false });

    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const formatY = (v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`;

    const USER_COLORS = ['#0085db', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

    // Add this state at top
    const [selectedUserChart, setSelectedUserChart] = useState('all');

    const totalForYear = React.useMemo(() => {
        if (!Array.isArray(RejectExpenseCount)) return 0;
        return RejectExpenseCount
            .filter(batch => {
                const d = new Date(batch.created_at); // ✅ was batch.createdAt
                return !isNaN(d) && d.getFullYear() === selectedYear;
            })
            .length;
    }, [RejectExpenseCount, selectedYear]);


    const availableYears = React.useMemo(() => {
        if (!Array.isArray(RejectExpenseCount)) return [new Date().getFullYear()];
        const years = [...new Set(RejectExpenseCount.map(batch => {
            const d = new Date(batch.createdAt);
            return isNaN(d) ? null : d.getFullYear();
        }).filter(Boolean))].sort((a, b) => b - a);
        return years.length ? years : [new Date().getFullYear()];
    }, [RejectExpenseCount]);

    const getMonthWiseData = React.useMemo(() => {
        return MONTH_NAMES.map(month => {
            const monthBatches = RejectExpenseCount.filter(batch => {
                const d = new Date(batch.createdAt);
                return d.getFullYear() === selectedYear && MONTH_NAMES[d.getMonth()] === month;
            });
            return {
                month,
                count: monthBatches.length
            };
        });
    }, [RejectExpenseCount, selectedYear]);

    // ✅ User-wise month data for chart
    const getUserMonthWiseData = React.useMemo(() => {
        if (!Array.isArray(userWiseData)) return [];
        return MONTH_NAMES.map(month => {
            const entry = { month };
            userWiseData.forEach(user => {
                const monthBatches = (user.expenses || []).filter(batch => {
                    const d = new Date(batch.createdAt);
                    return d.getFullYear() === selectedYear && MONTH_NAMES[d.getMonth()] === month;
                });
                entry[user.fullName] = monthBatches.length;
            });
            return entry;
        });
    }, [userWiseData, selectedYear]);

    // Lifecycle breakdown of expenses that were once placed on hold (have approvalComments)
    const lifecycleData = React.useMemo(() => {
        const activeRejected = allActiveExpenses.filter(exp => exp.status === 'rejected');
        const deletedRejected = deletedExpenses.filter(exp => exp.rejectedReason);

        return {
            stillRejected: activeRejected.length,
            deleted: deletedRejected.length
        };
    }, [allActiveExpenses, deletedExpenses]);

    const lifecycleChartData = React.useMemo(() => {
        const { stillRejected, deleted } = lifecycleData;
        return [
            { name: 'Still Rejected', value: stillRejected, color: '#ef4444' },
            { name: 'Deleted / Recycled', value: deleted, color: '#64748B' }
        ].filter(d => d.value > 0);
    }, [lifecycleData]);

    const lifecycleTotal = React.useMemo(() => {
        const { stillRejected, deleted } = lifecycleData;
        return stillRejected + deleted;
    }, [lifecycleData]);

    const CustomTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        return (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-lg p-4 min-w-[160px]">
                <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest mb-2">{label}</p>
                {payload.map((p, i) => p.value > 0 && (
                    <div key={i} className="flex items-center justify-between gap-3 mb-1">
                        <div className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ background: p.color || '#0085db' }}></div>
                            <span className="text-[12px] font-semibold text-[#475569]">{p.name}</span>
                        </div>
                        <span className="text-[12px] font-black text-[#1E293B]">{p.value} {p.value === 1 ? 'Expense' : 'Expenses'}</span>
                    </div>
                ))}
            </div>
        );
    };

    const LifecycleTooltip = ({ active, payload }) => {
        if (!active || !payload?.length) return null;
        const { name, value, color } = payload[0].payload;
        const pct = lifecycleTotal ? ((value / lifecycleTotal) * 100).toFixed(1) : 0;
        return (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-lg p-3">
                <p className="text-[12px] font-black text-[#1E293B]">{name}</p>
                <p className="text-[13px] font-black mt-0.5" style={{ color }}>{value} {value === 1 ? 'Expense' : 'Expenses'}</p>
                <p className="text-[10px] font-bold text-[#94A3B8] mt-0.5">{pct}% of total</p>
            </div>
        );
    };

    const toggleRow = (id) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    useEffect(() => {
        fetchRejectBatches();
    }, []);

    const fetchRejectBatches = async () => {
        try {
            setLoading(true);
            const response = await expensesAPI.getRejectedExpenses(); // ✅ same endpoint, reused for chart data
            const batches = response.data.expenses || [];
            setRejectExpenseCount(batches);

            const userMap = {};
            batches.forEach(batch => {
                const creator = batch.creator || null;
                const uid = creator?.id || 'unknown';
                const firstName = creator?.firstName || 'Unknown';
                const lastName = creator?.lastName || '';
                const fullName = `${firstName} ${lastName}`.trim();

                if (!userMap[uid]) {
                    userMap[uid] = {
                        userId: uid,
                        firstName,
                        lastName,
                        fullName,
                        email: creator?.email || '',
                        department: creator?.department || '',
                        totalClaim: 0,
                        expenses: []
                    };
                }
                userMap[uid].totalClaim += Number(batch.totalClaim) || 0;
                userMap[uid].expenses.push(batch);
            });

            setUserWiseData(Object.values(userMap));
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to fetch rejected batches');
        } finally {
            setLoading(false);
        }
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
        fetchRejectExpenses();
    }, []);

    const fetchRejectExpenses = async () => {
        try {
            setLoading(true);
            const response = await expensesAPI.getRejectedExpenses(); // ✅ hits /rejected
            const expensesList = (response.data.expenses || []).map(exp => {
                let parsedDaily = exp.dailyExpenses;
                if (typeof parsedDaily === 'string') {
                    try { parsedDaily = JSON.parse(parsedDaily); } catch (e) { parsedDaily = []; }
                }
                return {
                    ...exp,
                    dailyExpenses: Array.isArray(parsedDaily) ? parsedDaily : [],
                    user: exp.creator,        // ✅ map creator -> user for existing table cells
                    purpose: exp.tripPurpose,
                    city: exp.cityLocation,
                    totalAmount: exp.totalClaim
                };
            });
            setAllActiveExpenses(expensesList);
            setExpenses(expensesList);
            setFilteredExpenses(expensesList);

            const uniqueUsers = Array.from(
                new Map(
                    expensesList
                        .filter((exp) => exp.creator)
                        .map((exp) => [exp.creator.id, exp.creator])
                ).values()
            );
            setUsers(uniqueUsers);

            const deletedResponse = await expensesAPI.getDeletedExpenses({ onlyExtracted: 'true' });
            setDeletedExpenses(deletedResponse.data.expenses || []);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to fetch rejected expenses');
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

    const handleDelete = (expense) => {
        setDeleteModal({ open: true, expense, loading: false });
    };

    const handleDeleteConfirm = async () => {
        const { expense } = deleteModal;
        if (!expense) return;
        setDeleteModal(prev => ({ ...prev, loading: true }));
        try {
            await expensesAPI.deleteExpense(expense.id);
            const updated = expenses.filter(exp => exp.id !== expense.id);
            setExpenses(updated);
            setFilteredExpenses(updated);
            setSnackbar({ open: true, message: 'Expense moved to recycle bin.', severity: 'success' });
            setDeleteModal({ open: false, expense: null, loading: false });
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to delete expense', severity: 'error' });
            setDeleteModal(prev => ({ ...prev, loading: false }));
        }
    };

    const handleApproveClick = (expense) => {
        setApproveModal({ open: true, expense, reason: '', loading: false });
    };

    const handleApproveSubmit = async () => {
        const { expense, reason } = approveModal;
        if (!reason.trim()) {
            setSnackbar({ open: true, message: 'Please enter a reason for approval.', severity: 'warning' });
            return;
        }
        setApproveModal(prev => ({ ...prev, loading: true }));
        try {
            await expensesAPI.approveFromHold(expense.id, { comments: reason.trim() });
            setSnackbar({ open: true, message: 'Expense approved and moved to the next stage!', severity: 'success' });
            setApproveModal({ open: false, expense: null, reason: '', loading: false });
            fetchRejectExpenses();
            fetchRejectBatches();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to approve expense', severity: 'error' });
            setApproveModal(prev => ({ ...prev, loading: false }));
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
        <>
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
                                <h1 className={`${isUltraCompact ? 'text-[22px]' : 'text-[32px]'} md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none`}>Rejected Expenses</h1>
                                <p className="text-[#64748B] text-base md:text-lg font-medium mt-2">
                                    Expense reports that are rejected.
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
                            title="Rejected"
                            value={filteredExpenses.length}
                            icon={FiAlertCircle}
                            cornerPatternColor="#ef4444"
                        />

                        <StatCard
                            title="Rejected Amnt"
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
                                                { key: 'name', label: 'Employee Name' },
                                                { key: 'date', label: 'Rejected Date' },
                                                { key: 'amount', label: 'Total Amount' },
                                                { key: 'purpose', label: 'Purpose' },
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
                                            {/* ── Employee ── always visible ───────────────────── */}
                                            <th className="px-4 py-4 text-[12px] font-bold text-white uppercase tracking-wider">Employee</th>

                                            {/* ── Purpose ── visible on desktop, wide tablet, med tablet, mobile (400-699); hidden < 400px */}
                                            {!isUltraSmall && (
                                                <th className="px-4 py-4 text-[12px] font-bold text-white uppercase tracking-wider">Purpose</th>
                                            )}

                                            {/* ── Period ── visible on desktop (>1150px) and wide tablet (1000-1150px) only */}
                                            {!isMedTablet && !isMobileView && !isUltraSmall && (
                                                <th className="px-4 py-4 text-[12px] font-bold text-white uppercase tracking-wider">Period</th>
                                            )}

                                            {/* ── Amount ── always visible ─────────────────────── */}
                                            <th className="px-4 py-4 text-[12px] font-bold text-white uppercase tracking-wider">Amount</th>

                                            {/* ── Status ── visible 700px+ (desktop full + wide + med tablet); hidden on mobile/ultra */}
                                            {!isMobileView && !isUltraSmall && (
                                                <th className="px-4 py-4 text-[12px] font-bold text-white uppercase tracking-wider">
                                                    {/* Desktop: "Hold Reason"; responsive: "Status" */}
                                                    {isTableExpanded ? 'Status' : 'Hold Reason'}
                                                </th>
                                            )}

                                            {/* ── Actions ── desktop only (>1150px) ────────────── */}
                                            {!isTableExpanded && (
                                                <th className="px-6 py-4 text-[12px] font-bold text-white uppercase tracking-wider text-right">Actions</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sortedExpenses.map((expense) => {
                                            const isExpanded = expandedRow === expense.id;
                                            // colSpan matches the number of visible header cells per tier
                                            const visibleCols = isUltraSmall ? 2
                                                : isMobileView ? 3
                                                    : isMedTablet ? 4
                                                        : isWideTablet ? 5
                                                            : 6; // desktop (unused since expand never fires)
                                            return (
                                                <React.Fragment key={expense.id}>
                                                    <tr
                                                        className={`group hover:bg-page/40 transition-colors border-b border-eef0f8 ${isTableExpanded ? 'cursor-pointer' : 'cursor-default'} ${isExpanded ? 'bg-page/20' : 'last:border-0'}`}
                                                        onClick={() => { if (isTableExpanded) toggleRow(expense.id); }}
                                                    >
                                                        {/* ── Employee cell ── always ───────────────────── */}
                                                        <td className="px-4 py-5">
                                                            <div className="flex items-center gap-3">
                                                                <img
                                                                    src={`https://ui-avatars.com/api/?name=${expense.user?.firstName}+${expense.user?.lastName}&background=3d5af1&color=fff`}
                                                                    className="w-9 h-9 rounded-full border-2 border-white shadow-sm shrink-0 object-cover"
                                                                    alt="avatar"
                                                                />
                                                                <div className="min-w-0">
                                                                    <p className="text-[12px] font-bold text-card-text group-hover:text-brand transition-colors truncate">
                                                                        {expense.user ? `${expense.user.firstName} ${expense.user.lastName}` : 'N/A'}
                                                                    </p>
                                                                    <span className="text-[#64748B] text-[10px] font-black uppercase tracking-tight truncate block">
                                                                        {expense.user?.department || 'N/A'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </td>

                                                        {/* ── Purpose cell ── hidden only on ultra small (<400px) ── */}
                                                        {!isUltraSmall && (
                                                            <td className="px-4 py-5">
                                                                <p className="text-[12px] font-black text-card-text group-hover:text-[#0085db] transition-colors uppercase leading-none mb-1 truncate max-w-[140px]">{expense.purpose}</p>
                                                                <span className="text-[#64748B] text-[10px] font-black uppercase tracking-wider italic">{expense.city}</span>
                                                            </td>
                                                        )}

                                                        {/* ── Period cell ── desktop + wide tablet (1000-1150px) only ── */}
                                                        {!isMedTablet && !isMobileView && !isUltraSmall && (
                                                            <td className="px-4 py-5">
                                                                <div className="flex items-center gap-2 text-[#475569] mb-1">
                                                                    <FiCalendar className="text-[#0085db]" size={13} />
                                                                    <span className="text-[11px] font-black uppercase tracking-tighter">
                                                                        {format(new Date(expense.startDate), 'dd MMM')} - {format(new Date(expense.endDate), 'dd MMM')}
                                                                    </span>
                                                                </div>
                                                                <span className="text-[#64748B] text-[10px] font-black uppercase tracking-widest bg-[#F8FAFC] px-2 py-0.5 rounded-md border border-[#E2E8F0]">
                                                                    {expense.duration} Days
                                                                </span>
                                                            </td>
                                                        )}

                                                        {/* ── Amount cell ── always visible ──────────────── */}
                                                        {/* Chevron lives here when status column is hidden (mobile/ultra) */}
                                                        <td className="px-4 py-5">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="text-[12px] font-extrabold text-[#f57c00] bg-[#fff3e0] px-2 py-1 rounded-lg ring-1 ring-[#ffcc80] whitespace-nowrap">
                                                                    ₹{calculateTotalAmount(expense).toLocaleString()}
                                                                </span>
                                                                {/* Chevron here only when Status col is hidden (isMobileView or isUltraSmall) */}
                                                                {isTableExpanded && (isMobileView || isUltraSmall) && (
                                                                    <div className="text-[#94A3B8] shrink-0">
                                                                        {isExpanded ? <FiChevronUp size={15} /> : <FiChevronDown size={15} />}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </td>

                                                        {/* ── Status / Hold Reason cell ── 700px+ ──────────── */}
                                                        {/* Desktop (>1150px): full Hold Reason with text + approver details */}
                                                        {/* Wide/Med tablet (700-1150px): compact "On Hold" badge + chevron */}
                                                        {!isMobileView && !isUltraSmall && (
                                                            <td className="px-4 py-5">
                                                                {!isTableExpanded ? (
                                                                    // Desktop: full Hold Reason
                                                                    <div className="min-w-0">
                                                                        <div className="flex items-center gap-2 mb-1">
                                                                            <span className="px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider border border-red-200 text-red-600 bg-red-50">
                                                                                Rejected
                                                                            </span>
                                                                        </div>
                                                                        <p className="text-[11px] font-bold text-muted truncate max-w-[200px]" title={expense.rejectedReason}>
                                                                            {expense.rejectedReason || 'No reason'}
                                                                        </p>
                                                                        {(expense.rejector || expense.rejectedOn) && (
                                                                            <div className="flex flex-col gap-0.5 mt-1 text-[10px] text-[#64748B] font-bold">
                                                                                {expense.rejector && (
                                                                                    <span>By: <span className="font-extrabold text-[#334155]">{expense.rejector.firstName} {expense.rejector.lastName}</span></span>
                                                                                )}
                                                                                {expense.rejectedOn && (() => {
                                                                                    try {
                                                                                        return <span>On: <span className="font-extrabold text-[#334155]">{format(new Date(expense.rejectedOn), 'dd MMM yyyy, hh:mm a')}</span></span>;
                                                                                    } catch (e) { return null; }
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    // Wide/Med Tablet: compact badge + chevron
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider border border-[#ffcc80] text-[#f57c00] bg-[#fff3e0] whitespace-nowrap">
                                                                            Rejected
                                                                        </span>
                                                                        <div className="text-[#94A3B8] shrink-0">
                                                                            {isExpanded ? <FiChevronUp size={15} /> : <FiChevronDown size={15} />}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </td>
                                                        )}

                                                        {/* ── Actions cell ── desktop only (>1150px) ─────── */}
                                                        {!isTableExpanded && (
                                                            <td className="px-6 py-5 text-right">
                                                                <div className="flex justify-end gap-3">
                                                                    <button
                                                                        onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${expense.id}`); }}
                                                                        className="p-2.5 bg-white border border-slate-200 text-slate-400 hover:text-[#0085db] hover:border-[#0085db] rounded-xl transition-all shadow-sm"
                                                                        title="View Report"
                                                                    >
                                                                        <FiEye size={18} />
                                                                    </button>
                                                                    <button
                                                                        onClick={(e) => { e.stopPropagation(); handleDelete(expense); }}
                                                                        className="p-2.5 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-xl transition-all shadow-sm"
                                                                        title="Delete Report"
                                                                    >
                                                                        <FiTrash2 size={18} />
                                                                    </button>
                                                                    {canApproveExpense(expense, authUser) && (
                                                                        <button
                                                                            onClick={(e) => { e.stopPropagation(); handleApproveClick(expense); }}
                                                                            className="p-2.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white rounded-xl transition-all shadow-sm"
                                                                            title="Approve & Move Forward"
                                                                        >
                                                                            <FiCheckCircle size={18} />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        )}
                                                    </tr>

                                                    {/* ── Expanded panel ── fires for any responsive tier ── */}
                                                    {isTableExpanded && isExpanded && (
                                                        <tr className="bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                            <td colSpan={visibleCols} className="px-4 py-4">
                                                                <div className="flex flex-col gap-3">

                                                                    {/* Purpose — only in expand for ultra small (<400px) */}
                                                                    {isUltraSmall && (
                                                                        <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Purpose</span>
                                                                            <div className="text-right">
                                                                                <p className="text-[12px] font-extrabold text-[#1E293B] uppercase">{expense.purpose}</p>
                                                                                <span className="text-[10px] font-black text-[#64748B] uppercase italic">{expense.city}</span>
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {/* Period — in expand for med tablet (700-999), mobile (400-699), ultra small (<400) */}
                                                                    {(isMedTablet || isMobileView || isUltraSmall) && (
                                                                        <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Period</span>
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{expense.duration}D</span>
                                                                                <span className="text-[12px] font-black text-[#1E293B] uppercase tracking-tighter">
                                                                                    {format(new Date(expense.startDate), 'dd MMM')} – {format(new Date(expense.endDate), 'dd MMM')}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {/* Hold Reason full text — all responsive tiers */}
                                                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                        <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider block mb-1.5">Rejection Reason</span>
                                                                        <p className="text-[12px] font-bold text-red-600">
                                                                            {expense.rejectedReason || 'No reason provided'}
                                                                        </p>
                                                                        {(expense.rejector || expense.rejectedOn) && (
                                                                            <div className="flex flex-col gap-0.5 mt-2 text-[10px] text-[#64748B] font-bold">
                                                                                {expense.rejector && (
                                                                                    <span>By: <span className="font-extrabold text-[#334155]">{expense.rejector.firstName} {expense.rejector.lastName}</span></span>
                                                                                )}
                                                                                {expense.rejectedOn && (() => {
                                                                                    try {
                                                                                        return <span>On: <span className="font-extrabold text-[#334155]">{format(new Date(expense.rejectedOn), 'dd MMM yyyy, hh:mm a')}</span></span>;
                                                                                    } catch (e) { return null; }
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    {/* Status badge — only in expand when status col is hidden (mobile/ultra) */}
                                                                    {(isMobileView || isUltraSmall) && (
                                                                        <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Status</span>
                                                                            <span className="px-2.5 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider border border-[#ffcc80] text-[#f57c00] bg-[#fff3e0]">
                                                                                Rejected
                                                                            </span>
                                                                        </div>
                                                                    )}

                                                                    {/* Actions — always in expand for all responsive tiers */}
                                                                    <div className="flex gap-2 mt-1">
                                                                        <button
                                                                            onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${expense.id}`); }}
                                                                            className="flex-1 py-3 bg-white border border-slate-200 text-[#64748B] rounded-xl flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors font-bold text-[11px] uppercase tracking-wider"
                                                                        >
                                                                            <FiEye size={15} /> View
                                                                        </button>
                                                                        <button
                                                                            onClick={(e) => { e.stopPropagation(); handleDelete(expense); }}
                                                                            className="py-3 px-4 bg-red-50 text-red-600 rounded-xl flex items-center justify-center hover:bg-red-100 transition-colors"
                                                                        >
                                                                            <FiTrash2 size={15} />
                                                                        </button>
                                                                        {canApproveExpense(expense, authUser) && (
                                                                            <button
                                                                                onClick={(e) => { e.stopPropagation(); handleApproveClick(expense); }}
                                                                                className="flex-1 py-3 bg-emerald-600 text-white rounded-xl flex items-center justify-center gap-2 hover:bg-emerald-700 transition-colors font-bold text-[11px] uppercase tracking-wider shadow-sm"
                                                                            >
                                                                                <FiCheckCircle size={15} /> Approve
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
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Month-wise Trend */}
                            <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-4">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Rejected Expenses</p>
                                        <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-0.5">
                                            {totalForYear.toLocaleString()} {totalForYear === 1 ? 'Expense' : 'Expenses'}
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

                                {/* User filter tabs */}
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        onClick={() => setSelectedUserChart('all')}
                                        className={`px-3 py-1 rounded-full text-[11px] font-black transition-all ${selectedUserChart === 'all' ? 'bg-[#0085db] text-white' : 'bg-[#F1F5F9] text-[#64748B]'}`}
                                    >
                                        All Users
                                    </button>
                                    {userWiseData.map((user, i) => (
                                        <button
                                            key={user.userId}
                                            onClick={() => setSelectedUserChart(user.fullName)}
                                            className="px-3 py-1 rounded-full text-[11px] font-black transition-all"
                                            style={{
                                                background: selectedUserChart === user.fullName ? USER_COLORS[i % USER_COLORS.length] : '#F1F5F9',
                                                color: selectedUserChart === user.fullName ? 'white' : '#64748B'
                                            }}
                                        >
                                            {user.firstName} {user.lastName}  {/* ✅ */}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex-1" style={{ minHeight: 240 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        {selectedUserChart === 'all' ? (
                                            <BarChart data={getUserMonthWiseData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }} barSize={18}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                                                <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                                <YAxis allowDecimals={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                                <ReTooltip content={<CustomTooltip />} cursor={{ fill: '#F8FAFC' }} />
                                                {userWiseData.map((user, i) => (
                                                    <Bar
                                                        key={user.userId}
                                                        dataKey={user.fullName}   // ✅ MUST match dataKey
                                                        stackId="a"
                                                        fill={USER_COLORS[i % USER_COLORS.length]}
                                                        radius={i === userWiseData.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                                                    />
                                                ))}
                                            </BarChart>
                                        ) : (
                                            <BarChart data={getUserMonthWiseData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }} barSize={18}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                                                <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                                <YAxis allowDecimals={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                                <ReTooltip content={<CustomTooltip />} cursor={{ fill: '#F8FAFC' }} />
                                                <Bar
                                                    dataKey={selectedUserChart}   // ✅ fullName stored in selectedUserChart
                                                    fill={USER_COLORS[userWiseData.findIndex(u => u.fullName === selectedUserChart) % USER_COLORS.length]}
                                                    radius={[6, 6, 0, 0]}
                                                />
                                            </BarChart>
                                        )}
                                    </ResponsiveContainer>
                                </div>

                                {/* User wise legend with totals */}
                                <div className="flex flex-wrap gap-3 pt-2 border-t border-[#F1F5F9]">
                                    {userWiseData.map((user, i) => (
                                        <div key={user.userId} className="flex items-center gap-1.5">
                                            <div className="w-2.5 h-2.5 rounded-full" style={{ background: USER_COLORS[i % USER_COLORS.length] }}></div>
                                            <span className="text-[11px] font-bold text-[#64748B]">
                                                {user.firstName} {user.lastName}  {/* ✅ */}
                                            </span>
                                            <span className="text-[11px] font-black text-[#1E293B]">
                                                ₹{(user.totalClaim || 0).toLocaleString()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* On Hold Lifecycle Breakdown */}
                            <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-4">
                                <div>
                                    <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Rejected Lifecycle</p>
                                    <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-0.5">Breakdown</h3>
                                </div>

                                {lifecycleTotal > 0 ? (
                                    <>
                                        <div className="flex-1 flex items-center justify-center" style={{ minHeight: 240, position: 'relative' }}>
                                            <div className="w-full h-[200px]" style={{ position: 'relative', height: 200, width: '100%' }}>
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <PieChart>
                                                        <Pie
                                                            data={lifecycleChartData}
                                                            cx="50%" cy="50%"
                                                            innerRadius={65} outerRadius={90}
                                                            paddingAngle={4}
                                                            dataKey="value"
                                                            labelLine={false}
                                                        >
                                                            {lifecycleChartData.map((entry) => (
                                                                <Cell key={entry.name} fill={entry.color} />
                                                            ))}
                                                        </Pie>
                                                        <ReTooltip content={<LifecycleTooltip />} />
                                                    </PieChart>
                                                </ResponsiveContainer>
                                                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                                                    <p className="text-[28px] font-black text-[#1E293B] leading-none">{lifecycleTotal}</p>
                                                    <p className="text-[9px] font-black text-[#94A3B8] uppercase tracking-widest mt-1">Total</p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Lifecycle Legend with progress bars */}
                                        <div className="flex flex-col gap-3 pt-2 border-t border-[#F1F5F9]">
                                            {lifecycleChartData.map(({ name, value, color }) => {
                                                const pct = lifecycleTotal ? Math.round((value / lifecycleTotal) * 100) : 0;
                                                return (
                                                    <div key={name}>
                                                        <div className="flex items-center justify-between mb-1">
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }}></div>
                                                                <span className="text-[11px] font-bold text-[#475569]">{name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-[11px] font-black" style={{ color }}>{value}</span>
                                                                <span className="text-[10px] font-bold text-[#94A3B8] w-8 text-right">{pct}%</span>
                                                            </div>
                                                        </div>
                                                        <div className="h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                                                            <div className="h-full rounded-full transition-all duration-500"
                                                                style={{ width: `${pct}%`, background: color }} />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </>
                                ) : (
                                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                                        <p className="text-[14px] font-bold text-[#64748B]">No lifecycle data found</p>
                                        <p className="text-[12px] text-[#94A3B8] mt-1">Rejected expenses will be shown here.</p>
                                    </div>
                                )}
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

                {/* ── Approve From Hold Modal ── */}
                {approveModal.open && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-md p-8 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200">
                            {/* Header */}
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center">
                                    <FiCheckCircle className="text-emerald-600" size={22} />
                                </div>
                                <div>
                                    <h2 className="text-[18px] font-black text-[#1E293B] leading-tight">Approve Expense</h2>
                                    <p className="text-[12px] text-[#94A3B8] font-semibold">Provide a reason to move this expense forward</p>
                                </div>
                            </div>

                            {/* Expense info */}
                            {approveModal.expense && (
                                <div className="bg-[#F8FAFC] rounded-2xl p-4 border border-[#E2E8F0]">
                                    <p className="text-[12px] font-black text-[#1E293B] uppercase tracking-tight">{approveModal.expense.purpose || approveModal.expense.tripPurpose}</p>
                                    <p className="text-[11px] text-[#64748B] font-bold mt-0.5">
                                        {approveModal.expense.user?.firstName} {approveModal.expense.user?.lastName} &bull; {approveModal.expense.user?.department}
                                    </p>
                                    <span className="inline-block mt-2 px-2.5 py-1 rounded-lg bg-[#fff3e0] border border-[#ffcc80] text-[#f57c00] text-[10px] font-bold uppercase tracking-wider">
                                        ₹{(approveModal.expense.totalAmount || 0).toLocaleString()} &mdash; On Hold
                                    </span>
                                </div>
                            )}

                            {/* Reason textarea */}
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[12px] font-black text-[#475569] uppercase tracking-wider">
                                    Reason for Approval <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    rows={4}
                                    placeholder="Explain why you are approving this expense from hold and moving it forward..."
                                    value={approveModal.reason}
                                    onChange={(e) => setApproveModal(prev => ({ ...prev, reason: e.target.value }))}
                                    className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-[14px] font-medium text-[#1E293B] placeholder:text-[#94A3B8] focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 focus:bg-white transition-all outline-none resize-none"
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setApproveModal({ open: false, expense: null, reason: '', loading: false })}
                                    disabled={approveModal.loading}
                                    className="flex-1 py-3 bg-[#F1F5F9] text-[#64748B] rounded-2xl font-bold text-[13px] hover:bg-[#E2E8F0] transition-colors disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleApproveSubmit}
                                    disabled={approveModal.loading || !approveModal.reason.trim()}
                                    className="flex-1 py-3 bg-emerald-600 text-white rounded-2xl font-bold text-[13px] hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {approveModal.loading ? (
                                        <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Approving...</>
                                    ) : (
                                        <><FiCheckCircle size={16} /> Approve & Move Forward</>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Delete Confirmation Modal ── */}
                {deleteModal.open && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-md p-8 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200">
                            {/* Header */}
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center">
                                    <FiTrash2 className="text-red-600" size={22} />
                                </div>
                                <div>
                                    <h2 className="text-[18px] font-black text-[#1E293B] leading-tight">Delete Expense</h2>
                                    <p className="text-[12px] text-[#94A3B8] font-semibold">This will move the report to the recycle bin</p>
                                </div>
                            </div>

                            {/* Expense info */}
                            {deleteModal.expense && (
                                <div className="bg-[#F8FAFC] rounded-2xl p-4 border border-[#E2E8F0]">
                                    <p className="text-[12px] font-black text-[#1E293B] uppercase tracking-tight">
                                        {deleteModal.expense.purpose || deleteModal.expense.tripPurpose}
                                    </p>
                                    <p className="text-[11px] text-[#64748B] font-bold mt-0.5">
                                        {deleteModal.expense.user?.firstName} {deleteModal.expense.user?.lastName} &bull; {deleteModal.expense.user?.department}
                                    </p>
                                    <span className="inline-block mt-2 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[10px] font-bold uppercase tracking-wider">
                                        ₹{calculateTotalAmount(deleteModal.expense).toLocaleString()} &mdash; Rejected
                                    </span>
                                </div>
                            )}

                            <p className="text-[13px] text-[#64748B] font-semibold">
                                Are you sure you want to delete this expense? You can restore it later from the recycle bin.
                            </p>

                            {/* Actions */}
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setDeleteModal({ open: false, expense: null, loading: false })}
                                    disabled={deleteModal.loading}
                                    className="flex-1 py-3 bg-[#F1F5F9] text-[#64748B] rounded-2xl font-bold text-[13px] hover:bg-[#E2E8F0] transition-colors disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleDeleteConfirm}
                                    disabled={deleteModal.loading}
                                    className="flex-1 py-3 bg-red-600 text-white rounded-2xl font-bold text-[13px] hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {deleteModal.loading ? (
                                        <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Deleting...</>
                                    ) : (
                                        <><FiTrash2 size={16} /> Delete</>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

        </>

    );
};

export default RejectedExpenses;
