import React, { useMemo, useState, useEffect, useCallback, useRef } from "react";
import { FiFileText, FiRefreshCw, FiUser, FiDownload } from "react-icons/fi";
import * as XLSX from "xlsx-js-style";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from "recharts";
import { expensesAPI } from "../../services/api"; // must expose getExtractedExpenses(params) — see note below
import SheetRequest, { fetchApprovedRequests, buildRequestRows } from "./SheetRequest"; // third tab — fetches its own data from /api/request-sheet
import { useSelector } from "react-redux"; // ← added
import { downloadBlob } from '../../utils/mobileDownload';
/* ────────────────────────────────────────────────────────────────────────
 * CATEGORY DEFINITION (yours, unchanged)
 * ──────────────────────────────────────────────────────────────────────── */
const expenseCategories = [
    {
        section: 'Travel', items: [
            { key: 'airTravel', label: 'Air Travel', hasDetails: true },
            { key: 'busTravel', label: 'Bus', hasDetails: true },
            { key: 'trainTravel', label: 'Train', hasDetails: true },
        ]
    },
    {
        section: 'Local Travel', items: [
            { key: 'cab', label: 'Cab', hasDetails: true },
            { key: 'taxi', label: 'Taxi', hasDetails: true },
            { key: 'localTrain', label: 'Local Train', hasDetails: true },
            { key: 'metro', label: 'Metro', hasDetails: true },
            { key: 'auto', label: 'Auto', hasDetails: true },
            { key: 'localBus', label: 'Local Bus', hasDetails: true },
        ]
    },
    {
        section: 'Food', items: [
            { key: 'dinner', label: 'Dinner', hasDetails: false },
            { key: 'lunch', label: 'Lunch', hasDetails: false },
            { key: 'breakfast', label: 'Breakfast', hasDetails: false },
        ]
    },
    {
        section: 'Refreshment', items: [
            { key: 'juice', label: 'Juice', hasDetails: false },
            { key: 'teaCoffee', label: 'Tea/Coffee', hasDetails: false },
            { key: 'waterBottle', label: 'Water Bottle', hasDetails: false },
            { key: 'snacks', label: 'Snacks', hasDetails: false },
        ]
    },
    {
        section: 'Accommodation', items: [
            { key: 'hotelRoom', label: 'Hotel Room', hasDetails: false },
        ]
    },
    {
        section: 'Entertainment', items: [
            { key: 'alcohol', label: 'Alcohol', hasDetails: false },
        ]
    },
    {
        section: 'Gift', items: [
            { key: 'gift', label: 'Gift', hasDetails: false },
        ]
    },
    {
        section: 'Others', items: [
            { key: 'petrol', label: 'Petrol', hasDetails: true },
            { key: 'parking', label: 'Parking', hasDetails: true },
            { key: 'toll', label: 'Toll', hasDetails: true },
            { key: 'internetCharges', label: 'Internet Charges', hasDetails: true },
            { key: 'other', label: 'Other', hasDetails: false },
        ]
    },
    {
        section: 'Document Services', items: [
            { key: 'printing', label: 'Printing', hasDetails: true },
            { key: 'stationery', label: 'Stationery', hasDetails: true },
            { key: 'courier', label: 'Courier', hasDetails: true },
        ]
    },
];

/* `expenseCategories` above is kept only as documentation of the original
 * category taxonomy. Now that the backend pre-aggregates into
 * `categoryAmounts`, we no longer bucketize raw line items here —
 * see mapCategoryAmountsToBuckets() further down. */
const BUCKET_KEYS = ['travel', 'accommodation', 'food', 'localTravel', 'entertainmentGift', 'otherExpenses', 'documentServices'];
const BUCKET_LABELS = {
    travel: 'Travel',
    accommodation: 'Accommodation',
    food: 'Food',
    localTravel: 'Local Travel',
    entertainmentGift: 'Entertainment & Gift',
    otherExpenses: 'Other Expenses',
    documentServices: 'Document Services',
};

/* ────────────────────────────────────────────────────────────────────────
 * ROLE-BASED VISIBILITY
 * ────────────────────────────────────────────────────────────────────────
 * `currentUser` is expected to look like:
 *   { id, name, department, role }
 * where `role` is one of: 'staff' | 'manager' | 'admin' | 'ceo'
 * (case-insensitive), and `department` is the free-text department name
 * used elsewhere in this app (e.g. "Accounts").
 *
 * Rules (as specified):
 *  - Accounts dept staff, Accounts dept manager, and CEO (any dept)
 *    -> see every user's approved expenses & request totals.
 *  - Admin role -> only ever sees their OWN approved expenses & request
 *    totals, regardless of department.
 *  - Manager (any dept other than Accounts) -> sees their own approved
 *    expenses/requests PLUS those of the staff in their own department.
 *  - Staff (any dept other than Accounts) -> sees only their own approved
 *    expenses/requests.
 *
 * NOTE: This is a client-side convenience filter for the UI. The API call
 * in fetchApprovedTrips() should ideally already scope results server-side
 * for the logged-in user — treat this as a second layer, not the only one.
 */
const isAccountsDept = (dept) => (dept || '').trim().toLowerCase() === 'accounts';

const matchesUser = (row, currentUser) => {
    if (currentUser.id != null && row.userId != null) return String(row.userId) === String(currentUser.id);
    return row.userName === currentUser.name;
};

const getVisibleRows = (rows, currentUser) => {
    // No user context wired up yet — fall back to showing everything so the
    // rest of the sheet keeps working during integration/testing.
    if (!currentUser) return rows;

    const role = (currentUser.role || '').trim().toLowerCase();
    const dept = currentUser.department || '';

    // Admin: always restricted to their own records, regardless of department.
    if (role === 'admin') {
        return rows.filter((r) => matchesUser(r, currentUser));
    }

    // Accounts dept (staff or manager), or CEO from any department: full visibility.
    if (role === 'ceo' || isAccountsDept(dept)) {
        return rows;
    }

    // Manager of any other department: own records + their department's staff.
    if (role === 'manager') {
        return rows.filter((r) => r.dept === dept || matchesUser(r, currentUser));
    }

    // Staff of any other department: own records only.
    return rows.filter((r) => matchesUser(r, currentUser));
};

/* ────────────────────────────────────────────────────────────────────────
 * HELPERS
 * ──────────────────────────────────────────────────────────────────────── */
const formatCurrency = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const emptyBucketTotals = () => BUCKET_KEYS.reduce((acc, k) => ({ ...acc, [k]: 0 }), {});

