import React, { useMemo, useState, useEffect } from "react";
import { FiUser } from "react-icons/fi";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Legend,
} from "recharts";
import { expensesAPI } from "../../services/api"; // must expose getApprovedRequests(params) — see note below

/* ────────────────────────────────────────────────────────────────────────
 * `requestsAPI.getApprovedRequests` should call GET /api/request-sheet,
 * e.g.:
 *
 *   getApprovedRequests: (params) => api.get("/request-sheet", { params }),
 *
 * pointing at the route in requestSheet.route.js.
 * ──────────────────────────────────────────────────────────────────────── */

const PIE_COLORS = ['#4472c4', '#c5221f', '#137333', '#f9a825', '#8e24aa', '#00838f', '#6d4c41', '#e91e63'];

const formatCurrency = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const fmtDate = (d) => {
    if (!d) return '-';
    try { return new Date(d).toLocaleDateString('en-GB'); }
    catch { return d; }
};

// Indian FY: Apr–Mar. e.g. Jul 2024 or Feb 2025 -> "24-25"
const getFY = (dateStr) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const startYear = m >= 4 ? y : y - 1;
    return `${String(startYear).slice(-2)}-${String(startYear + 1).slice(-2)}`;
};

const generateColumnLetters = (n) => Array.from({ length: n }, (_, i) => {
    let num = i, s = '';
    do { s = String.fromCharCode(65 + (num % 26)) + s; num = Math.floor(num / 26) - 1; } while (num >= 0);
    return s;
});

/* Fetch every page of approved requests from the backend. */
export const fetchApprovedRequests = async () => {
    const limit = 100;
    let page = 1;
    let all = [];

    while (true) {
        const res = await expensesAPI.getOverallRequests({ page, limit });
        const data = res?.data;
        if (!data?.success) break;

        all = all.concat(data.requests || []);

        if (!data.pages || page >= data.pages) break;
        page += 1;
    }

    return all;
};

/* Normalize backend records into the row shape this sheet renders. */
export const buildRequestRows = (records) => records.map((rec) => ({
    id: rec.id,
    userName: rec.userName || 'Unknown',
    dept: rec.dept || '-',
    tripPurpose: rec.tripPurpose || '-',
    from: rec.from || '-',
    to: rec.to || '-',
    fromDate: rec.startDate,
    toDate: rec.endDate,
    fy: getFY(rec.startDate),
    advanceReq: Number(rec.advanceReq) || 0,
    travelReq: Number(rec.travelReq) || 0,
    accommodationReq: Number(rec.accommodationReq) || 0,
}));

/* ────────────────────────────────────────────────────────────────────────
 * SHARED UI PIECES
 * ──────────────────────────────────────────────────────────────────────── */
const StatCard = ({ label, value, color = '#1967d2', bg = '#eef2fb' }) => (
    <div className="rounded-lg border border-[#e0e0e0] px-5 py-4 shadow-sm" style={{ background: bg }}>
        <p className="text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] mb-1">{label}</p>
        <p className="text-2xl font-black" style={{ color }}>{value}</p>
    </div>
);

const UserFilterDropdown = ({ users, value, onChange }) => (
    <div className="flex items-center gap-2 bg-white border border-[#dadce0] rounded-lg px-3 py-1.5">
        <FiUser size={13} className="text-[#5f6368] flex-shrink-0" />
        <select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="text-xs font-bold text-[#334155] bg-transparent focus:outline-none cursor-pointer max-w-[220px]"
        >
            <option value="all">All Users</option>
            {users.map((u) => (
                <option key={u} value={u}>{u}</option>
            ))}
        </select>
    </div>
);

/* Per-user analytics: total advance / travel / accommodation, plus a
 * year-wise (FY) pie chart of total request amounts. */
