import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { useMemo } from 'react';
import {
    FiCheckCircle, FiDollarSign, FiClock, FiEye, FiDownload, FiSearch,
    FiCalendar, FiUser, FiUsers, FiLayers, FiCheck, FiChevronDown, FiChevronUp, FiRepeat
} from 'react-icons/fi';
import { expensesAPI, userAPI } from '../../services/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import CustomTailwindSelect from '../../components/CustomTailwindSelect';
import { getInitials } from '../../utils/avatar';
import { useMediaQuery } from '@mui/material';

// ---------- Analytics helpers ----------
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const USER_PALETTE = [
    '#6979f8', '#f59e0b', '#16a34a', '#FFB399', '#ef4444',
    '#8b5cf6', '#14b8a6', '#f97316', '#e879f9', '#22d3ee',
];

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
    Accommodation: '#FFB399',
    'Local Travel': '#16a34a',
    Miscellaneous: '#e879f9',
    Other: '#9ca3af',
};

// Ordered list so donut + legend are always in the same sequence
const CATEGORY_ORDER = ['Transportation', 'Food', 'Accommodation', 'Local Travel', 'Miscellaneous', 'Other'];

const getCategoryAmountsFromExpense = (expense) => {
    // Use pre-aggregated categoryAmounts from backend (ExtractedExpense grouping)
    if (expense.categoryAmounts) {
        return { ...expense.categoryAmounts };
    }
    // Fallback: legacy Expense model with dailyExpenses JSON
    const result = { Transportation: 0, Food: 0, Accommodation: 0, 'Local Travel': 0, Miscellaneous: 0, Other: 0 };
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
                const cat = Object.entries(CATEGORY_KEYS).find(([, keys]) => keys.includes(key))?.[0] || 'Other';
                result[cat] += amount;
            }
        });
    });
    if (!foundAny && expense.totalAmount > 0) result.Other += expense.totalAmount;
    return result;
};

// Month-wise stacked bar data for a given year — bucketed by startDate month
const buildMonthlyUserData = (expenses, year) => {
    const userMap = {};
    expenses.forEach(exp => {
        const d = new Date(exp.startDate);
        if (!exp.startDate || isNaN(d) || d.getFullYear() !== year) return;
        const month = MONTH_NAMES[d.getMonth()];
        const userName = exp.user ? `${exp.user.firstName}` : 'Unknown';
        const userId = String(exp.user?.id || 'unknown');
        if (!userMap[userId]) userMap[userId] = { name: userName, id: userId };
        userMap[userId][month] = (userMap[userId][month] || 0) + (exp.totalAmount || 0);
    });

    return MONTH_NAMES.map(month => {
        const entry = { month };
        Object.values(userMap).forEach(u => { entry[u.name] = u[month] || 0; });
        return entry;
    });
};

const MonthlyBarChart = ({ expenses }) => {
    const currentYear = new Date().getFullYear();
    const availableYears = [...new Set(expenses.map(e => {
        const d = new Date(e.startDate);
        return isNaN(d) ? null : d.getFullYear();
    }).filter(Boolean))].sort((a, b) => b - a);
    const years = availableYears.length ? availableYears : [currentYear];

    const [selectedYear, setSelectedYear] = React.useState(years[0]);

    const data = buildMonthlyUserData(expenses, selectedYear);
    const totalForYear = expenses
        .filter(e => new Date(e.created_at || e.createdAt || e.startDate).getFullYear() === selectedYear)
        .reduce((s, e) => s + (e.totalAmount || 0), 0);

    // Collect unique user names for bars
    const userNames = [...new Set(
        expenses
            .filter(e => new Date(e.created_at || e.createdAt || e.startDate).getFullYear() === selectedYear)
            .map(e => e.user ? `${e.user.firstName}` : 'Unknown')
    )];

    const formatY = (v) => v >= 1000 ? `?${(v / 1000).toFixed(0)}k` : `?${v}`;

    const CustomTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        const total = payload.reduce((s, p) => s + (p.value || 0), 0);
        return (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-lg p-4 min-w-[160px]">
                <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest mb-2">{label}</p>
                {payload.map((p, i) => p.value > 0 && (
                    <div key={i} className="flex items-center justify-between gap-3 mb-1">
                        <div className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ background: p.fill }}></div>
                            <span className="text-[12px] font-semibold text-[#475569]">{p.dataKey}</span>
                        </div>
                        <span className="text-[12px] font-black text-[#1E293B]">?{p.value.toLocaleString()}</span>
                    </div>
                ))}
                <div className="border-t border-[#F1F5F9] mt-2 pt-2 flex justify-between">
                    <span className="text-[11px] font-black text-[#0085db] uppercase">Total</span>
                    <span className="text-[12px] font-black text-[#0085db]">?{total.toLocaleString()}</span>
                </div>
            </div>
        );
    };

    return (
        <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-4 h-full">
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Approved Expenses</p>
                    <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-0.5">
                        Rs. {totalForYear.toLocaleString()}
                    </h3>
                </div>
                <select
                    value={selectedYear}
                    onChange={e => setSelectedYear(Number(e.target.value))}
                    className="h-9 px-3 pr-8 text-[13px] font-bold text-[#2A3547] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 cursor-pointer"
                >
                    {years.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-2">
                {userNames.map((name, i) => (
                    <div key={name} className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: USER_PALETTE[i % USER_PALETTE.length] }}></div>
                        <span className="text-[12px] font-semibold text-[#64748B]">{name}</span>
                    </div>
                ))}
            </div>

            {/* Chart */}
            <div className="flex-1" style={{ minHeight: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 4, right: 4, left: -10, bottom: 0 }} barSize={18}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={formatY} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                        <ReTooltip content={<CustomTooltip />} cursor={{ fill: '#F8FAFC' }} />
                        {userNames.map((name, i) => (
                            <Bar key={name} dataKey={name} stackId="a" fill={USER_PALETTE[i % USER_PALETTE.length]}
                                radius={i === userNames.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]} />
                        ))}
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