const calcDays = (from, to) => {
    if (!from || !to) return 0;
    const start = new Date(from);
    const end = new Date(to);
    const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
    return diff >= 0 ? diff + 1 : 0;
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

const fmtDate = (d) => {
    if (!d) return '-';
    try { return new Date(d).toLocaleDateString('en-GB'); }
    catch { return d; }
};

const generateColumnLetters = (n) => Array.from({ length: n }, (_, i) => {
    let num = i, s = '';
    do { s = String.fromCharCode(65 + (num % 26)) + s; num = Math.floor(num / 26) - 1; } while (num >= 0);
    return s;
});

/**
 * Map the backend's pre-aggregated `categoryAmounts` (6 buckets) onto our
 * 7-column report. The backend does not currently split "Entertainment &
 * Gift" or "Document Services" out separately, so:
 *   - Miscellaneous -> Entertainment & Gift  (closest available match)
 *   - Other         -> Other Expenses
 *   - Document Services stays ₹0 until the backend tracks it separately.
 * Real backend shape (per trip):
 * { Transportation, Food, Accommodation, "Local Travel", Miscellaneous, Other }
 */
const mapCategoryAmountsToBuckets = (categoryAmounts = {}) => ({
    travel: Number(categoryAmounts.Transportation) || 0,
    accommodation: Number(categoryAmounts.Accommodation) || 0,
    food: Number(categoryAmounts.Food) || 0,
    localTravel: Number(categoryAmounts['Local Travel']) || 0,
    entertainmentGift: Number(categoryAmounts.Miscellaneous) || 0,
    otherExpenses: Number(categoryAmounts.Other) || 0,
    documentServices: 0,
});

const fetchApprovedTrips = async () => {
    const limit = 100;
    let page = 1;
    let allExpenses = [];

    while (true) {
        const res = await expensesAPI.getExtractedExpenses({ status: 'approved', page, limit });
        const data = res?.data;
        if (!data?.success) break;

        allExpenses = allExpenses.concat(data.expenses || []);

        if (!data.pages || page >= data.pages) break;
        page += 1;
    }

    return allExpenses;
};

/* Build one row per approved trip */
const buildTripRows = (trips) => {
    return trips.map((trip) => {
        const buckets = mapCategoryAmountsToBuckets(trip.categoryAmounts);
        const totalExpense = Number(trip.totalAmount) || 0; // trust backend's own total
        const advanceAmount = Number(trip.advancePaid) || 0;
        const totalAmount = trip.netAmount != null ? Number(trip.netAmount) : totalExpense - advanceAmount;
        return {
            id: trip.id,
            userId: trip.user?.id ?? trip.userId ?? null,
            fromDate: trip.startDate,
            toDate: trip.endDate,
            days: calcDays(trip.startDate, trip.endDate),
            from: '-', // origin not tracked by this API — only destination city is available
            to: trip.city || trip.cityLocation || '-',
            ...buckets,
            totalExpense,
            advanceAmount,
            totalAmount,
            fy: getFY(trip.startDate),
            remarks: trip.tripPurpose || trip.approvalComments || '-',
            tripPurpose: trip.tripPurpose || trip.approvalComments || '-',
            userName: `${trip.user?.firstName || ''} ${trip.user?.lastName || ''}`.trim() || 'Unknown',
            dept: trip.user?.department || '-',
        };
    });
};

/* Build pivots for Sheet 2 */
const buildPivots = (rows) => {
    const fyList = Array.from(new Set(rows.map(r => r.fy))).sort();

    const deptPivot = {};
    rows.forEach(r => {
        if (!deptPivot[r.dept]) deptPivot[r.dept] = {};
        deptPivot[r.dept][r.fy] = (deptPivot[r.dept][r.fy] || 0) + r.totalExpense;
    });

    const userPivot = {};
    rows.forEach(r => {
        if (!userPivot[r.userName]) userPivot[r.userName] = {};
        userPivot[r.userName][r.fy] = (userPivot[r.userName][r.fy] || 0) + r.totalExpense;
    });

    const userCategoryPivot = {};
    rows.forEach(r => {
        if (!userCategoryPivot[r.userName]) userCategoryPivot[r.userName] = emptyBucketTotals();
        BUCKET_KEYS.forEach(k => { userCategoryPivot[r.userName][k] += r[k]; });
    });

    return { fyList, deptPivot, userPivot, userCategoryPivot };
};

/* ────────────────────────────────────────────────────────────────────────
 * STYLED EXCEL EXPORT for Sheet 3 — "Summary Pivots"
 * ────────────────────────────────────────────────────────────────────────
 * Requires xlsx-js-style instead of xlsx (same API, adds cell styling):
 *
 *     npm install xlsx-js-style
 *
 * Then change your import at the top of the file from:
 *     import * as XLSX from "xlsx";
 * to:
 *     import * as XLSX from "xlsx-js-style";
 *
 * Drop the two functions below in place of your existing
 * `buildPivotAoa` and `buildSheet2Aoa`, then update `downloadWorkbook`
 * as shown at the bottom of this file.
 * ──────────────────────────────────────────────────────────────────────── */

const THIN = { style: "thin", color: { rgb: "E0E0E0" } };
const BORDER = { top: THIN, bottom: THIN, left: THIN, right: THIN };
const MEDIUM_TOP_BORDER = { ...BORDER, top: { style: "medium", color: { rgb: "1F3864" } } };
const FONT = { name: "Arial", sz: 10 };
const CURRENCY_FMT = '"₹"#,##0';

const PIVOT_STYLE = {
    title: {
        font: { ...FONT, italic: true, bold: true, color: { rgb: "334155" } },
        fill: { fgColor: { rgb: "EEF2FB" } },
        border: BORDER,
    },
    headerLabel: {
        font: { ...FONT, bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "1F3864" } },
        alignment: { horizontal: "left", vertical: "center" },
        border: BORDER,
    },
    headerCol: {
        font: { ...FONT, bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "4472C4" } },
        alignment: { horizontal: "center", vertical: "center" },
        border: BORDER,
    },
    headerGrandTotalCol: {
        font: { ...FONT, bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "16305C" } },
        alignment: { horizontal: "center", vertical: "center" },
        border: BORDER,
    },
    rowLabel: {
        font: { ...FONT, bold: true, color: { rgb: "1A1A1A" } },
        fill: { fgColor: { rgb: "DBE5F6" } },
        border: BORDER,
    },
    dataEven: {
        font: { ...FONT, color: { rgb: "444444" } },
        fill: { fgColor: { rgb: "FFFFFF" } },
        numFmt: CURRENCY_FMT,
        alignment: { horizontal: "right" },
        border: BORDER,
    },
    dataOdd: {
        font: { ...FONT, color: { rgb: "444444" } },
        fill: { fgColor: { rgb: "F8F9FC" } },
        numFmt: CURRENCY_FMT,
        alignment: { horizontal: "right" },
        border: BORDER,
    },
    grandTotalLabel: {
        font: { ...FONT, bold: true, color: { rgb: "1A1A1A" } },
        fill: { fgColor: { rgb: "BDD0EE" } },
        border: MEDIUM_TOP_BORDER,
    },
    grandTotalCell: {
        font: { ...FONT, bold: true, color: { rgb: "0F2C52" } },
        fill: { fgColor: { rgb: "BDD0EE" } },
        numFmt: CURRENCY_FMT,
        alignment: { horizontal: "right" },
        border: MEDIUM_TOP_BORDER,
    },
    rowLastColEven: {
        font: { ...FONT, bold: true, color: { rgb: "137333" } },
        fill: { fgColor: { rgb: "FFFFFF" } },
        numFmt: CURRENCY_FMT,
        alignment: { horizontal: "right" },
        border: BORDER,
    },
    rowLastColOdd: {
        font: { ...FONT, bold: true, color: { rgb: "137333" } },
        fill: { fgColor: { rgb: "F8F9FC" } },
        numFmt: CURRENCY_FMT,
        alignment: { horizontal: "right" },
        border: BORDER,
    },
};

/**
 * Writes one pivot table (title + header row + data rows + grand-total row)
 * into `ws` starting at zero-indexed row `startRow`. Returns the row index
 * where the *next* table should start (leaves one blank spacer row after).
 */