const UserRequestAnalyticsPanel = ({ userRows, user }) => {
    const totalAdvance = useMemo(() => userRows.reduce((s, r) => s + r.advanceReq, 0), [userRows]);
    const totalTravel = useMemo(() => userRows.reduce((s, r) => s + r.travelReq, 0), [userRows]);
    const totalAccommodation = useMemo(() => userRows.reduce((s, r) => s + r.accommodationReq, 0), [userRows]);

    const yearlyData = useMemo(() => {
        const map = {};
        userRows.forEach((r) => {
            const amt = r.advanceReq + r.travelReq + r.accommodationReq;
            map[r.fy] = (map[r.fy] || 0) + amt;
        });
        return Object.keys(map).sort().map((fy) => ({ name: fy, value: map[fy] }));
    }, [userRows]);

    const hasYearlyData = yearlyData.some((d) => d.value > 0);

    return (
        <div className="border-t-2 border-[#e0e0e0] bg-[#fafbfc] p-6">
            <h3 className="text-sm font-black text-[#1a1a1a] mb-4">
                {user} <span className="font-semibold text-[#5f6368]">— Request Analytics</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 max-w-3xl">
                <StatCard label="Total Advance Amount" value={formatCurrency(totalAdvance)} color="#1967d2" bg="#e8f0fe" />
                <StatCard label="Total Travel Request" value={formatCurrency(totalTravel)} color="#c5221f" bg="#fce8e6" />
                <StatCard label="Total Accommodation Request" value={formatCurrency(totalAccommodation)} color="#137333" bg="#e6f4ea" />
            </div>

            <div className="bg-white border border-[#e0e0e0] rounded-lg p-4 max-w-2xl">
                <div className="text-[12px] italic font-bold text-[#334155] mb-3">
                    Year-wise Total Requests (Advance + Travel + Accommodation)
                </div>
                {hasYearlyData ? (
                    <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                            <Pie
                                data={yearlyData}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                outerRadius={100}
                                label={({ name, value }) => `${name}: ${formatCurrency(value)}`}
                            >
                                {yearlyData.map((entry, index) => (
                                    <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip formatter={(v) => formatCurrency(v)} />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                ) : (
                    <p className="text-center text-xs text-[#5f6368] italic py-10">No request data available.</p>
                )}
            </div>
        </div>
    );
};

/* ────────────────────────────────────────────────────────────────────────
 * TABLE — Advance / Travel / Accommodation Requests (spreadsheet-style)
 * ──────────────────────────────────────────────────────────────────────── */
const COLUMNS = [
    { key: 'sno', label: 'S.No', align: 'center' },
    { key: 'userName', label: 'User Name', align: 'left' },
    { key: 'tripPurpose', label: 'Trip Purpose', align: 'left' },
    { key: 'from', label: 'From', align: 'left' },
    { key: 'to', label: 'To', align: 'left' },
    { key: 'fromDate', label: 'Start Date', align: 'left' },
    { key: 'toDate', label: 'End Date', align: 'left' },
    { key: 'advanceReq', label: 'Advance Req', align: 'right' },
    { key: 'travelReq', label: 'Travel Req', align: 'right' },
    { key: 'accommodationReq', label: 'Accommodation Req', align: 'right' },
];

const COLUMN_LETTERS = generateColumnLetters(COLUMNS.length);
const AMOUNT_KEYS = ['advanceReq', 'travelReq', 'accommodationReq'];

const cellDisplay = (col, row) => {
    if (AMOUNT_KEYS.includes(col.key)) return formatCurrency(row[col.key]);
    if (col.key === 'fromDate' || col.key === 'toDate') return fmtDate(row[col.key]);
    return row[col.key] ?? '-';
};

const RequestTable = ({ rows, users, selectedUser, onUserChange }) => {
    const filteredRows = useMemo(
        () => (selectedUser === 'all' ? rows : rows.filter((r) => r.userName === selectedUser)),
        [rows, selectedUser]
    );

    const displayRows = useMemo(() => filteredRows.map((r, idx) => ({ ...r, sno: idx + 1 })), [filteredRows]);

    const totals = useMemo(() => displayRows.reduce((t, r) => ({
        advanceReq: t.advanceReq + r.advanceReq,
        travelReq: t.travelReq + r.travelReq,
        accommodationReq: t.accommodationReq + r.accommodationReq,
    }), { advanceReq: 0, travelReq: 0, accommodationReq: 0 }), [displayRows]);

    return (
        <div>
            <div className="flex items-center justify-end px-4 py-2 border-b border-[#e0e0e0] bg-[#fafafa]">
                <UserFilterDropdown users={users} value={selectedUser} onChange={onUserChange} />
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse" style={{ minWidth: 1100 }}>
                    <thead>
                        <tr className="bg-[#f8f9fa] border-b border-[#e0e0e0]">
                            <th className="w-8 min-w-[32px] border-r border-[#e0e0e0] bg-[#f8f9fa]" />
                            {COLUMN_LETTERS.map((col) => (
                                <th key={col} className="px-2 py-1 text-center text-[10px] font-bold text-[#5f6368] border-r border-[#e0e0e0]">{col}</th>
                            ))}
                        </tr>
                        <tr className="bg-[#f1f3f4] border-b border-[#e0e0e0]">
                            <td className="w-8 min-w-[32px] border-r border-[#e0e0e0] text-center text-[10px] font-bold text-[#5f6368] py-2">1</td>
                            {COLUMNS.map((col) => (
                                <th
                                    key={col.key}
                                    className="px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.05em] text-[#444] border-r border-[#e0e0e0] last:border-r-0 whitespace-nowrap"
                                >
                                    {col.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {displayRows.length === 0 && (
                            <tr>
                                <td className="w-8 border-r border-[#e0e0e0] text-center text-[11px] text-[#bbb] py-3">2</td>
                                <td colSpan={COLUMNS.length} className="px-4 py-8 text-[#5f6368] font-semibold italic">
                                    No approved requests found.
                                </td>
                            </tr>
                        )}
                        {displayRows.map((row, idx) => (
                            <tr
                                key={row.id ?? idx}
                                className="border-b border-[#e0e0e0] last:border-0 hover:bg-[#f8f9fa] transition-colors"
                                style={{ background: idx % 2 === 0 ? '#fff' : '#fafafa' }}
                            >
                                <td className="w-8 min-w-[32px] border-r border-[#e0e0e0] text-center text-[11px] font-semibold text-[#bbb] py-2">{idx + 2}</td>
                                {COLUMNS.map((col) => (
                                    <td
                                        key={col.key}
                                        className={`px-3 py-2 border-r border-[#e0e0e0] last:border-r-0 whitespace-nowrap ${
                                            col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                                        } text-[#444]`}
                                    >
                                        {cellDisplay(col, row)}
                                    </td>
                                ))}
                            </tr>
                        ))}

                        {displayRows.length > 0 && (
                            <tr className="bg-[#f1f3f4] border-t-2 border-[#e0e0e0]">
                                <td className="w-8 border-r border-[#e0e0e0]" />
                                <td colSpan={7} className="px-3 py-2 border-r border-[#e0e0e0] font-black text-[11px] uppercase tracking-[0.1em] text-[#5f6368]">
                                    GRAND TOTAL
                                </td>
                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#1967d2]">{formatCurrency(totals.advanceReq)}</td>
                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#c5221f]">{formatCurrency(totals.travelReq)}</td>
                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#137333]">{formatCurrency(totals.accommodationReq)}</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {selectedUser !== 'all' && (
                <UserRequestAnalyticsPanel userRows={filteredRows} user={selectedUser} />
            )}
        </div>
    );
};

/* ────────────────────────────────────────────────────────────────────────
 * MAIN — self-contained sheet: fetches its own data, owns its own state.
 * Drop this in as the third tab in SheetExpenses.jsx.
 * ──────────────────────────────────────────────────────────────────────── */
const SheetRequest = ({ onDataLoaded }) => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [records, setRecords] = useState([]);
    const [selectedUser, setSelectedUser] = useState('all');

    const loadData = async () => {
        try {
            setLoading(true);
            setError('');
            const data = await fetchApprovedRequests();
            setRecords(data);
        } catch (err) {
            setError(err?.response?.data?.message || 'Failed to load approved requests.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadData(); }, []);

    const rows = useMemo(() => buildRequestRows(records), [records]);

    const uniqueUsers = useMemo(
        () => Array.from(new Set(rows.map((r) => r.userName))).sort(),
        [rows]
    );

    useEffect(() => {
        if (onDataLoaded) {
            onDataLoaded(rows);
        }
    }, [rows, onDataLoaded]);

    if (loading) {
        return <div className="flex items-center justify-center h-full text-[#5f6368] text-sm font-semibold py-16">Loading approved requests…</div>;
    }

    if (error) {
        return <div className="flex items-center justify-center h-full text-[#c5221f] text-sm font-semibold py-16">{error}</div>;
    }

    return (
        <RequestTable
            rows={rows}
            users={uniqueUsers}
            selectedUser={selectedUser}
            onUserChange={setSelectedUser}
        />
    );
};

export default SheetRequest;
