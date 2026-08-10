import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    KeyRound, CheckCircle2, XCircle, Clock, Search, RefreshCw,
    UserCheck, UserX, AlertCircle, ShieldCheck, Calendar
} from 'lucide-react';
import { expensePermissionAPI } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';

const ExpensePermissionRequests = () => {
    const [tickets, setTickets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    // Modal state for Approve/Reject
    const [selectedTicket, setSelectedTicket] = useState(null);
    const [actionType, setActionType] = useState(null); // 'APPROVE' or 'REJECT'
    const [comment, setComment] = useState('');
    const [submittingAction, setSubmittingAction] = useState(false);
    const [actionError, setActionError] = useState('');

    // Real, JS-measured screen height in px. Embedded Android WebViews (the
    // engine your APK bundles) frequently don't support dvh, and can even
    // mis-resolve plain vh/%, so we avoid CSS viewport units for the modal
    // sizing altogether and measure window.innerHeight directly instead —
    // every WebView engine supports this correctly.
    const [viewportHeight, setViewportHeight] = useState(
        typeof window !== 'undefined' ? window.innerHeight : 800
    );

    useEffect(() => {
        const updateHeight = () => setViewportHeight(window.innerHeight);
        updateHeight();
        window.addEventListener('resize', updateHeight);
        window.addEventListener('orientationchange', updateHeight);
        return () => {
            window.removeEventListener('resize', updateHeight);
            window.removeEventListener('orientationchange', updateHeight);
        };
    }, []);

    const fetchTickets = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) setRefreshing(true);
            else setLoading(true);

            const res = await expensePermissionAPI.getAllTickets();
            if (res.data?.success) {
                setTickets(res.data.data || []);
            }
        } catch (err) {
            console.error('Error fetching permission tickets:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchTickets();
    }, [fetchTickets]);

    // Lock background scroll while the action modal is open.
    // Uses the position:fixed + scroll-restore pattern instead of a bare
    // overflow:hidden toggle — in Android WebViews (APK builds) a plain
    // overflow:hidden lock can leave stale scroll offset / extra body
    // padding behind once the modal closes, or let the page jump under
    // the modal while it's open. This version pins the body in place and
    // restores the exact scroll position on close.
    useEffect(() => {
        if (selectedTicket) {
            const scrollY = window.scrollY;
            const original = {
                position: document.body.style.position,
                top: document.body.style.top,
                left: document.body.style.left,
                right: document.body.style.right,
                width: document.body.style.width,
                overflow: document.body.style.overflow,
            };

            document.body.style.position = 'fixed';
            document.body.style.top = `-${scrollY}px`;
            document.body.style.left = '0';
            document.body.style.right = '0';
            document.body.style.width = '100%';
            document.body.style.overflow = 'hidden';

            return () => {
                document.body.style.position = original.position;
                document.body.style.top = original.top;
                document.body.style.left = original.left;
                document.body.style.right = original.right;
                document.body.style.width = original.width;
                document.body.style.overflow = original.overflow;
                window.scrollTo(0, scrollY);
            };
        }
    }, [selectedTicket]);

    // Filter tickets based on active tab and search query
    const filteredTickets = useMemo(() => {
        return tickets.filter((t) => {
            const matchesTab = activeTab === 'ALL' || t.status === activeTab;

            const q = searchQuery.toLowerCase().trim();
            if (!q) return matchesTab;

            const name = `${t.requester?.firstName || ''} ${t.requester?.lastName || ''}`.toLowerCase();
            const email = (t.requester?.email || '').toLowerCase();
            const dept = (t.requester?.department || '').toLowerCase();
            const role = (t.requester?.role || '').toLowerCase();
            const code = (t.requestCode || '').toLowerCase();

            const matchesSearch = name.includes(q) || email.includes(q) || dept.includes(q) || role.includes(q) || code.includes(q);

            return matchesTab && matchesSearch;
        });
    }, [tickets, activeTab, searchQuery]);

    // Stats calculations
    const stats = useMemo(() => {
        const total = tickets.length;
        const pending = tickets.filter(t => t.status === 'PENDING').length;
        const approved = tickets.filter(t => t.status === 'APPROVED').length;
        const rejected = tickets.filter(t => t.status === 'REJECTED').length;
        return { total, pending, approved, rejected };
    }, [tickets]);

    const handleOpenActionModal = (ticket, type) => {
        setSelectedTicket(ticket);
        setActionType(type);
        setComment('');
        setActionError('');
    };

    const handleConfirmAction = async (e) => {
        e.preventDefault();
        if (!selectedTicket || !actionType) return;

        if (actionType === 'REJECT' && !comment.trim()) {
            setActionError('Please provide a reason for rejecting the request.');
            return;
        }

        try {
            setSubmittingAction(true);
            setActionError('');

            if (actionType === 'APPROVE') {
                const res = await expensePermissionAPI.approveTicket(selectedTicket.id, comment);
                if (res.data?.success) {
                    setSelectedTicket(null);
                    fetchTickets(true);
                }
            } else if (actionType === 'REJECT') {
                const res = await expensePermissionAPI.rejectTicket(selectedTicket.id, comment);
                if (res.data?.success) {
                    setSelectedTicket(null);
                    fetchTickets(true);
                }
            }
        } catch (err) {
            console.error('Error updating ticket status:', err);
            setActionError(err.response?.data?.message || 'Failed to update ticket status. Please try again.');
        } finally {
            setSubmittingAction(false);
        }
    };

    const StatusBadge = ({ status }) => {
        if (status === 'PENDING') {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5" />
                    Pending
                </span>
            );
        }
        if (status === 'APPROVED') {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approved
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
                <XCircle className="w-3.5 h-3.5" />
                Rejected
            </span>
        );
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[500px]">
                <LoadingSpinner message="Loading permission tickets..." />
            </div>
        );
    }

    return (
        <div className="p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-4 sm:space-y-6">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-3 sm:gap-4">
                    <div className="p-2.5 sm:p-3 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-xl sm:rounded-2xl text-white shadow-lg shadow-blue-500/20 shrink-0">
                        <KeyRound className="w-5 h-5 sm:w-7 sm:h-7" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-base sm:text-2xl font-bold text-slate-800 tracking-tight leading-tight">
                            Module Access Permission Requests
                        </h1>
                        <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                            Manage Inventory and Expenses module permission tickets
                        </p>
                    </div>
                </div>

                <button
                    onClick={() => fetchTickets(true)}
                    disabled={refreshing}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] w-full sm:w-auto bg-slate-100 active:bg-slate-200 sm:hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-xl transition-all"
                >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
                    <span>Refresh</span>
                </button>
            </div>

            {/* KPI Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                <div
                    onClick={() => setActiveTab('ALL')}
                    className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] ${activeTab === 'ALL' ? 'bg-blue-50/80 border-blue-200 ring-2 ring-blue-500/20' : 'bg-white border-slate-100 sm:hover:border-slate-200'}`}
                >
                    <div className="flex items-center justify-between text-slate-500 mb-1.5 sm:mb-2">
                        <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider">Total</span>
                        <KeyRound className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-slate-800">{stats.total}</div>
                </div>

                <div
                    onClick={() => setActiveTab('PENDING')}
                    className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] ${activeTab === 'PENDING' ? 'bg-amber-50/80 border-amber-200 ring-2 ring-amber-500/20' : 'bg-white border-slate-100 sm:hover:border-slate-200'}`}
                >
                    <div className="flex items-center justify-between text-amber-600 mb-1.5 sm:mb-2">
                        <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider">Pending</span>
                        <Clock className="w-4 h-4" />
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-amber-900">{stats.pending}</div>
                </div>

                <div
                    onClick={() => setActiveTab('APPROVED')}
                    className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] ${activeTab === 'APPROVED' ? 'bg-emerald-50/80 border-emerald-200 ring-2 ring-emerald-500/20' : 'bg-white border-slate-100 sm:hover:border-slate-200'}`}
                >
                    <div className="flex items-center justify-between text-emerald-600 mb-1.5 sm:mb-2">
                        <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider">Approved</span>
                        <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-emerald-900">{stats.approved}</div>
                </div>

                <div
                    onClick={() => setActiveTab('REJECTED')}
                    className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] ${activeTab === 'REJECTED' ? 'bg-red-50/80 border-red-200 ring-2 ring-red-500/20' : 'bg-white border-slate-100 sm:hover:border-slate-200'}`}
                >
                    <div className="flex items-center justify-between text-red-600 mb-1.5 sm:mb-2">
                        <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider">Rejected</span>
                        <XCircle className="w-4 h-4" />
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-red-900">{stats.rejected}</div>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
                {/* Status Tabs */}
                <div
                    className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0"
                    style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}
                >
                    {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`px-4 py-2.5 md:py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                                activeTab === tab
                                    ? 'bg-slate-900 text-white shadow-sm'
                                    : 'bg-slate-50 text-slate-600 active:bg-slate-100 sm:hover:bg-slate-100'
                            }`}
                        >
                            {tab === 'ALL' ? 'All Tickets' : tab.charAt(0) + tab.slice(1).toLowerCase()}
                        </button>
                    ))}
                </div>

                {/* Search Input */}
                <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search requester, dept, role..."
                        // text-base (16px) keeps iOS Safari from auto-zooming on focus
                        className="w-full pl-9 pr-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 text-base md:text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                </div>
            </div>

            {/* Tickets — table on tablet/desktop, cards on phone */}
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                {filteredTickets.length === 0 ? (
                    <div className="p-8 sm:p-12 text-center">
                        <ShieldCheck className="w-10 h-10 sm:w-12 sm:h-12 text-slate-300 mx-auto mb-3" />
                        <h3 className="text-sm sm:text-base font-semibold text-slate-700">No permission tickets found</h3>
                        <p className="text-xs text-slate-400 mt-1">
                            {searchQuery ? 'No tickets match your search query.' : 'There are currently no tickets under this category.'}
                        </p>
                    </div>
                ) : (
                    <>
                        {/* ── Mobile card list (below md) ── */}
                        <div className="md:hidden divide-y divide-slate-100">
                            {filteredTickets.map((t) => {
                                const requester = t.requester || {};
                                const fullName = `${requester.firstName || ''} ${requester.lastName || ''}`.trim() || requester.username || requester.email || 'User';

                                return (
                                    <div key={t.id} className="p-4 space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-9 h-9 shrink-0 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">
                                                    {requester.firstName ? requester.firstName[0].toUpperCase() : 'U'}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="font-semibold text-slate-800 text-sm truncate">{fullName}</div>
                                                    <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                                                        <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium">
                                                            {requester.role || 'STAFF'}
                                                        </span>
                                                        <span className="truncate">{requester.department || 'General'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <StatusBadge status={t.status} />
                                        </div>

                                        <div className="text-[11px] text-slate-600">
                                            Requested Module: <span className="font-semibold">{t.requestedModule || 'EXPENSES'}</span>
                                        </div>

                                        <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                            "{t.reason}"
                                        </p>

                                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                                            <span className="font-mono font-semibold text-slate-600">
                                                {t.requestCode || `EPR-${t.id}`}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                                <span>
                                                    {new Date(t.createdAt || t.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </span>
                                            </div>
                                        </div>

                                        {t.status === 'PENDING' ? (
                                            <div className="flex items-center gap-2 pt-1">
                                                <button
                                                    onClick={() => handleOpenActionModal(t, 'APPROVE')}
                                                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] bg-emerald-600 active:bg-emerald-700 text-white text-xs font-medium rounded-xl shadow-sm transition-all"
                                                >
                                                    <UserCheck className="w-4 h-4" />
                                                    Approve
                                                </button>
                                                <button
                                                    onClick={() => handleOpenActionModal(t, 'REJECT')}
                                                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] bg-red-50 text-red-600 active:bg-red-100 border border-red-200 text-xs font-medium rounded-xl transition-all"
                                                >
                                                    <UserX className="w-4 h-4" />
                                                    Reject
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                                                <div className="font-medium text-slate-700">
                                                    {t.approver ? `${t.approver.firstName || ''} ${t.approver.lastName || ''}` : 'Management'}
                                                    {t.approvedAt && (
                                                        <span className="text-slate-400 font-normal">
                                                            {' · '}
                                                            {new Date(t.approvedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                                                        </span>
                                                    )}
                                                </div>
                                                {t.rejectionReason && (
                                                    <div className="text-red-600 italic mt-0.5">"{t.rejectionReason}"</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* ── Table (md and up) ── */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                        <th className="py-4 px-4 lg:px-6">Ticket Code</th>
                                        <th className="py-4 px-4 lg:px-6">Requester Info</th>
                                        <th className="py-4 px-4 lg:px-6">Module</th>
                                        <th className="py-4 px-4 lg:px-6">Reason for Access</th>
                                        <th className="py-4 px-4 lg:px-6">Raised Date</th>
                                        <th className="py-4 px-4 lg:px-6">Status</th>
                                        <th className="py-4 px-4 lg:px-6">Action / Decision</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {filteredTickets.map((t) => {
                                        const requester = t.requester || {};
                                        const fullName = `${requester.firstName || ''} ${requester.lastName || ''}`.trim() || requester.username || requester.email || 'User';

                                        return (
                                            <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="py-4 px-4 lg:px-6 font-mono text-xs font-semibold text-slate-700">
                                                    {t.requestCode || `EPR-${t.id}`}
                                                </td>

                                                <td className="py-4 px-4 lg:px-6">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-9 h-9 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs shrink-0">
                                                            {requester.firstName ? requester.firstName[0].toUpperCase() : 'U'}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-semibold text-slate-800 text-sm truncate">{fullName}</div>
                                                            <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                                                                <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium text-[10px]">
                                                                    {requester.role || 'STAFF'}
                                                                </span>
                                                                <span>•</span>
                                                                <span className="truncate">{requester.department || 'General'}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="py-4 px-4 lg:px-6 text-xs font-semibold text-slate-700 whitespace-nowrap">
                                                    {t.requestedModule || 'EXPENSES'}
                                                </td>

                                                <td className="py-4 px-4 lg:px-6 max-w-xs">
                                                    <p className="text-xs text-slate-700 line-clamp-2 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                                        "{t.reason}"
                                                    </p>
                                                </td>

                                                <td className="py-4 px-4 lg:px-6 text-xs text-slate-500 whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5">
                                                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                                        <span>{new Date(t.createdAt || t.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                                    </div>
                                                    <span className="text-[10px] text-slate-400 block mt-0.5">
                                                        {new Date(t.createdAt || t.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </td>

                                                <td className="py-4 px-4 lg:px-6 whitespace-nowrap">
                                                    <StatusBadge status={t.status} />
                                                </td>

                                                <td className="py-4 px-4 lg:px-6 whitespace-nowrap">
                                                    {t.status === 'PENDING' ? (
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                onClick={() => handleOpenActionModal(t, 'APPROVE')}
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-xl shadow-sm transition-all"
                                                            >
                                                                <UserCheck className="w-3.5 h-3.5" />
                                                                Approve
                                                            </button>
                                                            <button
                                                                onClick={() => handleOpenActionModal(t, 'REJECT')}
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 text-xs font-medium rounded-xl transition-all"
                                                            >
                                                                <UserX className="w-3.5 h-3.5" />
                                                                Reject
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="text-xs text-slate-500">
                                                            <div className="font-medium text-slate-700">
                                                                {t.approver ? `${t.approver.firstName || ''} ${t.approver.lastName || ''}` : 'Management'}
                                                            </div>
                                                            {t.approvedAt && (
                                                                <div className="text-[10px] text-slate-400">
                                                                    {new Date(t.approvedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                                                                </div>
                                                            )}
                                                            {t.rejectionReason && (
                                                                <div className="text-[10px] text-red-600 italic mt-0.5 truncate max-w-[140px]">
                                                                    "{t.rejectionReason}"
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>

            {/* Approval / Rejection Modal — centered dialog on every breakpoint,
                including phone. Uses dvh (dynamic viewport height) instead of vh
                so it sizes against the *actual visible* screen in Android WebView
                / APK builds, where 100vh can otherwise include area hidden behind
                system bars or the keyboard and push the sheet off-screen. */}
            {selectedTicket && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 animate-fadeIn"
                    style={{ height: '100%' }}
                >
                    <div
                        className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-5 sm:p-6 border border-slate-100 relative overflow-y-auto"
                        style={{
                            WebkitOverflowScrolling: 'touch',
                            maxHeight: viewportHeight * 0.85,
                            paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))'
                        }}
                    >
                        <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
                            <h3 className="text-base sm:text-lg font-bold text-slate-800 pr-2">
                                {actionType === 'APPROVE' ? 'Approve Expense Permission' : 'Reject Permission Request'}
                            </h3>
                            <button
                                onClick={() => setSelectedTicket(null)}
                                className="text-slate-400 hover:text-slate-600 p-2 -m-2 rounded-full active:bg-slate-100 shrink-0"
                            >
                                <XCircle className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="bg-slate-50 p-3.5 rounded-2xl mb-4 border border-slate-100 text-xs text-slate-700 space-y-1">
                            <div className="font-semibold text-slate-800">
                                Requester: {selectedTicket.requester?.firstName} {selectedTicket.requester?.lastName} ({selectedTicket.requester?.role})
                            </div>
                            <div className="text-slate-500">Department: {selectedTicket.requester?.department || 'General'}</div>
                            <div className="text-slate-600 italic pt-1 border-t border-slate-200/60 mt-1">
                                Reason: "{selectedTicket.reason}"
                            </div>
                        </div>

                        {actionError && (
                            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                <span>{actionError}</span>
                            </div>
                        )}

                        <form onSubmit={handleConfirmAction} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                                    {actionType === 'APPROVE' ? 'Approval Comments (Optional)' : 'Rejection Reason *'}
                                </label>
                                <textarea
                                    rows={3}
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    placeholder={actionType === 'APPROVE' ? 'Add any notes for approval...' : 'Provide reason for rejecting this access ticket...'}
                                    // text-base (16px) keeps iOS Safari from auto-zooming on focus
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base md:text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                                    required={actionType === 'REJECT'}
                                />
                            </div>

                            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-3 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setSelectedTicket(null)}
                                    className="px-4 py-2.5 min-h-[44px] w-full sm:w-auto text-xs font-medium text-slate-600 active:bg-slate-100 sm:hover:bg-slate-100 rounded-xl"
                                    disabled={submittingAction}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={submittingAction}
                                    className={`px-5 py-2.5 min-h-[44px] w-full sm:w-auto text-xs font-medium text-white rounded-xl shadow-md transition-all ${
                                        actionType === 'APPROVE'
                                            ? 'bg-emerald-600 active:bg-emerald-700 sm:hover:bg-emerald-700 shadow-emerald-500/20'
                                            : 'bg-red-600 active:bg-red-700 sm:hover:bg-red-700 shadow-red-500/20'
                                    }`}
                                >
                                    {submittingAction ? (
                                        <span className="flex items-center justify-center gap-1">
                                            <Clock className="w-3.5 h-3.5 animate-spin" />
                                            Processing...
                                        </span>
                                    ) : (
                                        actionType === 'APPROVE' ? 'Confirm Approval' : 'Confirm Rejection'
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ExpensePermissionRequests;