const writeStyledPivotTable = (ws, startRow, title, rowLabel, colHeaders, dataRows, grandTotal) => {
    let r = startRow;
    const numCols = colHeaders.length; // not counting the row-label column

    // ── Title row (merged across the full table width) ──
    XLSX.utils.sheet_add_aoa(ws, [[title]], { origin: { r, c: 0 } });
    ws[XLSX.utils.encode_cell({ r, c: 0 })].s = PIVOT_STYLE.title;
    if (!ws['!merges']) ws['!merges'] = [];
    ws['!merges'].push({ s: { r, c: 0 }, e: { r, c: numCols } });
    r += 1;

    // ── Header row ──
    XLSX.utils.sheet_add_aoa(ws, [[rowLabel, ...colHeaders]], { origin: { r, c: 0 } });
    ws[XLSX.utils.encode_cell({ r, c: 0 })].s = PIVOT_STYLE.headerLabel;
    colHeaders.forEach((h, i) => {
        const ref = XLSX.utils.encode_cell({ r, c: i + 1 });
        ws[ref].s = h === 'Grand Total' ? PIVOT_STYLE.headerGrandTotalCol : PIVOT_STYLE.headerCol;
    });
    r += 1;

    // ── Data rows (alternating white / light backgrounds) ──
    dataRows.forEach((row, idx) => {
        const isEven = idx % 2 === 0;
        const baseStyle = isEven ? PIVOT_STYLE.dataEven : PIVOT_STYLE.dataOdd;
        const lastColStyle = isEven ? PIVOT_STYLE.rowLastColEven : PIVOT_STYLE.rowLastColOdd;

        XLSX.utils.sheet_add_aoa(ws, [[row.label, ...row.values]], { origin: { r, c: 0 } });
        ws[XLSX.utils.encode_cell({ r, c: 0 })].s = PIVOT_STYLE.rowLabel;

        row.values.forEach((v, i) => {
            const ref = XLSX.utils.encode_cell({ r, c: i + 1 });
            const isLastCol = i === row.values.length - 1;
            ws[ref].s = isLastCol ? lastColStyle : baseStyle;
        });
        r += 1;
    });

    // ── Grand total row ──
    if (grandTotal) {
        XLSX.utils.sheet_add_aoa(ws, [['Grand Total', ...grandTotal]], { origin: { r, c: 0 } });
        ws[XLSX.utils.encode_cell({ r, c: 0 })].s = PIVOT_STYLE.grandTotalLabel;
        grandTotal.forEach((v, i) => {
            const ref = XLSX.utils.encode_cell({ r, c: i + 1 });
            ws[ref].s = PIVOT_STYLE.grandTotalCell;
        });
        r += 1;
    }

    return r + 1; // leave one blank spacer row before the next table
};

/**
 * Builds the fully-styled "Summary Pivots" worksheet — replaces the old
 * buildSheet2Aoa(). Returns a worksheet object ready for
 * XLSX.utils.book_append_sheet(wb, ws, 'Summary Pivots').
 */
