import React, { useEffect, useMemo, useState } from 'react';
import {
    Bar,
    CartesianGrid,
    Cell,
    ComposedChart,
    Legend,
    Line,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { inventoryAPI } from '../services/api';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STATUS_ORDER = ['SUBMITTED','APPROVED', 'REJECTED', 'CONVERTED', 'QUOTE_PENDING', 'QUOTE_SUBMITTED', 'QUOTE_APPROVED'];
const QUOTE_ORDER = ['QUOTE_APPROVED', 'QUOTE_PENDING', 'QUOTE_SUBMITTED'];
const USER_PALETTE = ['#6979f8', '#f59e0b', '#16a34a', '#FFB399', '#ef4444', '#8b5cf6', '#14b8a6', '#f97316'];
const PIE_COLORS = ['#6979f8', '#5D87FF', '#16a34a', '#f59e0b', '#f97316', '#ef4444', '#0ea5e9'];

const formatCurrency = (value) =>
    Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });

const formatStatus = (value) => String(value || '').replace(/_/g, ' ');

const SectionCard = ({ title, subtitle, children }) => (
    <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col h-full border border-[#F1F5F9]" style={{ padding: 'clamp(12px, 3vw, 24px)' }}>
        <div className="mb-4">
            <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest" style={{ fontSize: 'clamp(9px, 2.5vw, 11px)' }}>{subtitle}</p>
            <h3 className="text-[22px] font-black text-[#1E293B] leading-tight mt-1" style={{ fontSize: 'clamp(16px, 4.5vw, 22px)' }}>{title}</h3>
        </div>
        <div className="flex-1">{children}</div>
    </div>
);

const PRanalytics = () => {
    const [year, setYear] = useState(String(new Date().getFullYear()));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [analytics, setAnalytics] = useState({
        approvedMonthlyUserwise: [],
        statusWise: [],
        departmentWise: [],
        quoteStatusWise: [],
    });

    useEffect(() => {
        const loadAnalytics = async () => {
            try {
                setLoading(true);
                setError('');
                const response = await inventoryAPI.getPRAnalytics(year);
                setAnalytics(response?.data?.data || {});
            } catch (err) {
                setError(err?.response?.data?.message || 'Failed to load PR analytics');
            } finally {
                setLoading(false);
            }
        };

        loadAnalytics();
    }, [year]);

    const monthlyApproved = useMemo(() => {
        const raw = analytics?.approvedMonthlyUserwise || [];
        const byMonth = new Map();
        const users = new Set();

        raw.forEach((row) => {
            const month = String(row.month || '').padStart(2, '0');
            const monthIndex = Number(month) - 1;
            const monthLabel = MONTH_NAMES[monthIndex] || month;
            const userKey = (row.userName || 'Unknown').trim();
            users.add(userKey);

            if (!byMonth.has(month)) {
                byMonth.set(month, {
                    month,
                    monthLabel,
                    approvedAmount: 0,
                    approvedCount: 0,
                });
            }

            const current = byMonth.get(month);
            const count = Number(row.approvedCount || 0);
            const amount = Number(row.approvedAmount || 0);

            current[userKey] = (current[userKey] || 0) + count;
            current.approvedAmount += amount;
            current.approvedCount += count;
        });

        // Create entries for all 12 months
        const allMonthRows = [];
        for (let i = 1; i <= 12; i++) {
            const monthStr = String(i).padStart(2, '0');
            const monthIndex = i - 1;
            const monthLabel = MONTH_NAMES[monthIndex];
            allMonthRows.push(
                byMonth.get(monthStr) || {
                    month: monthStr,
                    monthLabel,
                    approvedAmount: 0,
                    approvedCount: 0,
                }
            );
        }

        const userKeys = Array.from(users).sort();
        return {
            rows: allMonthRows,
            userKeys,
            totalAmount: allMonthRows.reduce((sum, item) => sum + (Number(item.approvedAmount) || 0), 0),
            totalCount: allMonthRows.reduce((sum, item) => sum + (Number(item.approvedCount) || 0), 0),
        };
    }, [analytics]);

    const statusWise = useMemo(() => {
        const raw = analytics?.statusWise || [];
        const index = new Map(raw.map((item) => [item.status, Number(item.count || 0)]));
        return STATUS_ORDER.map((status) => ({ status, count: index.get(status) || 0 }));
    }, [analytics]);

    const departmentWise = useMemo(() => {
        return (analytics?.departmentWise || []).map((item) => ({
            department: item.department || 'Unknown',
            count: Number(item.count || 0),
        }));
    }, [analytics]);

    const quoteWise = useMemo(() => {
        const raw = analytics?.quoteStatusWise || [];
        const index = new Map(raw.map((item) => [item.status, item]));

        return QUOTE_ORDER.map((status) => ({
            status,
            count: Number(index.get(status)?.count || 0),
            totalQuotePrice: Number(index.get(status)?.totalQuotePrice || 0),
        }));
    }, [analytics]);

    const kpiData = useMemo(() => {
        const totalStatusCount = statusWise.reduce((sum, row) => sum + row.count, 0);
        const quoteApproved = quoteWise.find((q) => q.status === 'QUOTE_APPROVED');
        return {
            totalPRs: totalStatusCount,
            approvedPRCount: statusWise.find((row) => row.status === 'QUOTE_APPROVED')?.count || 0,
            approvedAmount: monthlyApproved.totalAmount,
            quoteApprovedCount: quoteApproved?.count || 0,
            quoteApprovedAmount: quoteApproved?.totalQuotePrice || 0,
        };
    }, [statusWise, monthlyApproved, quoteWise]);

    return (
        <div className="bg-page min-h-screen" style={{ padding: 'clamp(0px, 4vw, 32px)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <div className="max-w-[1600px] mx-auto space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                   
                    <div className="flex items-center gap-3">
                        <span className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Year</span>
                        <select
                            value={year}
                            onChange={(e) => setYear(e.target.value)}
                            className="h-10 px-3 pr-8 text-[13px] font-bold text-[#2A3547] bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 cursor-pointer"
                        >
                            {Array.from({ length: 5 }, (_, index) => {
                                const y = new Date().getFullYear() - index;
                                return (
                                    <option key={y} value={String(y)}>
                                        {y}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="bg-white rounded-[18px] border border-[#EAF0F8] shadow-sm p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-[#64748B]">Total PR</p>
                        <h2 className="text-[30px] font-black text-[#1E293B] mt-1">{kpiData.totalPRs}</h2>
                        <p className="text-[11px] font-bold text-[#94A3B8] mt-1">Filtered by selected year</p>
                    </div>
                    <div className="bg-white rounded-[18px] border border-[#EAF0F8] shadow-sm p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-[#64748B]">Approved PR</p>
                        <h2 className="text-[30px] font-black text-[#1E293B] mt-1">{kpiData.approvedPRCount}</h2>
                        <p className="text-[11px] font-bold text-[#22C55E] mt-1">Status = APPROVED</p>
                    </div>
                    <div className="bg-white rounded-[18px] border border-[#EAF0F8] shadow-sm p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-[#64748B]">Approved Amount</p>
                        <h2 className="text-[30px] font-black text-[#1E293B] mt-1">Rs {formatCurrency(kpiData.approvedAmount)}</h2>
                        <p className="text-[11px] font-bold text-[#0EA5E9] mt-1">From Purchase Requests Item</p>
                    </div>
                    <div className="bg-white rounded-[18px] border border-[#EAF0F8] shadow-sm p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-[#64748B]">Quote Approved</p>
                        <h2 className="text-[30px] font-black text-[#1E293B] mt-1">{kpiData.quoteApprovedCount}</h2>
                        <p className="text-[11px] font-bold text-[#F59E0B] mt-1">Rs {formatCurrency(kpiData.quoteApprovedAmount)}</p>
                    </div>
                </div>

                {error && (
                    <div className="rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 font-semibold">{error}</div>
                )}

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <SectionCard
                        subtitle="Monthly Approved PR"
                        title="User-wise Count with Amount"
                    >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '6px', padding: '0 clamp(0px, 1vw, 8px)' }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {monthlyApproved.userKeys.map((userKey, index) => (
                                    <div key={userKey} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: USER_PALETTE[index % USER_PALETTE.length] }}></div>
                                        <span style={{ fontSize: 'clamp(9px, 2.5vw, 11px)', fontWeight: 700, color: '#64748B' }}>{userKey.replace('user_', 'User #')}</span>
                                    </div>
                                ))}
                            </div>
                            <span style={{ fontSize: 'clamp(10px, 2.5vw, 12px)', fontWeight: 900, color: '#0085db', whiteSpace: 'nowrap' }}>Rs {formatCurrency(monthlyApproved.totalAmount)}</span>
                        </div>
                        <div style={{ height: 300 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={monthlyApproved.rows} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                                    <XAxis dataKey="monthLabel" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }} />
                                    <YAxis yAxisId="left" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} />
                                    <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tickFormatter={(v) => `Rs${Math.round(v / 1000)}k`} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} />
                                    <Tooltip
                                        cursor={{ fill: '#F8FAFC' }}
                                        formatter={(value, name) => (name === 'approvedAmount' ? [`Rs ${formatCurrency(value)}`, 'Approved Amount'] : [value, name])}
                                    />
                                    <Legend />
                                    {monthlyApproved.userKeys.map((userKey, index) => (
                                        <Bar
                                            key={userKey}
                                            yAxisId="left"
                                            dataKey={userKey}
                                            stackId="approvedCount"
                                            name={userKey.replace('user_', 'User #')}
                                            fill={USER_PALETTE[index % USER_PALETTE.length]}
                                            radius={index === monthlyApproved.userKeys.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                                        />
                                    ))}
                                    <Line yAxisId="right" type="monotone" dataKey="approvedAmount" />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </SectionCard>

                    <SectionCard
                        subtitle="Status Summary"
                        title="PR Status-wise Distribution"
                    >
                        <div className="grid grid-cols-1 lg:grid-cols-[1fr_180px] gap-3 h-full">
                            <div style={{ height: 300 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={statusWise}
                                            dataKey="count"
                                            nameKey="status"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={70}
                                            outerRadius={108}
                                        >
                                            {statusWise.map((entry, index) => (
                                                <Cell key={entry.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip formatter={(value, _, props) => [value, formatStatus(props?.payload?.status)]} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="flex flex-col gap-2 justify-center">
                                {statusWise.map((row, index) => (
                                    <div key={row.status} className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }}></div>
                                                <span className="text-[11px] font-black text-[#64748B] uppercase">{formatStatus(row.status)}</span>
                                            </div>
                                            <span className="text-[13px] font-black text-[#1E293B]">{row.count}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </SectionCard>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <SectionCard
                        subtitle="Department Breakdown"
                        title="Department-wise PR Created"
                    >
                        <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-3 h-full">
                            <div style={{ height: 300 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={departmentWise}
                                            dataKey="count"
                                            nameKey="department"
                                            cx="50%"
                                            cy="50%"
                                            outerRadius={105}
                                            label={(entry) => `${entry.count}`}
                                        >
                                            {departmentWise.map((entry, index) => (
                                                <Cell key={entry.department} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip formatter={(value, _, props) => [value, props?.payload?.department]} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="flex flex-col gap-2 justify-center">
                                {departmentWise.map((row, index) => (
                                    <div key={row.department}>
                                        <div className="flex items-center justify-between mb-1">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }}></div>
                                                <span className="text-[12px] font-bold text-[#475569]">{row.department}</span>
                                            </div>
                                            <span className="text-[12px] font-black text-[#1E293B]">{row.count}</span>
                                        </div>
                                        <div className="h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                                            <div
                                                className="h-full rounded-full"
                                                style={{
                                                    width: `${Math.min(100, (row.count / Math.max(1, departmentWise[0]?.count || 1)) * 100)}%`,
                                                    background: PIE_COLORS[index % PIE_COLORS.length],
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </SectionCard>

                    <SectionCard
                        subtitle="Quote Pipeline"
                        title="Quote Status Graph"
                    >
                        <div style={{ height: 300 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={quoteWise} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                                    <XAxis
                                        dataKey="status"
                                        tickFormatter={formatStatus}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }}
                                    />
                                    <YAxis yAxisId="left" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} />
                                    <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tickFormatter={(v) => `Rs${Math.round(v / 1000)}k`} tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }} />
                                    <Tooltip
                                        labelFormatter={formatStatus}
                                        formatter={(value, name) => (name === 'totalQuotePrice' ? [`Rs ${formatCurrency(value)}`, 'Total Quote Price'] : [value, 'Quote Count'])}
                                    />
                                    <Legend formatter={(value) => (value === 'count' ? 'Quote Count' : 'Total Quote Price')} />
                                    <Bar yAxisId="left" dataKey="count" fill="#0085db" radius={[6, 6, 0, 0]} />
                                    <Line yAxisId="right" type="monotone" dataKey="totalQuotePrice" stroke="#f59e0b" strokeWidth={2.2} dot={{ r: 3 }} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </SectionCard>
                </div>

                {loading && (
                    <div className="text-sm font-bold text-[#64748B]">Loading PR analytics...</div>
                )}
            </div>
        </div>
    );
};

export default PRanalytics;