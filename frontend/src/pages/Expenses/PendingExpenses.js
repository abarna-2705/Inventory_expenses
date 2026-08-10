import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from "react-redux";
import { FiCheck, FiCornerUpLeft, FiX, FiPauseCircle, FiEye, FiClock, FiSearch, FiFilter, FiDollarSign, FiChevronDown, FiChevronUp, FiAlertCircle } from 'react-icons/fi';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { expensesAPI } from '../../services/api';
import CustomTailwindSelect from '../../components/CustomTailwindSelect';
import { Snackbar, Alert, useMediaQuery, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button, TextField } from '@mui/material';
import { getInitials } from '../../utils/avatar';
import { FiRepeat } from 'react-icons/fi';

// ─── Analytics Helpers ─────────────────────────────
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const CATEGORY_KEYS = {
    Transportation: ['airTravel', 'autoRickshaw', 'busTravel', 'trainTravel'],
    Food: ['breakfast', 'dinner', 'juice', 'lunch', 'snacks', 'teaCoffee', 'waterBottle'],
    Accommodation: ['hotelRoomRent'],
    'Local Travel': ['auto', 'bike', 'bus', 'cab', 'localTrain', 'metro', 'taxi'],
    Miscellaneous: ['courier', 'stationary', 'entertainment', 'internetCharges'],
    Other: ['other', 'petrol', 'parking', 'toll'],
};

const CATEGORY_COLORS = {
    Transportation: '#6979f8',
    Food: '#f59e0b',
    Accommodation: '#0085db',
    'Local Travel': '#16a34a',
    Miscellaneous: '#e879f9',
    Other: '#9ca3af',
};

const CATEGORY_ORDER = ['Transportation', 'Food', 'Accommodation', 'Local Travel', 'Miscellaneous', 'Other'];

const EMPTY_CATEGORY_TOTALS = {
    Transportation: 0,
    Food: 0,
    Accommodation: 0,
    'Local Travel': 0,
    Miscellaneous: 0,
    Other: 0,
};

const normalizeCategoryLabel = (rawKey = '') => {
    const k = String(rawKey).toLowerCase().replace(/[\s_\-\/]/g, '').trim();
    if (!k) return 'Other';

    if (k === 'transportation') return 'Transportation';
    if (k === 'food') return 'Food';
    if (k === 'accommodation') return 'Accommodation';
    if (k === 'localtravel') return 'Local Travel';
    if (k === 'miscellaneous') return 'Miscellaneous';
    if (k === 'other') return 'Other';

    const mapped = Object.entries(CATEGORY_KEYS).find(([, keys]) =>
        keys.some((candidate) => String(candidate).toLowerCase() === k)
    )?.[0];

    return mapped || 'Other';
};

const getCategoryAmountsFromExpense = (expense) => {
    // Prefer backend pre-aggregated categoryAmounts when available.
    if (expense.categoryAmounts && typeof expense.categoryAmounts === 'object') {
        const totals = { ...EMPTY_CATEGORY_TOTALS };
        Object.entries(expense.categoryAmounts).forEach(([key, value]) => {
            const category = normalizeCategoryLabel(key);
            totals[category] += Number(value) || 0;
        });
        const hasAny = Object.values(totals).some((v) => v > 0);
        if (hasAny) return totals;
    }

    const result = { ...EMPTY_CATEGORY_TOTALS };
    const daily = Array.isArray(expense.dailyExpenses) ? expense.dailyExpenses : [];
    let foundAny = false;
    daily.forEach(day => {
        const expMap = day.expenses || {};
        Object.entries(expMap).forEach(([key, val]) => {
            const amount = Array.isArray(val)
                ? val.reduce((s, v) => s + (Number(v?.amount) || 0), 0)
                : Number(val?.amount) || 0;
            if (amount > 0) {
                foundAny = true;
                const cat = normalizeCategoryLabel(key);
                result[cat] += amount;
            }
        });
    });
    if (!foundAny && expense.totalAmount > 0) {
        result.Other += expense.totalAmount;
    }
    return result;
};

const buildMonthlyUserData = (expenses, year) => {
    const userMap = {};
    expenses.forEach(exp => {
        const d = new Date(exp.startDate);
        if (!exp.startDate || isNaN(d) || d.getFullYear() !== year) return;
        const month = MONTH_NAMES[d.getMonth()];
        const userName = exp.user ? `${exp.user.firstName}` : 'Unknown';
        const userId = String(exp.user?.id || 'unknown');
        if (!userMap[userId]) userMap[userId] = { name: userName, id: userId, data: [] };
        userMap[userId][month] = (userMap[userId][month] || 0) + Number(exp.totalAmount || 0);
    });

    return MONTH_NAMES.map(month => {
        const entry = { month };
        Object.values(userMap).forEach(u => { entry[u.name] = u[month] || 0; });
        return entry;
    });
};

