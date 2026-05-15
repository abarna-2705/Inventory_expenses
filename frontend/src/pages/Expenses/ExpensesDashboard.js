import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import api, {
    expensesDashboardAPI,
    expensesAPI,
    pettyCashAPI
} from '../../services/api';
import {
    FiFileText, FiTrendingDown, FiDollarSign, FiActivity, FiUser,
    FiClock, FiCheckCircle, FiMoreHorizontal, FiArrowRight,
    FiBuilding, FiInbox, FiBriefcase, FiCreditCard, FiArrowLeft, FiPieChart, FiBarChart2, FiLayers, FiTruck, FiCoffee, FiHome, FiTool, FiSmile, FiGift, FiMonitor, FiPhoneCall, FiSmartphone, FiTerminal, FiDatabase, FiCloud, FiServer, FiCpu, FiHardDrive, FiSettings, FiGlobe, FiTarget, FiZap, FiShoppingBag, FiStar, FiAlertTriangle, FiPlus, FiChevronDown, FiCalendar, FiFilter, FiDownload, FiCheck, FiX, FiRefreshCw, FiPauseCircle
} from 'react-icons/fi';
import {
    Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
    PieChart, Pie, Cell, ComposedChart, Line, BarChart, AreaChart, Area, Legend
} from 'recharts';
import { Box, Skeleton, Avatar } from '@mui/material';
import WelcomeHeroCard from '../../components/Dashboard/WelcomeHeroCard';
import { userAPI } from '../../services/api';

// Category config for the dashboard
const CATEGORIES = [
    { key: 'Transportation', label: 'Transportation', color: '#6979f8', icon: FiTruck },
    { key: 'Food', label: 'Food', color: '#f59e0b', icon: FiCoffee },
    { key: 'Local Travel', label: 'Local Travel', color: '#16a34a', icon: FiSettings },
    { key: 'Lodging', label: 'Lodging', color: '#0085db', icon: FiHome },
    { key: 'Other', label: 'Other', color: '#9ca3af', icon: FiMoreHorizontal },
];

