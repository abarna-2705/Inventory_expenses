import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { FiImage, FiUser, FiUpload, FiSave, FiX, FiPlus, FiCheckCircle, FiDownload, FiChevronDown, FiChevronUp } from "react-icons/fi";
import { expensesAPI } from "../../services/api";
import * as XLSX from "xlsx";
import { downloadBlob } from "../../utils/mobileDownload";
import { createPortal } from "react-dom";

const formatCurrency = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDate = (value) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString("en-GB");
};

const makeFileUrl = (value) => {
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    const backendOrigin = (process.env.REACT_APP_API_URL || "https://api.inventory.indianrailwayads.com");
    const normalized = value.startsWith("/") ? value : `/${value}`;
    return `${backendOrigin}${normalized}`;
};

const getRechargeKey = (record) => String(
    record?.id ?? `${record?.fullName || ""}-${record?.rechargeDate || ""}-${Number(record?.totalAmount || 0)}`
);

const parseDateSafe = (value) => {
    if (!value) return null;
    const raw = String(value).trim();
    const asDate = new Date(raw);
    if (!Number.isNaN(asDate.getTime())) return asDate;

    const match = raw.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (match) {
        const day = Number(match[1]);
        const month = Number(match[2]);
        const year = Number(match[3]);
        const parsed = new Date(year, month - 1, day);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    return null;
};

const getRechargeTimelineDate = (record) => (
    parseDateSafe(record?.created_at || record?.createdAt || record?.rechargeDate)
);

const getBookingTimelineDate = (record) => (
    parseDateSafe(record?.approvedAt || record?.bookingDate || record?.startDate || record?.date)
);

const HOTEL_MODE_PATTERN = /hotel|room|accommodation|stay/i;

const isHotelBooking = (mode) => HOTEL_MODE_PATTERN.test(String(mode || ""));

const getStayNights = (startDate, endDate) => {
    const start = parseDateSafe(startDate);
    const end = parseDateSafe(endDate);
    if (!start || !end) return null;
    const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : null;
};

const formatTravelRange = (startDate, endDate) => {
    if (!startDate || !endDate) return "-";
    const start = new Date(startDate).toLocaleDateString("en-GB").replace(/\//g, "-");
    const end = new Date(endDate).toLocaleDateString("en-GB").replace(/\//g, "-");
    return `${start} to ${end}`;
};

// Travel Date column: only populated for hotel/room bookings
const getRowTravelDateDisplay = (row) => {
    if (!isHotelBooking(row?.mode)) return "-";
    if (row?.startDate && row?.endDate) return formatTravelRange(row.startDate, row.endDate);
    return row?.travelDate || "-";
};

// No. of Days column: only populated for hotel/room bookings
const getRowStayDaysDisplay = (row) => {
    if (!isHotelBooking(row?.mode)) return "-";
    const nights = getStayNights(row?.startDate, row?.endDate);
    return nights ? `${nights} ${nights === 1 ? "Day" : "Days"}` : "-";
};

const toExcelDateTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const makeExcelSheetName = (label, fallbackIndex) => {
    const raw = String(label || "").trim() || `Sheet ${fallbackIndex}`;
    const cleaned = raw.replace(/[\\/*?:\[\]]/g, " ").replace(/\s+/g, " ").trim();
    const limited = cleaned.slice(0, 31);
    return limited || `Sheet ${fallbackIndex}`;
};

// ── Shared panel content rendered in both mobile modal and desktop dropdown ──
const AccountDetailsContent = ({
    accountDetail, accountHistory, sheetData, latestSheet,
    canCreate, showRechargeForm, setShowRechargeForm,
    form, setForm, saving, handleSave, setRechargeScreenshot, onClose,
}) => (
    <>
        {/* Header */}
        <div className="px-5 py-3 bg-[#f8f9fa] border-b border-slate-100 flex items-center justify-between flex-shrink-0 rounded-t-3xl md:rounded-t-2xl">
            <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Account Details</p>
                <p className="text-sm font-bold text-slate-800">MakeMyTrip</p>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                <FiX size={18} />
            </button>
        </div>

        {/* Scrollable body */}
        <div className="p-4 space-y-4 flex-1 overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
            {accountDetail ? (
                <>
                    <div className="rounded-xl border-2 border-[#0085db] p-4 space-y-3 bg-blue-50/40">
                        <div className="flex items-center justify-between">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#0085db]">Latest Recharge</p>
                            {(() => {
                                const latestKey = getRechargeKey(accountDetail);
                                const latestSheetStatus = sheetData.find((s) => s.key === latestKey);
                                const isCurrent = latestSheet?.key === latestKey;
                                const isCarryFwd = !isCurrent && Number(latestSheetStatus?.closingBalance || 0) > 0;
                                if (isCurrent) return <span className="text-[10px] font-bold bg-[#0085db] text-white px-2 py-0.5 rounded-full">Current</span>;
                                if (isCarryFwd) return <span className="text-[10px] font-bold bg-amber-500 text-white px-2 py-0.5 rounded-full">Carry Forward</span>;
                                return <span className="text-[10px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded-full">Used Up</span>;
                            })()}
                        </div>
                        {(() => {
                            const latestKey = getRechargeKey(accountDetail);
                            const st = sheetData.find((s) => s.key === latestKey) || {
                                carryForward: 0,
                                rechargeAmount: Number(accountDetail?.totalAmount || 0),
                                availableBalance: Number(accountDetail?.totalAmount || 0),
                                spentInSheet: 0,
                                closingBalance: Number(accountDetail?.totalAmount || 0),
                            };
                            return (
                                <>
                                    <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Full Name</p><p className="text-sm font-bold text-slate-900 mt-0.5">{accountDetail.fullName}</p></div>
                                    <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Recharge Amount</p><p className="text-xl font-black text-slate-900 mt-0.5">{formatCurrency(st.rechargeAmount)}</p></div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Carry Forward</p><p className="font-bold text-amber-600 mt-0.5">{formatCurrency(st.carryForward || 0)}</p></div>
                                        <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Available Balance</p><p className="font-black text-sky-600 mt-0.5">{formatCurrency(st.availableBalance || 0)}</p></div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Used In Sheet</p><p className="font-bold text-rose-600 mt-0.5">{formatCurrency(st.spentInSheet || 0)}</p></div>
                                        <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Closing Balance</p><p className="font-black text-emerald-600 mt-0.5">{formatCurrency(st.closingBalance || 0)}</p></div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Recharge Date</p><p className="font-bold text-slate-800 mt-0.5">{formatDate(accountDetail.rechargeDate)}</p></div>
                                        <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Created By</p><p className="font-bold text-slate-800 mt-0.5">{accountDetail.createdBy || "-"}</p></div>
                                    </div>
                                    {accountDetail.rechargeScreenshotPath && (
                                        <a href={makeFileUrl(accountDetail.rechargeScreenshotPath)} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-[#0e5fa8] font-bold text-sm hover:underline">
                                            <FiImage size={14} />View screenshot
                                        </a>
                                    )}
                                </>
                            );
                        })()}
                    </div>

                    {accountHistory.length > 1 && (
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Previous Recharges ({accountHistory.length - 1})</p>
                            {accountHistory.slice(1).map((rec, idx) => {
                                const rechargeSheet = sheetData.find((s) => s.key === getRechargeKey(rec)) || null;
                                const isCarryFwd = Number(rechargeSheet?.closingBalance || 0) > 0;
                                return (
                                    <div key={rec.id || idx} className="rounded-xl border border-slate-200 p-3 space-y-1.5 bg-white">
                                        <div className="flex items-center justify-between">
                                            <p className="text-xs font-bold text-slate-700">{rec.fullName}</p>
                                            <div className="flex items-center gap-2">
                                                {isCarryFwd && <span className="text-[9px] uppercase font-black text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md">Carry Forward</span>}
                                                {!isCarryFwd && <span className="text-[9px] uppercase font-black text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md">Used Up</span>}
                                                <span className="text-[10px] font-bold text-slate-400">{formatDate(rec.rechargeDate)}</span>
                                            </div>
                                        </div>
                                        <p className="text-base font-extrabold text-slate-800">{formatCurrency(rec.totalAmount)}</p>
                                        <p className="text-[11px] font-semibold text-slate-500">Carry {formatCurrency(rechargeSheet?.carryForward || 0)} | Available {formatCurrency(rechargeSheet?.availableBalance || rec.totalAmount)}</p>
                                        <p className="text-[11px] font-semibold text-slate-500">Used {formatCurrency(rechargeSheet?.spentInSheet || 0)} | Closing {formatCurrency(rechargeSheet?.closingBalance || 0)}</p>
                                        {rec.rechargeScreenshotPath && (
                                            <a href={makeFileUrl(rec.rechargeScreenshotPath)} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[#0e5fa8] font-semibold text-xs hover:underline"><FiImage size={12} />View screenshot</a>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {canCreate && (
                        <div className="rounded-xl border border-dashed border-slate-300 p-4 bg-slate-50">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-2">Add New Recharge</p>
                            <button
                                type="button"
                                onClick={() => { setForm((prev) => ({ ...prev, fullName: accountDetail?.fullName || "", totalAmount: "", rechargeDate: "" })); setRechargeScreenshot(null); setShowRechargeForm(true); }}
                                className="w-full h-9 rounded-lg bg-[#0085db] text-white font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2"
                            >
                                <FiUpload size={13} />Add Recharge Details
                            </button>
                        </div>
                    )}

                    {canCreate && showRechargeForm && (
                        <form className="space-y-3" onSubmit={handleSave}>
                            <div className="flex items-center justify-between">
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Recharge Form</p>
                                <button type="button" onClick={() => setShowRechargeForm(false)} className="text-slate-400 hover:text-slate-700"><FiX size={14} /></button>
                            </div>
                            <div><label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Full Name</label><input type="text" value={form.fullName} readOnly className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 font-semibold outline-none cursor-not-allowed" /></div>
                            <div><label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Total Amount</label><input type="number" value={form.totalAmount} onChange={(e) => setForm((prev) => ({ ...prev, totalAmount: e.target.value }))} className="w-full h-10 px-3 rounded-lg border border-slate-200 outline-none focus:border-[#0e5fa8]" placeholder="Enter amount" required /></div>
                            <div><label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Recharge Date</label><input type="date" value={form.rechargeDate} onChange={(e) => setForm((prev) => ({ ...prev, rechargeDate: e.target.value }))} className="w-full h-10 px-3 rounded-lg border border-slate-200 outline-none focus:border-[#0e5fa8]" required /></div>
                            <div><label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Screenshot (optional)</label><input type="file" accept="image/*,.pdf" onChange={(e) => setRechargeScreenshot(e.target.files?.[0] || null)} className="w-full text-sm" /></div>
                            <button type="submit" disabled={saving} className="w-full h-10 rounded-lg bg-[#0085db] text-white font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-60"><FiSave size={14} />{saving ? "Saving..." : "Save Recharge"}</button>
                        </form>
                    )}
                </>
            ) : canCreate ? (
                <form className="space-y-3" onSubmit={handleSave}>
                    <div><label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Full Name</label><input type="text" value={form.fullName} onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))} className="w-full h-10 px-3 rounded-lg border border-slate-200 outline-none focus:border-[#0e5fa8]" placeholder="Account holder name" /></div>
                    <div><label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Total Amount</label><input type="number" value={form.totalAmount} onChange={(e) => setForm((prev) => ({ ...prev, totalAmount: e.target.value }))} className="w-full h-10 px-3 rounded-lg border border-slate-200 outline-none focus:border-[#0e5fa8]" placeholder="100000" /></div>
                    <div><label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Recharge Date</label><input type="date" value={form.rechargeDate} onChange={(e) => setForm((prev) => ({ ...prev, rechargeDate: e.target.value }))} className="w-full h-10 px-3 rounded-lg border border-slate-200 outline-none focus:border-[#0e5fa8]" /></div>
                    <div><label className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Screenshot (optional)</label><input type="file" accept="image/*,.pdf" onChange={(e) => setRechargeScreenshot(e.target.files?.[0] || null)} className="w-full text-sm" /></div>
                    <button type="submit" disabled={saving} className="w-full h-10 rounded-lg bg-[#0085db] text-white font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-60"><FiSave size={14} />{saving ? "Saving..." : "Save"}</button>
                </form>
            ) : (
                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50">
                    <p className="text-sm font-bold text-slate-700">No account details yet.</p>
                    <p className="text-xs text-slate-500 mt-1">Only Finance staff or manager can create the first entry.</p>
                </div>
            )}
        </div>
    </>
);

const MakeMyTripDetail = () => {
    const authUser = useSelector((state) => state.auth.user);
    const dropdownRef = useRef(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [ledger, setLedger] = useState({
        openingAmount: 0,
        totalSpent: 0,
        closingBalance: 0,
        ledgerRows: [],
    });
    const [accountDetail, setAccountDetail] = useState(null);
    const [accountHistory, setAccountHistory] = useState([]);
    const [form, setForm] = useState({
        fullName: "",
        totalAmount: "",
        rechargeDate: "",
    });
    const [rechargeScreenshot, setRechargeScreenshot] = useState(null);
    const [showRechargeForm, setShowRechargeForm] = useState(false);
    const [activeSheetKey, setActiveSheetKey] = useState("__summary__");
    const [expandedRows, setExpandedRows] = useState({});
    const [expandedRecharges, setExpandedRecharges] = useState({});
    const [isIphoneCompact, setIsIphoneCompact] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    useEffect(() => {
        const check = () => {
            setIsIphoneCompact(window.innerWidth <= 301);
            setIsMobile(window.innerWidth < 768);
        };
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);


    useEffect(() => {
        setExpandedRows({});
        setExpandedRecharges({});
    }, [activeSheetKey]);

    const toggleRowExpand = (rowKey) => {
        setExpandedRows((prev) => ({
            ...prev,
            [rowKey]: !prev[rowKey],
        }));
    };

    const toggleRechargeExpand = (rechargeKey) => {
        setExpandedRecharges((prev) => ({
            ...prev,
            [rechargeKey]: !prev[rechargeKey],
        }));
    };

    const role = String(authUser?.role || "").toUpperCase();
    const department = String(authUser?.department || "").toLowerCase();
    const canAccess = role === "CEO" || department === "accounts" || role === "ADMIN";
    const canCreate = department === "accounts" && (role === "STAFF" || role === "MANAGER") || role === "ADMIN";

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setDropdownOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const loadData = async () => {
        if (!canAccess) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const [ledgerRes, accountRes, historyRes] = await Promise.all([
                expensesAPI.getMakeMyTripLedger(),
                expensesAPI.getMakeMyTripAccountDetail(),
                expensesAPI.getMakeMyTripAccountHistory(),
            ]);

            if (ledgerRes?.data?.success) {
                setLedger({
                    openingAmount: ledgerRes.data.openingAmount ?? 0,
                    totalSpent: ledgerRes.data.totalSpent ?? 0,
                    closingBalance: ledgerRes.data.closingBalance ?? 0,
                    ledgerRows: ledgerRes.data.ledgerRows || [],
                });
            } else {
                setError("Unable to load MakeMyTrip ledger.");
            }

            if (accountRes?.data?.success) {
                setAccountDetail(accountRes.data.data || null);
            }

            if (historyRes?.data?.success) {
                setAccountHistory(historyRes.data.data || []);
            }
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to load MakeMyTrip data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [canAccess]);

    const totals = useMemo(() => {
        const rechargeHistory = [...(accountHistory || [])].sort((a, b) => {
            const aTime = getRechargeTimelineDate(a)?.getTime() || 0;
            const bTime = getRechargeTimelineDate(b)?.getTime() || 0;
            return aTime - bTime;
        });

        const bookingRows = Array.isArray(ledger.ledgerRows) ? ledger.ledgerRows : [];
        const totalSpentFromRows = bookingRows.reduce((sum, row) => sum + (Number(row?.amount || 0)), 0);
        const totalSpent = totalSpentFromRows > 0 ? totalSpentFromRows : (Number(ledger.totalSpent) || 0);

        const openingAmount = rechargeHistory.reduce((sum, rec) => sum + (Number(rec?.totalAmount || 0)), 0);
        const closingBalance = openingAmount - totalSpent;

        const rechargeStatusByKey = {};
        let remainingSpend = totalSpent;

        const rechargeBuckets = rechargeHistory.map((rec) => {
            const rechargeKey = getRechargeKey(rec);
            const rechargeAmount = Number(rec?.totalAmount || 0);
            const consumed = Math.min(rechargeAmount, Math.max(remainingSpend, 0));
            const remainingAmount = rechargeAmount - consumed;
            remainingSpend -= consumed;

            rechargeStatusByKey[rechargeKey] = {
                remainingAmount,
                consumed,
                isExpired: remainingAmount <= 0,
            };

            return {
                key: rechargeKey,
                fullName: rec?.fullName || "-",
                totalAmount: rechargeAmount,
                remainingAmount,
                rechargeDate: rec?.rechargeDate || null,
            };
        });

        const activeBucket = rechargeBuckets.find((bucket) => bucket.remainingAmount > 0) || null;
        const fallbackBucket = rechargeBuckets.length > 0 ? rechargeBuckets[rechargeBuckets.length - 1] : null;
        const currentRecharge = activeBucket || fallbackBucket;
        const currentRechargeKey = currentRecharge?.key || null;

        const expiredRechargeTotal = rechargeBuckets.reduce((sum, bucket) => (
            bucket.remainingAmount <= 0 ? sum + bucket.totalAmount : sum
        ), 0);

        const rechargeEvents = rechargeHistory.map((rec, index) => ({
            type: "recharge",
            amount: Number(rec?.totalAmount || 0),
            date: getRechargeTimelineDate(rec),
            index,
        }));

        const bookingEvents = bookingRows
            .map((row, index) => ({
                type: "booking",
                amount: Number(row?.amount || 0),
                date: getBookingTimelineDate(row),
                index,
            }))
            .filter((event) => event.amount > 0);

        const flowEvents = [...rechargeEvents, ...bookingEvents].sort((a, b) => {
            const aTime = a.date?.getTime() || 0;
            const bTime = b.date?.getTime() || 0;
            if (aTime !== bTime) return aTime - bTime;
            if (a.type !== b.type) return a.type === "booking" ? -1 : 1;
            return a.index - b.index;
        });

        let runningBalance = 0;
        const walletSteps = [];

        flowEvents.forEach((event, idx) => {
            if (event.type === "recharge") {
                runningBalance += event.amount;
                walletSteps.push({
                    stepNo: idx + 1,
                    type: "recharge",
                    amount: event.amount,
                    balance: runningBalance,
                });
            } else {
                runningBalance -= event.amount;
                walletSteps.push({
                    stepNo: idx + 1,
                    type: "booking",
                    amount: event.amount,
                    balance: runningBalance,
                });
            }
        });

        return {
            openingAmount,
            totalSpent,
            closingBalance,
            expiredRechargeTotal,
            currentRecharge,
            currentRechargeKey,
            rechargeStatusByKey,
            walletSteps,
        };
    }, [accountHistory, ledger.ledgerRows, ledger.totalSpent]);

    const sheetData = useMemo(() => {
        const rechargeHistory = [...(accountHistory || [])].sort((a, b) => {
            const aTime = getRechargeTimelineDate(a)?.getTime() || 0;
            const bTime = getRechargeTimelineDate(b)?.getTime() || 0;
            return aTime - bTime;
        });

        const bookingRows = Array.isArray(ledger.ledgerRows)
            ? [...ledger.ledgerRows].sort((a, b) => {
                const aTime = getBookingTimelineDate(a)?.getTime() || 0;
                const bTime = getBookingTimelineDate(b)?.getTime() || 0;
                return aTime - bTime;
            })
            : [];

        const flowEvents = [
            ...rechargeHistory.map((rec, index) => ({
                type: "recharge",
                index,
                key: getRechargeKey(rec),
                record: rec,
                amount: Number(rec?.totalAmount || 0),
                date: getRechargeTimelineDate(rec),
            })),
            ...bookingRows.map((row, index) => ({
                type: "booking",
                index,
                row,
                amount: Number(row?.amount || 0),
                date: getBookingTimelineDate(row),
            })),
        ].sort((a, b) => {
            const aTime = a.date?.getTime() || 0;
            const bTime = b.date?.getTime() || 0;
            if (aTime !== bTime) return aTime - bTime;
            if (a.type !== b.type) return a.type === "booking" ? -1 : 1;
            return a.index - b.index;
        });

        let runningBalance = 0;
        let currentSheet = null;
        const sheets = [];

        flowEvents.forEach((event) => {
            if (event.type === "recharge") {
                const carryForward = runningBalance;
                const rechargeAmount = event.amount;
                const availableBalance = carryForward + rechargeAmount;

                currentSheet = {
                    key: event.key,
                    rec: event.record,
                    carryForward,
                    rechargeAmount,
                    availableBalance,
                    spentInSheet: 0,
                    closingBalance: availableBalance,
                    rows: [],
                };

                runningBalance = availableBalance;
                sheets.push(currentSheet);
                return;
            }

            if (!currentSheet || event.amount <= 0) {
                return;
            }

            const balanceBefore = runningBalance;
            runningBalance -= event.amount;
            currentSheet.spentInSheet += event.amount;
            currentSheet.closingBalance = runningBalance;
            currentSheet.rows.push({
                ...event.row,
                _allocated: event.amount,
                _balanceBefore: balanceBefore,
                _runBalance: runningBalance,
            });
        });

        return sheets.map((sheet, index) => ({
            ...sheet,
            rowCount: sheet.rows.length,
            carryOut: sheet.closingBalance,
            sheetNo: index + 1,
        }));
    }, [accountHistory, ledger.ledgerRows]);

    const latestSheet = sheetData.length > 0 ? sheetData[sheetData.length - 1] : null;

    const summary = useMemo(() => ({
        totalRechargeHistory: formatCurrency(totals.openingAmount),
        spent: formatCurrency(totals.totalSpent),
        balance: formatCurrency(totals.closingBalance),
        currentWalletBalance: formatCurrency(latestSheet?.closingBalance ?? totals.closingBalance),
        currentSheetAvailable: formatCurrency(latestSheet?.availableBalance ?? totals.closingBalance),
        currentCarryForward: formatCurrency(latestSheet?.carryForward || 0),
        currentRechargeAmount: formatCurrency(latestSheet?.rechargeAmount || 0),
        currentSheetSpent: formatCurrency(latestSheet?.spentInSheet || 0),
        expiredRechargeTotal: formatCurrency(totals.expiredRechargeTotal || 0),
        formulaText: `${formatCurrency(totals.openingAmount)} - ${formatCurrency(totals.totalSpent)} = ${formatCurrency(totals.closingBalance)}`,
    }), [latestSheet, totals]);

    const handleSave = async (event) => {
        event.preventDefault();
        if (!canCreate) return;

        try {
            setSaving(true);
            setError("");

            const payload = new FormData();
            payload.append("fullName", form.fullName);
            payload.append("totalAmount", form.totalAmount);
            payload.append("rechargeDate", form.rechargeDate);
            if (rechargeScreenshot) {
                payload.append("rechargeScreenshot", rechargeScreenshot);
            }

            const response = await expensesAPI.saveMakeMyTripAccountDetail(payload);
            if (response?.data?.success) {
                setAccountDetail(response.data.data || null);
                setDropdownOpen(false);
                setShowRechargeForm(false);
                setForm({ fullName: "", totalAmount: "", rechargeDate: "" });
                setRechargeScreenshot(null);
                await loadData();
            } else {
                setError(response?.data?.message || "Failed to save account details.");
            }
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to save account details.");
        } finally {
            setSaving(false);
        }
    };

    const handleExportExcel = () => {
        if (loading || error) return;

        const workbook = XLSX.utils.book_new();

        const overviewRows = sheetData.map((sheet, idx) => ({
            "Sheet No": idx + 1,
            "Recharge Name": sheet.rec?.fullName || "-",
            "Recharge Date": formatDate(sheet.rec?.rechargeDate),
            "Carry Forward": Number(sheet.carryForward || 0),
            "Recharge Amount": Number(sheet.rechargeAmount || 0),
            "Available Balance": Number(sheet.availableBalance || 0),
            "Used In Sheet": Number(sheet.spentInSheet || 0),
            "Closing Balance": Number(sheet.closingBalance || 0),
            "Bookings Count": Number(sheet.rowCount || 0),
        }));
        if (overviewRows.length > 0) {
            const overviewSheet = XLSX.utils.json_to_sheet(overviewRows);
            XLSX.utils.book_append_sheet(workbook, overviewSheet, "Summary");
        }

        sheetData.forEach((sheet, idx) => {
            const tableHeader = [
                "S.No",
                "Passenger Name",
                "Mode",
                "Booking Date",
                "Travel Date",
                "No. of Days",
                "From",
                "To",
                "Booking Amount",
                "Balance After",
            ];

            const bookingRows = sheet.rows.map((row) => {
                const travelDate = row.startDate && row.endDate
                    ? `${new Date(row.startDate).toLocaleDateString("en-GB").replace(/\//g, "-")} to ${new Date(row.endDate).toLocaleDateString("en-GB").replace(/\//g, "-")}`
                    : (row.travelDate || "-");

                return [
                    row.sno ?? "",
                    row.passengerName || "-",
                    row.mode || "-",
                    formatDate(row.bookingDate),
                    travelDate,
                    getRowTravelDateDisplay(row),
                    getRowStayDaysDisplay(row),
                    row.from || "-",
                    row.to || "-",
                    Number(row.amount || 0),
                    Number(row._runBalance || 0),
                ];
            });

            const detailsAoa = [
                ["RECHARGE SHEET", sheet.rec?.fullName || ""],
                ["Sheet No", Number(sheet.sheetNo || idx + 1), "", "", "Carry Forward", Number(sheet.carryForward || 0), "Recharge Amount", Number(sheet.rechargeAmount || 0), "Available Balance", Number(sheet.availableBalance || 0), "Used In Sheet", Number(sheet.spentInSheet || 0), "Closing Balance", Number(sheet.closingBalance || 0), "Date", formatDate(sheet.rec?.rechargeDate)],
                [],
                tableHeader,
                ...bookingRows,
            ];

            if (bookingRows.length > 0) {
                detailsAoa.push([
                    "TOTAL",
                    "",
                    "",
                    "",
                    "",
                    "",
                    "",
                    Number(sheet.spentInSheet || 0),
                    Number(sheet.closingBalance || 0),
                ]);
            }

            const detailsSheet = XLSX.utils.aoa_to_sheet(detailsAoa);
            detailsSheet["!cols"] = [
                { wch: 10 },
                { wch: 24 },
                { wch: 12 },
                { wch: 14 },
                { wch: 26 },
                { wch: 14 },
                { wch: 16 },
                { wch: 16 },
                { wch: 16 },
                { wch: 4 },
                { wch: 14 },
                { wch: 16 },
                { wch: 14 },
                { wch: 10 },
                { wch: 14 },
            ];

            const sheetName = makeExcelSheetName(
                `${sheet.rec?.fullName || `Recharge ${idx + 1}`} ${formatDate(sheet.rec?.rechargeDate)}`,
                idx + 1
            );
            XLSX.utils.book_append_sheet(workbook, detailsSheet, sheetName);
        });

        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const fileData = new Blob([excelBuffer], { type: 'application/octet-stream' });
        const timestamp = toExcelDateTime(new Date()).replace(/[/:\s]/g, "-");
        downloadBlob(fileData, `MakeMyTrip-All-Sheets-${timestamp}.xlsx`);
    };

    if (!canAccess) {
        return (
            <div className="p-6 md:p-10">
                <div className="max-w-3xl mx-auto bg-white border border-red-100 rounded-2xl p-8">
                    <h1 className="text-2xl font-black text-slate-800 mb-3">MakeMyTrip Account Details</h1>
                    <p className="text-sm text-red-600 font-semibold">Access restricted. Only Finance Department and CEO can view this page.</p>
                </div>
            </div>
        );
    }

    const activeSheet = sheetData.find((s) => s.key === activeSheetKey) || null;

    return (
        <>
            <style>{`
            @media (min-width: 768px) {
                .makemytrip-root {
                    height: calc(100dvh - 112px);
                    max-height: calc(100dvh - 112px);
                    overflow: hidden;
                }
            }
        `}</style>
            <div className="makemytrip-root md:-mx-6 lg:-mx-8 md:-mb-3 flex flex-col bg-[#f8f9fa]">
                {/* ── Google Sheets top toolbar ── */}
                <div className="flex-shrink-0 bg-white border-b border-[#e0e0e0] px-4 py-2 flex items-center gap-3 shadow-sm overflow-visible min-w-0 z-20">
                    <div className={`flex ${isIphoneCompact ? 'flex-col gap-2' : 'flex-row items-center gap-3'}`}>

                        {/* Row 1 — Image + Title */}
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-10 h-10 flex-shrink-0">
                                <img src="/assets/supplier.svg" alt="MMT" className="w-full h-full object-contain" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <h1 className="text-base font-bold text-[#1a1a1a] leading-tight truncate">MakeMyTrip Account Ledger</h1>
                                <p className="text-[11px] text-[#5f6368] truncate">Travel &amp; accommodation wallet</p>
                            </div>
                        </div>

                        {/* Row 2 — Button + Profile (isIphoneCompact only row, others inline) */}
                        <div className={`flex items-center gap-2 ${isIphoneCompact ? 'w-full justify-between' : ''}`}>
                            <button
                                type="button"
                                onClick={handleExportExcel}
                                disabled={loading || !!error}
                                className={`h-9 ${isIphoneCompact ? 'flex-1' : 'w-9 md:w-auto px-0 md:px-3'} rounded-lg bg-green-600 text-white text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 hover:bg-green-700 disabled:opacity-60 disabled:cursor-not-allowed`}
                                title="Export all sheets as Excel"
                            >
                                <FiDownload size={14} className="flex-shrink-0" />
                                <span className={isIphoneCompact ? 'inline' : 'hidden md:inline'}>Export Excel Sheet</span>
                            </button>

                            {/* Profile — உங்க existing profile component இங்க போடு */}
                            {/* <ProfileComponent /> */}
                        </div>

                    </div>

                    {/* Summary chips */}
                    {!loading && !error && (
                        <div className="hidden md:flex items-center gap-2 ml-2">
                            <div className="flex items-center gap-1.5 bg-[#e8f0fe] text-[#1967d2] rounded-full px-3 py-1 text-xs font-semibold">
                                <span>Total Recharged</span>
                                <span className="font-black">{summary.totalRechargeHistory}</span>
                            </div>
                            <div className="flex items-center gap-1.5 bg-[#fce8e6] text-[#c5221f] rounded-full px-3 py-1 text-xs font-semibold">
                                <span>Used</span>
                                <span className="font-black">{summary.spent}</span>
                            </div>
                            <div className="flex items-center gap-1.5 bg-[#e6f4ea] text-[#137333] rounded-full px-3 py-1 text-xs font-semibold">
                                <span>Balance</span>
                                <span className="font-black">{summary.balance}</span>
                            </div>
                        </div>
                    )}

                    {/* Account details button */}
                    <div className="relative flex-shrink-0 ml-auto" ref={dropdownRef}>
                        <button
                            type="button"
                            onClick={() => setDropdownOpen((prev) => !prev)}
                            className="h-9 w-9 rounded-full bg-[#0085db] text-white flex items-center justify-center hover:bg-[#0070c0] transition-colors"
                            title="Account details"
                        >
                            <FiUser size={16} />
                        </button>

                        {/* ── DESKTOP: anchor dropdown panel ── */}
                        {dropdownOpen && !isMobile && (
                            <div
                                style={{
                                    position: "absolute",
                                    top: "calc(100% + 8px)",
                                    right: "0px",
                                    width: "360px",
                                    maxHeight: "500px",
                                }}
                                className="bg-white border border-slate-200 rounded-2xl shadow-2xl z-[9999] flex flex-col overflow-hidden"
                            >
                                <AccountDetailsContent
                                    accountDetail={accountDetail}
                                    accountHistory={accountHistory}
                                    sheetData={sheetData}
                                    latestSheet={latestSheet}
                                    canCreate={canCreate}
                                    showRechargeForm={showRechargeForm}
                                    setShowRechargeForm={setShowRechargeForm}
                                    form={form}
                                    setForm={setForm}
                                    saving={saving}
                                    handleSave={handleSave}
                                    setRechargeScreenshot={setRechargeScreenshot}
                                    onClose={() => setDropdownOpen(false)}
                                />
                            </div>
                        )}
                    </div>

                    {/* ── MOBILE: full-screen modal ── */}
                    {dropdownOpen && isMobile && createPortal(
                        <div
                            style={{ position: "fixed", inset: 0, zIndex: 9999 }}
                            className="flex flex-col justify-center"
                        >
                            <div
                                className="absolute inset-0 bg-black/50"
                                onClick={() => setDropdownOpen(false)}
                            />
                            <div
                                className="relative bg-white rounded-t-3xl shadow-2xl flex flex-col w-full"
                                style={{ height: "100vh", maxHeight: "100vh" }}   // <-- height, not just maxHeight
                            >
                                <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
                                    <div className="w-10 h-1 bg-slate-300 rounded-full" />
                                </div>
                                <AccountDetailsContent
                                    accountDetail={accountDetail}
                                    accountHistory={accountHistory}
                                    sheetData={sheetData}
                                    latestSheet={latestSheet}
                                    canCreate={canCreate}
                                    showRechargeForm={showRechargeForm}
                                    setShowRechargeForm={setShowRechargeForm}
                                    form={form}
                                    setForm={setForm}
                                    saving={saving}
                                    handleSave={handleSave}
                                    setRechargeScreenshot={setRechargeScreenshot}
                                    onClose={() => setDropdownOpen(false)}
                                />
                            </div>
                        </div>,
                        document.body
                    )}
                </div>



                <div className="flex-1 overflow-auto bg-white" style={{ WebkitOverflowScrolling: 'touch', minHeight: 200 }}>
                    {loading && (
                        <div className="flex items-center justify-center h-full text-[#5f6368] text-sm font-semibold">Loading account data…</div>
                    )}
                    {!loading && error && (
                        <div className="flex items-center justify-center h-full text-[#c5221f] text-sm font-semibold">{error}</div>
                    )}

                    {!loading && !error && (
                        <>
                            {/* ── Summary sheet ── */}
                            {activeSheetKey === "__summary__" && (
                                <div className="p-6 space-y-6 max-w-7xl mx-auto">
                                    {/* Summary cards */}
                                    <div className="grid grid-cols-3 gap-2 sm:gap-4">
                                        {[
                                            { label: "Total Recharge (All Time)", labelMobile: "Total Recharge", value: summary.totalRechargeHistory, color: "#1967d2", bg: "#e8f0fe" },
                                            { label: "Total Used", labelMobile: "Total Used", value: summary.spent, color: "#c5221f", bg: "#fce8e6" },
                                            { label: "Current Balance", labelMobile: "Balance", value: summary.balance, color: "#137333", bg: "#e6f4ea" },
                                        ].map((card) => (
                                            <div key={card.label} className="rounded-lg border border-[#e0e0e0] bg-white p-3 sm:p-5 shadow-sm flex flex-col justify-between">
                                                <div>
                                                    <p className="hidden sm:block text-xs font-semibold text-[#5f6368] mb-2">{card.label}</p>
                                                    <p className="sm:hidden text-[10px] font-semibold text-[#5f6368] mb-1 truncate" title={card.label}>{card.labelMobile}</p>
                                                    <p className="text-xs sm:text-2xl font-black truncate" style={{ color: card.color }} title={card.value}>{card.value}</p>
                                                </div>
                                                <div className="mt-2 sm:mt-3 h-1 sm:h-1.5 rounded-full" style={{ background: card.bg }} />
                                            </div>
                                        ))}
                                    </div>

                                    {/* Per-recharge summary table */}
                                    <div>
                                        <p className="text-xs font-black uppercase tracking-[0.12em] text-[#5f6368] mb-3">Recharge Sheets Overview</p>
                                        <div className="border border-[#e0e0e0] rounded-lg overflow-x-auto">
                                            <table className="w-full text-sm border-collapse" style={{ minWidth: 0 }}>
                                                <thead>
                                                    <tr className="bg-[#f8f9fa] border-b border-[#e0e0e0]">
                                                        <th className="px-3 py-3 text-left text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] w-8">#</th>
                                                        <th className="px-3 py-3 text-left text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368]">Recharge Name</th>
                                                        <th className="px-3 py-3 text-left text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] hidden sm:table-cell">Date</th>
                                                        <th className="px-3 py-3 text-right text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] hidden lg:table-cell">Carry Fwd</th>
                                                        <th className="px-3 py-3 text-right text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368]">Recharge</th>
                                                        <th className="px-3 py-3 text-right text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] hidden lg:table-cell">Available</th>
                                                        <th className="px-3 py-3 text-right text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] hidden lg:table-cell">Used</th>
                                                        <th className="px-3 py-3 text-right text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] hidden lg:table-cell">Closing</th>
                                                        <th className="px-3 py-3 text-center text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] hidden lg:table-cell">Status</th>
                                                        <th className="px-3 py-3 text-center text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] hidden lg:table-cell">Bookings</th>
                                                        <th className="lg:hidden px-3 py-3 text-center text-[11px] font-black uppercase tracking-[0.08em] text-[#5f6368] w-10" />
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {sheetData.length === 0 && (
                                                        <tr><td colSpan={10} className="px-4 py-8 text-center text-[#5f6368] font-semibold">No recharge data found.</td></tr>
                                                    )}
                                                    {sheetData.map((sheet, idx) => {
                                                        const isCurrent = latestSheet?.key === sheet.key;
                                                        const isCarried = !isCurrent && Number(sheet.closingBalance || 0) > 0;
                                                        const isExpanded = !!expandedRecharges[sheet.key];
                                                        return (
                                                            <React.Fragment key={sheet.key}>
                                                                <tr
                                                                    className="border-b border-[#e0e0e0] last:border-0 hover:bg-[#f8f9fa] cursor-pointer transition-colors"
                                                                    style={{ background: isExpanded ? "#e8f0fe" : "#fff" }}
                                                                    onClick={() => {
                                                                        if (window.innerWidth < 1024) {
                                                                            toggleRechargeExpand(sheet.key);
                                                                        } else {
                                                                            setActiveSheetKey(sheet.key);
                                                                        }
                                                                    }}
                                                                >
                                                                    <td className="px-3 py-3 text-[#5f6368] font-semibold">{idx + 1}</td>
                                                                    <td className="px-3 py-3 font-bold text-[#1a1a1a]">{sheet.rec?.fullName || "-"}</td>
                                                                    <td className="px-3 py-3 text-[#444] hidden sm:table-cell">{formatDate(sheet.rec?.rechargeDate)}</td>
                                                                    <td className="px-3 py-3 text-right font-bold text-[#b05700] hidden lg:table-cell">{formatCurrency(sheet.carryForward)}</td>
                                                                    <td className="px-3 py-3 text-right font-bold text-[#1967d2]">{formatCurrency(sheet.rechargeAmount)}</td>
                                                                    <td className="px-3 py-3 text-right font-bold text-[#1a73e8] hidden lg:table-cell">{formatCurrency(sheet.availableBalance)}</td>
                                                                    <td className="px-3 py-3 text-right font-bold text-[#c5221f] hidden lg:table-cell">{formatCurrency(sheet.spentInSheet)}</td>
                                                                    <td className="px-3 py-3 text-right font-bold text-[#137333] hidden lg:table-cell">{formatCurrency(sheet.closingBalance)}</td>
                                                                    <td className="px-3 py-3 text-center hidden lg:table-cell">
                                                                        {isCurrent && <span className="text-[10px] font-black bg-[#e8f0fe] text-[#1967d2] border border-[#1967d2]/30 px-2 py-0.5 rounded-full">Current</span>}
                                                                        {isCarried && <span className="text-[10px] font-black bg-[#fef7e0] text-[#b05700] border border-[#b05700]/30 px-2 py-0.5 rounded-full">Carry Forward</span>}
                                                                        {!isCurrent && !isCarried && <span className="text-[10px] font-black bg-[#fce8e6] text-[#c5221f] border border-[#c5221f]/30 px-2 py-0.5 rounded-full">Used Up</span>}
                                                                    </td>
                                                                    <td className="px-3 py-3 text-center font-bold text-[#444] hidden lg:table-cell">{sheet.rowCount}</td>
                                                                    <td className="lg:hidden px-3 py-3 text-center w-10">
                                                                        <button
                                                                            type="button"
                                                                            className="text-[#0085db] hover:text-[#0070c0] transition-colors p-1"
                                                                            title={isExpanded ? "Collapse details" : "Expand details"}
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                toggleRechargeExpand(sheet.key);
                                                                            }}
                                                                        >
                                                                            {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                                {isExpanded && (
                                                                    <tr className="lg:hidden bg-blue-50/20 border-b border-[#e0e0e0] transition-all">
                                                                        <td colSpan={5} className="px-4 py-3">
                                                                            <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
                                                                                <div className="sm:hidden">
                                                                                    <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Date</span>
                                                                                    <span className="text-[#444] font-semibold">{formatDate(sheet.rec?.rechargeDate)}</span>
                                                                                </div>
                                                                                <div>
                                                                                    <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Carry Forward</span>
                                                                                    <span className="text-[#b05700] font-bold">{formatCurrency(sheet.carryForward)}</span>
                                                                                </div>
                                                                                <div>
                                                                                    <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Available Balance</span>
                                                                                    <span className="text-[#1a73e8] font-bold">{formatCurrency(sheet.availableBalance)}</span>
                                                                                </div>
                                                                                <div>
                                                                                    <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Used In Sheet</span>
                                                                                    <span className="text-[#c5221f] font-bold">{formatCurrency(sheet.spentInSheet)}</span>
                                                                                </div>
                                                                                <div>
                                                                                    <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Closing Balance</span>
                                                                                    <span className="text-[#137333] font-bold">{formatCurrency(sheet.closingBalance)}</span>
                                                                                </div>
                                                                                <div>
                                                                                    <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Status</span>
                                                                                    <span>
                                                                                        {isCurrent && <span className="text-[10px] font-black bg-[#e8f0fe] text-[#1967d2] border border-[#1967d2]/30 px-2 py-0.5 rounded-full">Current</span>}
                                                                                        {isCarried && <span className="text-[10px] font-black bg-[#fef7e0] text-[#b05700] border border-[#b05700]/30 px-2 py-0.5 rounded-full">Carry Forward</span>}
                                                                                        {!isCurrent && !isCarried && <span className="text-[10px] font-black bg-[#fce8e6] text-[#c5221f] border border-[#c5221f]/30 px-2 py-0.5 rounded-full">Used Up</span>}
                                                                                    </span>
                                                                                </div>
                                                                                <div>
                                                                                    <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Bookings Count</span>
                                                                                    <span className="text-[#444] font-bold">{sheet.rowCount}</span>
                                                                                </div>
                                                                                <div className="col-span-2 pt-2">
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => setActiveSheetKey(sheet.key)}
                                                                                        className="w-full py-1.5 rounded bg-[#0085db] text-white font-bold text-xs uppercase tracking-wider hover:bg-[#0070c0]"
                                                                                    >
                                                                                        View Sheet Details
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
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* ── Per-recharge sheet ── */}
                            {activeSheetKey !== "__summary__" && activeSheet && (
                                <div>
                                    {/* Sheet header bar */}
                                    <div className="sticky top-0 z-10 bg-[#f8f9fa] border-b border-[#e0e0e0] px-6 py-3 flex flex-wrap items-center gap-4">
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#5f6368]">Recharge Sheet</p>
                                            <p className="text-base font-extrabold text-[#1a1a1a]">{activeSheet.rec?.fullName || "-"}</p>
                                            <p className="text-xs font-semibold text-[#5f6368] mt-0.5">Sheet {activeSheet.sheetNo}: carry forward + recharge = available balance</p>
                                        </div>
                                        <div className="flex items-center gap-6 text-sm flex-wrap">
                                            <div className="text-center">
                                                <p className="text-[10px] font-black uppercase text-[#5f6368]">Carry Forward</p>
                                                <p className="font-black text-[#b05700]">{formatCurrency(activeSheet.carryForward)}</p>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-[10px] font-black uppercase text-[#5f6368]">Recharge Amount</p>
                                                <p className="font-black text-[#1967d2]">{formatCurrency(activeSheet.rechargeAmount)}</p>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-[10px] font-black uppercase text-[#5f6368]">Available Balance</p>
                                                <p className="font-black text-[#1a73e8]">{formatCurrency(activeSheet.availableBalance)}</p>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-[10px] font-black uppercase text-[#5f6368]">Used In Sheet</p>
                                                <p className="font-black text-[#c5221f]">{formatCurrency(activeSheet.spentInSheet)}</p>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-[10px] font-black uppercase text-[#5f6368]">Closing Balance</p>
                                                <p className="font-black text-[#137333]">{formatCurrency(activeSheet.closingBalance)}</p>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-[10px] font-black uppercase text-[#5f6368]">Date</p>
                                                <p className="font-semibold text-[#444]">{formatDate(activeSheet.rec?.rechargeDate)}</p>
                                            </div>
                                            {activeSheet.rec?.rechargeScreenshotPath && (
                                                <a href={makeFileUrl(activeSheet.rec.rechargeScreenshotPath)} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[#1967d2] font-semibold text-xs hover:underline"><FiImage size={13} />Payment Bill</a>
                                            )}
                                        </div>
                                    </div>

                                    {/* Sheet spreadsheet table */}
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm border-collapse" style={{ minWidth: 0 }}>
                                            {/* Row numbers column + headers */}
                                            <thead>
                                                {/* Column letters row (Google Sheets style) */}
                                                <tr className="bg-[#f8f9fa] border-b border-[#e0e0e0] hidden xl:table-row">
                                                    <th className="w-8 min-w-[32px] border-r border-[#e0e0e0] bg-[#f8f9fa]" />
                                                    {["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"].map((col) => (
                                                        <th key={col} className="px-2 py-1 text-center text-[10px] font-bold text-[#5f6368] border-r border-[#e0e0e0]">{col}</th>
                                                    ))}
                                                </tr>
                                                <tr className="bg-[#f1f3f4] border-b border-[#e0e0e0]">
                                                    <td className="w-8 min-w-[32px] border-r border-[#e0e0e0] text-center text-[10px] font-bold text-[#5f6368] py-2 hidden xl:table-cell">1</td>
                                                    {["S.No", "Passenger Name", "Mode", "Booking Date", "Travel Date", "No. of Days", "From", "To", "Booking Amount", "Balance After"].map((h) => {
                                                        const isCore = h === "S.No" || h === "Passenger Name" || h === "Mode" || h === "Booking Date";
                                                        const isMedium = h === "Booking Amount" || h === "Balance After";
                                                        return (
                                                            <th
                                                                key={h}
                                                                style={{ display: h === "Mode" && isIphoneCompact ? 'none' : '' }}
                                                                className={`px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.06em] text-[#444] border-r border-[#e0e0e0] last:border-r-0 whitespace-nowrap ${isCore ? "" : isMedium ? "hidden lg:table-cell" : "hidden xl:table-cell"
                                                                    }`}
                                                            >
                                                                {h === "Booking Date" ? (
                                                                    <>
                                                                        <span className="hidden xl:inline">Booking </span>Date
                                                                    </>
                                                                ) : h}
                                                            </th>
                                                        );
                                                    })}
                                                    <th className="xl:hidden px-3 py-2 text-center text-[11px] font-black uppercase tracking-[0.06em] text-[#444]" />
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {activeSheet.rows.length === 0 && (
                                                    <tr>
                                                        <td className="w-8 border-r border-[#e0e0e0] text-center text-[11px] text-[#bbb] py-3 hidden xl:table-cell">2</td>
                                                        <td colSpan={5} className="xl:hidden px-4 py-6 text-[#5f6368] font-semibold italic">No bookings have been deducted in this sheet yet. Available balance is {formatCurrency(activeSheet.availableBalance)}.</td>
                                                        <td colSpan={9} className="hidden xl:table-cell px-4 py-6 text-[#5f6368] font-semibold italic">No bookings have been deducted in this sheet yet. Available balance is {formatCurrency(activeSheet.availableBalance)}.</td>
                                                    </tr>
                                                )}
                                                {activeSheet.rows.map((row, idx) => {
                                                    const rowKey = `${row.kind}-${row.requestId}-${idx}`;
                                                    const isExpanded = !!expandedRows[rowKey];
                                                    return (
                                                        <React.Fragment key={rowKey}>
                                                            <tr
                                                                className="border-b border-[#e0e0e0] last:border-0 hover:bg-[#f8f9fa] transition-colors cursor-pointer xl:cursor-default"
                                                                style={{ background: isExpanded ? "#e8f0fe" : (idx % 2 === 0 ? "#fff" : "#fafafa") }}
                                                                onClick={() => { if (window.innerWidth < 1280) toggleRowExpand(rowKey); }}
                                                            >
                                                                <td className="w-8 min-w-[32px] border-r border-[#e0e0e0] text-center text-[11px] font-semibold text-[#bbb] py-2 hidden xl:table-cell">{idx + 2}</td>
                                                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-[#5f6368] font-semibold text-center">{row.sno}</td>
                                                                <td className="px-3 py-2 border-r border-[#e0e0e0] font-semibold text-[#1a1a1a]">{row.passengerName || "-"}</td>
                                                                <td
                                                                    style={{ display: isIphoneCompact ? 'none' : '' }}
                                                                    className="px-3 py-2 border-r border-[#e0e0e0] text-[#444]"
                                                                >
                                                                    {row.mode || "-"}
                                                                </td>
                                                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-[#444]">{formatDate(row.bookingDate)}</td>
                                                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-[#444] whitespace-nowrap hidden xl:table-cell">
                                                                    {getRowTravelDateDisplay(row)}
                                                                </td>
                                                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-[#444] text-center hidden xl:table-cell">
                                                                    {getRowStayDaysDisplay(row)}
                                                                </td>
                                                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-[#444] hidden xl:table-cell">{row.from || "-"}</td>
                                                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-[#444] hidden xl:table-cell">{row.to || "-"}</td>
                                                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#c5221f] hidden lg:table-cell">{formatCurrency(row.amount)}</td>
                                                                <td className="px-3 py-2 text-right font-black text-[#137333] hidden lg:table-cell">{formatCurrency(row._runBalance)}</td>
                                                                <td className="xl:hidden px-3 py-2 text-center w-10">
                                                                    <button
                                                                        type="button"
                                                                        className="text-[#0085db] hover:text-[#0070c0] transition-colors p-1"
                                                                        title={isExpanded ? "Collapse details" : "Expand details"}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            toggleRowExpand(rowKey);
                                                                        }}
                                                                    >
                                                                        {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                            {isExpanded && (
                                                                <tr className="xl:hidden bg-blue-50/20 border-b border-[#e0e0e0] transition-all">
                                                                    <td colSpan={5} className="px-4 py-3">
                                                                        <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
                                                                            <div>
                                                                                {/* Mode — only in expand for isIphoneCompact */}
                                                                                <div>
                                                                                    {/* Mode — only in expand for isIphoneCompact */}
                                                                                    {isIphoneCompact && (
                                                                                        <div>
                                                                                            <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Mode</span>
                                                                                            <span className="text-slate-800 font-semibold">{row.mode || "-"}</span>
                                                                                        </div>
                                                                                    )}
                                                                                    {isHotelBooking(row.mode) && (
                                                                                        <>
                                                                                            <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5 mt-2">Check-in / Check-out</span>
                                                                                            <span className="text-slate-800 font-semibold">{getRowTravelDateDisplay(row)}</span>
                                                                                        </>
                                                                                    )}
                                                                                </div>
                                                                                {isHotelBooking(row.mode) && (
                                                                                    <div>
                                                                                        <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">No. of Days</span>
                                                                                        <span className="text-slate-800 font-semibold">{getRowStayDaysDisplay(row)}</span>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                            <div>
                                                                                <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Route</span>
                                                                                <span className="text-slate-800 font-semibold">
                                                                                    {row.from || "-"} → {row.to || "-"}
                                                                                </span>
                                                                            </div>
                                                                            <div className="lg:hidden">
                                                                                <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Booking Amount</span>
                                                                                <span className="text-rose-600 font-black text-sm">{formatCurrency(row.amount)}</span>
                                                                            </div>
                                                                            <div className="lg:hidden">
                                                                                <span className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 block mb-0.5">Balance After</span>
                                                                                <span className="text-emerald-700 font-black text-sm">{formatCurrency(row._runBalance)}</span>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </React.Fragment>
                                                    );
                                                })}

                                                {/* Totals row */}
                                                {activeSheet.rows.length > 0 && (
                                                    <>
                                                        <tr className="hidden lg:table-row bg-[#f1f3f4] border-t-2 border-[#e0e0e0]">
                                                            <td className="w-8 border-r border-[#e0e0e0] hidden xl:table-cell" />
                                                            <td colSpan={8} className="px-3 py-2 border-r border-[#e0e0e0] font-black text-[11px] uppercase tracking-[0.1em] text-[#5f6368] hidden xl:table-cell">TOTAL</td>
                                                            <td className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#c5221f]">{formatCurrency(activeSheet.spentInSheet)}</td>
                                                            <td className="px-3 py-2 text-right font-black text-[#137333]">{formatCurrency(activeSheet.closingBalance)}</td>
                                                        </tr>
                                                        <tr className="lg:hidden bg-[#f1f3f4] border-t border-[#e0e0e0]">
                                                            <td colSpan={5} className="px-4 py-2.5 text-xs font-bold text-[#5f6368]">
                                                                <div className="flex justify-between items-center">
                                                                    <span>SHEET TOTAL</span>
                                                                    <div className="flex gap-4">
                                                                        <span>Used: <span className="text-rose-600 font-extrabold">{formatCurrency(activeSheet.spentInSheet)}</span></span>
                                                                        <span>Closing: <span className="text-emerald-700 font-extrabold">{formatCurrency(activeSheet.closingBalance)}</span></span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    </>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* ── Google Sheets sheet tabs at bottom ── */}
                <div className="flex-shrink-0 bg-[#f8f9fa] border-t border-[#e0e0e0] flex flex-row items-center overflow-x-auto" style={{ minHeight: 40, height: 40 }}>
                    {/* Summary tab */}
                    <button
                        type="button"
                        onClick={() => setActiveSheetKey("__summary__")}
                        className={`flex items-center gap-1.5 px-5 h-full text-[12px] font-semibold border-r border-[#e0e0e0] whitespace-nowrap transition-colors flex-shrink-0 ${activeSheetKey === "__summary__"
                            ? "bg-white text-[#1967d2] border-b-2 border-b-[#1967d2] font-bold"
                            : "text-[#5f6368] hover:bg-[#efefef]"
                            }`}
                    >
                        Summary
                    </button>

                    {/* One tab per recharge */}
                    {sheetData.map((sheet, idx) => {
                        const isActive = activeSheetKey === sheet.key;
                        const isCurrent = latestSheet?.key === sheet.key;
                        const isCarried = !isCurrent && Number(sheet.closingBalance || 0) > 0;
                        const tabLabel = sheet.rec?.fullName
                            ? `${sheet.rec.fullName} – ${formatDate(sheet.rec?.rechargeDate)}`
                            : `Recharge ${idx + 1}`;

                        return (
                            <button
                                type="button"
                                key={sheet.key}
                                onClick={() => setActiveSheetKey(sheet.key)}
                                className={`flex items-center gap-1.5 px-4 h-full text-[12px] font-semibold border-r border-[#e0e0e0] whitespace-nowrap transition-colors flex-shrink-0 ${isActive
                                    ? "bg-white border-b-2 border-b-[#1967d2] font-bold text-[#1967d2]"
                                    : isCarried
                                        ? "text-[#b05700] hover:bg-[#fef7e0]"
                                        : "text-[#5f6368] hover:bg-[#efefef]"
                                    }`}
                            >
                                {isCurrent && <FiCheckCircle size={12} className="text-[#137333] flex-shrink-0" />}
                                <span className="max-w-[200px] truncate">{tabLabel}</span>
                                {isCarried && <span className="text-[9px] font-black bg-[#fef7e0] text-[#b05700] px-1 rounded ml-0.5">CF</span>}
                            </button>
                        );
                    })}

                    {/* Add recharge button (for canCreate users) */}
                    {canCreate && (
                        <button
                            type="button"
                            onClick={() => {
                                setForm((prev) => ({ ...prev, fullName: accountDetail?.fullName || "", totalAmount: "", rechargeDate: "" }));
                                setRechargeScreenshot(null);
                                setShowRechargeForm(true);
                                setDropdownOpen(true);
                            }}
                            className="flex items-center justify-center gap-1.5 px-4 h-full text-[#5f6368] hover:bg-[#efefef] border-r border-[#e0e0e0] transition-colors flex-shrink-0"
                            title="Add new recharge sheet"
                        >
                            <FiPlus size={15} />
                            <span className="hidden md:inline text-[12px] font-semibold">Add Recharge</span>
                        </button>
                    )}
                </div>
            </div>
        </>
    );
};

export default MakeMyTripDetail;