const CategoryDonutChart = ({ expenses }) => {
    const totals = { Transportation: 0, Food: 0, Accommodation: 0, 'Local Travel': 0, Miscellaneous: 0, Other: 0 };
    expenses.forEach(exp => {
        const cats = getCategoryAmountsFromExpense(exp);
        Object.keys(totals).forEach(k => { totals[k] += cats[k] || 0; });
    });

    const grandTotal = Object.values(totals).reduce((s, v) => s + v, 0);
    // Keep defined order, only show categories that have a value
    const data = CATEGORY_ORDER
        .map(name => ({ name, value: totals[name] || 0 }))
        .filter(d => d.value > 0);

    // semi-circle: startAngle=180, endAngle=0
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

    return (
        <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-4 h-full">
            <div>
                <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Expense Categories</p>
                <h3 className="text-[26px] font-black text-[#1E293B] leading-none mt-0.5">
                    Rs. {grandTotal.toLocaleString()}
                </h3>
            </div>

            {data.length === 0 ? (
                <div className="flex-1 flex items-center justify-center">
                    <p className="text-[#94A3B8] text-sm font-semibold">No category data yet</p>
                </div>
            ) : (
                <>
                    {/* Semi-circle donut */}
                    <div style={{ height: 200, position: 'relative' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={data}
                                    cx="50%" cy="85%"
                                    startAngle={180} endAngle={0}
                                    innerRadius={70} outerRadius={110}
                                    paddingAngle={3}
                                    dataKey="value"
                                    labelLine={false}
                                    label={renderLabel}
                                >
                                    {data.map((entry) => (
                                        <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] || '#9ca3af'} />
                                    ))}
                                </Pie>
                                <ReTooltip content={<CatTooltip />} />
                            </PieChart>
                        </ResponsiveContainer>
                        {/* Centre label */}
                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-center pb-1">
                            <p className="text-[22px] font-black text-[#1E293B] leading-none">₹{grandTotal >= 1000 ? `${(grandTotal / 1000).toFixed(1)}k` : grandTotal}</p>
                            <p className="text-[9px] font-black text-[#94A3B8] uppercase tracking-widest">Total</p>
                        </div>
                    </div>

                    {/* Legend with progress bars */}
                    <div className="flex flex-col gap-3 mt-2">
                        {data.map(({ name, value }) => {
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
    );
};



const UserWiseSpending = ({ expenses }) => {
    const [timeRange, setTimeRange] = useState('month'); // 'day', 'week', 'month', 'year'
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedDay, setSelectedDay] = useState(null); // null = All week, 1-7 = Mon-Sun

    const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    const aggregatedData = useMemo(() => {
        const now = new Date();
        const currentYear = now.getFullYear();

        // Base filters
        let filtered = [];

        if (timeRange === 'day') {
            const startOfToday = new Date(currentYear, now.getMonth(), now.getDate());
            filtered = expenses.filter(e => new Date(e.startDate) >= startOfToday);
        }
        else if (timeRange === 'week') {
            // Find start of current week (Monday)
            const d = new Date(now);
            const day = d.getDay();
            const diff = d.getDate() - day + (day === 0 ? -6 : 1);
            const startOfWeek = new Date(d.setDate(diff));
            startOfWeek.setHours(0, 0, 0, 0);

            filtered = expenses.filter(e => {
                const ed = new Date(e.startDate);
                const isInWeek = ed >= startOfWeek;
                if (!isInWeek) return false;
                if (selectedDay === null) return true;

                // selectedDay is 1-7 (Mon-Sun)
                // ed.getDay() is 0-6 (Sun-Sat)
                const jsDay = ed.getDay() === 0 ? 7 : ed.getDay();
                return jsDay === selectedDay;
            });
        }
        else if (timeRange === 'month') {
            filtered = expenses.filter(e => {
                const ed = new Date(e.startDate);
                return ed.getMonth() === selectedMonth && ed.getFullYear() === currentYear;
            });
        }
        else if (timeRange === 'year') {
            filtered = expenses.filter(e => new Date(e.startDate).getFullYear() === currentYear);
        }

        const map = {};
        filtered.forEach(exp => {
            const uid = exp.user?.id || 'unknown';
            const name = exp.user ? `${exp.user.firstName} ${exp.user.lastName}` : 'Unknown';
            if (!map[uid]) map[uid] = { name, total: 0 };
            map[uid].total += (exp.totalAmount || 0);
        });

        return Object.values(map)
            .sort((a, b) => b.total - a.total)
            .slice(0, 5);
    }, [expenses, timeRange, selectedMonth, selectedDay]);

    const maxTotal = useMemo(() => {
        const val = Math.max(...aggregatedData.map(d => d.total), 0);
        return val === 0 ? 1 : val;
    }, [aggregatedData]);

    return (
        <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col gap-5 h-full border border-[#F1F5F9]">
            <div className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">User Spending</p>
                        <h3 className="text-[20px] font-black text-[#1E293B] mt-0.5">Top Spenders</h3>
                    </div>
                    <div className="flex bg-[#F1F5F9] p-1 rounded-xl">
                        {['day', 'week', 'month', 'year'].map(r => (
                            <button
                                key={r}
                                onClick={() => {
                                    setTimeRange(r);
                                    if (r !== 'month') setSelectedMonth(new Date().getMonth());
                                    if (r !== 'week') setSelectedDay(null);
                                }}
                                className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all ${timeRange === r ? 'bg-white text-[#0085db] shadow-sm' : 'text-[#64748B] hover:text-[#1E293B]'
                                    }`}
                            >
                                {r}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Sub-filters */}
                {timeRange === 'month' && (
                    <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                        {MONTH_NAMES.map((m, idx) => (
                            <button
                                key={m}
                                onClick={() => setSelectedMonth(idx)}
                                className={`shrink-0 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all ${selectedMonth === idx ? 'bg-[#0085db] text-white shadow-md' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
                                    }`}
                            >
                                {m}
                            </button>
                        ))}
                    </div>
                )}

                {timeRange === 'week' && (
                    <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                        <button
                            onClick={() => setSelectedDay(null)}
                            className={`shrink-0 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all ${selectedDay === null ? 'bg-[#0085db] text-white shadow-md' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
                                }`}
                        >
                            All Week
                        </button>
                        {DAY_NAMES.map((d, idx) => (
                            <button
                                key={d}
                                onClick={() => setSelectedDay(idx + 1)}
                                className={`shrink-0 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all ${selectedDay === (idx + 1) ? 'bg-[#0085db] text-white shadow-md' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
                                    }`}
                            >
                                {d}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {aggregatedData.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-10 opacity-60">
                    <FiUser className="text-slate-300 mb-2" size={32} />
                    <p className="text-[13px] font-bold text-card-text">No data for this selection</p>
                </div>
            ) : (
                <div className="flex-1 flex flex-col gap-5">
                    {aggregatedData.map((user, idx) => {
                        const pct = (user.total / maxTotal) * 100;
                        return (
                            <div key={user.name + idx} className="group">
                                <div className="flex justify-between items-center mb-1.5">
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[11px] font-black text-[#0085db] group-hover:bg-[#0085db] group-hover:text-white transition-colors">
                                            {getInitials(user.name.split(' ')[0], user.name.split(' ')[1] || '')}
                                        </div>
                                        <span className="text-[13px] font-bold text-[#475569] truncate max-w-[120px]">{user.name}</span>
                                    </div>
                                    <span className="text-[13px] font-black text-[#1E293B]">Rs. {user.total.toLocaleString()}</span>
                                </div>
                                <div className="h-2 rounded-full bg-[#F4F6FA] overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-[#0085db] transition-all duration-1000 ease-out"
                                        style={{ width: `${pct}%`, opacity: 0.3 + (pct / 100) * 0.7 }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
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
                    <p className="text-white text-[9px] md:text-[15px] font-bold uppercase tracking-widest opacity-90 truncate">{title}</p>
                </div>
            </div>
        </div>
    );
};

const ToggleSwitch = ({ activeMode, setMode, leftLabel, rightLabel, leftMode, rightMode }) => {
    return (
        <div className="flex items-center bg-slate-100 p-1.5 rounded-[20px] border border-slate-200 shadow-inner w-full md:w-auto overflow-hidden">
            <button
                onClick={() => setMode(leftMode)}
                className={`flex-1 md:flex-none px-6 py-2.5 rounded-[16px] text-[12px] font-black uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-2 ${activeMode === leftMode ? 'bg-white text-[#0085db] shadow-md scale-100' : 'text-slate-500 hover:text-slate-800'
                    }`}
            >
                {activeMode === leftMode && <FiCheck className="animate-in zoom-in duration-300" />}
                {leftLabel}
            </button>
            <button
                onClick={() => setMode(rightMode)}
                className={`flex-1 md:flex-none px-6 py-2.5 rounded-[16px] text-[12px] font-black uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-2 ${activeMode === rightMode ? 'bg-white text-[#0085db] shadow-md scale-100' : 'text-slate-500 hover:text-slate-800'
                    }`}
            >
                {activeMode === rightMode && <FiCheck className="animate-in zoom-in duration-300" />}
                {rightLabel}
            </button>
        </div>
    );
};

const ApprovedExpenses = () => {
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const isMidRange = useMediaQuery('(min-width: 900px) and (max-width: 1145px)');
    const [expenses, setExpenses] = useState([]);
    const [filteredExpenses, setFilteredExpenses] = useState([]);
    const [users, setUsers] = useState([]);
    const [totalUsersCount, setTotalUsersCount] = useState(0);
    const [selectedUser, setSelectedUser] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filterMode, setFilterMode] = useState('all'); // roles logic filter
    const [expandedRow, setExpandedRow] = useState(null);
    const navigate = useNavigate();
    const authUser = useSelector((state) => state.auth.user);
    const [isToggleCompact, setIsToggleCompact] = useState(() => window.innerWidth < 310);

    useEffect(() => {
        const check = () => setIsToggleCompact(window.innerWidth < 310);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);

    // ── Sort state ──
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

    useEffect(() => {
        const check = () => setIsToggleCompact(window.innerWidth < 310);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);

    const toggleRow = (id) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    // Initial Filter Mode Logic based on role/dept
    useEffect(() => {
        if (authUser) {
            // Managers and Accounts Staff get specific toggle defaults
            if (authUser.role === 'MANAGER' || (authUser.role === 'STAFF' && authUser.department === 'Accounts')) {
                setFilterMode('all');
            }
        }
    }, [authUser]);

    useEffect(() => {
        if (authUser) {
            const isAuthorized =
                ['ADMIN', 'SUPERADMIN', 'CEO', 'MANAGER', 'STAFF'].includes(authUser.role) ||
                authUser.department === 'Accounts';

            if (!isAuthorized) {
                navigate('/expenses_dashboard');
            }
        }
    }, [navigate, authUser]);

    useEffect(() => {
        fetchApprovedExpenses();
        const fetchAllUsers = async () => {
            try {
                // status=all ensures inactive users are included in count
                // limit=1 is enough — we only need pagination.totalUsers
                const res = await userAPI.getUsers({ status: 'all', limit: 1 });
                const total = res.data?.data?.pagination?.totalUsers ?? 0;
                setTotalUsersCount(total);
            } catch (_) { /* non-critical */ }
        };
        fetchAllUsers();
    }, []);

    const fetchApprovedExpenses = async () => {
        try {
            setLoading(true);
            const response = await expensesAPI.getExpenses({ status: 'approved', onlyExtracted: 'true' });
            const parsedExpenses = (response.data.expenses || []).map(exp => {
                let daily = exp.dailyExpenses;
                if (typeof daily === 'string') {
                    try { daily = JSON.parse(daily); } catch { daily = []; }
                }
                return { ...exp, dailyExpenses: daily || [] };
            });

            setExpenses(parsedExpenses);
            setFilteredExpenses(parsedExpenses);

            const uniqueUsers = Array.from(
                new Map(
                    parsedExpenses
                        .filter((exp) => exp.user)
                        .map((exp) => [exp.user.id, exp.user])
                ).values()
            );
            setUsers(uniqueUsers);
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Failed to fetch approved expenses');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let result = expenses;

        // Role-based filtering logic
        if (filterMode === 'mine') {
            result = result.filter(exp => Number(exp.user?.id ?? exp.userId) === Number(authUser.id));
        } else if (filterMode === 'employees') {
            // Manager seeing their employees
            result = result.filter(exp => Number(exp.user?.id ?? exp.userId) !== Number(authUser.id));
        } else if (filterMode === 'accounts_staff') {
            // Accounts Manager seeing their staff
            result = result.filter(exp => exp.user?.department === 'Accounts' && Number(exp.user?.id ?? exp.userId) !== Number(authUser.id));
        } else if (filterMode === 'other_depts') {
            // Accounts Manager seeing other departments
            result = result.filter(exp => exp.user?.department !== 'Accounts');
        } else if (filterMode === 'others') {
            // Accounts Staff seeing what they processed (non-own)
            result = result.filter(exp => Number(exp.user?.id ?? exp.userId) !== Number(authUser.id));
        }

        if (selectedUser) {
            result = result.filter(exp => exp.user?.id === Number(selectedUser));
        }
        if (searchTerm) {
            result = result.filter(exp =>
                exp.purpose?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (`${exp.user?.firstName} ${exp.user?.lastName}`).toLowerCase().includes(searchTerm.toLowerCase())
            );
        }
        setFilteredExpenses(result);
    }, [selectedUser, searchTerm, expenses, filterMode, authUser]);

    const calculateTotalAmount = (expense) => {
        const daily = Array.isArray(expense.dailyExpenses) ? expense.dailyExpenses : [];
        return daily.reduce((sum, day) => sum + (day.dailyTotal || 0), 0);
    };

    const sortedExpenses = useMemo(() => {
        const arr = [...filteredExpenses];
        arr.sort((a, b) => {
            let cmp = 0;
            if (sortBy === 'name') {
                const nameA = a.user ? `${a.user.firstName} ${a.user.lastName}` : '';
                const nameB = b.user ? `${b.user.firstName} ${b.user.lastName}` : '';
                cmp = nameA.localeCompare(nameB);
            } else if (sortBy === 'amount') {
                cmp = (Number(a.totalAmount) || 0) - (Number(b.totalAmount) || 0);
            } else if (sortBy === 'purpose') {
                cmp = String(a.tripPurpose || '').localeCompare(String(b.tripPurpose || ''));
            } else { // 'date' — sorts by trip start date
                const dateA = new Date(a.startDate || 0);
                const dateB = new Date(b.startDate || 0);
                cmp = dateA - dateB;
            }
            return sortOrder === 'asc' ? cmp : -cmp;
        });
        return arr;
    }, [filteredExpenses, sortBy, sortOrder]);

    const isAccountsManager = authUser?.role === 'MANAGER' && authUser?.department === 'Accounts';
    const isDeptManager = authUser?.role === 'MANAGER' && authUser?.department !== 'Accounts';
    const isAccountsStaff = authUser?.role === 'STAFF' && authUser?.department === 'Accounts';

    // Global-view roles: CEO, Admin, Accounts Manager, Accounts Staff
    const isGlobalView =
        authUser?.role === 'CEO' ||
        authUser?.role === 'ADMIN' ||
        isAccountsManager ||
        isAccountsStaff;
    const isRegularStaff = authUser?.role === 'STAFF' && !isAccountsStaff;

    // KPI helpers
    const kpiNow = new Date();
    const isCurrentMonth = (exp) => {
        const d = new Date(exp.created_at || exp.createdAt || exp.startDate);
        return d.getMonth() === kpiNow.getMonth() && d.getFullYear() === kpiNow.getFullYear();
    };
    const sumAmount = (arr) => arr.reduce((s, e) => s + (e.totalAmount || 0), 0);

    // Global view computations
    const totalApprovedAmount = sumAmount(expenses);
    const currentMonthTotalAmount = sumAmount(expenses.filter(isCurrentMonth));

    // Dept Manager computations (backend auto-scopes totalUsersCount to dept for MANAGERs)
    const deptExpenses = expenses.filter(e =>
        e.user?.department && authUser?.department &&
        e.user.department.trim().toLowerCase() === authUser.department.trim().toLowerCase()
    );
    const deptTotalAmount = sumAmount(deptExpenses);
    const deptCurrentMonthAmount = sumAmount(deptExpenses.filter(isCurrentMonth));

    // Regular Staff computations — use user.id (API has no top-level userId field)
    const myExpenses = expenses.filter(e => Number(e.user?.id ?? e.userId) === Number(authUser?.id));
    const myTotalAmount = sumAmount(myExpenses);
    const myCurrentMonthAmount = sumAmount(myExpenses.filter(isCurrentMonth));

    // Build card config based on role
    let kpiCards;
    if (isGlobalView) {
        kpiCards = [
            { title: 'Total Users', value: totalUsersCount || '₹', icon: FiUsers, color: '#00c853' },
            { title: 'Total Approved Amount', value: `₹${totalApprovedAmount.toLocaleString()}`, icon: FiDollarSign, color: '#ffae1f' },
            { title: 'This Month Amount', value: `₹${currentMonthTotalAmount.toLocaleString()}`, icon: FiClock, color: '#5D87FF' },
        ];
    } else if (isDeptManager) {
        kpiCards = [
            { title: 'Dept. Users', value: totalUsersCount || '₹', icon: FiUsers, color: '#00c853' },
            { title: 'Total Approved Amount', value: `₹${deptTotalAmount.toLocaleString()}`, icon: FiDollarSign, color: '#ffae1f' },
            { title: 'This Month Amount', value: `₹${deptCurrentMonthAmount.toLocaleString()}`, icon: FiClock, color: '#5D87FF' },
        ];
    } else {
        // Regular Staff
        kpiCards = [
            { title: 'Total Approved Amount', value: `₹${myTotalAmount.toLocaleString()}`, icon: FiDollarSign, color: '#00c853' },
            { title: 'This Month Amount', value: `₹${myCurrentMonthAmount.toLocaleString()}`, icon: FiClock, color: '#ffae1f' },
            { title: 'Total Approved', value: myExpenses.length, icon: FiCheckCircle, color: '#5D87FF' },
        ];
    }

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
                    <div className={`flex items-center ${isUltraCompact ? 'gap-3' : 'gap-6'}`}>
                        <div className={`flex items-center justify-center bg-transparent ${isUltraCompact ? 'w-14 h-14' : 'w-24 h-24'}`}>
                            <img
                                src="/assets/Approved Expenses.svg"
                                className="w-full h-full object-contain"
                                alt="Approved Expenses Logo"
                            />
                        </div>
                        <div>
                            <h1 className={`${isUltraCompact ? 'text-[22px]' : 'text-[32px]'} md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none`}>Approved Expenses</h1>
                            <p className={`${isUltraCompact ? 'text-[11px] mt-1' : 'text-base mt-2'} text-[#64748B] md:text-lg font-medium`}>
                                A comprehensive list of all verified and approved expense reports.
                            </p>
                        </div>
                    </div>
                    <div className="hidden md:flex gap-4 w-full md:w-auto">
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
                    {kpiCards.map((card, idx) => (
                        <StatCard
                            key={card.title}
                            title={card.title}
                            value={card.value}
                            icon={card.icon}
                            cornerPatternColor={card.color}
                            className={idx === 2 ? 'col-span-2 md:col-span-1' : ''}
                        />
                    ))}
                </div>

                {/* Export Button for Mobile (moved below cards) */}
                <div className="flex md:hidden justify-center pt-2">
                    <button
                        onClick={() => console.log('Exporting...')}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-white text-card-text border border-eef0f8 rounded-xl text-sm font-bold hover:bg-gray-50 transition-all shadow-sm w-full"
                    >
                        <FiDownload className="text-brand" /> Export Data
                    </button>
                </div>

                {/* Main Content Area */}
                <div className="bg-white rounded-card shadow-card overflow-hidden">
                    {/* Toolbar */}
                    <div className="p-8 border-b border-[#E2E8F0] flex flex-col xl:flex-row justify-between gap-6 bg-[#F8FAFC]/50 backdrop-blur-sm">
                        <div className="flex flex-col md:flex-row items-start md:items-center gap-4 flex-1">
                            <div className="relative flex-1 max-w-md group">
                                <FiSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-[#64748B] group-focus-within:text-[#0085db] transition-colors" />
                                <input
                                    type="text"
                                    placeholder="Search by purpose, location or name..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full h-[60px] pl-14 pr-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text placeholder:text-[#94A3B8]/60 focus:ring-4 focus:ring-[#0085db]/5 focus:border-[#0085db] focus:bg-white transition-all outline-none"
                                />
                            </div>

                            {/* Conditional Toggle or Select based on Role */}
                            <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
                                {isAccountsManager ? (
                                    <div className="w-full md:w-[280px]">
                                        <CustomTailwindSelect
                                            value={filterMode}
                                            onChange={(e) => setFilterMode(e.target.value)}
                                            label="Filter Mode"
                                            options={[
                                                { value: 'all', label: 'All Approved Expenses' },
                                                { value: 'mine', label: 'My Approved Expenses' },
                                                { value: 'accounts_staff', label: 'Employee Expenses (Accounts)' },
                                                { value: 'other_depts', label: 'Other Employee Expenses' }
                                            ]}
                                        />
                                    </div>
                                ) : (isDeptManager || isAccountsStaff) && (
                                    <ToggleSwitch
                                        activeMode={filterMode}
                                        setMode={setFilterMode}
                                        leftLabel={isDeptManager ? "Employee Expenses" : "Other Expenses"}
                                        rightLabel="My Approved Expenses"
                                        leftMode={isDeptManager ? "employees" : "others"}
                                        rightMode="mine"
                                    />
                                )}

                                <div className="w-full md:w-64">
                                    <CustomTailwindSelect
                                        value={selectedUser}
                                        onChange={(e) => setSelectedUser(e.target.value)}
                                        label="Select Employee"
                                        options={[
                                            { value: '', label: 'All Employees' },
                                            ...users.map(u => ({ value: String(u.id), label: `${u.firstName} ${u.lastName}` }))
                                        ]}
                                    />
                                </div>

                                {authUser?.role === 'CEO' && (
                                    <div className="w-full">
                                        <ToggleSwitch
                                            activeMode={filterMode}
                                            setMode={setFilterMode}
                                            leftLabel={isToggleCompact ? "Others" : "Other Employees"}
                                            rightLabel={isToggleCompact ? "My Expenses" : "Own Approved Expenses"}
                                            leftMode="others"
                                            rightMode="mine"
                                        />
                                    </div>
                                )}

                                {(filterMode !== 'all' || selectedUser || searchTerm) && (
                                    <button
                                        onClick={() => {
                                            setFilterMode('all');
                                            setSelectedUser('');
                                            setSearchTerm('');
                                        }}
                                        className="h-[60px] px-6 text-brand font-bold text-xs uppercase tracking-widest hover:bg-brand/5 rounded-2xl transition-all"
                                    >
                                        Clear All
                                    </button>
                                )}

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
                                                { key: 'date', label: 'Trip Start Date' },
                                                { key: 'amount', label: 'Amount' },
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
                    </div>

                    {/* Table Section */}
                    <div className="overflow-x-auto">
                        {filteredExpenses.length === 0 ? (
                            <div className="text-center py-24 bg-white">
                                <div className="w-24 h-24 bg-slate-50 rounded-[32px] flex items-center justify-center mx-auto mb-6 border border-slate-100 shadow-inner">
                                    <FiCheckCircle className="w-12 h-12 text-[#94A3B8]" />
                                </div>
                                <h3 className="text-2xl font-black text-card-text uppercase tracking-tight">No Results Found</h3>
                                <p className="text-[#64748B] font-medium mt-2 max-w-xs mx-auto">We couldn't find any approved expenses matching your current filters.</p>
                                <button
                                    onClick={() => { setFilterMode('all'); setSelectedUser(''); setSearchTerm(''); }}
                                    className="mt-8 px-8 py-3 bg-[#0085db] text-white rounded-full font-black text-xs uppercase tracking-[0.2em] shadow-lg shadow-brand/20 hover:scale-105 transition-all"
                                >
                                    Reset Filters
                                </button>
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse min-w-full">
                                <thead className="bg-[#0085db]">
                                    <tr>
                                        <th className={`px-2 md:px-8 py-5 text-[11px] font-black text-white uppercase tracking-[0.2em] ${isUltraCompact ? 'w-[30%]' : 'w-[40%]'} md:w-auto`}>Employee</th>
                                        <th className="px-2 md:px-8 py-5 text-[11px] font-black text-white uppercase tracking-[0.2em] hidden sm:table-cell">Purpose & Location</th>
                                        <th className={`px-1 md:px-8 py-5 text-[11px] font-black text-white uppercase tracking-[0.2em] ${isUltraCompact ? 'w-[35%]' : 'w-[30%]'} md:w-auto`}>Period</th>
                                        <th className={`px-2 md:px-8 py-5 text-[11px] font-black text-white uppercase tracking-[0.2em] ${isUltraCompact ? 'w-[35%]' : 'w-[30%]'} md:w-auto`}>Amount</th>
                                        <th className="hidden xl:table-cell px-8 py-5 text-[11px] font-black text-white uppercase tracking-[0.2em]">Approval Details</th>
                                        <th className="hidden xl:table-cell px-8 py-5 text-[11px] font-black text-white uppercase tracking-[0.2em] text-right">Actions</th>
                                        <th className="hidden sm:table-cell xl:hidden px-2 py-5 w-10" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {sortedExpenses.map((expense) => {
                                        const isExpanded = expandedRow === expense.id;
                                        return (
                                            <React.Fragment key={expense.id}>
                                                <tr
                                                    className={`group hover:bg-slate-50/80 transition-all border-b border-[#F1F5F9] cursor-pointer ${isExpanded ? 'bg-slate-50/50' : 'last:border-0'}`}
                                                    onClick={() => { if (window.innerWidth < 1146) toggleRow(expense.id); }}
                                                >
                                                    <td className={`py-6 ${isUltraCompact ? 'px-1' : 'px-4'} md:px-8`}>
                                                        <div className={`flex items-center ${isUltraCompact ? 'gap-1' : 'gap-2'} md:gap-4`}>
                                                            <div className="relative shrink-0">
                                                                <div className={`${isUltraCompact ? 'w-8 h-8' : 'w-10 h-10'} md:w-12 md:h-12 rounded-2xl border-2 border-white shadow-md group-hover:scale-110 transition-transform duration-300 bg-[#0085db] text-white flex items-center justify-center text-[11px] md:text-[13px] font-black uppercase`}>
                                                                    {getInitials(expense.user?.firstName, expense.user?.lastName)}
                                                                </div>
                                                                <div className={`absolute -bottom-1 -right-1 ${isUltraCompact ? 'w-2.5 h-2.5' : 'w-3 h-3 md:w-5 md:h-5'} bg-emerald-500 border-2 border-white rounded-full shadow-sm`}></div>
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className={`${isUltraCompact ? 'text-[10px]' : 'text-[12px]'} md:text-[14px] font-black text-card-text group-hover:text-[#0085db] transition-colors leading-tight truncate`}>
                                                                    {expense.user ? `${expense.user.firstName} ${expense.user.lastName}` : 'N/A'}
                                                                </p>
                                                                <span className={`text-[#64748B] ${isUltraCompact ? 'text-[8px]' : 'text-[9px]'} md:text-[10px] font-black uppercase tracking-widest mt-1 block truncate`}>
                                                                    {expense.user?.department || 'N/A'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="hidden sm:table-cell px-4 md:px-8 py-6">
                                                        <div className="flex flex-col gap-1">
                                                            <div className="flex items-center gap-1.5 text-[#64748B]">
                                                                <FiLayers size={12} className="text-[#94A3B8]" />
                                                                <div>
                                                                    <p className="text-[13px] font-black text-card-text group-hover:text-[#0085db] transition-colors uppercase leading-none mb-1">{expense.tripPurpose}</p>
                                                                    <span className="text-[#64748B] text-[11px] font-black uppercase tracking-wider italic">{String(expense.cityLocation ?? '').substring(0, 8).toUpperCase()}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className={`py-6 ${isUltraCompact ? 'px-1' : 'px-2'} md:px-8`}>
                                                        <div className="space-y-1 md:space-y-2">
                                                            <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-2 text-[#475569]">
                                                                <div className="hidden md:flex w-7 h-7 bg-slate-100 rounded-lg items-center justify-center">
                                                                    <FiCalendar className="text-[#0085db]" size={14} />
                                                                </div>
                                                                <span className={`${isUltraCompact ? 'text-[9px]' : 'text-[10px]'} md:text-[12px] font-black uppercase tracking-tighter whitespace-nowrap`}>
                                                                    <span className="md:hidden text-[#64748B] block text-[8px] opacity-70">Duration</span>
                                                                    {format(new Date(expense.startDate), 'dd MMM')} - {format(new Date(expense.endDate), 'dd MMM')}
                                                                </span>
                                                            </div>
                                                            <span className={`inline-block text-[#64748B] ${isUltraCompact ? 'text-[8px] px-1 py-0' : 'text-[9px] px-2 py-0.5'} md:text-[10px] font-black uppercase tracking-[0.1em] bg-slate-50 md:px-3 md:py-1 rounded-full border border-slate-100 whitespace-nowrap`}>
                                                                {expense.duration} Days
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className={`py-6 ${isUltraCompact ? 'px-1' : 'px-4'} md:px-8`}>
                                                        <div className="flex items-center justify-between gap-1">
                                                            <div className="flex flex-col">
                                                                <span className={`${isUltraCompact ? 'text-[11px]' : 'text-[14px]'} md:text-[16px] font-black text-[#0085db] whitespace-nowrap`}>
                                                                    ₹{expense.totalAmount.toLocaleString()}
                                                                </span>
                                                                <span className="hidden md:block text-[10px] font-black text-emerald-600 uppercase tracking-widest mt-1">Net Paid</span>
                                                            </div>
                                                            {/* Chevron: only for mobile (<640px) — mid-range uses separate th/td column */}
                                                            <div className="sm:hidden text-[#94A3B8] shrink-0">
                                                                {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="hidden xl:table-cell px-8 py-6">
                                                        <div className="bg-[#F8FAFC] p-3 rounded-2xl border border-[#E2E8F0] w-fit">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-8 h-8 rounded-xl bg-white shadow-sm flex items-center justify-center">
                                                                    <FiCheckCircle className="text-emerald-500" size={16} />
                                                                </div>
                                                                <div>
                                                                    <p className="text-[11px] font-black text-card-text uppercase tracking-tight">
                                                                        {expense.approver ? `${expense.approver.firstName}` : 'Accounts Team'}
                                                                    </p>
                                                                    <p className="text-[9px] font-bold text-[#64748B] uppercase tracking-[0.05em] opacity-60">Verified & Released</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="hidden xl:table-cell px-8 py-6 text-right">
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${expense.id}`); }}
                                                            className="inline-flex items-center gap-3 px-6 py-3 bg-white text-[#0085db] border-2 border-slate-100 hover:border-[#0085db] hover:bg-[#0085db] hover:text-white rounded-2xl text-[11px] font-black transition-all uppercase tracking-widest group/btn shadow-sm active:scale-95"
                                                        >
                                                            <FiEye className="group-hover/btn:rotate-12 transition-transform" size={16} />
                                                            Details
                                                        </button>
                                                    </td>
                                                    {/* Chevron td: visible sm to xl (640px–1279px) */}
                                                    <td className="hidden sm:table-cell xl:hidden px-2 py-6 text-center w-10">
                                                        <div className="text-[#94A3B8]">
                                                            {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                        </div>
                                                    </td>
                                                </tr>
                                                {/* Expanded Row — shows for both mobile (<768px) and mid-range (768px-1145px) */}
                                                {isExpanded && (
                                                    <tr className="xl:hidden bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">
                                                        <td colSpan={5} className="px-4 py-4">
                                                            <div className="flex flex-col gap-3">
                                                                {/* Purpose & Location — only shown in expand for mobile (hidden sm+) */}
                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm sm:hidden">
                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Purpose</span>
                                                                    <div className="text-right">
                                                                        <p className="text-[12px] font-extrabold text-[#1E293B] uppercase leading-none mb-1">{expense.tripPurpose}</p>
                                                                        <span className="text-[10px] font-black text-[#64748B] uppercase italic">{String(expense.cityLocation ?? '').substring(0, 15)}</span>
                                                                    </div>
                                                                </div>

                                                                {/* Approval Details — show for mid-range and mobile */}
                                                                <div className="flex justify-between items-center bg-[#F8FAFC] p-3 rounded-xl border border-emerald-100 shadow-sm">
                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Verification</span>
                                                                    <div className="flex items-center gap-2">
                                                                        <FiCheckCircle className="text-emerald-500" size={14} />
                                                                        <p className="text-[11px] font-black text-emerald-700 uppercase tracking-tight">
                                                                            {expense.approver ? `${expense.approver.firstName}` : 'Accounts Team'}
                                                                        </p>
                                                                    </div>
                                                                </div>

                                                                {/* Actions — show for mid-range and mobile */}
                                                                <div className="flex justify-end mt-2">
                                                                    <button
                                                                        onClick={() => navigate(`/my_expenses/${expense.id}`)}
                                                                        className="w-full py-3 bg-[#0085db] text-white rounded-xl flex items-center justify-center gap-2 hover:bg-[#FF9F80] transition-colors font-bold text-[11px] uppercase tracking-wider shadow-sm"
                                                                    >
                                                                        <FiEye size={16} /> View Full Report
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
                    <div className="px-8 py-6 bg-slate-50 border-t border-[#F1F5F9] flex flex-col md:flex-row justify-between items-center gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-2 h-2 bg-[#0085db] rounded-full animate-pulse"></div>
                            <p className="text-[#64748B] text-[11px] font-black uppercase tracking-[0.2em]">
                                Found {filteredExpenses.length} Records In This View
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <button className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#94A3B8] hover:text-[#0085db] hover:border-[#0085db] transition-all cursor-not-allowed">
                                <FiClock size={16} className="rotate-180" />
                            </button>
                            <button className="px-5 h-10 rounded-xl bg-[#0085db] text-white flex items-center justify-center text-[11px] font-black uppercase tracking-widest shadow-lg shadow-brand/20">
                                1
                            </button>
                            <button className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#94A3B8] hover:text-[#0085db] hover:border-[#0085db] transition-all">
                                <FiClock size={16} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Analytics Section */}
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 md:gap-8">
                    <MonthlyBarChart expenses={isGlobalView ? expenses : isDeptManager ? deptExpenses : myExpenses} />
                    <CategoryDonutChart expenses={isGlobalView ? expenses : isDeptManager ? deptExpenses : myExpenses} />
                    <UserWiseSpending expenses={isGlobalView ? expenses : isDeptManager ? deptExpenses : myExpenses} />
                </div>

            </div>
        </div>
    );
};

export default ApprovedExpenses;