// Palette for pending user breakdown
const USER_PALETTE = [
    '#6979f8', '#f59e0b', '#16a34a', '#0085db', '#ef4444',
    '#8b5cf6', '#14b8a6', '#f97316', '#e879f9', '#22d3ee',
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const PERIOD_MONTH_MAP = {
    '1month': 1,
    '3months': 3,
    '6months': 6,
    '1year': 12,
};

const StatCard = ({ title, value, subtitle, icon: Icon, cornerPatternColor = '#ffae1f', onClick, className = "" }) => {
    return (
        <div
            onClick={onClick}
            className={`relative overflow-hidden bg-[#0085db] text-white rounded-[24px] p-4 md:p-8 min-h-[120px] md:min-h-[160px] flex items-center group hover:shadow-xl transition-all duration-300 shadow-card cursor-pointer ${className}`}
        >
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
                <div className="w-4 h-4 md:w-12 md:h-12 rounded-[10px] md:rounded-[18px] flex items-center justify-center border-[1.5px] md:border-2 border-white/80 bg-transparent text-white mr-3 md:mr-6 lg:mr-3 shrink-0 transition-transform group-hover:scale-110 duration-500">
                    <Icon className="w-2 h-2 md:w-6 md:h-6" />
                </div>
                <div className="min-w-0 flex-1">
                    <h4 className="text-[28px] md:text-[32px] font-black text-white leading-none tabular-nums mb-1 md:mb-1.5 truncate">{value}</h4>
                    <p className="text-white text-[11px] md:text-[15px] font-bold uppercase tracking-widest opacity-90 truncate">{title}</p>
                    {subtitle && <p className="hidden md:block text-white text-[10px] font-medium uppercase tracking-[0.1em] opacity-60 truncate">{subtitle}</p>}
                </div>
            </div>
        </div>
    );
};

// --- HELPERS ---
const formatCurrency = (val) =>
    new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(val || 0);

const formatCurrencyCompact = (value) => {
    const num = Number(value) || 0;
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(2)}L`;
    if (num >= 1000) return `₹${(num / 1000).toFixed(1)}k`;
    return `₹${num.toFixed(0)}`;
};

const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-white p-3 shadow-card rounded-xl border-none font-sans">
                <p className="text-muted text-[10px] font-bold uppercase tracking-wider mb-2">{label}</p>
                {payload.map((entry, index) => (
                    <div key={index} className="flex items-center justify-between gap-4 mb-1 last:mb-0">
                        <span className="text-[12px] font-medium text-card-text">{entry.name}:</span>
                        <span className="text-[12px] font-bold" style={{ color: entry.color || entry.fill }}>
                            {entry.name.toLowerCase().includes('amount') ? formatCurrencyCompact(entry.value) : entry.value}
                        </span>
                    </div>
                ))}
            </div>
        );
    }
    return null;
};

const SectionHeader = ({ title, subtitle, rightElement }) => (
    <div className="flex justify-between items-center mb-5">
        <div>
            <h3 className="text-[15px] font-bold text-card-text">{title}</h3>
            {subtitle && <p className="text-[12px] text-muted font-medium">{subtitle}</p>}
        </div>
        {rightElement}
    </div>
);

const getExpenseOwner = (expense) => expense?.user || expense?.creator || null;

const getExpenseOwnerName = (expense) => {
    const owner = getExpenseOwner(expense);
    if (!owner) return 'Unknown User';
    const fullName = `${owner.firstName || ''} ${owner.lastName || ''}`.trim();
    return fullName || owner.username || owner.email || 'Unknown User';
};

const getExpenseOwnerId = (expense) => String(
    getExpenseOwner(expense)?.id || expense?.createdBy || expense?.userId || expense?.id || Math.random()
);

const getExpenseAmount = (expense) => Number(
    expense?.totalAmount || expense?.totalClaim || expense?.total_amount || 0
);

const getExpenseTitle = (expense) => (
    expense?.tripPurpose || expense?.title || expense?.merchant || 'Expense'
);

const formatShortDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '--';
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};
const getRangeStartDate = (monthsBack, now = new Date()) => (
    new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1)
);

const getPeriodMonthSlots = (monthsBack, now = new Date()) => (
    Array.from({ length: monthsBack }, (_, index) => {
        const date = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1) + index, 1);
        return {
            month: MONTH_NAMES[date.getMonth()],
            year: date.getFullYear(),
            monthNumber: date.getMonth() + 1,
        };
    })
);

const isExpenseInRange = (value, startDate, endDate = new Date()) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return false;
    return date >= startDate && date <= endDate;
};

const getExpenseCategoryKey = (expense) => {
    const rawCategory = (
        expense?.category
        || expense?.expenseCategory
        || expense?.expenseType
        || expense?.claimType
        || expense?.type
        || ''
    ).toString().trim().toLowerCase();

    if (!rawCategory) return 'Other';
    if (rawCategory.includes('transport')) return 'Transportation';
    if (rawCategory.includes('food')) return 'Food';
    if (rawCategory.includes('local') || rawCategory.includes('travel')) return 'Local Travel';
    if (rawCategory.includes('lodg') || rawCategory.includes('hotel') || rawCategory.includes('stay')) return 'Lodging';
    return 'Other';
};

const buildMonthlyExpenseSummary = (expenses, getDateValue, monthSlots) => {
    const months = monthSlots.map((slot) => ({
        ...slot,
        amount: 0,
        count: 0,
    }));

    expenses.forEach((expense) => {
        const rawDate = getDateValue(expense);
        const date = new Date(rawDate);
        if (Number.isNaN(date.getTime())) return;

        const slot = months.find((item) => item.year === date.getFullYear() && item.monthNumber === date.getMonth() + 1);
        if (!slot) return;

        slot.amount += getExpenseAmount(expense);
        slot.count += 1;
    });

    return months;
};

const buildUserExpenseSummary = (expenses) => {
    const grouped = {};

    expenses.forEach((expense) => {
        const userId = getExpenseOwnerId(expense);
        if (!grouped[userId]) {
            const name = getExpenseOwnerName(expense);
            grouped[userId] = {
                id: userId,
                name,
                shortName: name.split(' ')[0] || name,
                amount: 0,
                count: 0,
            };
        }

        grouped[userId].amount += getExpenseAmount(expense);
        grouped[userId].count += 1;
    });

    return Object.values(grouped)
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 8)
        .map((item, index) => ({
            ...item,
            color: USER_PALETTE[index % USER_PALETTE.length],
        }));
};

const ExpensesDashboard = () => {
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);

    // --- STATE ---
    const [period, setPeriod] = useState('6months');
    const [loading, setLoading] = useState(true);
    const [analytics, setAnalytics] = useState(null);
    const [stageCounts, setStageCounts] = useState(null);
    const [deptSpending, setDeptSpending] = useState([]);
    const [topSpenders, setTopSpenders] = useState([]);
    const [activities, setActivities] = useState([]);
    const [pettyCash, setPettyCash] = useState(null);
    const [recentExpenses, setRecentExpenses] = useState([]);
    const [pendingAction, setPendingAction] = useState([]);
    const [scopedExpenses, setScopedExpenses] = useState([]);
    const [deletedExpenses, setDeletedExpenses] = useState([]);
    const [errors, setErrors] = useState({});
    const [selectedAnalyticsUser, setSelectedAnalyticsUser] = useState(user?.id);
    const [analyticsUsers, setAnalyticsUsers] = useState([]);
    const [userAllRequests, setUserAllRequests] = useState([]);
    const [userReqLoading, setUserReqLoading] = useState(false);
    const [chartToggle, setChartToggle] = useState('staff');
    const [staffAnalyticsLoading, setStaffAnalyticsLoading] = useState(true);
    const [staffAnalytics, setStaffAnalytics] = useState(null);
    const isCEO = user?.role === 'CEO' || user?.role === 'ADMIN';
    const isFinance = user?.department === 'Accounts';
    const isManager = user?.role === 'MANAGER';
    const isStaff = user?.role === 'STAFF' && !isFinance;
    // Fetch users for the dropdown
    useEffect(() => {
        if (!isCEO && !isFinance && !isManager) return;

        const fetchUsers = async () => {
            try {
                // userAPI.getUsers usually returns { success, data: { users, pagination } }
                const res = await userAPI.getUsers({ status: 'active', limit: 1000 });
                if (res.data.success) {
                    setAnalyticsUsers(res.data.data.users || []);
                }
            } catch (err) {
                console.error('Error fetching analytics users:', err);
            }
        };
        fetchUsers();
    }, [isCEO, isFinance, isManager]);

    // Fetch approved requests when user is selected
    useEffect(() => {
        if (!selectedAnalyticsUser) {
            setUserAllRequests([]);
            return;
        }

        const fetchUserRequests = async () => {
            setUserReqLoading(true);
            try {
                const [travelRes, advanceRes, accomRes] = await Promise.all([
                    api.get('/travelReq/all'),
                    api.get('/advanceReq/all'),
                    api.get('/accommodationReq/all')
                ]);

                const travelArr = (travelRes.data.data || []).filter(r =>
                    String(r.userId) === String(selectedAnalyticsUser)
                ).map(r => ({ ...r, type: 'Travel Request', amount: r.totalAmount }));

                const advanceArr = (advanceRes.data.data || []).filter(r =>
                    String(r.userId) === String(selectedAnalyticsUser)
                ).map(r => ({ ...r, type: 'Advance Request', amount: r.totalAmount }));

                const accomArr = (accomRes.data.data || []).filter(r =>
                    String(r.userId) === String(selectedAnalyticsUser)
                ).map(r => ({ ...r, type: 'Accommodation Request', amount: r.totalAmount }));

                setUserAllRequests([...travelArr, ...advanceArr, ...accomArr].sort((a, b) => new Date(b.createdAt || b.created_at) - new Date(a.createdAt || a.created_at)));
            } catch (err) {
                console.error('Error fetching user requests:', err);
            } finally {
                setUserReqLoading(false);
            }
        };
        fetchUserRequests();
    }, [selectedAnalyticsUser]);

    // Derived data for the UI
    const userApprovedRequests = useMemo(() => 
        userAllRequests.filter(r => r.status === 'approved' || (r.type === 'Accommodation Request' && r.status === 'confirmed'))
    , [userAllRequests]);

    const requestProgress = useMemo(() => {
        const categories = [
            { label: 'Travel Requests', type: 'Travel Request', color: '#6979f8' },
            { label: 'Advance Requests', type: 'Advance Request', color: '#f59e0b' },
            { label: 'Accommodation Requests', type: 'Accommodation Request', color: '#14b8a6' },
        ];

        return categories.map(cat => {
            const items = userAllRequests.filter(r => r.type === cat.type);
            const total = items.length;
            const approved = items.filter(r => r.status === 'approved' || (r.type === 'Accommodation Request' && r.status === 'confirmed')).length;
            const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
            return { ...cat, total, approved, pct };
        });
    }, [userAllRequests]);

    // Roles


    // --- FETCHERS ---
    const fetchData = useCallback(async (key, apiCall, setter) => {
        try {
            setErrors(prev => ({ ...prev, [key]: null }));
            const res = await apiCall();
            if (res.data.success) {
                setter(res.data);
            }
        } catch (err) {
            console.error(`Error fetching ${key}:`, err);
            setErrors(prev => ({ ...prev, [key]: 'Failed to load' }));
        }
    }, []);

    // --- SECTION 3 DATA PROCESSING ---

    // Fetch staff analytics when toggle switches to 'staff'
    useEffect(() => {
        if (chartToggle !== 'staff') return;
        if (staffAnalytics) return;
        if (!isCEO && !isManager && !isFinance) return;
        setStaffAnalyticsLoading(true);
        const params = isCEO ? { adminMode: 'true' } : { managerMode: 'true' };
        expensesDashboardAPI.getAnalytics(params)
            .then(res => { if (res.data.success) setStaffAnalytics(res.data.analytics); })
            .catch(e => console.error('Staff analytics error', e))
            .finally(() => setStaffAnalyticsLoading(false));
    }, [chartToggle, staffAnalytics, isCEO, isManager, isFinance]);

    // Reset staffAnalytics when fetchAll reruns so it refetches
    const fetchAll = useCallback(async () => {
        setLoading(true);
        setStaffAnalytics(null);
        const deletedParams = {
            page: 1,
            limit: 500,
            onlyExtracted: 'true',
            ...(user?.role === 'ADMIN' ? { adminMode: 'true' } : {}),
            ...(isManager ? { managerMode: 'true' } : {}),
        };
        const promises = [
            fetchData('analytics', () => expensesDashboardAPI.getAnalytics(), (d) => setAnalytics(d.analytics)),
            fetchData('activities', () => expensesDashboardAPI.getRecentActivities({ limit: 10 }), (d) => setActivities(d.activities)),
            fetchData('recentExpenses', () => expensesAPI.getExpenses({ page: 1, limit: 10 }), (d) => setRecentExpenses(d.expenses || d.data?.expenses || [])),
            fetchData('scopedExpenses', () => expensesAPI.getExpenses({ page: 1, limit: 500, onlyExtracted: 'true' }), (d) => setScopedExpenses(d.expenses || d.data?.expenses || [])),
            fetchData('deletedExpenses', () => expensesAPI.getDeletedExpenses(deletedParams), (d) => setDeletedExpenses(d.expenses || d.data?.expenses || [])),
            fetchData('adminPending', () => expensesAPI.getPendingExpenses({ page: 1, limit: 50 }), (d) => setPendingAction(d.expenses || []))
        ];
        if (isCEO || isFinance) {
            promises.push(fetchData('stageCounts', () => expensesDashboardAPI.getStageCounts(), setStageCounts));
        }
        if (isCEO) {
            promises.push(fetchData('deptSpending', () => expensesDashboardAPI.getByDepartment(), (d) => setDeptSpending(d.data)));
            promises.push(fetchData('topSpenders', () => expensesDashboardAPI.getTopSpenders({ limit: 5 }), (d) => setTopSpenders(d.data)));
            promises.push(fetchData('pettyCash', () => pettyCashAPI.getSummary(), (d) => setPettyCash(d.data || d)));
        }
        await Promise.all(promises);
        setLoading(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isCEO, isFinance, isManager, fetchData, user?.role]);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    // Toggle visibility
    const showToggle = isCEO || isManager || isFinance;
    const periodMonths = PERIOD_MONTH_MAP[period] || 6;
    const rangeStartDate = useMemo(() => getRangeStartDate(periodMonths), [periodMonths]);
    const periodMonthSlots = useMemo(() => getPeriodMonthSlots(periodMonths), [periodMonths]);

    const filteredScopedExpenses = useMemo(() => (
        scopedExpenses.filter((expense) => isExpenseInRange(expense.created_at || expense.createdAt, rangeStartDate))
    ), [scopedExpenses, rangeStartDate]);

    const filteredDeletedExpenses = useMemo(() => (
        deletedExpenses.filter((expense) => isExpenseInRange(expense.deletedAt || expense.deleted_at || expense.created_at || expense.createdAt, rangeStartDate))
    ), [deletedExpenses, rangeStartDate]);

    const filteredPendingAction = useMemo(() => (
        pendingAction.filter((expense) => isExpenseInRange(expense.created_at || expense.createdAt, rangeStartDate))
    ), [pendingAction, rangeStartDate]);

    const filteredRecentExpenses = useMemo(() => (
        recentExpenses.filter((expense) => isExpenseInRange(expense.created_at || expense.createdAt, rangeStartDate))
    ), [recentExpenses, rangeStartDate]);

    const pendingApprovalExpenses = useMemo(() => (
        filteredScopedExpenses.filter((expense) => {
            const status = String(expense.status || '').toLowerCase();
            return status.includes('pending') && status !== 'pending_payment';
        })
    ), [filteredScopedExpenses]);

    const approvedScopedExpenses = useMemo(() => (
        filteredScopedExpenses.filter((expense) => String(expense.status || '').toLowerCase() === 'approved')
    ), [filteredScopedExpenses]);

    const periodApprovedAmountFromScope = useMemo(() => (
        approvedScopedExpenses.reduce((sum, expense) => sum + getExpenseAmount(expense), 0)
    ), [approvedScopedExpenses]);

    const periodApprovedCountFromScope = approvedScopedExpenses.length;

    const periodPendingAmountFromScope = useMemo(() => (
        pendingApprovalExpenses.reduce((sum, expense) => sum + getExpenseAmount(expense), 0)
    ), [pendingApprovalExpenses]);
    const toggleOptions = useMemo(() => {
        if (isCEO) return [{ key: 'own', label: 'My Expenses' }, { key: 'staff', label: 'All Managers' }];
        if (isFinance) return [{ key: 'own', label: 'My Expenses' }, { key: 'staff', label: 'My Dept Staff' }];
        if (isManager) return [{ key: 'own', label: 'My Expenses' }, { key: 'staff', label: 'My Dept Staff' }];
        return [];
    }, [isCEO, isFinance, isManager]);

    // Active trend: switch based on toggle
    const activeTrend = (chartToggle === 'staff' && staffAnalytics)
        ? (staffAnalytics.monthlyTrend || [])
        : (analytics?.monthlyTrend || []);

    // Build monthly approved expense trend
    const approvedMonthlyData = useMemo(() => {
        return periodMonthSlots.map((slot) => {
            const y = slot.year;
            const m = slot.monthNumber;
            const found = activeTrend.find(t => t.year === y && t.month === m);
            return {
                month: slot.month,
                amount: found ? Number(found.totalAmount || 0) : 0,
                count: found ? Number(found.count || 0) : 0,
            };
        });
    }, [activeTrend, periodMonthSlots]);

    // Summary amounts based on toggle
    const activeApprovedAmount = useMemo(() => {
        if (chartToggle === 'staff') {
            return approvedMonthlyData.reduce((sum, item) => sum + Number(item.amount || 0), 0);
        }
        return periodApprovedAmountFromScope;
    }, [chartToggle, approvedMonthlyData, periodApprovedAmountFromScope]);

    const activeApprovedCount = useMemo(() => {
        if (chartToggle === 'staff') {
            return approvedMonthlyData.reduce((sum, item) => sum + Number(item.count || 0), 0);
        }
        return periodApprovedCountFromScope;
    }, [chartToggle, approvedMonthlyData, periodApprovedCountFromScope]);

    // Category breakdown — always from own analytics
    const categoryData = useMemo(() => {
        const base = CATEGORIES.reduce((acc, cat) => {
            acc[cat.key] = { totalAmount: 0, count: 0 };
            return acc;
        }, {});

        filteredScopedExpenses.forEach((expense) => {
            const key = getExpenseCategoryKey(expense);
            if (!base[key]) return;
            base[key].totalAmount += getExpenseAmount(expense);
            base[key].count += 1;
        });

        const result = CATEGORIES.map((cat) => ({
            ...cat,
            totalAmount: base[cat.key]?.totalAmount || 0,
            count: base[cat.key]?.count || 0,
        }));

        return result;
    }, [filteredScopedExpenses]);

    const totalCategoryAmount = useMemo(() => categoryData.reduce((s, c) => s + c.totalAmount, 0), [categoryData]);

    // Aggregate pending expenses per user from pendingAction
    const pendingUserData = useMemo(() => {
        const map = {};
        filteredPendingAction.forEach(e => {
            const uid = String(e.user?.id || e.createdBy || e.id || Math.random());
            const firstName = e.user?.firstName || e.creator?.firstName || 'User';
            const lastName = e.user?.lastName || e.creator?.lastName || '';
            if (!map[uid]) {
                map[uid] = {
                    name: firstName,
                    fullName: `${firstName} ${lastName}`.trim(),
                    pending: 0,
                };
            }
            map[uid].pending += Number(e.totalAmount || e.totalClaim || 0);
        });

        // Staff: if no pendingAction, fall back to recentExpenses filtered by pending
        if (Object.keys(map).length === 0 && isStaff) {
            const own = filteredRecentExpenses.filter(e => e.status?.includes('pending'));
            const total = own.reduce((s, e) => s + Number(e.totalAmount || e.totalClaim || 0), 0);
            if (total > 0) {
                map['me'] = { name: user?.firstName || 'Me', fullName: user?.firstName || 'Me', pending: total };
            }
        }

        return Object.values(map)
            .filter(u => u.pending > 0)
            .sort((a, b) => b.pending - a.pending)
            .slice(0, 10)
            .map((u, i) => ({ ...u, color: USER_PALETTE[i % USER_PALETTE.length] }));
    }, [filteredPendingAction, filteredRecentExpenses, isStaff, user]);

    // Total pending: use stageCounts for CEO/Finance (accurate), else sum from pendingAction
    const totalPending = useMemo(() => {
        return pendingUserData.reduce((s, u) => s + u.pending, 0);
    }, [pendingUserData]);

    const totalPendingCount = useMemo(() => (
        filteredPendingAction.length
    ), [filteredPendingAction]);

    // Monthly pending bar chart — built from actual pendingAction dates
    const pendingMonthlyBars = useMemo(() => {
        const months = periodMonthSlots.map((slot) => ({
            month: slot.month,
            year: slot.year,
            m: slot.monthNumber,
            pending: 0,
        }));
        filteredPendingAction.forEach(e => {
            const date = new Date(e.created_at || e.createdAt);
            if (isNaN(date)) return;
            const y = date.getFullYear();
            const m = date.getMonth() + 1;
            const slot = months.find(s => s.year === y && s.m === m);
            if (slot) slot.pending += Number(e.totalAmount || e.totalClaim || 0);
        });
        return months;
    }, [filteredPendingAction, periodMonthSlots]);

    const sectionFourScopeLabel = useMemo(() => {
        if (isCEO || isFinance) return 'All users';
        if (isManager) return 'Department + own';
        return 'My expenses';
    }, [isCEO, isFinance, isManager]);

    const paymentPendingExpenses = useMemo(() => (
        filteredScopedExpenses.filter((expense) => expense.status === 'pending_payment')
    ), [filteredScopedExpenses]);

    const paymentPendingMonthlyData = useMemo(() => (
        buildMonthlyExpenseSummary(paymentPendingExpenses, (expense) => expense.created_at || expense.createdAt, periodMonthSlots)
    ), [paymentPendingExpenses, periodMonthSlots]);

    const deletedMonthlyData = useMemo(() => (
        buildMonthlyExpenseSummary(filteredDeletedExpenses, (expense) => expense.deletedAt || expense.deleted_at || expense.created_at || expense.createdAt, periodMonthSlots)
    ), [filteredDeletedExpenses, periodMonthSlots]);

    const totalPaymentPendingAmount = useMemo(() => (
        paymentPendingExpenses.reduce((sum, expense) => sum + getExpenseAmount(expense), 0)
    ), [paymentPendingExpenses]);

    const totalDeletedAmount = useMemo(() => (
        filteredDeletedExpenses.reduce((sum, expense) => sum + getExpenseAmount(expense), 0)
    ), [filteredDeletedExpenses]);

    const recentCreatedExpenses = useMemo(() => (
        [...filteredScopedExpenses]
            .sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0))
            .slice(0, 8)
    ), [filteredScopedExpenses]);

    // --- RENDER ---
    return (
        <div className="p-4 md:p-6 bg-page min-h-screen font-sans" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <div className="max-w-[1600px] mx-auto space-y-6">

                {/* SECTION 1: PAGE HEADER */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-[22px] font-bold text-card-text">Expense Dashboard</h1>
                        <p className="text-[13px] text-muted font-medium">Track, analyse and manage all expense claims</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="relative group">
                            <select
                                value={period}
                                onChange={(e) => setPeriod(e.target.value)}
                                className="appearance-none bg-white border-none rounded-xl px-4 py-2.5 pr-10 text-[13px] font-bold text-card-text shadow-card hover:shadow-card-hover transition-all outline-none cursor-pointer"
                            >
                                <option value="1month">Last Month</option>
                                <option value="3months">Last 3 Months</option>
                                <option value="6months">Last 6 Months</option>
                                <option value="1year">Last Year</option>
                            </select>
                            <FiChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none group-hover:text-card-text transition-colors" size={14} />
                        </div>
                    </div>
                </div>

                {/* SECTION 2: GREETING & KPI STATS (MATCHING INVENTORY DASHBOARD LAYOUT) */}
                <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 mb-5">
                    <WelcomeHeroCard
                        username={user?.firstName}
                        onActionClick={() => navigate('/expenses')}
                        todaySpend={filteredScopedExpenses
                            ?.filter(e => new Date(e.created_at || e.createdAt).toDateString() === new Date().toDateString())
                            ?.reduce((sum, e) => sum + getExpenseAmount(e), 0) || 0
                        }
                        performance={Math.round((activeApprovedAmount / (filteredScopedExpenses.length ? filteredScopedExpenses.reduce((sum, e) => sum + getExpenseAmount(e), 0) : 1)) * 100)}
                    />

                    <div className="grid grid-cols-2 gap-4">
                        {loading ? (
                            [...Array(4)].map((_, i) => <Skeleton key={i} variant="rectangular" height={130} sx={{ borderRadius: '18px' }} />)
                        ) : (
                            <>
                                <StatCard
                                    title={isCEO ? "Total Claims" : isFinance ? "To Pay" : isManager ? "Dept Claims" : "My Claims"}
                                    value={isFinance ? paymentPendingExpenses.length : filteredScopedExpenses.length}
                                    subtitle="Organization wide scope"
                                    icon={FiFileText}
                                    cornerPatternColor="#3d5af1"
                                    onClick={() => navigate('/approved_expenses')}
                                />
                                <StatCard
                                    title={isCEO ? "In Pipeline" : isFinance ? "Reimbursable" : isManager ? "Awaiting Me" : "Pending"}
                                    value={formatCurrencyCompact(periodPendingAmountFromScope)}
                                    subtitle="Needs immediate attention"
                                    icon={FiClock}
                                    cornerPatternColor="#f59e0b"
                                    onClick={() => navigate('/pending_expenses')}
                                />
                                <StatCard
                                    title={isCEO ? "Approved" : "Monthly Done"}
                                    value={formatCurrencyCompact(periodApprovedAmountFromScope)}
                                    subtitle="Cleared this cycle"
                                    icon={FiCheckCircle}
                                    cornerPatternColor="#16a34a"
                                    onClick={() => navigate('/approved_expenses')}
                                />
                                <StatCard
                                    title={isCEO ? "Avg Claim" : isFinance ? "On Hold" : isManager ? "Avg Amount" : "Recoverable"}
                                    value={isFinance
                                        ? filteredScopedExpenses.filter((e) => String(e.status || '').toLowerCase() === 'on_hold').length
                                        : isStaff
                                            ? formatCurrencyCompact(filteredScopedExpenses.reduce((s, e) => s + Number(e.balance || 0), 0))
                                            : formatCurrencyCompact(filteredScopedExpenses.length ? (filteredScopedExpenses.reduce((s, e) => s + getExpenseAmount(e), 0) / filteredScopedExpenses.length) : 0)
                                    }
                                    subtitle="Live performance sync"
                                    icon={FiActivity}
                                    cornerPatternColor="#6979f8"
                                />
                            </>
                        )}
                    </div>
                </div>

                {/* SECTION 3: ANALYTICS — Expense Trends & Pending Overview */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

                    {/* ── LEFT: Approved Expense Area Chart ── */}
                    <div className="bg-white rounded-[28px] shadow-card border border-[#EAEFF4] p-6 flex flex-col gap-4">

                        {/* Header + Toggle */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div>
                                <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-1">Approved Expenses</p>
                                <h2 className="text-[26px] font-black text-card-text leading-none">
                                    {formatCurrency(activeApprovedAmount)}
                                </h2>
                                <span className="inline-flex items-center gap-1 bg-green-50 text-green-600 text-[11px] font-bold px-2.5 py-0.5 rounded-full mt-1">
                                    <FiCheckCircle size={10} />
                                    {activeApprovedCount} claims cleared
                                    {chartToggle === 'staff' && staffAnalyticsLoading && <span className="ml-1 animate-pulse">…</span>}
                                </span>
                                <p className="text-[11px] font-bold text-muted mt-2">{paymentPendingExpenses.length} claims • monthly view • {sectionFourScopeLabel}</p>
                            </div>
                            {showToggle && (
                                <div className="flex items-center gap-1 bg-[#F4F6FA] rounded-[14px] p-1 self-start shrink-0">
                                    {toggleOptions.map(opt => (
                                        <button
                                            key={opt.key}
                                            onClick={() => setChartToggle(opt.key)}
                                            className={`px-4 py-2 rounded-[10px] text-[11px] font-black uppercase tracking-widest transition-all ${chartToggle === opt.key
                                                    ? 'bg-white text-card-text shadow-sm'
                                                    : 'text-muted hover:text-card-text'
                                                }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Area Chart */}
                        {loading || (chartToggle === 'staff' && staffAnalyticsLoading) ? (
                            <Skeleton variant="rectangular" height={240} sx={{ borderRadius: '16px' }} animation="wave" />
                        ) : (
                            <ResponsiveContainer width="100%" height={240}>
                                <AreaChart data={approvedMonthlyData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0085db" stopOpacity={0.18} />
                                            <stop offset="95%" stopColor="#0085db" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f2f8" vertical={false} />
                                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9aa5b4', fontWeight: 700 }} axisLine={false} tickLine={false} />
                                    <YAxis tickFormatter={v => formatCurrencyCompact(v)} tick={{ fontSize: 11, fill: '#9aa5b4', fontWeight: 700 }} axisLine={false} tickLine={false} width={62} />
                                    <Tooltip content={({ active, payload, label }) => active && payload?.length ? (
                                        <div className="bg-white p-3 rounded-xl shadow-card border border-[#EAEFF4] text-[12px] font-sans">
                                            <p className="font-black text-muted uppercase tracking-wider text-[10px] mb-1">{label}</p>
                                            <p className="font-black text-[#0085db]">{formatCurrency(payload[0]?.value)}</p>
                                            <p className="text-muted text-[10px]">{payload[0]?.payload?.count} claims</p>
                                        </div>
                                    ) : null} />
                                    <Area type="monotone" dataKey="amount" name="Amount" stroke="#0085db" strokeWidth={2.5} fill="url(#areaGradient)" dot={{ r: 4, fill: '#0085db', strokeWidth: 0 }} activeDot={{ r: 6, fill: '#0085db' }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}

                        {/* Category Breakdown — below chart on left */}
                        <div className="pt-2 border-t border-[#F0F2F8]">
                            <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-3">Category Breakdown</p>
                            {loading ? (
                                <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} height={32} sx={{ borderRadius: '10px' }} />)}</div>
                            ) : (
                                <div className="space-y-2.5">
                                    {categoryData.map(cat => {
                                        const pct = totalCategoryAmount > 0 ? (cat.totalAmount / totalCategoryAmount) * 100 : 0;
                                        const Icon = cat.icon;
                                        return (
                                            <div key={cat.key} className="flex items-center gap-3">
                                                <div className="w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0" style={{ background: `${cat.color}18` }}>
                                                    <Icon size={13} style={{ color: cat.color }} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex justify-between items-center mb-0.5">
                                                        <span className="text-[11px] font-bold text-card-text truncate">{cat.label}</span>
                                                        <span className="text-[11px] font-black text-card-text ml-2 shrink-0">{formatCurrencyCompact(cat.totalAmount)}</span>
                                                    </div>
                                                    <div className="h-1.5 bg-[#F4F6FA] rounded-full overflow-hidden">
                                                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct.toFixed(1)}%`, background: cat.color }} />
                                                    </div>
                                                </div>
                                                <span className="text-[10px] font-bold text-muted shrink-0 w-9 text-right">{pct.toFixed(0)}%</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ── RIGHT: Pending Expenses ── */}
                    <div className="bg-white rounded-[28px] shadow-card border border-[#EAEFF4] p-6 flex flex-col gap-4">

                        {/* Header */}
                        <div>
                            <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-1">Pending Expenses</p>
                            <h2 className="text-[26px] font-black text-card-text leading-none">
                                {formatCurrency(totalPending)}
                            </h2>
                            <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-600 text-[11px] font-bold px-2.5 py-0.5 rounded-full mt-1">
                                <FiClock size={10} />
                                {totalPendingCount} awaiting approval
                            </span>
                        </div>

                        {/* Monthly Pending Bar Chart */}
                        {loading ? (
                            <Skeleton variant="rectangular" height={190} sx={{ borderRadius: '16px' }} animation="wave" />
                        ) : (
                            <ResponsiveContainer width="100%" height={190}>
                                <BarChart data={pendingMonthlyBars} barSize={20} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f2f8" vertical={false} />
                                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9aa5b4', fontWeight: 700 }} axisLine={false} tickLine={false} />
                                    <YAxis tickFormatter={v => formatCurrencyCompact(v)} tick={{ fontSize: 11, fill: '#9aa5b4', fontWeight: 700 }} axisLine={false} tickLine={false} width={62} />
                                    <Tooltip content={({ active, payload, label }) => active && payload?.length ? (
                                        <div className="bg-white p-3 rounded-xl shadow-card border border-[#EAEFF4] text-[12px] font-sans">
                                            <p className="font-black text-muted uppercase tracking-wider text-[10px] mb-1">{label}</p>
                                            <p className="font-black text-amber-500">{formatCurrency(payload[0]?.value)}</p>
                                        </div>
                                    ) : null} />
                                    <Bar dataKey="pending" name="Pending" radius={[6, 6, 0, 0]} fill="#f59e0b" />
                                </BarChart>
                            </ResponsiveContainer>
                        )}

                        {/* User Breakdown — always shown, color-coded */}
                        <div className="pt-2 border-t border-[#F0F2F8] flex-1">
                            <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-3">
                                {isCEO || isFinance ? 'All Users — Pending' : isManager ? 'Team — Pending' : 'My Pending'}
                            </p>
                            {loading ? (
                                <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} height={36} sx={{ borderRadius: '10px' }} />)}</div>
                            ) : pendingUserData.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-10 text-center">
                                    <FiCheckCircle className="text-green-400 mb-2" size={32} />
                                    <p className="text-[13px] font-bold text-green-600">All clear — no pending expenses!</p>
                                    <p className="text-[11px] text-muted mt-1">Every claim has been processed.</p>
                                </div>
                            ) : (
                                <>
                                    {/* Stacked-ring donut summary */}
                                    <div className="flex items-center gap-3 mb-4 flex-wrap">
                                        {pendingUserData.map((u, i) => (
                                            <div key={u.name + i} className="flex items-center gap-1.5">
                                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: u.color }} />
                                                <span className="text-[10px] font-bold text-muted">{u.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
                                        {pendingUserData.map((u, i) => {
                                            const pct = totalPending > 0 ? (u.pending / totalPending) * 100 : 0;
                                            return (
                                                <div key={u.name + i} className="flex items-center gap-3">
                                                    <div
                                                        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-black shrink-0 shadow-sm"
                                                        style={{ background: u.color }}
                                                    >
                                                        {u.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex justify-between items-center mb-1">
                                                            <span className="text-[12px] font-bold text-card-text truncate" title={u.fullName}>{u.fullName}</span>
                                                            <span className="text-[12px] font-black shrink-0 ml-2" style={{ color: u.color }}>{formatCurrencyCompact(u.pending)}</span>
                                                        </div>
                                                        <div className="h-2 bg-[#F4F6FA] rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full rounded-full transition-all duration-700"
                                                                style={{ width: `${Math.max(pct, 2).toFixed(1)}%`, background: u.color }}
                                                            />
                                                        </div>
                                                    </div>
                                                    <span className="text-[10px] font-bold text-muted shrink-0 w-9 text-right">{pct.toFixed(0)}%</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* NEW SECTION: User Approved Requests Analytics */}
                {!isStaff && (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-8">
                        {/* LEFT: User Selection & Approved Requests */}
                        <div className="bg-white rounded-[28px] shadow-card border border-[#EAEFF4] p-6 flex flex-col gap-4 min-h-[480px]">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-1">User Approved Requests</p>
                                    <h3 className="text-[18px] font-black text-card-text">Analytics by Employee</h3>
                                </div>
                                <div className="relative group w-full sm:w-64">
                                    <select
                                        value={selectedAnalyticsUser}
                                        onChange={(e) => setSelectedAnalyticsUser(e.target.value)}
                                        className="w-full appearance-none bg-[#F4F6FA] border-none rounded-xl px-4 py-2.5 pr-10 text-[13px] font-bold text-card-text shadow-sm hover:shadow-md transition-all outline-none cursor-pointer"
                                    >
                                        <option value="">Select Employee...</option>
                                        {analyticsUsers.map(u => (
                                            <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
                                        ))}
                                    </select>
                                    <FiChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" size={14} />
                                </div>
                            </div>

                            <div className="pt-4 border-t border-[#F0F2F8] flex-1">
                                {userReqLoading ? (
                                    <div className="space-y-3">
                                        {[...Array(4)].map((_, i) => <Skeleton key={i} height={60} sx={{ borderRadius: '16px' }} />)}
                                    </div>
                                ) : !selectedAnalyticsUser ? (
                                    <div className="flex flex-col items-center justify-center py-20 text-center opacity-60">
                                        <FiUser className="text-slate-300 mb-4" size={48} />
                                        <p className="text-[14px] font-bold text-card-text">Select an employee to view their approved requests</p>
                                        <p className="text-[12px] text-muted mt-1">View Travel, Advance and Accommodation history</p>
                                    </div>
                                ) : userApprovedRequests.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-20 text-center">
                                        <FiInbox className="text-slate-300 mb-2" size={32} />
                                        <p className="text-[13px] font-bold text-card-text">No approved requests found for this user</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
                                        {userApprovedRequests.map((req, idx) => {
                                            const handleClick = () => {
                                                const path = req.type.includes('Travel') ? '/travel_req_details' :
                                                             req.type.includes('Advance') ? '/advance_req_details' :
                                                             '/accommodation_req_details';
                                                navigate(path, { state: { requestId: req.id } });
                                            };
                                            return (
                                                <div 
                                                    key={idx} 
                                                    onClick={handleClick}
                                                    className="p-4 rounded-[20px] bg-[#F8FAFD] border border-[#EFF3F8] hover:border-[#0085db]/30 hover:bg-white hover:shadow-sm transition-all group cursor-pointer"
                                                >
                                                    <div className="flex items-start justify-between gap-3 mb-2">
                                                        <div>
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <span className={`text-[9px] font-black uppercase tracking-[0.1em] px-2 py-0.5 rounded-full ${req.type.includes('Travel') ? 'bg-blue-50 text-blue-600' :
                                                                        req.type.includes('Advance') ? 'bg-amber-50 text-amber-600' :
                                                                            'bg-purple-50 text-purple-600'
                                                                    }`}>
                                                                    {req.type}
                                                                </span>
                                                                <span className="text-[10px] font-bold text-muted">{formatShortDate(req.createdAt || req.created_at)}</span>
                                                            </div>
                                                            <p className="text-[13px] font-black text-card-text group-hover:text-[#0085db] transition-colors">{req.tripPurpose || req.purpose || req.description || 'No Purpose Specified'}</p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="text-[14px] font-black text-card-text">{formatCurrencyCompact(req.amount)}</p>
                                                            <p className="text-[9px] font-bold text-green-600 uppercase tracking-widest">Approved</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* RIGHT: Requests Summary */}
                        <div className="bg-white rounded-[28px] shadow-card border border-[#EAEFF4] p-6 flex flex-col gap-4 min-h-[480px]">
                            <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-1">Request Summary</p>
                            <h3 className="text-[18px] font-black text-card-text">Approval Progress</h3>

                            {!selectedAnalyticsUser ? (
                                <div className="flex-1 flex flex-col items-center justify-center opacity-60">
                                    <FiActivity className="text-slate-300 mb-4" size={48} />
                                    <p className="text-[14px] font-bold text-card-text">Select user to see progress</p>
                                </div>
                            ) : (
                                <div className="flex-1 flex flex-col justify-center gap-6 py-4">
                                    {requestProgress.map((item) => (
                                        <div key={item.label} className="flex items-center gap-4">
                                            {/* Circular Progress */}
                                            <div className="relative w-[60px] h-[60px] flex-shrink-0">
                                                <svg className="w-full h-full transform -rotate-90">
                                                    <circle
                                                        cx="30" cy="30" r="26"
                                                        stroke="#F4F6FA"
                                                        strokeWidth="5"
                                                        fill="transparent"
                                                    />
                                                    <circle
                                                        cx="30" cy="30" r="26"
                                                        stroke={item.color}
                                                        strokeWidth="5"
                                                        fill="transparent"
                                                        strokeDasharray={163.36}
                                                        strokeDashoffset={163.36 - (163.36 * item.pct) / 100}
                                                        strokeLinecap="round"
                                                        className="transition-all duration-1000 ease-out"
                                                    />
                                                </svg>
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <span className="text-[13px] font-black text-card-text">{item.pct}%</span>
                                                </div>
                                            </div>

                                            {/* Labels */}
                                            <div className="flex-1">
                                                <h4 className="text-[15px] font-bold text-card-text leading-tight">{item.label}</h4>
                                                <p className="text-[12px] font-medium text-muted">{item.total} Requests Total</p>
                                            </div>

                                            {/* Arrow Button */}
                                            <button 
                                                onClick={() => {
                                                    const path = item.type === 'Travel Request' ? '/travel_req_details' :
                                                                 item.type === 'Advance Request' ? '/advance_req_details' :
                                                                 '/accommodation_req_details';
                                                    navigate(path);
                                                }}
                                                className="w-9 h-9 rounded-xl border border-[#EFF3F8] flex items-center justify-center text-muted hover:text-[#0085db] hover:border-[#0085db]/20 hover:bg-[#F8FAFD] transition-all"
                                            >
                                                <FiArrowRight size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* SECTION 4: PAYMENT PENDING, ON HOLD, RECENT CREATED */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                    <div className="bg-white rounded-[28px] shadow-card border border-[#EAEFF4] p-6 flex flex-col gap-4 min-h-[420px]">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-1">Payment Pending Expenses</p>
                                <h2 className="text-[24px] font-black text-card-text leading-none">{formatCurrency(totalPaymentPendingAmount)}</h2>
                                <p className="text-[11px] text-muted font-bold mt-2">{paymentPendingExpenses.length} claims • {sectionFourScopeLabel}</p>
                            </div>
                            <button
                                onClick={() => navigate('/pending_expenses')}
                                className="w-10 h-10 rounded-full bg-[#EEF6FD] text-[#0085db] flex items-center justify-center shrink-0 hover:bg-[#DDEFFD] transition-colors"
                            >
                                <FiCreditCard size={18} />
                            </button>
                        </div>

                        <div className="pt-2 border-t border-[#F0F2F8] flex-1">

                            {loading ? (
                                <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} height={44} sx={{ borderRadius: '12px' }} />)}</div>
                            ) : paymentPendingExpenses.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-12 text-center h-full">
                                    <FiCheckCircle className="text-green-400 mb-2" size={30} />
                                    <p className="text-[13px] font-bold text-green-600">No payment pending expenses</p>
                                    <p className="text-[11px] text-muted mt-1">Payment clearance is up to date for this scope.</p>
                                </div>
                            ) : (
                                <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
                                    {paymentPendingMonthlyData.map((item, index) => (
                                        <div key={`${item.year}-${item.monthNumber}`} className="p-3 rounded-[16px] bg-[#F8FAFD] border border-[#EFF3F8]">
                                            <div className="flex items-center justify-between gap-3 mb-2">
                                                <span className="text-[12px] font-bold text-card-text">{item.month} {String(item.year).slice(-2)}</span>
                                                <span className="text-[12px] font-black" style={{ color: USER_PALETTE[index % USER_PALETTE.length] }}>{formatCurrencyCompact(item.amount)}</span>
                                            </div>
                                            <div className="flex items-center justify-between gap-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-muted">
                                                <span>{item.count} claim{item.count !== 1 ? 's' : ''}</span>
                                                <span>{item.amount > 0 ? 'Pending payment' : 'No records'}</span>
                                            </div>
                                            <div className="h-2 bg-[#EAF0F7] rounded-full overflow-hidden">
                                                <div
                                                    className="h-full rounded-full transition-all duration-700"
                                                    style={{
                                                        width: `${totalPaymentPendingAmount > 0 ? Math.max((item.amount / totalPaymentPendingAmount) * 100, item.amount > 0 ? 6 : 0) : 0}%`,
                                                        background: USER_PALETTE[index % USER_PALETTE.length],
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="bg-white rounded-[28px] shadow-card border border-[#EAEFF4] p-6 flex flex-col gap-4 min-h-[420px]">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-1">Deleted Expenses</p>
                                <h2 className="text-[24px] font-black text-card-text leading-none">{formatCurrency(totalDeletedAmount)}</h2>
                                <p className="text-[11px] text-muted font-bold mt-2">{filteredDeletedExpenses.length} claims • monthly view • {sectionFourScopeLabel}</p>
                            </div>
                            <button
                                onClick={() => navigate('/deleted_expenses')}
                                className="w-10 h-10 rounded-full bg-[#FFF4E8] text-[#f59e0b] flex items-center justify-center shrink-0 hover:bg-[#FEEBC8] transition-colors"
                            >
                                <FiPauseCircle size={18} />
                            </button>
                        </div>

                        <div className="pt-2 border-t border-[#F0F2F8] flex-1">
                            {loading ? (
                                <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} height={44} sx={{ borderRadius: '12px' }} />)}</div>
                            ) : deletedExpenses.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-12 text-center h-full">
                                    <FiCheckCircle className="text-green-400 mb-2" size={30} />
                                    <p className="text-[13px] font-bold text-green-600">No deleted expenses</p>
                                    <p className="text-[11px] text-muted mt-1">Nothing has been moved to recycle bin in this scope.</p>
                                </div>
                            ) : (
                                <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
                                    {deletedMonthlyData.map((item, index) => (
                                        <div key={`${item.year}-${item.monthNumber}`} className="p-3 rounded-[16px] bg-[#FDF9F5] border border-[#F7E9D7]">
                                            <div className="flex items-center justify-between gap-3 mb-2">
                                                <span className="text-[12px] font-bold text-card-text">{item.month} {String(item.year).slice(-2)}</span>
                                                <span className="text-[12px] font-black" style={{ color: USER_PALETTE[index % USER_PALETTE.length] }}>{formatCurrencyCompact(item.amount)}</span>
                                            </div>
                                            <div className="flex items-center justify-between gap-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-muted">
                                                <span>{item.count} deleted claim{item.count !== 1 ? 's' : ''}</span>
                                                <span>{item.amount > 0 ? 'Recycle bin' : 'No records'}</span>
                                            </div>
                                            <div className="h-2 bg-[#F7E9D7] rounded-full overflow-hidden">
                                                <div
                                                    className="h-full rounded-full transition-all duration-700"
                                                    style={{
                                                        width: `${totalDeletedAmount > 0 ? Math.max((item.amount / totalDeletedAmount) * 100, item.amount > 0 ? 6 : 0) : 0}%`,
                                                        background: USER_PALETTE[index % USER_PALETTE.length],
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="bg-white rounded-[28px] shadow-card border border-[#EAEFF4] p-6 flex flex-col gap-4 min-h-[420px]">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-[11px] font-black text-muted uppercase tracking-widest mb-1">Recent Created Expenses</p>
                                <h2 className="text-[24px] font-black text-card-text leading-none">{recentCreatedExpenses.length}</h2>
                                <p className="text-[11px] text-muted font-bold mt-2">Latest submissions • {sectionFourScopeLabel}</p>
                            </div>
                            <button
                                onClick={() => navigate('/expenses')}
                                className="w-10 h-10 rounded-full bg-[#EEF6FD] text-[#0085db] flex items-center justify-center shrink-0 hover:bg-[#DDEFFD] transition-colors"
                            >
                                <FiFileText size={18} />
                            </button>
                        </div>

                        <div className="pt-2 border-t border-[#F0F2F8] flex-1">
                            {loading ? (
                                <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} height={52} sx={{ borderRadius: '12px' }} />)}</div>
                            ) : recentCreatedExpenses.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-12 text-center h-full">
                                    <FiInbox className="text-slate-300 mb-2" size={30} />
                                    <p className="text-[13px] font-bold text-card-text">No recent expenses found</p>
                                    <p className="text-[11px] text-muted mt-1">Newly created claims will show up here.</p>
                                </div>
                            ) : (
                                <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
                                    {recentCreatedExpenses.map((expense) => (
                                        <div key={`${expense.batchId || expense.id}`} className="p-3 rounded-[16px] bg-[#F8FAFD] border border-[#EFF3F8]">
                                            <div className="flex items-start justify-between gap-3 mb-2">
                                                <div className="min-w-0">
                                                    <p className="text-[12px] font-bold text-card-text truncate">{getExpenseTitle(expense)}</p>
                                                    <p className="text-[11px] text-muted font-medium truncate">{getExpenseOwnerName(expense)}</p>
                                                </div>
                                                <span className="text-[11px] font-black text-[#0085db] shrink-0">{formatCurrencyCompact(getExpenseAmount(expense))}</span>
                                            </div>
                                            <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-wider text-muted">
                                                <span>{formatShortDate(expense.created_at || expense.createdAt)}</span>
                                                <span className="truncate">{(expense.status || 'draft').replace(/_/g, ' ')}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* ERROR STATES (Toast or Banner) */}
                {Object.values(errors).some(e => e) && (
                    <div className="fixed bottom-6 right-6 bg-red-50 border border-red-200 p-4 rounded-xl shadow-lg flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
                        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600">
                            <FiAlertTriangle size={18} />
                        </div>
                        <div>
                            <p className="text-[13px] font-bold text-red-800">Partial Data Loading Error</p>
                            <p className="text-[11px] text-red-600">Some sections failed to update. <button onClick={fetchAll} className="font-bold underline">Retry All</button></p>
                        </div>
                        <button onClick={() => setErrors({})} className="ml-4 text-red-400 hover:text-red-600"><FiX size={16} /></button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ExpensesDashboard;
