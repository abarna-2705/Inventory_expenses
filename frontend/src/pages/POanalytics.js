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
import { useMediaQuery } from '@mui/material';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const USER_PALETTE = ['#6979f8', '#f59e0b', '#16a34a', '#ef4444', '#8b5cf6', '#14b8a6', '#f97316', '#0ea5e9'];
const PIE_COLORS_DELIVERED = ['#16a34a', '#22c55e', '#4ade80', '#86efac', '#bbf7d0'];
const PIE_COLORS_PENDING = ['#f59e0b', '#fb923c', '#f97316', '#fbbf24', '#fde68a'];
const SUPPLIER_PALETTE = ['#6979f8', '#f59e0b', '#16a34a', '#ef4444', '#8b5cf6', '#14b8a6', '#f97316', '#0ea5e9', '#e879f9', '#84cc16'];

const formatCurrency = (value) =>
    Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

const SectionCard = ({ title, subtitle, children }) => (
    <div className="bg-white rounded-[24px] shadow-card p-6 flex flex-col h-full border border-[#F1F5F9]">
        <div className="mb-4">
            <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">{subtitle}</p>
            <h3 className="text-[22px] font-black text-[#1E293B] leading-tight mt-1">{title}</h3>
        </div>
        <div className="flex-1">{children}</div>
    </div>
);

const CustomPieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
    if (percent < 0.04) return null;
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.55;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    return (
        <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central"
            style={{ fontSize: 11, fontWeight: 800 }}>
            {`${(percent * 100).toFixed(0)}%`}
        </text>
    );
};