const UserWisePendingChart = ({ expenses }) => {
    const currentYear = new Date().getFullYear();
    const availableYears = [...new Set(expenses.map(e => {
        const d = new Date(e.startDate);
        return isNaN(d) ? null : d.getFullYear();
    }).filter(Boolean))].sort((a, b) => b - a);
    const years = availableYears.length ? availableYears : [currentYear];

    const [selectedYear, setSelectedYear] = React.useState(years[0]);

    const data = buildMonthlyUserData(expenses, selectedYear);
    const totalForYear = expenses
        .filter(e => new Date(e.startDate).getFullYear() === selectedYear)
        .reduce((s, e) => s + (e.totalAmount || 0), 0);

    const userNames = [...new Set(
        expenses
            .filter(e => new Date(e.startDate).getFullYear() === selectedYear)
            .map(e => e.user ? `${e.user.firstName}` : 'Unknown')
    )];

    const formatY = (v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`;
    const formatCurrency = (v) => {
        const num = Number(v) || 0;
        return num >= 1000 ? `₹${(num / 1000).toFixed(1)}k` : `₹${num.toLocaleString()}`;
    };
    const USER_PALETTE = ['#6979f8', '#f59e0b', '#16a34a', '#0085db', '#ef4444', '#8b5cf6'];

    const ChartTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        const total = payload.reduce((s, p) => s + (p.value || 0), 0);
        return (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-lg p-3 min-w-[140px]">
                <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest mb-2">{label}</p>
                {payload.map((p, i) => p.value > 0 && (
                    <div key={i} className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[12px] font-semibold text-[#475569]">{p.dataKey}</span>
                        <span className="text-[12px] font-black" style={{ color: p.color }}>₹{p.value.toLocaleString()}</span>
                    </div>
                ))}
                <div className="border-t border-[#F1F5F9] mt-2 pt-2 flex justify-between">
                    <span className="text-[11px] font-black text-[#0085db] uppercase">Total</span>
                    <span className="text-[12px] font-black text-[#0085db]">₹{total.toLocaleString()}</span>
                </div>
            </div>
        );
    };

    return (
        <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-4 h-full">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Pending Expenses</p>
                    <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-0.5">{formatCurrency(Number(totalForYear))}</h3>
                </div>
                <select
                    value={selectedYear}
                    onChange={e => setSelectedYear(Number(e.target.value))}
                    className="h-9 px-3 pr-8 text-[13px] font-bold text-[#2A3547] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 cursor-pointer"
                >
                    {years.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
            </div>

            <div className="flex flex-wrap gap-2">
                {userNames.map((name, i) => (
                    <div key={name} className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: USER_PALETTE[i % USER_PALETTE.length] }}></div>
                        <span className="text-[12px] font-semibold text-[#64748B]">{name}</span>
                    </div>
                ))}
            </div>

            <div className="flex-1" style={{ minHeight: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={formatY} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                        <ReTooltip content={<ChartTooltip />} />
                        {userNames.map((name, i) => (
                            <Line key={name} type="monotone" dataKey={name} stroke={USER_PALETTE[i % USER_PALETTE.length]}
                                strokeWidth={2.5} dot={{ fill: USER_PALETTE[i % USER_PALETTE.length], r: 4 }}
                                activeDot={{ r: 6 }} />
                        ))}
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

const CategoryPendingChart = ({ expenses }) => {
    const totals = { Transportation: 0, Food: 0, Accommodation: 0, 'Local Travel': 0, Miscellaneous: 0, Other: 0 };
    expenses.forEach(exp => {
        const cats = getCategoryAmountsFromExpense(exp);
        Object.keys(totals).forEach(k => { totals[k] += Number(cats[k] || 0); });
    });

    const grandTotal = Object.values(totals).reduce((s, v) => s + v, 0);
    const formatCurrency = (v) => {
        const num = Number(v) || 0;
        return num >= 1000 ? `₹${(num / 1000).toFixed(1)}k` : `₹${num.toLocaleString()}`;
    };
    const data = CATEGORY_ORDER
        .map(name => ({ name, value: totals[name] || 0 }))
        .filter(d => d.value > 0);

    const RADIAN = Math.PI / 180;
    const renderLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
        if (percent < 0.04) return null;
        const r = innerRadius + (outerRadius - innerRadius) * 0.5;
        const x = cx + r * Math.cos(-midAngle * RADIAN);
        const y = cy + r * Math.sin(-midAngle * RADIAN);
        return (
            <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" style={{ fontSize: 10, fontWeight: 800 }}>
                {`${(percent * 100).toFixed(0)}%`}
            </text>
        );
    };

    const CatTooltip = ({ active, payload }) => {
        if (!active || !payload?.length) return null;
        const { name, value } = payload[0].payload;
        const pct = grandTotal ? ((value / grandTotal) * 100).toFixed(1) : 0;
        return (
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-lg p-3">
                <p className="text-[12px] font-black text-[#1E293B]">{name}</p>
                <p className="text-[13px] font-black mt-0.5" style={{ color: CATEGORY_COLORS[name] }}>₹{value.toLocaleString()}</p>
                <p className="text-[10px] font-bold text-[#94A3B8] mt-0.5">{pct}% of total</p>
            </div>
        );
    };

    return (
        <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-4 h-full">
            <div>
                <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Category Breakdown</p>
                <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-0.5">{formatCurrency(Number(grandTotal))}</h3>
            </div>

            {data.length === 0 ? (
                <div className="flex-1 flex items-center justify-center">
                    <p className="text-[#94A3B8] text-sm font-semibold">No category data</p>
                </div>
            ) : (
                <>
                    <div style={{ height: 180, position: 'relative' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={data} cx="50%" cy="85%" startAngle={180} endAngle={0}
                                    innerRadius={60} outerRadius={100} paddingAngle={2} dataKey="value"
                                    labelLine={false} label={renderLabel}>
                                    {data.map((entry) => (
                                        <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] || '#9ca3af'} />
                                    ))}
                                </Pie>
                                <ReTooltip content={<CatTooltip />} />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-center pb-1">
                            <p className="text-[20px] font-black text-[#1E293B]">₹{grandTotal >= 1000 ? `${(grandTotal / 1000).toFixed(1)}k` : grandTotal}</p>
                            <p className="text-[9px] font-black text-[#94A3B8] uppercase tracking-widest">Total</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2 mt-2">
                        {data.map(({ name, value }) => {
                            const pct = grandTotal ? Math.round((value / grandTotal) * 100) : 0;
                            return (
                                <div key={name}>
                                    <div className="flex items-center justify-between mb-1">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2.5 h-2.5 rounded-full" style={{ background: CATEGORY_COLORS[name] }}></div>
                                            <span className="text-[12px] font-bold text-[#475569]">{name}</span>
                                        </div>
                                        <span className="text-[11px] font-black text-[#94A3B8]">{pct}%</span>
                                    </div>
                                    <div className="h-1 rounded-full bg-[#F1F5F9] overflow-hidden">
                                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CATEGORY_COLORS[name] }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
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
                    <p className="text-white text-[11px] md:text-[15px] font-bold uppercase tracking-widest opacity-90 truncate">{title}</p>
                </div>
            </div>
        </div>
    );
};

const PendingExpenses = () => {
    const [expenses, setExpenses] = useState([]);
    const [filteredExpenses, setFilteredExpenses] = useState([]);
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState('');
    const [ceoExpenseScope, setCeoExpenseScope] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const user = useSelector((state) => state.auth.user);
    const navigate = useNavigate();
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
    const [expandedRow, setExpandedRow] = useState(null);
    const [dialogConfig, setDialogConfig] = useState(null);
    const [accountsExpenseScope, setAccountsExpenseScope] = useState('');
    const [allApprovedUsers, setAllApprovedUsers] = useState([]);

    const isFinanceStaff = user?.role === 'STAFF' && user?.department === 'Accounts';
    const isFinanceHead = user?.role === 'MANAGER' && user?.department === 'Accounts';
    const isManagerOrAdmin = user?.role === 'MANAGER' || user?.role === 'ADMIN' || user?.role === 'CEO' || isFinanceStaff || isFinanceHead;

    const isAccountsStaffOrManager = isFinanceStaff || isFinanceHead;

    // NEW: exactly the 4 roles allowed to see the "select any user" dropdown
    // Accounts Staff, Accounts Manager, Other-department Manager, CEO
    const isOtherDeptManager = user?.role === 'MANAGER' && user?.department !== 'Accounts';
    const canFilterByAnyUser = isFinanceStaff || isFinanceHead || isOtherDeptManager || user?.role === 'CEO';

    // ── Approval Review Modal state ──
    const [approvalReviewModal, setApprovalReviewModal] = useState({
        open: false,
        group: null,
        batchExpenses: [],
        checkedIds: new Set(),
        loadingBatch: false,
        saving: false,
    });

    const showDialog = (config) => {
        return new Promise((resolve) => {
            setDialogConfig({
                ...config,
                inputValue: '',
                onConfirm: (val) => {
                    setDialogConfig(null);
                    resolve(config.type === 'prompt' ? val : true);
                },
                onCancel: () => {
                    setDialogConfig(null);
                    resolve(config.type === 'prompt' ? null : false);
                }
            });
        });
    };
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const isTableCompact = useMediaQuery('(max-width:535px)');
    const isIphoneCompact = useMediaQuery('(max-width:462px)');
    // Responsive table breakpoints
    const isWideTablet = useMediaQuery('(min-width:1180px) and (max-width:1430px)');
    const isNarrowTablet = useMediaQuery('(max-width:1179px)');
    const isTabletOrMobile = isWideTablet || isNarrowTablet;

    // ── Sort state ──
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
        fetchPendingExpenses();
    }, []);

    useEffect(() => {
        if (canFilterByAnyUser) {
            fetchApprovedUsers();
        }
    }, [user?.role, user?.department]);

    const fetchPendingExpenses = async () => {
        try {
            setLoading(true);
            const response = await expensesAPI.getPendingExpenses();
            let expensesData = response?.data?.expenses || [];

            expensesData = expensesData.map(exp => {
                if (typeof exp.dailyExpenses === 'string') {
                    try { exp.dailyExpenses = JSON.parse(exp.dailyExpenses); } catch (e) { exp.dailyExpenses = []; }
                }
                if (typeof exp.categoryAmounts === 'string') {
                    try { exp.categoryAmounts = JSON.parse(exp.categoryAmounts); } catch (e) { exp.categoryAmounts = null; }
                }
                // Ensure totalAmount is a number
                exp.totalAmount = Number(exp.totalAmount) || 0;
                return exp;
            });

            setExpenses(expensesData);
            setFilteredExpenses(expensesData);

            const uniqueUsers = Array.from(
                new Map(
                    expensesData
                        .filter((exp) => exp.user)
                        .map((exp) => [exp.user.id, exp.user])
                ).values()
            );
            setUsers(uniqueUsers);
        } catch (error) {
            console.error('Error fetching pending expenses:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchApprovedUsers = async () => {
        try {
            const response = await expensesAPI.getApprovedUsers();
            setAllApprovedUsers(response?.data?.users || []);
        } catch (error) {
            console.error('Error fetching approved users:', error);
        }
    };

    useEffect(() => {
        let result = expenses;

        const isAccountsDept = user?.department?.toLowerCase() === 'accounts';
        const isAccountsStaffOrManager = isAccountsDept && (user?.role === 'STAFF' || user?.role === 'MANAGER');

        // ── Role-based status filtering ─────────────────────────────────────
        if (user?.role === 'CEO') {
            result = result.filter(exp => exp.status === 'pending_ceo');
        } else if (user?.role === 'MANAGER' && isAccountsDept) {
            result = result.filter(exp => exp.status === 'pending_payment');
        } else if (user?.role === 'STAFF' && isAccountsDept) {
            result = result.filter(exp => exp.status === 'pending_finance');
        } else if (user?.role === 'MANAGER') {
            result = result.filter(exp => exp.status === 'pending_manager');
        } else if (user?.role === 'ADMIN') {
            // ADMIN sees all pending statuses (default result)
        }

        if (selectedUser) {
            result = result.filter(exp => exp.user?.id === Number(selectedUser));
        }
        if (searchTerm) {
            result = result.filter(exp =>
                exp.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (`${exp.user?.firstName} ${exp.user?.lastName}`).toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        // CEO-only scope toggle: own expenses vs other employees' expenses.
        if (user?.role === 'CEO') {
            if (ceoExpenseScope === 'own') {
                result = result.filter(exp => Number(exp.user?.id) === Number(user?.id));
            } else if (ceoExpenseScope === 'others') {
                result = result.filter(exp => Number(exp.user?.id) !== Number(user?.id));
            }
        }

        // NEW: Accounts (Finance Staff / Finance Head) scope toggle: own vs other staff expenses.
        if (isAccountsStaffOrManager) {
            if (accountsExpenseScope === 'own') {
                result = result.filter(exp => Number(exp.user?.id) === Number(user?.id));
            } else if (accountsExpenseScope === 'others') {
                result = result.filter(exp => Number(exp.user?.id) !== Number(user?.id));
            }
        }

        setFilteredExpenses(result);
        setPage(1);
    }, [selectedUser, searchTerm, expenses, user?.role, user?.id, user?.department, ceoExpenseScope, accountsExpenseScope]);

    const groupedExpenses = useMemo(() => {
        const groups = new Map();

        filteredExpenses.forEach((expense) => {
            const batchKey = expense.batchId || expense.batch_id || 'NO_BATCH';
            if (!groups.has(batchKey)) {
                groups.set(batchKey, {
                    batchId: batchKey,
                    expenses: [],
                });
            }
            groups.get(batchKey).expenses.push(expense);
        });

        return Array.from(groups.values()).map(group => {
            const expenses = group.expenses;
            const first = expenses[0];
            const startDates = expenses.map(e => new Date(e.startDate).getTime()).filter(Number.isFinite);
            const endDates = expenses.map(e => new Date(e.endDate).getTime()).filter(Number.isFinite);
            const statusSet = Array.from(new Set(expenses.map(e => e.status)));
            const totalAmount = expenses.reduce((sum, e) => sum + (Number(e.totalAmount) || Number(e.total_amount) || 0), 0);
            const billSentValue = expenses.some((e) => e.billSent !== 'Sent') ? 'Not Sent' : 'Sent';
            const hasPendingPayment = expenses.some((e) => e.status === 'pending_payment');

            return {
                batchId: group.batchId,
                expenses,
                creator: first.user || first.creator,
                tripPurpose: first.tripPurpose,
                category: first.category,
                cityLocation: first.cityLocation,
                startDate: startDates.length ? Math.min(...startDates) : first.startDate,
                endDate: endDates.length ? Math.max(...endDates) : first.endDate,
                duration: expenses.length === 1 ? first.duration : `${Math.round((endDates.length ? Math.max(...endDates) - Math.min(...startDates) : 0) / (1000 * 60 * 60 * 24) + 1)} Days`,
                totalAmount,
                status: statusSet.length === 1 ? statusSet[0] : 'mixed',
                billSent: billSentValue,
                hasPendingPayment,
                representativeId: first.id,
            };
        });
    }, [filteredExpenses]);

    const sortedGroupedExpenses = useMemo(() => {
        const arr = [...groupedExpenses];
        arr.sort((a, b) => {
            let cmp = 0;
            if (sortBy === 'name') {
                const nameA = a.creator ? `${a.creator.firstName} ${a.creator.lastName}` : '';
                const nameB = b.creator ? `${b.creator.firstName} ${b.creator.lastName}` : '';
                cmp = nameA.localeCompare(nameB);
            } else if (sortBy === 'amount') {
                cmp = (a.totalAmount || 0) - (b.totalAmount || 0);
            } else if (sortBy === 'status') {
                cmp = String(a.status || '').localeCompare(String(b.status || ''));
            } else { // 'date' — sorts by trip start date
                cmp = new Date(a.startDate || 0) - new Date(b.startDate || 0);
            }
            return sortOrder === 'asc' ? cmp : -cmp;
        });
        return arr;
    }, [groupedExpenses, sortBy, sortOrder]);

    const paginatedGroupedExpenses = useMemo(() => {
        return sortedGroupedExpenses.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [sortedGroupedExpenses, page, itemsPerPage]);

    const totalPages = Math.ceil(sortedGroupedExpenses.length / itemsPerPage);

    const getStatusStyles = (status) => {
        switch (status) {
            case 'PENDING':
                return { bg: 'bg-yellow-50', text: 'text-yellow-600', border: 'border-yellow-200', label: 'Pending' };
            case 'APPROVED':
                return { bg: 'bg-green-50', text: 'text-green-600', border: 'border-green-200', label: 'Approved' };
            case 'ON_HOLD':
                return { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200', label: 'On Hold' };
            case 'RETURNED':
                return { bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-orange-200', label: 'Returned' };
            default:
                return { bg: 'bg-gray-50', text: 'text-gray-600', border: 'border-gray-200', label: status || 'Unknown' };
        }
    };

    const handleApprove = async (id, billSent, isPendingPayment, group) => {
        // ── Step 1: Check for unimported approved requests ──────────────────────
        const firstExpense = group?.expenses?.[0];
        const isRenewalExp = firstExpense?.category === 'Mobile Recharge' || firstExpense?.category === 'Wifi Router';

        if (firstExpense && !isRenewalExp) {
            try {
                let verificationExpenses = group?.expenses || [];
                const targetExpenseId = firstExpense?.id || group?.representativeId || id;
                if (targetExpenseId) {
                    try {
                        const detailRes = await expensesAPI.getExpenseById(targetExpenseId);
                        const detailExpense = detailRes?.data?.expense;
                        if (detailExpense) {
                            verificationExpenses = [detailExpense];
                        }
                    } catch (fetchDetailErr) {
                        console.warn('Could not load detailed expense payload for import verification:', fetchDetailErr);
                    }
                }

                const params = {};
                const purposeVal = firstExpense.tripPurpose || group?.tripPurpose;
                const cityVal = firstExpense.cityLocation || group?.cityLocation;
                const startVal = group?.startDate ? new Date(group.startDate).toISOString().split('T')[0] : null;
                const endVal = group?.endDate ? new Date(group.endDate).toISOString().split('T')[0] : null;

                if (purposeVal) params.purpose = purposeVal;
                if (cityVal) params.city = cityVal;
                if (startVal) params.startDate = startVal;
                if (endVal) params.endDate = endVal;
                const targetUserId = firstExpense.userId || firstExpense.user?.id;
                if (targetUserId) params.userId = targetUserId;

                if (Object.keys(params).length > 0) {
                    const matchRes = await expensesAPI.getMatchingRequests(params);
                    const matching = matchRes?.data;

                    if (matching) {
                        const isAlreadyImported = (req, type) => {
                            const normalize = (val) => String(val ?? '').trim().toLowerCase();
                            const compact = (val) => normalize(val).replace(/[^a-z0-9]/g, '');
                            const reqKeys = [req.id, req.requestCode, req.TRnumber, req.ACnumber, req.ADnumber, req.requestId]
                                .filter(v => v !== null && v !== undefined && String(v).trim() !== '')
                                .map(normalize);

                            if (reqKeys.length === 0) return false;

                            const normType = compact(type);
                            const typeAliases = {
                                travelrequest: ['travelrequest', 'travel', 'travelrequest'],
                                accommodationrequest: ['accommodationrequest', 'accommodation'],
                                advancerequest: ['advancerequest', 'advance'],
                            }[normType] || [normType];

                            const expectedCodePrefixes = {
                                travelrequest: ['tr-'],
                                accommodationrequest: ['acm-', 'ac-'],
                                advancerequest: ['ad-'],
                            }[normType] || [];

                            const getImportedCandidates = (exp) => {
                                const candidates = [];

                                // New ExtractedExpense flow: import info/description is stored in extractedData.
                                let extracted = exp?.extractedData;
                                if (typeof extracted === 'string') {
                                    try { extracted = JSON.parse(extracted); } catch { extracted = null; }
                                }
                                if (extracted && typeof extracted === 'object') {
                                    candidates.push(extracted);
                                }

                                // Legacy Expense flow: import info stored under dailyExpenses[].extractedItems[].
                                let daily = exp?.dailyExpenses;
                                if (typeof daily === 'string') {
                                    try { daily = JSON.parse(daily); } catch { daily = []; }
                                }
                                const dailyItems = (daily || []).flatMap(day => day?.extractedItems || []);
                                candidates.push(...dailyItems);

                                return candidates;
                            };

                            return (verificationExpenses || []).some(exp => {
                                const allItems = getImportedCandidates(exp);
                                return allItems.some(item => {
                                    const impId = normalize(item.importedFromId);
                                    const impType = compact(item.importedFromType);
                                    const desc = normalize(item.description || item.Description || '');

                                    // Primary match: importedFromId (+ optional type match for legacy items)
                                    if (reqKeys.includes(impId)) {
                                        if (!impType) return true;
                                        if (typeAliases.includes(impType)) return true;
                                    }

                                    // Fallback for newer imports where importedFromId/importedFromType are omitted:
                                    // infer import link from description text (e.g. "Imported from TR-002").
                                    const reqCodeKeys = [req.requestCode, req.TRnumber, req.ACnumber, req.ADnumber]
                                        .filter(v => v !== null && v !== undefined && String(v).trim() !== '')
                                        .map(normalize);

                                    if (reqCodeKeys.some(code => desc.includes(code))) return true;

                                    // Last fallback: detect prefixed codes for the expected request type.
                                    return expectedCodePrefixes.some(prefix => desc.includes(`imported from ${prefix}`));
                                });
                            });
                        };

                        const unimportedTravel = (matching.travelRequests || []).filter(r => !isAlreadyImported(r, 'TravelRequest'));
                        const unimportedAccom = (matching.accommodationRequests || []).filter(r => !isAlreadyImported(r, 'AccommodationRequest'));

                        // Advance requests are automatically linked/fetched on the expense's total advance paid, so if they are imported OR reflected in advancePaid, they shouldn't trigger warnings.
                        const advanceRequestsUnmatched = (matching.advanceRequests || []).filter(r => !isAlreadyImported(r, 'AdvanceRequest'));
                        const totalAdvancePaid = (group?.expenses || []).reduce((sum, exp) => {
                            const amtVal = exp.advancePaid ?? exp.advance_paid ?? 0;
                            const cleanAmt = typeof amtVal === 'string' ? Number(amtVal.replace(/,/g, '').trim()) : Number(amtVal);
                            return sum + (Number.isFinite(cleanAmt) ? cleanAmt : 0);
                        }, 0);

                        let remainingAdvancePaid = totalAdvancePaid;
                        const unimportedAdv = [];

                        for (const req of advanceRequestsUnmatched) {
                            const candidates = [
                                req.approvedAmount,
                                req.approved_amount,
                                req.totalAmount,
                                req.total_amount,
                                req.amount,
                                req.paymentCleared?.finalAmount,
                                req.paymentCleared?.amount,
                            ];
                            let reqAmount = 0;
                            for (const c of candidates) {
                                if (c !== undefined && c !== null && c !== '') {
                                    const cleanAmt = typeof c === 'string' ? Number(c.replace(/,/g, '').trim()) : Number(c);
                                    if (Number.isFinite(cleanAmt) && cleanAmt > 0) {
                                        reqAmount = cleanAmt;
                                        break;
                                    }
                                }
                            }
                            if (reqAmount > 0 && remainingAdvancePaid >= (reqAmount - 0.01)) {
                                remainingAdvancePaid -= reqAmount;
                                continue;
                            }
                            unimportedAdv.push(req);
                        }

                        const totalUnimported = unimportedTravel.length + unimportedAccom.length + unimportedAdv.length;

                        if (totalUnimported > 0) {
                            const parts = [];
                            if (unimportedTravel.length > 0) parts.push(`• ${unimportedTravel.length} Travel Request(s): ${unimportedTravel.map(r => r.TRnumber || r.id).join(', ')}`);
                            if (unimportedAccom.length > 0) parts.push(`• ${unimportedAccom.length} Accommodation Request(s): ${unimportedAccom.map(r => r.ACnumber || r.requestCode || r.id).join(', ')}`);
                            if (unimportedAdv.length > 0) parts.push(`• ${unimportedAdv.length} Advance Request(s): ${unimportedAdv.map(r => r.ADnumber || r.id).join(', ')}`);

                            await showDialog({
                                type: 'alert',
                                title: '⚠️ Cannot Approve — Upload Required',
                                message: `The following approved requests have NOT been uploaded into this expense and must be uploaded before approval:\n\n${parts.join('\n')}\n\nPlease RETURN this expense to the employee so they can upload the missing requests.`
                            });
                            return; // Hard block — approval is not allowed until all requests are uploaded
                        }
                    }
                }
            } catch (err) {
                console.warn('Could not verify matching requests before approval:', err);
            }
        }
        // ── Step 2: Existing bill-sent check ────────────────────────────────────
        if (isPendingPayment && billSent !== 'Sent') {
            const confirmed = await showDialog({
                type: 'confirm',
                title: 'Confirm Approval',
                message: "This Expenses of User doesn't sent the bills. Are you sure want to approve?"
            });
            if (!confirmed) return;
        }

        const comments = await showDialog({
            type: 'prompt',
            title: 'Approval Comments',
            message: 'Enter approval comments (optional):',
            required: false
        });

        if (comments === null) return;

        try {
            await expensesAPI.approveExpense(id, comments || undefined);
            setSnackbar({ open: true, message: 'Expense approved successfully!', severity: 'success' });
            fetchPendingExpenses();
        } catch (error) {
            setSnackbar({ open: true, message: 'Failed to approve expense', severity: 'error' });
        }
    };

    const handleOnHold = async (id) => {
        const comments = await showDialog({
            type: 'prompt',
            title: 'Put on Hold',
            message: 'Enter reason for putting on hold (required):',
            required: true
        });
        if (!comments) return;
        try {
            await expensesAPI.onHoldExpense(id, comments);
            setSnackbar({ open: true, message: 'Expense put on hold', severity: 'success' });
            fetchPendingExpenses();
        } catch (error) {
            setSnackbar({ open: true, message: 'Failed to put expense on hold', severity: 'error' });
        }
    };

    const handleReturn = async (id) => {
        const comments = await showDialog({
            type: 'prompt',
            title: 'Return for Correction',
            message: 'Enter remarks explaining what needs to be corrected (required):',
            required: true
        });
        if (!comments) return;
        try {
            await expensesAPI.returnExpense(id, comments);
            setSnackbar({ open: true, message: 'Expense returned for correction', severity: 'success' });
            fetchPendingExpenses();
        } catch (error) {
            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to return expense', severity: 'error' });
        }
    };

    // const handleReject = async (id) => {
    //     const comments = await showDialog({
    //         type: 'prompt',
    //         title: 'Reject Expense',
    //         message: 'Enter reason for rejecting this expense (required):',\r
    //         required: true
    //     });
    //     if (!comments) return;
    //     try {
    //         await expensesAPI.rejectExpense(id, comments);
    //         setSnackbar({ open: true, message: 'Expense rejected successfully', severity: 'success' });\r
    //         fetchPendingExpenses();
    //     } catch (error) {
    //         setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to reject expense', severity: 'error' });\r
    //     }
    // };

    const handleReject = async (id) => {
        const comments = await showDialog({
            type: 'prompt',
            title: 'Reject Expense',
            message: 'Enter reason for rejecting this expense (required):',
            required: true
        });
        if (!comments) return;
        try {
            await expensesAPI.rejectExpense(id, comments);
            setSnackbar({ open: true, message: 'Expense rejected successfully', severity: 'success' });
            fetchPendingExpenses();
        } catch (error) {
            setSnackbar({ open: true, message: error.response?.data?.message || 'Failed to reject expense', severity: 'error' });
        }
    };

    // ── Open Approval Review Modal ──
    const openApprovalReview = useCallback(async (group) => {
        setApprovalReviewModal(prev => ({ ...prev, open: true, group, batchExpenses: [], loadingBatch: true, saving: false }));
        try {
            const batchId = group.batchId;
            let batchExpenses = [];
            if (batchId && batchId !== 'NO_BATCH') {
                const res = await expensesAPI.getExpenseBatchById(batchId);
                batchExpenses = res?.data?.expenses || [];
            } else {
                // fallback: single expense from group
                batchExpenses = group.expenses || [];
            }
            // Pre-tick only non-rejected items (already-declined bills stay unchecked)
            const activeIds = new Set(
                batchExpenses.filter(e => e.status !== 'rejected').map(e => e.id)
            );
            setApprovalReviewModal(prev => ({
                ...prev,
                batchExpenses,
                checkedIds: activeIds,
                loadingBatch: false,
            }));
        } catch (err) {
            console.error('Failed to load batch expenses for review:', err);
            // fallback: use group.expenses directly
            const fallback = group.expenses || [];
            setApprovalReviewModal(prev => ({
                ...prev,
                batchExpenses: fallback,
                checkedIds: new Set(fallback.filter(e => e.status !== 'rejected').map(e => e.id)),
                loadingBatch: false,
            }));
        }
    }, []);

    const toggleBillCheck = useCallback((id) => {
        setApprovalReviewModal(prev => {
            const next = new Set(prev.checkedIds);
            if (next.has(id)) next.delete(id); else next.add(id);
            return { ...prev, checkedIds: next };
        });
    }, []);

    const handleSaveApproval = useCallback(async () => {
        const { group, batchExpenses, checkedIds } = approvalReviewModal;
        if (!group) return;

        const declinedBills = batchExpenses.filter(e => !checkedIds.has(e.id));
        const approvedBills = batchExpenses.filter(e => checkedIds.has(e.id));

        // If any bills are being declined, ask the manager for a reason first
        let declineReason = '';
        if (declinedBills.length > 0) {
            declineReason = await showDialog({
                type: 'prompt',
                title: `Decline ${declinedBills.length} Bill(s)`,
                message: `Please provide a reason for declining ${declinedBills.length} bill(s). This will be sent to the creator via notification and email.`,
                required: true,
            });
            if (!declineReason) return; // manager cancelled
        }

        setApprovalReviewModal(prev => ({ ...prev, saving: true }));

        try {
            // Step 1: Decline unchecked bills first (individually, with notifications)
            if (declinedBills.length > 0) {
                const declinedIds = declinedBills.map(e => e.id);
                await expensesAPI.declineExpenseBills(declinedIds, declineReason);
            }

            // Step 2: Approve the batch if there are any approved bills
            if (approvedBills.length > 0) {
                // Run the normal approval flow (bill-sent check + comments prompt)
                setApprovalReviewModal(prev => ({ ...prev, open: false, saving: false }));
                // Use representative ID of an approved bill for the approval call
                const repId = approvedBills[0].id;
                await handleApprove(repId, group.billSent, group.hasPendingPayment, {
                    ...group,
                    representativeId: repId,
                });
            } else {
                // All bills declined — just close and refresh
                setApprovalReviewModal(prev => ({ ...prev, open: false, saving: false }));
                setSnackbar({ open: true, message: `${declinedBills.length} bill(s) declined and creator notified.`, severity: 'warning' });
                fetchPendingExpenses();
            }
        } catch (err) {
            console.error('Error during approval save:', err);
            setSnackbar({ open: true, message: 'Failed to process approval', severity: 'error' });
            setApprovalReviewModal(prev => ({ ...prev, saving: false }));
        }
    }, [approvalReviewModal, handleApprove, fetchPendingExpenses]);

    if (loading) {
        return (
            <div className="bg-page min-h-screen p-6 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand"></div>
            </div>
        );
    }




    // NEW: only true for the direct department manager of the person who created the expense
    const isCreatorsManager = (group) => {
        return (
            user?.role === 'MANAGER' &&
            user?.department &&
            group?.creator?.department &&
            user.department === group.creator.department &&
            user.department !== 'Accounts' // Accounts "manager" (Finance Head) is a separate approval stage, not the creator's manager
        );
    };

    return (
        <>
            <div className="bg-page min-h-screen p-4 md:p-8 font-sans" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                <div className="max-w-[1600px] mx-auto space-y-8">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
                        <div className="flex items-center gap-6">
                            <div className="w-24 h-24 flex items-center justify-center bg-transparent transition-transform duration-500 hover:scale-110">
                                <img
                                    src="/assets/Pending_expenses.svg"
                                    className="w-full h-full object-contain"
                                    alt="Pending Expenses Logo"
                                />
                            </div>
                            <div>
                                <div className="flex items-center gap-3 mb-2">
                                    <h1 className={`${isUltraCompact ? 'text-[23px]' : 'text-[32px]'} font-black text-[#1E293B] uppercase tracking-tight leading-none`}>
                                        Pending Expenses
                                    </h1>
                                </div>
                                <p className="text-[#64748B] text-sm font-black uppercase tracking-[0.2em] opacity-70">
                                    {isManagerOrAdmin ? 'Verification Pipeline' : 'Approval Tracking'}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* KPI Section */}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">
                        <StatCard
                            title="Review"
                            value={filteredExpenses.length}
                            icon={FiClock}
                            cornerPatternColor="#ffae1f"
                        />
                        {(() => {
                            const total = filteredExpenses.reduce((sum, exp) => sum + (Number(exp.totalAmount) || Number(exp.total_amount) || 0), 0);
                            const avg = filteredExpenses.length > 0 ? total / filteredExpenses.length : 0;
                            return (
                                <>
                                    <StatCard
                                        title="Pending Amnt"
                                        value={`₹${total.toLocaleString()}`}
                                        icon={FiDollarSign}
                                        cornerPatternColor="#00c853"
                                    />
                                    <StatCard
                                        title="Avg. Report"
                                        value={`₹${Math.round(avg).toLocaleString()}`}
                                        icon={FiDollarSign}
                                        cornerPatternColor="#5D87FF"
                                        className="col-span-2 md:col-span-1"
                                    />
                                </>
                            );
                        })()}
                    </div>

                    {/* Main Content Area */}
                    <div className="bg-white rounded-card shadow-card overflow-hidden max-w-[1320px] mx-auto">
                        {/* Toolbar */}
                        <div className="p-8 border-b border-[#E2E8F0] flex flex-col lg:flex-row justify-between gap-6 bg-[#F8FAFC]/50">
                            <div className="flex flex-col md:flex-row gap-6 flex-1 items-center">
                                <div className="relative flex-1 max-w-md group">
                                    <FiSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-[#0085db] group-focus-within:scale-110 transition-transform w-5 h-5 z-10" />
                                    <input
                                        type="text"
                                        placeholder="Search by title or employee..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="w-full pl-14 pr-6 h-[60px] bg-white border-2 border-[#E2E8F0] focus:border-[#0085db] rounded-[16px] text-[14px] font-bold outline-none transition-all shadow-sm placeholder:text-[#94A3B8] text-card-text"
                                    />
                                </div>

                                {/* CEO Own/Other toggle */}
                                {user?.role === 'CEO' && (
                                    <div className="w-full md:w-auto">
                                        <div className="inline-flex bg-white border-2 border-[#E2E8F0] rounded-[14px] p-1 shadow-sm">
                                            <button
                                                type="button"
                                                onClick={() => setCeoExpenseScope('others')}
                                                className={`px-4 py-2 rounded-[10px] text-[11px] font-black uppercase tracking-wider transition-all ${ceoExpenseScope === 'others' ? 'bg-[#0085db] text-white shadow-sm' : 'text-[#64748B] hover:text-[#1E293B]'}`}
                                            >
                                                Other Emp Exp
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCeoExpenseScope('own')}
                                                className={`px-4 py-2 rounded-[10px] text-[11px] font-black uppercase tracking-wider transition-all ${ceoExpenseScope === 'own' ? 'bg-[#0085db] text-white shadow-sm' : 'text-[#64748B] hover:text-[#1E293B]'}`}
                                            >
                                                Own Expenses
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Accounts Staff/Manager Own/Other toggle */}
                                {isAccountsStaffOrManager && (
                                    <div className="w-full md:w-auto">
                                        <div className="inline-flex bg-white border-2 border-[#E2E8F0] rounded-[14px] p-1 shadow-sm">
                                            <button
                                                type="button"
                                                onClick={() => setAccountsExpenseScope('others')}
                                                className={`px-4 py-2 rounded-[10px] text-[11px] font-black uppercase tracking-wider transition-all ${accountsExpenseScope === 'others' ? 'bg-[#0085db] text-white shadow-sm' : 'text-[#64748B] hover:text-[#1E293B]'}`}
                                            >
                                                Other Staff Exp
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setAccountsExpenseScope('own')}
                                                className={`px-4 py-2 rounded-[10px] text-[11px] font-black uppercase tracking-wider transition-all ${accountsExpenseScope === 'own' ? 'bg-[#0085db] text-white shadow-sm' : 'text-[#64748B] hover:text-[#1E293B]'}`}
                                            >
                                                Own Expenses
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* NEW: user-select dropdown — Accounts Staff, Accounts Manager, Other-dept Manager, CEO only. Placed AFTER the toggles. */}
                                {canFilterByAnyUser && allApprovedUsers.length > 0 && (
                                    <div className="w-full md:w-80">
                                        <CustomTailwindSelect
                                            value={selectedUser}
                                            onChange={(e) => setSelectedUser(e.target.value)}
                                            label="Review by Employee"
                                            options={[
                                                { value: '', label: 'All Employees' },
                                                ...allApprovedUsers.map(u => ({
                                                    value: String(u.id),
                                                    label: `${u.firstName} ${u.lastName}${u.department ? ` (${u.department})` : ''}`
                                                }))
                                            ]}
                                        />
                                    </div>
                                )}

                                <div className="relative shrink-0" ref={sortMenuRef}>
                                    <button
                                        onClick={() => setSortMenuOpen(prev => !prev)}
                                        className="h-[60px] px-6 flex items-center gap-2 bg-white border-2 border-[#E2E8F0] rounded-[16px] text-[13px] font-bold text-[#334155] hover:border-[#0085db] hover:text-[#0085db] transition-all"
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
                                                { key: 'date', label: 'Trip Start Date' },
                                                { key: 'amount', label: 'Total Amount' },
                                                { key: 'status', label: 'Approval Status' },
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
                                        <FiClock className="w-10 h-10 text-muted" />
                                    </div>
                                    <h3 className="text-xl font-bold text-card-text">No pending expenses</h3>
                                    <p className="text-muted text-sm mt-1">Everything is up to date!</p>
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse min-w-full">
                                    <thead className="border-b-2 border-brand-pale bg-page/30">
                                        <tr>
                                            {/* Employee Identification — always visible */}
                                            <th className="px-4 md:px-8 py-5 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8">Employee Identification</th>
                                            {/* Report Narrative — hidden on narrow tablet (<1180px) */}
                                            {!isNarrowTablet && (
                                                <th className="px-8 py-5 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8">Report Narrative</th>
                                            )}
                                            {/* Tenure Period — always visible */}
                                            <th className={`${isTableCompact ? 'hidden' : ''} px-4 md:px-8 py-5 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8`}>Tenure Period</th>
                                            {/* Requested Amount — always visible in responsive ranges */}
                                            <th className={`${isIphoneCompact ? 'hidden' : ''} px-4 md:px-8 py-5 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8`}>Requested Amount</th>
                                            {/* Approval Status — always visible */}
                                            <th className="px-4 md:px-8 py-5 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8">Approval Status</th>
                                            {/* Bill Sent — hidden on both tablet ranges */}
                                            {!isTabletOrMobile && (
                                                <th className="px-8 py-5 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8">Bill Sent</th>
                                            )}
                                            {/* Administrative Actions — hidden on both tablet ranges */}
                                            {!isTabletOrMobile && (
                                                <th className="px-8 py-5 text-[12px] font-black text-brand-dark uppercase tracking-widest text-right">Administrative Actions</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedGroupedExpenses.map((group, index) => {
                                            const status = group.status === 'mixed' ? { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200', label: 'Mixed Status' } : getStatusStyles(group.status);
                                            const isExpanded = expandedRow === group.batchId;
                                            // Compute colSpan for expanded row based on active breakpoint
                                            // Wide tablet (1180-1430px): 6 cols (Emp, Report, Period, Amount, Status + expand col)
                                            // Narrow tablet (<1180px): 5 cols (Emp, Period, Amount, Status + expand col)
                                            // Mobile (<768px): 3 visible cols
                                            const expandColSpan = isNarrowTablet ? 5 : isWideTablet ? 6 : 3;
                                            return (
                                                <React.Fragment key={group.batchId}>
                                                    <tr
                                                        className={`group hover:bg-page/40 transition-colors border-b border-eef0f8 ${isTabletOrMobile ? 'cursor-pointer' : 'cursor-default'} ${isExpanded ? 'bg-page/20' : 'last:border-0'}`}
                                                        onClick={() => { if (isTabletOrMobile) toggleRow(group.batchId); }}
                                                    >
                                                        {/* Employee Identification — always visible */}
                                                        <td className="px-4 md:px-8 py-6">
                                                            <div className="flex items-center gap-2 md:gap-4">
                                                                <div className="relative shrink-0" ref={sortMenuRef}>
                                                                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-2xl border-2 border-white shadow-md bg-[#0085db] text-white flex items-center justify-center text-[11px] md:text-[13px] font-black uppercase">
                                                                        {getInitials(group.creator?.firstName, group.creator?.lastName)}
                                                                    </div>
                                                                    <div className="absolute -bottom-1 -right-1 w-3 h-3 md:w-4 md:h-4 bg-green-500 border-2 border-white rounded-full shadow-sm" />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-[12px] md:text-[14px] font-black text-card-text group-hover:text-[#0085db] transition-colors leading-none mb-1.5 uppercase tracking-tight truncate">
                                                                        {group.creator ? `${group.creator.firstName} ${group.creator.lastName}` : 'N/A'}
                                                                    </p>
                                                                    <div className="flex items-center gap-1 md:gap-2">
                                                                        <span className="text-[#64748B] text-[9px] md:text-[11px] font-black uppercase tracking-widest bg-[#F8FAFC] px-1.5 md:px-2 py-0.5 rounded border border-[#E2E8F0] truncate">
                                                                            {group.creator?.department || 'N/A'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        {/* Report Narrative — hidden on narrow tablet, shown on wide tablet and above */}
                                                        {!isNarrowTablet && (
                                                            <td className="px-8 py-6">
                                                                <p className="text-[14px] font-black text-card-text uppercase tracking-tight leading-none mb-1.5">{group.tripPurpose}</p>
                                                                <span className="text-[#64748B] text-[11px] font-black uppercase tracking-[0.1em] opacity-60 italic">{group.cityLocation}</span>
                                                            </td>
                                                        )}
                                                        {/* Tenure Period — always visible */}
                                                        <td className={`${isTableCompact ? 'hidden' : ''} px-4 md:px-8 py-6`}>
                                                            <div className="text-[11px] md:text-[13px] font-black text-card-text flex flex-col gap-0.5 uppercase tracking-tighter w-full bg-[#f8fafc] md:bg-transparent rounded-lg p-1.5 md:p-0">
                                                                <span className="text-[8px] md:text-[10px] text-[#64748B] font-black opacity-60">Tenure</span>
                                                                {new Date(group.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} — {new Date(group.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
                                                            </div>
                                                        </td>
                                                        {/* Requested Amount — visible in tablet ranges and desktop */}
                                                        <td className={`${isIphoneCompact ? 'hidden' : ''} px-4 md:px-8 py-6`}>
                                                            <span className="text-[14px] md:text-[16px] font-black text-[#0085db] bg-[#0085db]/5 px-3 md:px-4 py-2 rounded-xl border border-[#0085db]/10 shadow-sm tabular-nums">
                                                                ₹{group.totalAmount.toLocaleString()}
                                                            </span>
                                                        </td>
                                                        {/* Approval Status — always visible */}
                                                        <td className="px-4 md:px-8 py-6">
                                                            <div className="flex items-center justify-between gap-1">
                                                                <span className={`px-2 py-1.5 md:px-4 md:py-1.5 rounded-xl text-[9px] md:text-[11px] font-black uppercase tracking-widest border ${status.border} ${status.text} ${status.bg} text-center lead-none`}>
                                                                    {status.label}
                                                                </span>
                                                                {/* Expand chevron — shown in both tablet ranges */}
                                                                {isTabletOrMobile && (
                                                                    <div className="text-[#94A3B8] shrink-0">
                                                                        {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </td>
                                                        {/* Bill Sent — hidden in tablet ranges */}
                                                        {!isTabletOrMobile && (
                                                            <td className="px-8 py-6">
                                                                <div className="flex items-center justify-center gap-2">
                                                                    {group.billSent === 'Sent' ? (
                                                                        <FiCheck size={18} className="text-green-600" />
                                                                    ) : (
                                                                        <FiX size={18} className="text-red-600" />
                                                                    )}
                                                                    <span className={`text-[11px] font-black uppercase tracking-widest ${group.billSent === 'Sent' ? 'text-green-700' : 'text-red-700'}`}>
                                                                        {group.billSent}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                        )}
                                                        {/* Administrative Actions — hidden in tablet ranges */}
                                                        {!isTabletOrMobile && (
                                                            <td className="px-8 py-6 text-right">
                                                                <div className="flex justify-end gap-2.5">
                                                                    <button onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${group.representativeId}`); }} className="w-[44px] h-[44px] flex items-center justify-center bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0085db] hover:border-[#0085db]/30 rounded-[14px] transition-all shadow-sm active:scale-95" title="Review Report"><FiEye size={20} /></button>
                                                                    {isManagerOrAdmin && (
                                                                        <>
                                                                            {isCreatorsManager(group) ? (
                                                                                <button
                                                                                    onClick={(e) => { e.stopPropagation(); openApprovalReview(group); }}
                                                                                    className="w-[44px] h-[44px] flex items-center justify-center bg-green-50 text-green-600 hover:bg-green-600 hover:text-white rounded-[14px] transition-all shadow-sm active:scale-95"
                                                                                    title="Review & Authorize Approval"
                                                                                >
                                                                                    <FiCheck size={20} />
                                                                                </button>
                                                                            ) : (
                                                                                <button
                                                                                    onClick={(e) => { e.stopPropagation(); handleApprove(group.representativeId, group.billSent, group.hasPendingPayment, group); }}
                                                                                    className="w-[44px] h-[44px] flex items-center justify-center bg-green-50 text-green-600 hover:bg-green-600 hover:text-white rounded-[14px] transition-all shadow-sm active:scale-95"
                                                                                    title="Authorize Approval"
                                                                                >
                                                                                    <FiCheck size={20} />
                                                                                </button>
                                                                            )}
                                                                            <button onClick={(e) => { e.stopPropagation(); handleReturn(group.representativeId); }} className="w-[44px] h-[44px] flex items-center justify-center bg-orange-50 text-orange-600 hover:bg-orange-600 hover:text-white rounded-[14px] transition-all shadow-sm active:scale-95" title="Inquire for Correction"><FiCornerUpLeft size={20} /></button>
                                                                            <button onClick={(e) => { e.stopPropagation(); handleOnHold(group.representativeId); }} className="w-[44px] h-[44px] flex items-center justify-center bg-orange-50 text-orange-600 hover:bg-orange-600 hover:text-white rounded-[14px] transition-all shadow-sm active:scale-95" title="Place on Hold"><FiPauseCircle size={20} /></button>
                                                                            <button onClick={(e) => { e.stopPropagation(); handleReject(group.representativeId); }} className="w-[44px] h-[44px] flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-[14px] transition-all shadow-sm active:scale-95" title="Reject Request"><FiX size={20} /></button>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        )}
                                                    </tr>
                                                    {/* Expanded Row — shown for both tablet ranges and mobile */}
                                                    {isTabletOrMobile && isExpanded && (
                                                        <tr className="bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                            <td colSpan={expandColSpan} className="px-4 py-4">
                                                                <div className="flex flex-col gap-3">
                                                                    {/* Report Narrative — in expand for narrow tablet only */}

                                                                    {isTableCompact && (
                                                                        <div className=" px-4 md:px-8 py-6">
                                                                            <div className="text-[11px] md:text-[13px] font-black text-card-text flex flex-col gap-0.5 uppercase tracking-tighter w-full bg-[#f8fafc] md:bg-transparent rounded-lg p-1.5 md:p-0">
                                                                                <span className="text-[8px] md:text-[10px] text-[#64748B] font-black opacity-60">Tenure</span>
                                                                                {new Date(group.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} — {new Date(group.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {isIphoneCompact && (
                                                                        <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Request Amount</span>
                                                                            <div className="text-right">
                                                                                <p className="text-[12px] font-extrabold text-[#1E293B] uppercase">{group.totalAmount.toLocaleString()}</p>
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {isNarrowTablet && (
                                                                        <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Report Narrative</span>
                                                                            <div className="text-right">
                                                                                <p className="text-[12px] font-extrabold text-[#1E293B] uppercase">{group.tripPurpose}</p>
                                                                                <span className="text-[10px] font-black text-[#64748B] uppercase italic">{group.cityLocation}</span>
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {/* Bill Sent — always in expand on tablet/mobile */}
                                                                    <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                                                        <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Bill Sent</span>
                                                                        <div className="flex items-center gap-1.5">
                                                                            {group.billSent === 'Sent' ? (
                                                                                <FiCheck size={16} className="text-green-600" />
                                                                            ) : (
                                                                                <FiPauseCircle size={16} className="text-red-600" />
                                                                            )}
                                                                            <span className={`text-[11px] font-black uppercase tracking-widest ${group.billSent === 'Sent' ? 'text-green-700' : 'text-red-700'}`}>
                                                                                {group.billSent}
                                                                            </span>
                                                                        </div>
                                                                    </div>

                                                                    {/* Actions — always in expand on tablet/mobile */}
                                                                    <div className="flex justify-end items-center gap-2 mt-2">
                                                                        <button
                                                                            onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${group.representativeId}`); }}
                                                                            className="flex-1 py-3 bg-white text-[#0085db] border border-[#0085db]/20 rounded-xl flex items-center justify-center hover:bg-blue-50 transition-colors shadow-sm"
                                                                            title="View Report"
                                                                        >
                                                                            <FiEye size={16} />
                                                                        </button>
                                                                        {isManagerOrAdmin && (
                                                                            <>
                                                                                <button
                                                                                    onClick={(e) => { e.stopPropagation(); handleReturn(group.representativeId); }}
                                                                                    className="flex-1 py-3 bg-orange-50 text-orange-600 border border-orange-100 rounded-xl flex items-center justify-center hover:bg-orange-100 transition-colors shadow-sm"
                                                                                    title="Return for Correction"
                                                                                >
                                                                                    <FiCornerUpLeft size={16} />
                                                                                </button>
                                                                                <button
                                                                                    onClick={(e) => { e.stopPropagation(); handleOnHold(group.representativeId); }}
                                                                                    className="flex-1 py-3 bg-orange-50 text-orange-600 border border-orange-100 rounded-xl flex items-center justify-center hover:bg-orange-100 transition-colors shadow-sm"
                                                                                    title="Place on Hold"
                                                                                >
                                                                                    <FiPauseCircle size={16} />
                                                                                </button>
                                                                                <button
                                                                                    onClick={(e) => { e.stopPropagation(); handleReject(group.representativeId); }}
                                                                                    className="flex-1 py-3 bg-red-50 text-red-600 border border-red-100 rounded-xl flex items-center justify-center hover:bg-red-100 transition-colors shadow-sm"
                                                                                    title="Reject Expense"
                                                                                >
                                                                                    <FiX size={16} />
                                                                                </button>
                                                                                {isCreatorsManager(group) ? (
                                                                                    <button
                                                                                        onClick={(e) => { e.stopPropagation(); openApprovalReview(group); }}
                                                                                        className="flex-[2] py-3 bg-green-500 text-white rounded-xl flex items-center justify-center gap-2 font-bold text-[11px] uppercase tracking-wider shadow-md hover:bg-green-600 transition-colors"
                                                                                        title="Review & Approve"
                                                                                    >
                                                                                        <FiCheck size={16} /> Approve
                                                                                    </button>
                                                                                ) : (
                                                                                    <button
                                                                                        onClick={(e) => { e.stopPropagation(); handleApprove(group.representativeId, group.billSent, group.hasPendingPayment, group); }}
                                                                                        className="flex-[2] py-3 bg-green-500 text-white rounded-xl flex items-center justify-center gap-2 font-bold text-[11px] uppercase tracking-wider shadow-md hover:bg-green-600 transition-colors"
                                                                                        title="Approve"
                                                                                    >
                                                                                        <FiCheck size={16} /> Approve
                                                                                    </button>
                                                                                )}

                                                                            </>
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

                        {groupedExpenses.length > 0 && (
                            <div className="p-8 border-t border-eef0f8 flex flex-col sm:flex-row justify-between items-center gap-6 bg-page/30">
                                <div className="flex items-center gap-4">
                                    <p className="text-muted text-xs font-bold uppercase tracking-widest">
                                        Displaying {paginatedGroupedExpenses.length} of {groupedExpenses.length} reports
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
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8 mt-8">
                        <UserWisePendingChart expenses={expenses} />
                        <CategoryPendingChart expenses={expenses} />
                    </div>
                </div>
            </div>

            {/* ── Approval Review Modal ── */}
            {approvalReviewModal.open && (
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
                    style={{ background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)' }}
                    onClick={(e) => { if (e.target === e.currentTarget) setApprovalReviewModal(prev => ({ ...prev, open: false })); }}
                >
                    <div
                        className="bg-white rounded-[24px] shadow-2xl w-full flex flex-col"
                        style={{ maxWidth: '880px', maxHeight: '88vh' }}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-7 py-5 border-b border-[#E2E8F0] shrink-0" style={{ background: 'linear-gradient(135deg,#f0fdf4,#dcfce7)', borderRadius: '24px 24px 0 0' }}>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center shadow-md">
                                    <FiCheck className="text-white" size={20} />
                                </div>
                                <div>
                                    <h2 className="text-[17px] font-black text-[#1E293B] leading-none">Review & Approve Expenses</h2>
                                    <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-widest mt-0.5">
                                        {approvalReviewModal.group?.tripPurpose || 'Expense Batch'} &nbsp;·&nbsp; {approvalReviewModal.group?.cityLocation || ''}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setApprovalReviewModal(prev => ({ ...prev, open: false }))}
                                className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/70 hover:bg-red-50 text-[#64748B] hover:text-red-500 transition-all border border-[#E2E8F0]"
                            >
                                <FiX size={18} />
                            </button>
                        </div>

                        {/* Info Banner */}
                        <div className="mx-7 mt-5 mb-3 flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-[14px] px-4 py-3 shrink-0">
                            <FiAlertCircle className="text-blue-500 mt-0.5 shrink-0" size={16} />
                            <p className="text-[12px] font-semibold text-blue-700 leading-relaxed">
                                All bills are <strong>checked by default</strong>. Uncheck any bill you do <strong>not</strong> want to approve — the employee will be notified individually for each declined bill via in-app notification and email.
                            </p>
                        </div>

                        {/* Table Body */}
                        <div className="overflow-auto flex-1 px-7 pb-2">
                            {approvalReviewModal.loadingBatch ? (
                                <div className="flex items-center justify-center py-16">
                                    <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#0085db]" />
                                </div>
                            ) : approvalReviewModal.batchExpenses.length === 0 ? (
                                <div className="text-center py-16 text-[#94A3B8] font-bold uppercase tracking-widest text-sm">No expense items found in this batch.</div>
                            ) : (
                                <table className="w-full text-left border-collapse" style={{ minWidth: 580 }}>
                                    <thead>
                                        <tr className="border-b-2 border-[#E2E8F0]">
                                            <th className="py-3 px-3 text-[10px] font-black text-[#64748B] uppercase tracking-widest">#</th>
                                            <th className="py-3 px-3 text-[10px] font-black text-[#64748B] uppercase tracking-widest">Date</th>
                                            <th className="py-3 px-3 text-[10px] font-black text-[#64748B] uppercase tracking-widest">Category</th>
                                            <th className="py-3 px-3 text-[10px] font-black text-[#64748B] uppercase tracking-widest">Description / Merchant</th>
                                            <th className="py-3 px-3 text-[10px] font-black text-[#64748B] uppercase tracking-widest text-right">Amount (₹)</th>
                                            <th className="py-3 px-3 text-[10px] font-black text-[#64748B] uppercase tracking-widest text-center">Approve</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {approvalReviewModal.batchExpenses.map((exp, idx) => {
                                            const isChecked = approvalReviewModal.checkedIds.has(exp.id);
                                            const desc = exp.extractedData?.Description || exp.extractedData?.description || exp.extractedData?.type || exp.merchant || '—';
                                            return (
                                                <tr
                                                    key={exp.id}
                                                    onClick={() => toggleBillCheck(exp.id)}
                                                    className={`border-b border-[#F1F5F9] cursor-pointer transition-all ${isChecked
                                                        ? 'bg-green-50/40 hover:bg-green-50'
                                                        : 'bg-red-50/30 hover:bg-red-50 opacity-70'
                                                        }`}
                                                >
                                                    <td className="py-3 px-3 text-[12px] font-bold text-[#94A3B8]">{idx + 1}</td>
                                                    <td className="py-3 px-3 text-[12px] font-semibold text-[#475569]">{exp.date || exp.startDate || '—'}</td>
                                                    <td className="py-3 px-3">
                                                        <span className="text-[11px] font-black uppercase tracking-widest bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] px-2 py-0.5 rounded-lg">
                                                            {exp.category || '—'}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-3 max-w-[200px]">
                                                        <p className="text-[12px] font-semibold text-[#1E293B] truncate">{desc}</p>
                                                    </td>
                                                    <td className="py-3 px-3 text-right">
                                                        <span className={`text-[13px] font-black tabular-nums ${isChecked ? 'text-[#0085db]' : 'text-red-400 line-through'
                                                            }`}>
                                                            ₹{Number(exp.totalAmount || 0).toLocaleString('en-IN')}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-3 text-center">
                                                        <div className="flex justify-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={isChecked}
                                                                onChange={() => toggleBillCheck(exp.id)}
                                                                onClick={e => e.stopPropagation()}
                                                                className="w-4 h-4 accent-green-500 cursor-pointer"
                                                            />
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {/* Footer Summary + Actions */}
                        {!approvalReviewModal.loadingBatch && approvalReviewModal.batchExpenses.length > 0 && (() => {
                            const approvedAmt = approvalReviewModal.batchExpenses
                                .filter(e => approvalReviewModal.checkedIds.has(e.id))
                                .reduce((s, e) => s + Number(e.totalAmount || 0), 0);
                            const declinedCount = approvalReviewModal.batchExpenses.length - approvalReviewModal.checkedIds.size;
                            return (
                                <div className="px-7 py-5 border-t border-[#E2E8F0] bg-[#F8FAFC] rounded-b-[24px] shrink-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                    <div className="flex flex-wrap items-center gap-4">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" />
                                            <span className="text-[12px] font-black text-[#475569]">
                                                Approved: <span className="text-green-600">₹{approvedAmt.toLocaleString('en-IN')}</span>
                                                &nbsp;({approvalReviewModal.checkedIds.size} bill{approvalReviewModal.checkedIds.size !== 1 ? 's' : ''})
                                            </span>
                                        </div>
                                        {declinedCount > 0 && (
                                            <div className="flex items-center gap-2">
                                                <span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />
                                                <span className="text-[12px] font-black text-red-500">
                                                    Declined: {declinedCount} bill{declinedCount !== 1 ? 's' : ''} (employee will be notified)
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex gap-3">
                                        <button
                                            onClick={() => setApprovalReviewModal(prev => ({ ...prev, open: false }))}
                                            disabled={approvalReviewModal.saving}
                                            className="px-5 py-2.5 bg-white border border-[#E2E8F0] text-[#64748B] rounded-[12px] text-[12px] font-black uppercase tracking-wider hover:bg-[#F1F5F9] transition-all disabled:opacity-40"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleSaveApproval}
                                            disabled={approvalReviewModal.saving || approvalReviewModal.checkedIds.size === 0 && approvalReviewModal.batchExpenses.length === 0}
                                            className="px-6 py-2.5 bg-green-500 text-white rounded-[12px] text-[12px] font-black uppercase tracking-wider hover:bg-green-600 transition-all shadow-md disabled:opacity-40 flex items-center gap-2"
                                        >
                                            {approvalReviewModal.saving ? (
                                                <><div className="w-3.5 h-3.5 border-t-2 border-white rounded-full animate-spin" /> Saving...</>
                                            ) : (
                                                <><FiCheck size={14} /> Save Approval</>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                </div>
            )}

            {dialogConfig && (
                <Dialog open={true} onClose={dialogConfig.type === 'alert' ? dialogConfig.onConfirm : dialogConfig.onCancel} sx={{ zIndex: 10000 }} PaperProps={{ sx: { borderRadius: '16px', minWidth: '320px', maxWidth: '520px' } }}>
                    <DialogTitle sx={{ fontWeight: 'black', pb: 1, color: dialogConfig.type === 'alert' ? '#dc2626' : '#1E293B' }}>
                        {dialogConfig.title}
                    </DialogTitle>
                    <DialogContent sx={{ pb: dialogConfig.type === 'prompt' ? 1 : 2 }}>
                        <DialogContentText sx={{ whiteSpace: 'pre-line', fontSize: '14px', color: '#64748B', fontWeight: 600 }}>
                            {dialogConfig.message}
                        </DialogContentText>
                        {dialogConfig.type === 'prompt' && (
                            <TextField
                                autoFocus
                                margin="dense"
                                fullWidth
                                variant="outlined"
                                value={dialogConfig.inputValue}
                                onChange={(e) => setDialogConfig({ ...dialogConfig, inputValue: e.target.value })}
                                placeholder="Type here..."
                                multiline
                                rows={3}
                                sx={{ mt: 2, '& .MuiOutlinedInput-root': { borderRadius: '12px' } }}
                            />
                        )}
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 2 }}>
                        {dialogConfig.type !== 'alert' && (
                            <Button onClick={dialogConfig.onCancel} sx={{ fontWeight: 'bold', color: '#64748B' }}>
                                Cancel
                            </Button>
                        )}
                        <Button
                            onClick={() => dialogConfig.onConfirm(dialogConfig.inputValue)}
                            variant="contained"
                            disableElevation
                            disabled={dialogConfig.type === 'prompt' && dialogConfig.required && !dialogConfig.inputValue.trim()}
                            sx={{
                                fontWeight: 'bold', borderRadius: '8px',
                                backgroundColor: dialogConfig.type === 'alert' ? '#dc2626' : '#0085db',
                                '&:hover': { backgroundColor: dialogConfig.type === 'alert' ? '#b91c1c' : '#0070ba' }
                            }}
                        >
                            {dialogConfig.type === 'prompt' ? 'Submit' : dialogConfig.type === 'alert' ? 'Understood' : 'Confirm'}
                        </Button>
                    </DialogActions>
                </Dialog>
            )}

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

export default PendingExpenses;