const buildSheet2StyledSheet = (rows) => {
    const { fyList, deptPivot, userPivot, userCategoryPivot } = buildPivots(rows);
    const colHeaders = [...fyList, 'Grand Total'];

    const deptNames = Object.keys(deptPivot).sort();
    const deptDataRows = deptNames.map((dept) => {
        const values = fyList.map((fy) => deptPivot[dept][fy] || 0);
        return { label: dept, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const deptGrandTotal = colHeaders.map((_, i) => deptDataRows.reduce((s, r) => s + r.values[i], 0));

    const userNames = Object.keys(userPivot).sort();
    const userDataRows = userNames.map((name) => {
        const values = fyList.map((fy) => userPivot[name][fy] || 0);
        return { label: name, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const userGrandTotal = colHeaders.map((_, i) => userDataRows.reduce((s, r) => s + r.values[i], 0));

    const categoryHeaders = [...BUCKET_KEYS.map((k) => BUCKET_LABELS[k]), 'Grand Total'];
    const userCatDataRows = userNames.map((name) => {
        const totals = userCategoryPivot[name] || emptyBucketTotals();
        const values = BUCKET_KEYS.map((k) => totals[k]);
        return { label: name, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const userCatGrandTotal = categoryHeaders.map((_, i) => userCatDataRows.reduce((s, r) => s + r.values[i], 0));

    const ws = {};
    let nextRow = 0;

    if (deptDataRows.length) {
        nextRow = writeStyledPivotTable(
            ws, nextRow, 'Sum of Total Expenses Spend on Trip', 'Department',
            colHeaders, deptDataRows, deptGrandTotal
        );
    }
    nextRow = writeStyledPivotTable(
        ws, nextRow, 'Sum of Total Expenses Spend on Trip', 'A/c Name',
        colHeaders, userDataRows, userGrandTotal
    );
    nextRow = writeStyledPivotTable(
        ws, nextRow, 'Sum of Expenses by Category', 'A/c Name',
        categoryHeaders, userCatDataRows, userCatGrandTotal
    );

    const maxCols = Math.max(colHeaders.length, categoryHeaders.length) + 1;
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(nextRow - 1, 0), c: maxCols - 1 } });
    ws['!cols'] = Array.from({ length: maxCols }, (_, i) => ({ wch: i === 0 ? 22 : 16 }));

    return ws;
};

/* ────────────────────────────────────────────────────────────────────────
 * Wire it into downloadWorkbook — replace this one line:
 *
 *     XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildSheet2Aoa(rows)), 'Summary Pivots');
 *
 * with:
 *
 *     XLSX.utils.book_append_sheet(wb, buildSheet2StyledSheet(rows), 'Summary Pivots');
 *
 * (buildSheet2Aoa/buildPivotAoa can stay in the file unused, or be deleted.)
 * ──────────────────────────────────────────────────────────────────────── */

/* Overall (all-years, all-users) totals for Advance / Travel / Accommodation
 * requests — used by the Summary sheet. */
const buildOverallRequestTotals = (rows) => ({
    advance: rows.reduce((s, r) => s + r.advanceAmount, 0),
    travel: rows.reduce((s, r) => s + r.travel, 0),
    accommodation: rows.reduce((s, r) => s + r.accommodation, 0),
});

const getRequestRowUserName = (r) =>
    r.userName || r.user || r.name || r.accountName || r.employeeName || r['A/c Name'] || null;

const computeRequestTotals = (requestRows) => ({
    advance: requestRows.reduce((s, r) => s + (Number(r.advanceReq) || 0), 0),
    travel: requestRows.reduce((s, r) => s + (Number(r.travelReq) || 0), 0),
    accommodation: requestRows.reduce((s, r) => s + (Number(r.accommodationReq) || 0), 0),
});

/* ────────────────────────────────────────────────────────────────────────
 * EXCEL EXPORT — builds one workbook with every sheet the UI shows
 * ──────────────────────────────────────────────────────────────────────── */
const buildSummaryAoa = (rows) => {
    const totalExpense = rows.reduce((s, r) => s + r.totalExpense, 0);
    const totalTrips = rows.length;
    const totalUsers = new Set(rows.map((r) => r.userName)).size;
    const requestTotals = buildOverallRequestTotals(rows);
    const grandTotal = requestTotals.advance + requestTotals.travel + requestTotals.accommodation;

    return [
        ['Summary'],
        [],
        ['Total Amount of Expenses', totalExpense],
        ['Total Number of Trips', totalTrips],
        ['Total Number of Users', totalUsers],
        [],
        ['Overall Totals — All Years'],
        ['Request Type', 'Total Amount'],
        ['Advance Request', requestTotals.advance],
        ['Travel Request', requestTotals.travel],
        ['Accommodation Request', requestTotals.accommodation],
        ['Grand Total', grandTotal],
    ];
};

const buildSheet1Aoa = (rows) => {
    const header = SHEET1_COLUMNS.map((c) => c.label);
    const body = rows.map((row) => SHEET1_COLUMNS.map((col) => {
        if (col.key === 'fromDate' || col.key === 'toDate') return fmtDate(row[col.key]);
        return row[col.key] ?? '-';
    }));

    const totals = { ...emptyBucketTotals(), totalExpense: 0, advanceAmount: 0, totalAmount: 0 };
    rows.forEach((r) => {
        BUCKET_KEYS.forEach((k) => { totals[k] += r[k]; });
        totals.totalExpense += r.totalExpense;
        totals.advanceAmount += r.advanceAmount;
        totals.totalAmount += r.totalAmount;
    });
    const totalRow = SHEET1_COLUMNS.map((col) => {
        if (col.key === 'fromDate') return 'GRAND TOTAL';
        if (AMOUNT_KEYS.includes(col.key)) return totals[col.key];
        return '';
    });

    return [header, ...body, totalRow];
};

const buildPivotAoa = (title, colHeaders, dataRows, grandTotal, rowLabel) => {
    const rows = [[title], [rowLabel, ...colHeaders]];
    dataRows.forEach((r) => rows.push([r.label, ...r.values]));
    if (grandTotal) rows.push(['Grand Total', ...grandTotal]);
    return rows;
};

const buildSheet2Aoa = (rows) => {
    const { fyList, deptPivot, userPivot, userCategoryPivot } = buildPivots(rows);
    const colHeaders = [...fyList, 'Grand Total'];

    const deptNames = Object.keys(deptPivot).sort();
    const deptDataRows = deptNames.map((dept) => {
        const values = fyList.map((fy) => deptPivot[dept][fy] || 0);
        return { label: dept, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const deptGrandTotal = colHeaders.map((_, i) => deptDataRows.reduce((s, r) => s + r.values[i], 0));

    const userNames = Object.keys(userPivot).sort();
    const userDataRows = userNames.map((name) => {
        const values = fyList.map((fy) => userPivot[name][fy] || 0);
        return { label: name, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const userGrandTotal = colHeaders.map((_, i) => userDataRows.reduce((s, r) => s + r.values[i], 0));

    const categoryHeaders = [...BUCKET_KEYS.map((k) => BUCKET_LABELS[k]), 'Grand Total'];
    const userCatDataRows = userNames.map((name) => {
        const totals = userCategoryPivot[name] || emptyBucketTotals();
        const values = BUCKET_KEYS.map((k) => totals[k]);
        return { label: name, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const userCatGrandTotal = categoryHeaders.map((_, i) => userCatDataRows.reduce((s, r) => s + r.values[i], 0));

    return [
        ...buildPivotAoa('Sum of Total Expenses Spend on Trip', colHeaders, deptDataRows, deptGrandTotal, 'Department'),
        [],
        ...buildPivotAoa('Sum of Total Expenses Spend on Trip', colHeaders, userDataRows, userGrandTotal, 'A/c Name'),
        [],
        ...buildPivotAoa('Sum of Expenses by Category', categoryHeaders, userCatDataRows, userCatGrandTotal, 'A/c Name'),
    ];
};

/* Sheet3 (Advance/Travel/Accommodation Requests) fetches its own data inside
 * <SheetRequest /> and doesn't expose it to this parent. To include it in the
 * exported workbook, have SheetRequest report its rows up via an
 * `onDataLoaded` prop, e.g. inside SheetRequest.jsx:
 *
 *   useEffect(() => { onDataLoaded?.(rows); }, [rows]);
 *
 * `requestSheetRows` below is populated from that callback. If it's still
 * empty (SheetRequest hasn't been opened/loaded yet, or the prop hasn't been
 * wired in yet), we export a placeholder note instead of blank data.
 */
const buildSheet3Aoa = (requestSheetRows) => {
    if (!requestSheetRows || requestSheetRows.length === 0) {
        return [
            ['Advance / Travel / Accommodation Requests'],
            [],
            ['No data available — open this tab at least once before exporting, ' +
                'or wire up the onDataLoaded callback in SheetRequest.jsx.'],
        ];
    }
    const header = Object.keys(requestSheetRows[0]);
    const body = requestSheetRows.map((r) => header.map((h) => r[h]));
    return [header, ...body];
};

const downloadWorkbook = (rows, requestSheetRows, fileNamePrefix = 'Approved-Expenses') => {
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildSummaryAoa(rows)), 'Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildSheet1Aoa(rows)), 'Approved Expense Details');
    XLSX.utils.book_append_sheet(wb, buildSheet2StyledSheet(rows), 'Summary Pivots'); // ← was aoa_to_sheet(buildSheet2Aoa(rows))
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildSheet3Aoa(requestSheetRows)), 'Requests');

    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const fileData = new Blob([excelBuffer], { type: 'application/octet-stream' });
    const stamp = new Date().toISOString().slice(0, 10);

    downloadBlob(fileData, `${fileNamePrefix}-${stamp}.xlsx`);
};

/* ────────────────────────────────────────────────────────────────────────
 * SHARED UI PIECES — stat cards + user filter dropdown + analytics panels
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

/* Shows per-user analytics: total spent, total advance, and a category-wise
 * horizontal bar chart for the current financial year. Rendered under
 * Sheet1 and Sheet2 whenever a specific user is selected in their filter
 * dropdown. */
const UserAnalyticsPanel = ({ userRows, user, currentFY }) => {
    const totalSpent = useMemo(() => userRows.reduce((s, r) => s + r.totalExpense, 0), [userRows]);
    const totalAdvance = useMemo(() => userRows.reduce((s, r) => s + r.advanceAmount, 0), [userRows]);

    const currentYearRows = useMemo(() => userRows.filter(r => r.fy === currentFY), [userRows, currentFY]);

    const categoryData = useMemo(() => BUCKET_KEYS.map((k) => ({
        name: BUCKET_LABELS[k],
        amount: currentYearRows.reduce((s, r) => s + r[k], 0),
    })), [currentYearRows]);

    const hasCurrentYearData = categoryData.some((c) => c.amount > 0);

    return (
        <div className="border-t-2 border-[#e0e0e0] bg-[#fafbfc] p-6">
            <h3 className="text-sm font-black text-[#1a1a1a] mb-4">
                {user} <span className="font-semibold text-[#5f6368]">— Expense Analytics</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 max-w-xl">
                <StatCard label="Total Amount Spent" value={formatCurrency(totalSpent)} color="#137333" bg="#e6f4ea" />
                <StatCard label="Total Advance Amount" value={formatCurrency(totalAdvance)} color="#1967d2" bg="#e8f0fe" />
            </div>

            <div className="bg-white border border-[#e0e0e0] rounded-lg p-4 max-w-3xl">
                <div className="text-[12px] italic font-bold text-[#334155] mb-3">
                    Category-wise Spend — FY {currentFY}
                </div>
                <ResponsiveContainer width="100%" height={Math.max(220, categoryData.length * 42)}>
                    <BarChart
                        data={categoryData}
                        layout="vertical"
                        margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" stroke="#eee" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: '#5f6368' }} tickFormatter={(v) => `₹${v}`} />
                        <YAxis
                            type="category"
                            dataKey="name"
                            tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                            width={140}
                        />
                        <Tooltip formatter={(v) => formatCurrency(v)} />
                        <Bar dataKey="amount" fill="#4472c4" radius={[0, 4, 4, 0]} barSize={18} />
                    </BarChart>
                </ResponsiveContainer>
                {!hasCurrentYearData && (
                    <p className="text-center text-xs text-[#5f6368] italic mt-2">
                        No expenses recorded for FY {currentFY}.
                    </p>
                )}
            </div>
        </div>
    );
};

/* ────────────────────────────────────────────────────────────────────────
 * SHEET 0 — Summary (totals + overall request totals)
 * ──────────────────────────────────────────────────────────────────────── */
const SummarySheet = ({ rows, requestRows = [], users = [], onShowMoreCategories = () => {} }) => {
    const [selectedUser, setSelectedUser] = useState('all');
    const userSummaryRef = useRef(null);

    const totalExpense = useMemo(() => rows.reduce((s, r) => s + r.totalExpense, 0), [rows]);
    const totalTrips = rows.length;
    const totalUsers = useMemo(() => new Set(rows.map((r) => r.userName)).size, [rows]);

    const requestTotals = useMemo(() => computeRequestTotals(requestRows), [requestRows]);
    const requestGrandTotal = requestTotals.advance + requestTotals.travel + requestTotals.accommodation;

    // ── Selected-user scoped data (shown below the main table) ──
    const userRows = useMemo(
        () => (selectedUser === 'all' ? [] : rows.filter((r) => r.userName === selectedUser)),
        [rows, selectedUser]
    );
    const userRequestRows = useMemo(
        () => (selectedUser === 'all' ? [] : requestRows.filter((r) => getRequestRowUserName(r) === selectedUser)),
        [requestRows, selectedUser]
    );
    const userTotalExpense = useMemo(() => userRows.reduce((s, r) => s + r.totalExpense, 0), [userRows]);
    const userTotalTrips = userRows.length;
    const userRequestTotals = useMemo(() => computeRequestTotals(userRequestRows), [userRequestRows]);
    const userCategoryTotals = useMemo(() => {
        const totals = emptyBucketTotals();
        userRows.forEach((r) => {
            BUCKET_KEYS.forEach((k) => { totals[k] += r[k]; });
        });
        return totals;
    }, [userRows]);
    const userRequestGrandTotal = userRequestTotals.advance + userRequestTotals.travel + userRequestTotals.accommodation;

    // Scroll the newly-revealed "selected user" section into view whenever
    // a specific user is picked from the dropdown.
    useEffect(() => {
        if (selectedUser !== 'all' && userSummaryRef.current) {
            // Small delay lets the section actually render/expand first.
            const timer = setTimeout(() => {
                userSummaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 50);
            return () => clearTimeout(timer);
        }
    }, [selectedUser]);

    return (
        <div className="p-6 max-w-4xl mx-auto">
            <div className="flex items-center justify-end mb-4">
                <UserFilterDropdown users={users} value={selectedUser} onChange={setSelectedUser} />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                <StatCard label="Total Amount of Expenses" value={formatCurrency(totalExpense)} color="#c5221f" bg="#fce8e6" />
                <StatCard label="Total Number of Trips" value={totalTrips} color="#1967d2" bg="#e8f0fe" />
                <div className="col-span-2 lg:col-span-1">
                    <StatCard label="Total Number of Users" value={totalUsers} color="#137333" bg="#e6f4ea" />
                </div>
            </div>

            <div className="border border-[#e0e0e0] rounded-lg overflow-hidden">
                <div className="bg-[#eef2fb] px-3 py-2 border-b border-[#e0e0e0]">
                    <span className="text-[12px] italic font-bold text-[#334155]">Overall Totals — All Years</span>
                </div>
                <table className="w-full text-sm border-collapse">
                    <thead>
                        <tr>
                            <th className="px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.05em] text-white bg-[#1f3864] whitespace-nowrap">
                                Request Type
                            </th>
                            <th className="px-3 py-2 text-right text-[11px] font-black uppercase tracking-[0.05em] text-white bg-[#4472c4] whitespace-nowrap">
                                Total Amount
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr className="border-b border-[#e0e0e0]" style={{ background: '#fff' }}>
                            <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Advance Request</td>
                            <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(requestTotals.advance)}</td>
                        </tr>
                        <tr className="border-b border-[#e0e0e0]" style={{ background: '#f8f9fc' }}>
                            <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Travel Request</td>
                            <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(requestTotals.travel)}</td>
                        </tr>
                        <tr className="border-b border-[#e0e0e0]" style={{ background: '#fff' }}>
                            <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Accommodation Request</td>
                            <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(requestTotals.accommodation)}</td>
                        </tr>
                        <tr className="bg-[#bdd0ee] border-t-2 border-[#1f3864]">
                            <td className="px-3 py-2 font-black text-[#1a1a1a]">Grand Total</td>
                            <td className="px-3 py-2 text-right font-black text-[#0f2c52]">{formatCurrency(requestGrandTotal)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* ── Selected user's own summary ── */}
            {selectedUser !== 'all' && (
                <div className="mt-8" ref={userSummaryRef}>
                    <h3 className="text-sm font-black text-[#1a1a1a] mb-4">
                        {selectedUser} <span className="font-semibold text-[#5f6368]">— Summary</span>
                    </h3>

                    <div className="grid grid-cols-2 gap-4 mb-6 max-w-xl">
                        <StatCard label="Total Amount of Expenses" value={formatCurrency(userTotalExpense)} color="#c5221f" bg="#fce8e6" />
                        <StatCard label="Total Number of Trips" value={userTotalTrips} color="#1967d2" bg="#e8f0fe" />
                    </div>

                    <div className="flex flex-col lg:flex-row gap-4 items-start">
                        <div className="border border-[#e0e0e0] rounded-lg overflow-hidden w-full lg:flex-1 lg:max-w-xl">
                            <div className="bg-[#eef2fb] px-3 py-2 border-b border-[#e0e0e0]">
                                <span className="text-[12px] italic font-bold text-[#334155]">{selectedUser} Overall Request Totals</span>
                            </div>
                            <table className="w-full text-sm border-collapse">
                                <thead>
                                    <tr>
                                        <th className="px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.05em] text-white bg-[#1f3864] whitespace-nowrap">
                                            Request Type
                                        </th>
                                        <th className="px-3 py-2 text-right text-[11px] font-black uppercase tracking-[0.05em] text-white bg-[#4472c4] whitespace-nowrap">
                                            Total Amount
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr className="border-b border-[#e0e0e0]" style={{ background: '#fff' }}>
                                        <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Advance Request</td>
                                        <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(userRequestTotals.advance)}</td>
                                    </tr>
                                    <tr className="border-b border-[#e0e0e0]" style={{ background: '#f8f9fc' }}>
                                        <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Travel Request</td>
                                        <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(userRequestTotals.travel)}</td>
                                    </tr>
                                    <tr className="border-b border-[#e0e0e0]" style={{ background: '#fff' }}>
                                        <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Accommodation Request</td>
                                        <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(userRequestTotals.accommodation)}</td>
                                    </tr>
                                    <tr className="bg-[#bdd0ee] border-t-2 border-[#1f3864]">
                                        <td className="px-3 py-2 font-black text-[#1a1a1a]">Grand Total</td>
                                        <td className="px-3 py-2 text-right font-black text-[#0f2c52]">{formatCurrency(userRequestGrandTotal)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <div className="border border-[#e0e0e0] rounded-lg overflow-hidden w-full lg:flex-1 lg:max-w-xl">
                            <div className="bg-[#eef2fb] px-3 py-2 border-b border-[#e0e0e0]">
                                <span className="text-[12px] italic font-bold text-[#334155]">Expense Category Overall</span>
                            </div>
                            <table className="w-full text-sm border-collapse">
                                <thead>
                                    <tr>
                                        <th className="px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.05em] text-white bg-[#1f3864] whitespace-nowrap">
                                            Category
                                        </th>
                                        <th className="px-3 py-2 text-right text-[11px] font-black uppercase tracking-[0.05em] text-white bg-[#4472c4] whitespace-nowrap">
                                            Total Amount
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr className="border-b border-[#e0e0e0]" style={{ background: '#fff' }}>
                                        <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Travel</td>
                                        <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(userCategoryTotals.travel)}</td>
                                    </tr>
                                    <tr className="border-b border-[#e0e0e0]" style={{ background: '#f8f9fc' }}>
                                        <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Food</td>
                                        <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(userCategoryTotals.food)}</td>
                                    </tr>
                                    <tr className="border-b border-[#e0e0e0]" style={{ background: '#fff' }}>
                                        <td className="px-3 py-2 font-bold text-[#1a1a1a] bg-[#dbe5f6]">Accommodation</td>
                                        <td className="px-3 py-2 text-right font-semibold text-[#137333]">{formatCurrency(userCategoryTotals.accommodation)}</td>
                                    </tr>
                                    <tr className="border-b border-[#e0e0e0]" style={{ background: '#f8f9fc' }}>
                                        <td colSpan={2} className="px-3 py-2 text-right">
                                            <button
                                                type="button"
                                                onClick={() => onShowMoreCategories(selectedUser)}
                                                className="text-[11px] font-bold text-[#1967d2] hover:text-[#0e57bd] hover:underline focus:outline-none"
                                            >
                                                More →
                                            </button>
                                        </td>
                                    </tr>
                                    <tr className="bg-[#bdd0ee] border-t-2 border-[#1f3864]">
                                        <td className="px-3 py-2 font-black text-[#1a1a1a]">Grand Total</td>
                                        <td className="px-3 py-2 text-right font-black text-[#0f2c52]">
                                            {formatCurrency(userCategoryTotals.travel + userCategoryTotals.food + userCategoryTotals.accommodation)}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

/* ────────────────────────────────────────────────────────────────────────
 * SHEET1 — Approved Expense Details (spreadsheet-style table)
 * ──────────────────────────────────────────────────────────────────────── */
const SHEET1_COLUMNS = [
    { key: 'fromDate', label: 'From Date', align: 'left' },
    { key: 'toDate', label: 'To Date', align: 'left' },
    { key: 'days', label: 'No. of Days', align: 'center' },
    { key: 'from', label: 'From', align: 'left' },
    { key: 'to', label: 'To', align: 'left' },
    { key: 'travel', label: 'Travel', align: 'right' },
    { key: 'accommodation', label: 'Accommodation', align: 'right' },
    { key: 'food', label: 'Food', align: 'right' },
    { key: 'localTravel', label: 'Local Travel', align: 'right' },
    { key: 'entertainmentGift', label: 'Entertainment & Gift', align: 'right' },
    { key: 'otherExpenses', label: 'Other Expenses', align: 'right' },
    { key: 'documentServices', label: 'Document Services', align: 'right' },
    { key: 'totalExpense', label: 'Total Expenses Spend on Trip', align: 'right', emphasize: true },
    { key: 'advanceAmount', label: 'Advance Amount', align: 'right' },
    { key: 'totalAmount', label: 'Total Amount', align: 'right', emphasize: true },
    { key: 'fy', label: 'FY', align: 'center' },
    { key: 'remarks', label: 'Remarks', align: 'left' },
    { key: 'userName', label: 'A/c Name', align: 'left' },
    { key: 'dept', label: 'Dept', align: 'left' },
];

const COLUMN_LETTERS = generateColumnLetters(SHEET1_COLUMNS.length);

const AMOUNT_KEYS = ['travel', 'accommodation', 'food', 'localTravel', 'entertainmentGift', 'otherExpenses', 'documentServices', 'totalExpense', 'advanceAmount', 'totalAmount'];

const cellDisplay = (col, row) => {
    if (AMOUNT_KEYS.includes(col.key)) return formatCurrency(row[col.key]);
    if (col.key === 'fromDate' || col.key === 'toDate') return fmtDate(row[col.key]);
    return row[col.key] ?? '-';
};

const Sheet1Table = ({ rows, users = [], selectedUser = 'all', onUserChange = () => { }, currentFY }) => {
    const filteredRows = useMemo(
        () => (selectedUser === 'all' ? rows : rows.filter((r) => r.userName === selectedUser)),
        [rows, selectedUser]
    );

    const totals = useMemo(() => {
        const t = { ...emptyBucketTotals(), totalExpense: 0, advanceAmount: 0, totalAmount: 0 };
        filteredRows.forEach(r => {
            BUCKET_KEYS.forEach(k => { t[k] += r[k]; });
            t.totalExpense += r.totalExpense;
            t.advanceAmount += r.advanceAmount;
            t.totalAmount += r.totalAmount;
        });
        return t;
    }, [filteredRows]);

    return (
        <div>
            <div className="flex items-center justify-end px-4 py-2 border-b border-[#e0e0e0] bg-[#fafafa]">
                <UserFilterDropdown users={users} value={selectedUser} onChange={onUserChange} />
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse" style={{ minWidth: 1400 }}>
                    <thead>
                        <tr className="bg-[#f8f9fa] border-b border-[#e0e0e0]">
                            <th className="w-8 min-w-[32px] border-r border-[#e0e0e0] bg-[#f8f9fa]" />
                            {COLUMN_LETTERS.map((col) => (
                                <th key={col} className="px-2 py-1 text-center text-[10px] font-bold text-[#5f6368] border-r border-[#e0e0e0]">{col}</th>
                            ))}
                        </tr>
                        <tr className="bg-[#f1f3f4] border-b border-[#e0e0e0]">
                            <td className="w-8 min-w-[32px] border-r border-[#e0e0e0] text-center text-[10px] font-bold text-[#5f6368] py-2">1</td>
                            {SHEET1_COLUMNS.map((col) => (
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
                        {filteredRows.length === 0 && (
                            <tr>
                                <td className="w-8 border-r border-[#e0e0e0] text-center text-[11px] text-[#bbb] py-3">2</td>
                                <td colSpan={SHEET1_COLUMNS.length} className="px-4 py-8 text-[#5f6368] font-semibold italic">
                                    No approved expense records found.
                                </td>
                            </tr>
                        )}
                        {filteredRows.map((row, idx) => (
                            <tr
                                key={row.id ?? idx}
                                className="border-b border-[#e0e0e0] last:border-0 hover:bg-[#f8f9fa] transition-colors"
                                style={{ background: idx % 2 === 0 ? '#fff' : '#fafafa' }}
                            >
                                <td className="w-8 min-w-[32px] border-r border-[#e0e0e0] text-center text-[11px] font-semibold text-[#bbb] py-2">{idx + 2}</td>
                                {SHEET1_COLUMNS.map((col) => (
                                    <td
                                        key={col.key}
                                        className={`px-3 py-2 border-r border-[#e0e0e0] last:border-r-0 whitespace-nowrap ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                                            } ${col.emphasize ? 'font-black text-[#137333]' : 'text-[#444]'}`}
                                    >
                                        {cellDisplay(col, row)}
                                    </td>
                                ))}
                            </tr>
                        ))}

                        {filteredRows.length > 0 && (
                            <tr className="bg-[#f1f3f4] border-t-2 border-[#e0e0e0]">
                                <td className="w-8 border-r border-[#e0e0e0]" />
                                <td colSpan={5} className="px-3 py-2 border-r border-[#e0e0e0] font-black text-[11px] uppercase tracking-[0.1em] text-[#5f6368]">
                                    GRAND TOTAL
                                </td>
                                {BUCKET_KEYS.map((k) => (
                                    <td key={k} className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#c5221f]">{formatCurrency(totals[k])}</td>
                                ))}
                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#137333]">{formatCurrency(totals.totalExpense)}</td>
                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#1967d2]">{formatCurrency(totals.advanceAmount)}</td>
                                <td className="px-3 py-2 border-r border-[#e0e0e0] text-right font-black text-[#137333]">{formatCurrency(totals.totalAmount)}</td>
                                <td colSpan={4} className="px-3 py-2" />
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {selectedUser !== 'all' && (
                <UserAnalyticsPanel userRows={filteredRows} user={selectedUser} currentFY={currentFY} />
            )}
        </div>
    );
};

/* ────────────────────────────────────────────────────────────────────────
 * SHEET2 — Pivot summary tables (styled like your screenshot)
 * ──────────────────────────────────────────────────────────────────────── */
const PivotTable = ({ title, rowLabel, colHeaders, dataRows, grandTotal }) => {
    return (
        <div className="mb-8">
            <div className="border border-[#e0e0e0] rounded-lg overflow-hidden">
                <div className="bg-[#eef2fb] px-3 py-2 border-b border-[#e0e0e0] flex items-center justify-between">
                    <span className="text-[12px] italic font-bold text-[#334155]">{title}</span>
                    <span className="text-[11px] italic font-bold text-[#334155]">FY</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                        <thead>
                            <tr>
                                <th className="px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.05em] text-white bg-[#1f3864] border-r border-[#2a4a7a] whitespace-nowrap">
                                    {rowLabel}
                                </th>
                                {colHeaders.map((h) => (
                                    <th
                                        key={h}
                                        className={`px-3 py-2 text-center text-[11px] font-black uppercase tracking-[0.05em] text-white border-r border-[#2a4a7a] last:border-r-0 whitespace-nowrap ${h === 'Grand Total' ? 'bg-[#16305c]' : 'bg-[#4472c4]'
                                            }`}
                                    >
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {dataRows.length === 0 && (
                                <tr>
                                    <td colSpan={colHeaders.length + 1} className="px-4 py-6 text-center text-[#5f6368] font-semibold italic border-b border-[#e0e0e0]">
                                        No data available.
                                    </td>
                                </tr>
                            )}
                            {dataRows.map((row, idx) => (
                                <tr key={row.label} className="border-b border-[#e0e0e0] last:border-0" style={{ background: idx % 2 === 0 ? '#fff' : '#f8f9fc' }}>
                                    <td className="px-3 py-2 border-r border-[#e0e0e0] font-bold text-[#1a1a1a] bg-[#dbe5f6] whitespace-nowrap">{row.label}</td>
                                    {row.values.map((v, i) => (
                                        <td
                                            key={i}
                                            className={`px-3 py-2 border-r border-[#e0e0e0] last:border-r-0 text-right font-semibold ${i === row.values.length - 1 ? 'font-black text-[#137333]' : 'text-[#444]'
                                                }`}
                                        >
                                            {formatCurrency(v)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                            {grandTotal && (
                                <tr className="bg-[#bdd0ee] border-t-2 border-[#1f3864]">
                                    <td className="px-3 py-2 border-r border-[#e0e0e0] font-black text-[#1a1a1a]">Grand Total</td>
                                    {grandTotal.map((v, i) => (
                                        <td key={i} className="px-3 py-2 border-r border-[#e0e0e0] last:border-r-0 text-right font-black text-[#0f2c52]">
                                            {formatCurrency(v)}
                                        </td>
                                    ))}
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const Sheet2Pivots = ({ rows, users = [], selectedUser = 'all', onUserChange = () => { }, currentFY, showDeptPivot = true }) => {
    const categoryPivotRef = useRef(null);

    const filteredRows = useMemo(
        () => (selectedUser === 'all' ? rows : rows.filter((r) => r.userName === selectedUser)),
        [rows, selectedUser]
    );

    // When a specific user is selected (e.g. arriving here via the "More"
    // link on the Summary sheet's category table), scroll straight to the
    // "Sum of Expenses by Category" pivot instead of the top of the page.
    useEffect(() => {
        if (selectedUser !== 'all' && categoryPivotRef.current) {
            const timer = setTimeout(() => {
                categoryPivotRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 50);
            return () => clearTimeout(timer);
        }
    }, [selectedUser]);

    const { fyList, deptPivot, userPivot, userCategoryPivot } = useMemo(() => buildPivots(filteredRows), [filteredRows]);
    const colHeaders = [...fyList, 'Grand Total'];

    const deptNames = Object.keys(deptPivot).sort();
    const deptDataRows = deptNames.map((dept) => {
        const values = fyList.map(fy => deptPivot[dept][fy] || 0);
        return { label: dept, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const deptGrandTotal = colHeaders.map((_, i) => deptDataRows.reduce((s, r) => s + r.values[i], 0));

    const userNames = Object.keys(userPivot).sort();
    const userDataRows = userNames.map((name) => {
        const values = fyList.map(fy => userPivot[name][fy] || 0);
        return { label: name, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const userGrandTotal = colHeaders.map((_, i) => userDataRows.reduce((s, r) => s + r.values[i], 0));

    const categoryHeaders = [...BUCKET_KEYS.map(k => BUCKET_LABELS[k]), 'Grand Total'];
    const userCatDataRows = userNames.map((name) => {
        const totals = userCategoryPivot[name] || emptyBucketTotals();
        const values = BUCKET_KEYS.map(k => totals[k]);
        return { label: name, values: [...values, values.reduce((s, v) => s + v, 0)] };
    });
    const userCatGrandTotal = categoryHeaders.map((_, i) => userCatDataRows.reduce((s, r) => s + r.values[i], 0));

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <div className="flex items-center justify-end mb-4">
                <UserFilterDropdown users={users} value={selectedUser} onChange={onUserChange} />
            </div>
            {showDeptPivot && (
                <PivotTable
                    title="Sum of Total Expenses Spend on Trip"
                    rowLabel="Department"
                    colHeaders={colHeaders}
                    dataRows={deptDataRows}
                    grandTotal={deptGrandTotal}
                />
            )}
            <PivotTable
                title="Sum of Total Expenses Spend on Trip"
                rowLabel="A/c Name"
                colHeaders={colHeaders}
                dataRows={userDataRows}
                grandTotal={userGrandTotal}
            />
            <div ref={categoryPivotRef}>
                <PivotTable
                    title="Sum of Expenses by Category"
                    rowLabel="A/c Name"
                    colHeaders={categoryHeaders}
                    dataRows={userCatDataRows}
                    grandTotal={userCatGrandTotal}
                />
            </div>

            {selectedUser !== 'all' && (
                <UserAnalyticsPanel userRows={filteredRows} user={selectedUser} currentFY={currentFY} />
            )}
        </div>
    );
};

/* ────────────────────────────────────────────────────────────────────────
 * MAIN COMPONENT
 * ────────────────────────────────────────────────────────────────────────
 * `currentUser` — TODO: wire this up to your real auth source (context /
 * redux / a hook such as useAuth()) instead of the placeholder default
 * below. Shape: { id, name, department, role }.
 * ──────────────────────────────────────────────────────────────────────── */
const SHEETS = [
    { key: 'summary', label: 'Sheet 1 -Summary' },
    { key: 'sheet1', label: 'Sheet 2 - Approved Expense Details' },
    { key: 'sheet2', label: 'Sheet 3 - Summary Pivots' },
    { key: 'sheet3', label: 'Sheet 4 - Advance / Travel / Accommodation Requests' },
];

const SheetExpenses = () => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [trips, setTrips] = useState([]);
    const [activeSheetKey, setActiveSheetKey] = useState('summary');
    const [downloading, setDownloading] = useState(false);
    const authUser = useSelector((state) => state.auth?.user);

    const currentUser = useMemo(() => {
        if (!authUser) return null;
        return {
            id: authUser.id,
            name: `${authUser.firstName ?? ''} ${authUser.lastName ?? ''}`.trim() || authUser.name || 'Unknown',
            department: authUser.department,
            role: authUser.role, // must resolve to 'staff' | 'manager' | 'admin' | 'ceo'
        };
    }, [authUser]);

    // Populated by <SheetRequest onDataLoaded={...} /> so the Excel export
    // can include the Requests tab too. See buildSheet3Aoa() above.
    const [requestSheetRows, setRequestSheetRows] = useState([]);

    // Independent user filters per sheet — selecting a user on one sheet
    // doesn't affect the other sheets' filters.
    const [sheet1User, setSheet1User] = useState('all');
    const [sheet2User, setSheet2User] = useState('all');

    const loadData = async () => {
        try {
            setLoading(true);
            setError('');
            const [data, rawRequests] = await Promise.all([
                fetchApprovedTrips(),
                fetchApprovedRequests()
            ]);
            setTrips(data);
            setRequestSheetRows(buildRequestRows(rawRequests));
        } catch (err) {
            setError(err?.response?.data?.message || 'Failed to load approved expense data.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadData(); }, []);

    const allRows = useMemo(() => buildTripRows(trips), [trips]);

    // Role-scoped rows — this is what every sheet in the UI (and the Excel
    // export) actually uses. See getVisibleRows() for the access rules.
    const rows = useMemo(() => getVisibleRows(allRows, currentUser), [allRows, currentUser]);

    const uniqueUsers = useMemo(
        () => Array.from(new Set(rows.map((r) => r.userName))).sort(),
        [rows]
    );

    const showDeptPivot = useMemo(() => {
        if (!currentUser) return true; // no user context yet — fall back to showing everything
        const role = (currentUser.role || '').trim().toLowerCase();
        const dept = currentUser.department || '';
        // Only staff outside Accounts dept should NOT see the department-wise pivot
        if (role === 'staff' && !isAccountsDept(dept)) return false;
        return true;
    }, [currentUser]);

    // Current financial year, used to scope the "current year" category chart.
    const currentFY = useMemo(() => getFY(new Date().toISOString()), []);

    const summary = useMemo(() => {
        const totalTrips = rows.length;
        const totalExpense = rows.reduce((s, r) => s + r.totalExpense, 0);
        const totalAdvance = rows.reduce((s, r) => s + r.advanceAmount, 0);
        return { totalTrips, totalExpense, totalAdvance };
    }, [rows]);

    const handleDownloadExcel = useCallback(async () => {
        setDownloading(true);
        try {
            let finalRequestRows = requestSheetRows;
            if (!finalRequestRows || finalRequestRows.length === 0) {
                // Not loaded via the tab yet; fetch it now for the export
                const rawRecords = await fetchApprovedRequests();
                finalRequestRows = buildRequestRows(rawRecords);
                setRequestSheetRows(finalRequestRows); // Save it for later
            }
            downloadWorkbook(rows, finalRequestRows);
        } catch (e) {
            console.error('Failed to prepare Excel download', e);
        } finally {
            setDownloading(false);
        }
    }, [rows, requestSheetRows]);

    const handleNavigateToCategoryPivot = useCallback((userName) => {
        setSheet2User(userName);
        setActiveSheetKey('sheet2'); // 'sheet2' = "Sheet 3 - Summary Pivots" tab
    }, []);

    return (
        <>
            {/* Inject desktop-only height restriction via a scoped style so mobile stays natural */}
            <style>{`
            @media (min-width: 768px) {
                .sheet-expenses-root {
                    height: calc(100dvh - 112px);
                    max-height: calc(100dvh - 112px);
                    overflow: hidden;
                }
            }
        `}</style>
            <div className="sheet-expenses-root md:-mx-6 lg:-mx-8 md:-mb-3 flex flex-col bg-[#f8f9fa]">
                {/* ── Top toolbar ── */}
                <div className="flex-shrink-0 bg-white border-b border-[#e0e0e0] px-4 py-2 flex items-center gap-3 shadow-sm overflow-hidden min-w-0">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-full bg-[#eef2fb] flex items-center justify-center flex-shrink-0">
                            <FiFileText size={18} className="text-[#1967d2]" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <h1 className="text-base font-bold text-[#1a1a1a] leading-tight truncate">Approved Expenses Ledger</h1>
                            <p className="text-[11px] text-[#5f6368] truncate">Trip-wise approved expense report</p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleDownloadExcel}
                        disabled={loading || downloading || (rows.length === 0 && requestSheetRows.length === 0)}
                        className="h-9 w-9 md:w-auto md:px-3 rounded-lg bg-[#137333] text-white text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 hover:bg-[#0f5c29] disabled:opacity-60"
                        title="Export Excel"
                    >
                        <FiDownload size={14} />
                        <span className="hidden md:inline">Export Excel</span>
                    </button>

                    <button
                        type="button"
                        onClick={loadData}
                        disabled={loading}
                        className="h-9 w-9 md:w-auto md:px-3 rounded-lg bg-[#1967d2] text-white text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 hover:bg-[#0e57bd] disabled:opacity-60"
                        title="Refresh"
                    >
                        <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                        <span className="hidden md:inline">Refresh</span>
                    </button>

                    {!loading && !error && (
                        <div className="hidden md:flex items-center gap-2 ml-2">
                            <div className="flex items-center gap-1.5 bg-[#e8f0fe] text-[#1967d2] rounded-full px-3 py-1 text-xs font-semibold">
                                <span>Trips</span><span className="font-black">{summary.totalTrips}</span>
                            </div>
                            <div className="flex items-center gap-1.5 bg-[#fce8e6] text-[#c5221f] rounded-full px-3 py-1 text-xs font-semibold">
                                <span>Total Expenses</span><span className="font-black">{formatCurrency(summary.totalExpense)}</span>
                            </div>
                            <div className="flex items-center gap-1.5 bg-[#e6f4ea] text-[#137333] rounded-full px-3 py-1 text-xs font-semibold">
                                <span>Advance Given</span><span className="font-black">{formatCurrency(summary.totalAdvance)}</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Main spreadsheet area ── */}
                <div className="flex-1 overflow-auto bg-white" style={{ WebkitOverflowScrolling: 'touch', minHeight: 200 }}>
                    {loading && activeSheetKey !== 'sheet3' && (
                        <div className="flex items-center justify-center py-20 text-[#5f6368] text-sm font-semibold">Loading approved expenses…</div>
                    )}
                    {!loading && error && activeSheetKey !== 'sheet3' && (
                        <div className="flex items-center justify-center py-20 text-[#c5221f] text-sm font-semibold">{error}</div>
                    )}
                    {!loading && !error && activeSheetKey === 'summary' && (
                        <SummarySheet
                            rows={rows}
                            requestRows={requestSheetRows}
                            users={uniqueUsers}
                            onShowMoreCategories={handleNavigateToCategoryPivot}
                        />
                    )}
                    {!loading && !error && activeSheetKey === 'sheet1' && (
                        <Sheet1Table
                            rows={rows}
                            users={uniqueUsers}
                            selectedUser={sheet1User}
                            onUserChange={setSheet1User}
                            currentFY={currentFY}
                        />
                    )}
                    {!loading && !error && activeSheetKey === 'sheet2' && (
                        <Sheet2Pivots
                            rows={rows}
                            users={uniqueUsers}
                            selectedUser={sheet2User}
                            onUserChange={setSheet2User}
                            currentFY={currentFY}
                            showDeptPivot={showDeptPivot}
                        />
                    )}
                    {activeSheetKey === 'sheet3' && (
                        <SheetRequest onDataLoaded={setRequestSheetRows} />
                    )}
                </div>

                {/* ── Sheet tabs at bottom ── */}
                <div className="flex-shrink-0 bg-[#f8f9fa] border-t border-[#e0e0e0] grid grid-cols-2 flex md:flex-row md:items-center overflow-x-hidden md:overflow-x-auto">
                    {SHEETS.map((sheet) => (
                        <button
                            key={sheet.key}
                            type="button"
                            onClick={() => setActiveSheetKey(sheet.key)}
                            className={`flex items-center justify-center px-1 md:px-4 h-12 md:h-11 text-[11px] md:text-[12px] font-semibold md:whitespace-nowrap transition-colors w-full border-r border-[#e0e0e0] md:flex-shrink-0 text-center leading-tight ${activeSheetKey === sheet.key
                                ? "bg-white text-[#1967d2] border-b-[3px] border-b-[#1967d2] border-t md:border-t-0 border-t-white font-bold"
                                : "text-[#5f6368] hover:bg-[#efefef] border-b border-b-[#e0e0e0]"
                                }`}
                        >
                            {sheet.label}
                        </button>
                    ))}
                </div>
            </div>
        </>
    );
};

export default SheetExpenses;