const POanalytics = () => {
    const [year, setYear] = useState(String(new Date().getFullYear()));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [analytics, setAnalytics] = useState({
        approvedMonthlyUserwise: [],
        supplierWise: [],
    });
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    useEffect(() => {
        const loadAnalytics = async () => {
            try {
                setLoading(true);
                setError('');
                const response = await inventoryAPI.getPOAnalytics(year);
                setAnalytics(response?.data?.data || {});
            } catch (err) {
                setError(err?.response?.data?.message || 'Failed to load PO analytics');
            } finally {
                setLoading(false);
            }
        };
        loadAnalytics();
    }, [year]);

    // ── Left chart: monthly user-wise approved POs ──────────────────────────
    const monthlyApproved = useMemo(() => {
        const raw = analytics?.approvedMonthlyUserwise || [];
        const byMonth = new Map();
        const users = new Set();

        raw.forEach((row) => {
            const month = String(row.month || '').padStart(2, '0');
            const monthIndex = Number(month) - 1;
            const monthLabel = MONTH_NAMES[monthIndex] || month;
            const userKey = (row.userName || 'Unknown').trim() || `User #${row.createdBy}`;
            users.add(userKey);

            if (!byMonth.has(month)) {
                byMonth.set(month, { month, monthLabel, approvedAmount: 0, approvedCount: 0 });
            }
            const current = byMonth.get(month);
            const count = Number(row.approvedCount || 0);
            const amount = Number(row.approvedAmount || 0);
            current[userKey] = (current[userKey] || 0) + count;
            current.approvedAmount += amount;
            current.approvedCount += count;
        });

        const allMonthRows = [];
        for (let i = 1; i <= 12; i++) {
            const monthStr = String(i).padStart(2, '0');
            const monthLabel = MONTH_NAMES[i - 1];
            allMonthRows.push(
                byMonth.get(monthStr) || { month: monthStr, monthLabel, approvedAmount: 0, approvedCount: 0 }
            );
        }

        const userKeys = Array.from(users).sort();
        return {
            rows: allMonthRows,
            userKeys,
            totalAmount: allMonthRows.reduce((s, r) => s + Number(r.approvedAmount || 0), 0),
            totalCount: allMonthRows.reduce((s, r) => s + Number(r.approvedCount || 0), 0),
        };
    }, [analytics]);

    // ── Right chart: supplier-wise pie data ─────────────────────────────────
    const supplierData = useMemo(() => {
        const raw = analytics?.supplierWise || [];
        const filtered = raw.filter((r) => Number(r.totalPOs || 0) > 0);

        const totalPOs = filtered.reduce((s, r) => s + Number(r.totalPOs || 0), 0);
        const totalDelivered = filtered.reduce((s, r) => s + Number(r.deliveredCount || 0), 0);
        const totalPending = filtered.reduce((s, r) => s + Number(r.pendingCount || 0), 0);
        const totalAmount = filtered.reduce((s, r) => s + Number(r.totalAmount || 0), 0);
        const totalDelivAmt = filtered.reduce((s, r) => s + Number(r.deliveredAmount || 0), 0);
        const totalPendingAmt = filtered.reduce((s, r) => s + Number(r.pendingAmount || 0), 0);

        // Pie: each supplier slice = totalPOs (colour = unique per supplier)
        const pieRows = filtered.map((r) => ({
            name: r.supplierName || `Supplier #${r.supplierId}`,
            totalPOs: Number(r.totalPOs || 0),
            deliveredCount: Number(r.deliveredCount || 0),
            pendingCount: Number(r.pendingCount || 0),
            totalAmount: Number(r.totalAmount || 0),
            deliveredAmount: Number(r.deliveredAmount || 0),
            pendingAmount: Number(r.pendingAmount || 0),
        }));

        // Delivery status donut: 2 slices only
        const statusPie = [
            { name: 'Delivered', value: totalDelivered, amount: totalDelivAmt },
            { name: 'Pending', value: totalPending, amount: totalPendingAmt },
        ].filter((s) => s.value > 0);

        return { pieRows, statusPie, totalPOs, totalDelivered, totalPending, totalAmount, totalDelivAmt, totalPendingAmt };
    }, [analytics]);

    const kpiData = useMemo(() => ({
        totalApprovedPOs: monthlyApproved.totalCount,
        totalApprovedAmt: monthlyApproved.totalAmount,
        totalSuppliers: supplierData.pieRows.length,
        totalDelivered: supplierData.totalDelivered,
        totalPending: supplierData.totalPending,
        totalPOAmount: supplierData.totalAmount,
    }), [monthlyApproved, supplierData]);

    return (
        <div className="bg-page min-h-screen p-4 md:p-8" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <div className="max-w-[1600px] mx-auto space-y-6">

                {/* ── Header ── */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Purchase Order Analytics</p>
                        <h1 className="text-[28px] font-black text-[#1E293B] leading-tight mt-1">PO Overview</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-[11px] font-black text-[#64748B] uppercase tracking-widest">Year</span>
                        <select
                            value={year}
                            onChange={(e) => setYear(e.target.value)}
                            className="h-10 px-3 pr-8 text-[13px] font-bold text-[#2A3547] bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 cursor-pointer"
                        >
                            {Array.from({ length: 5 }, (_, i) => {
                                const y = new Date().getFullYear() - i;
                                return <option key={y} value={String(y)}>{y}</option>;
                            })}
                        </select>
                    </div>
                </div>

                {/* ── KPI Cards ── */}
                <div className={`grid gap-4 ${isIphoneCompact ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-6'}`}>
                    {[
                        { label: 'Approved POs', value: kpiData.totalApprovedPOs, sub: 'Total count', color: '#6979f8' },
                        { label: 'Approved Amount', value: `Rs. ${formatCurrency(kpiData.totalApprovedAmt)}`, sub: 'From PO items', color: '#0ea5e9' },
                        { label: 'Suppliers', value: kpiData.totalSuppliers, sub: 'With active POs', color: '#8b5cf6' },
                        { label: 'Delivered POs', value: kpiData.totalDelivered, sub: 'Received / Closed', color: '#16a34a' },
                        { label: 'Pending POs', value: kpiData.totalPending, sub: 'Not yet delivered', color: '#f59e0b' },
                        { label: 'Total PO Value', value: `Rs. ${formatCurrency(kpiData.totalPOAmount)}`, sub: 'All supplier POs', color: '#ef4444' },
                    ].map((kpi) => (
                        <div key={kpi.label} className="bg-white rounded-[18px] border border-[#EAF0F8] shadow-sm p-4">
                            <p className="text-[10px] font-black uppercase tracking-widest text-[#64748B]">{kpi.label}</p>
                            <h2 className="text-[22px] font-black mt-1" style={{ color: kpi.color }}>{kpi.value}</h2>
                            <p className="text-[11px] font-bold text-[#94A3B8] mt-1">{kpi.sub}</p>
                        </div>
                    ))}
                </div>

                {error && (
                    <div className="rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 font-semibold">{error}</div>
                )}

                {loading && (
                    <div className="text-center py-12 text-[#94A3B8] font-bold text-sm">Loading analytics…</div>
                )}

                {!loading && (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

                        {/* ── LEFT: Monthly user-wise approved PO bar chart ── */}
                        <SectionCard subtitle="Monthly Approved PO" title="User-wise Count with Amount">
                            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                                <div className="flex flex-wrap gap-3">
                                    {monthlyApproved.userKeys.map((key, i) => (
                                        <div key={key} className="flex items-center gap-1.5">
                                            <div className="w-2.5 h-2.5 rounded-full" style={{ background: USER_PALETTE[i % USER_PALETTE.length] }} />
                                            <span className="text-[11px] font-bold text-[#64748B]">{key}</span>
                                        </div>
                                    ))}
                                </div>
                                <span className="text-[12px] font-black text-[#0085db]">
                                    Rs. {formatCurrency(monthlyApproved.totalAmount)}
                                </span>
                            </div>
                            <div style={{ height: 300 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart data={monthlyApproved.rows} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                                        <XAxis
                                            dataKey="monthLabel"
                                            axisLine={false} tickLine={false}
                                            tick={{ fontSize: 11, fontWeight: 700, fill: '#94A3B8' }}
                                        />
                                        <YAxis
                                            yAxisId="left"
                                            allowDecimals={false}
                                            axisLine={false} tickLine={false}
                                            tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }}
                                        />
                                        <YAxis
                                            yAxisId="right"
                                            orientation="right"
                                            axisLine={false} tickLine={false}
                                            tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                                            tick={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8' }}
                                        />
                                        <Tooltip
                                            cursor={{ fill: '#F8FAFC' }}
                                            formatter={(value, name) =>
                                                name === 'approvedAmount'
                                                    ? [`Rs. ${formatCurrency(value)}`, 'Total Amount']
                                                    : [value, name]
                                            }
                                        />
                                        <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                                        {monthlyApproved.userKeys.map((key, i) => (
                                            <Bar
                                                key={key}
                                                yAxisId="left"
                                                dataKey={key}
                                                stackId="approvedCount"
                                                name={key}
                                                fill={USER_PALETTE[i % USER_PALETTE.length]}
                                                radius={i === monthlyApproved.userKeys.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                                            />
                                        ))}
                                        <Line
                                            yAxisId="right"
                                            type="monotone"
                                            dataKey="approvedAmount"
                                            name="approvedAmount"
                                            stroke="#0085db"
                                            strokeWidth={2}
                                            dot={{ r: 3, fill: '#0085db' }}
                                        />
                                    </ComposedChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Monthly summary table */}
                            {monthlyApproved.totalCount === 0 ? (
                                <p className="text-center text-[12px] text-[#94A3B8] font-semibold mt-4">No approved POs for {year}</p>
                            ) : (
                                <div className="mt-4 overflow-x-auto">
                                    <table className="w-full text-[11px]">
                                        <thead>
                                            <tr className="border-b border-[#F1F5F9]">
                                                <th className="text-left pb-2 font-black text-[#94A3B8] uppercase">Month</th>
                                                <th className="text-right pb-2 font-black text-[#94A3B8] uppercase">POs</th>
                                                <th className="text-right pb-2 font-black text-[#94A3B8] uppercase">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {monthlyApproved.rows.filter((r) => r.approvedCount > 0).map((r) => (
                                                <tr key={r.month} className="border-b border-[#F8FAFC]">
                                                    <td className="py-1.5 font-bold text-[#475569]">{r.monthLabel}</td>
                                                    <td className="py-1.5 text-right font-black text-[#1E293B]">{r.approvedCount}</td>
                                                    <td className="py-1.5 text-right font-bold text-[#0085db]">Rs. {formatCurrency(r.approvedAmount)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </SectionCard>

                        {/* ── RIGHT: Supplier-wise Pie chart ── */}
                        <SectionCard subtitle="Supplier-wise PO Breakdown" title="Delivery Status by Supplier">
                            {supplierData.pieRows.length === 0 ? (
                                <p className="text-center text-[12px] text-[#94A3B8] font-semibold mt-10">No supplier PO data for {year}</p>
                            ) : (
                                <>
                                    {/* Status donut — delivered vs pending */}
                                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_200px] gap-4">
                                        <div style={{ height: 280 }}>
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={supplierData.pieRows}
                                                        dataKey="totalPOs"
                                                        nameKey="name"
                                                        cx="50%"
                                                        cy="50%"
                                                        innerRadius={65}
                                                        outerRadius={105}
                                                        paddingAngle={2}
                                                        labelLine={false}
                                                        label={<CustomPieLabel />}
                                                    >
                                                        {supplierData.pieRows.map((_, i) => (
                                                            <Cell key={i} fill={SUPPLIER_PALETTE[i % SUPPLIER_PALETTE.length]} />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip
                                                        formatter={(value, name, props) => {
                                                            const d = props?.payload;
                                                            return [
                                                                <span key="tip">
                                                                    <b>{value} POs</b>
                                                                    <br />
                                                                    Delivered: {d?.deliveredCount} &nbsp;|&nbsp; Pending: {d?.pendingCount}
                                                                    <br />
                                                                    Amount: Rs. {formatCurrency(d?.totalAmount)}
                                                                </span>,
                                                                name,
                                                            ];
                                                        }}
                                                    />
                                                    {/* Centre label */}
                                                    <text x="50%" y="45%" textAnchor="middle" dominantBaseline="middle"
                                                        style={{ fontSize: 22, fontWeight: 900, fill: '#1E293B' }}>
                                                        {supplierData.totalPOs}
                                                    </text>
                                                    <text x="50%" y="56%" textAnchor="middle" dominantBaseline="middle"
                                                        style={{ fontSize: 10, fontWeight: 700, fill: '#94A3B8', textTransform: 'uppercase' }}>
                                                        Total POs
                                                    </text>
                                                </PieChart>
                                            </ResponsiveContainer>
                                        </div>

                                        {/* Supplier legend list */}
                                        <div className="flex flex-col gap-2 justify-center overflow-y-auto max-h-[280px] pr-1">
                                            {supplierData.pieRows.map((row, i) => (
                                                <div key={row.name} className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                                                    <div className="flex items-center justify-between gap-1 mb-1">
                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                                                style={{ background: SUPPLIER_PALETTE[i % SUPPLIER_PALETTE.length] }} />
                                                            <span className="text-[11px] font-black text-[#475569] truncate">{row.name}</span>
                                                        </div>
                                                        <span className="text-[12px] font-black text-[#1E293B] flex-shrink-0">{row.totalPOs}</span>
                                                    </div>
                                                    <div className="flex justify-between text-[10px] font-bold">
                                                        <span className="text-[#16a34a]">✓ {row.deliveredCount}</span>
                                                        <span className="text-[#f59e0b]">⏳ {row.pendingCount}</span>
                                                        <span className="text-[#0085db]">Rs. {formatCurrency(row.totalAmount)}</span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Delivery status summary strip */}
                                    <div className="mt-5 grid grid-cols-2 gap-3">
                                        <div className="rounded-[14px] bg-[#F0FDF4] border border-[#BBF7D0] p-4">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-[#16a34a]">Delivered</p>
                                            <p className="text-[24px] font-black text-[#15803D] mt-1">{supplierData.totalDelivered}</p>
                                            <p className="text-[11px] font-bold text-[#16a34a] mt-0.5">
                                                Rs. {formatCurrency(supplierData.totalDelivAmt)}
                                            </p>
                                        </div>
                                        <div className="rounded-[14px] bg-[#FFFBEB] border border-[#FDE68A] p-4">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-[#b45309]">Pending</p>
                                            <p className="text-[24px] font-black text-[#D97706] mt-1">{supplierData.totalPending}</p>
                                            <p className="text-[11px] font-bold text-[#f59e0b] mt-0.5">
                                                Rs. {formatCurrency(supplierData.totalPendingAmt)}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Supplier detail table */}
                                    <div className="mt-4 overflow-x-auto">
                                        <table className="w-full text-[11px]">
                                            <thead>
                                                <tr className="border-b border-[#F1F5F9]">
                                                    <th className="text-left pb-2 font-black text-[#94A3B8] uppercase">Supplier</th>
                                                    <th className="text-right pb-2 font-black text-[#94A3B8] uppercase">Total</th>
                                                    <th className="text-right pb-2 font-black text-[#16a34a] uppercase">Delivered</th>
                                                    <th className="text-right pb-2 font-black text-[#f59e0b] uppercase">Pending</th>
                                                    <th className="text-right pb-2 font-black text-[#94A3B8] uppercase">Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {supplierData.pieRows.map((row, i) => (
                                                    <tr key={row.name} className="border-b border-[#F8FAFC]">
                                                        <td className="py-1.5 flex items-center gap-1.5">
                                                            <div className="w-2 h-2 rounded-full flex-shrink-0"
                                                                style={{ background: SUPPLIER_PALETTE[i % SUPPLIER_PALETTE.length] }} />
                                                            <span className="font-bold text-[#475569] truncate max-w-[110px]">{row.name}</span>
                                                        </td>
                                                        <td className="py-1.5 text-right font-black text-[#1E293B]">{row.totalPOs}</td>
                                                        <td className="py-1.5 text-right font-black text-[#16a34a]">{row.deliveredCount}</td>
                                                        <td className="py-1.5 text-right font-black text-[#f59e0b]">{row.pendingCount}</td>
                                                        <td className="py-1.5 text-right font-bold text-[#0085db]">
                                                            Rs. {formatCurrency(row.totalAmount)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            )}
                        </SectionCard>

                    </div>
                )}
            </div>
        </div>
    );
};

export default POanalytics;