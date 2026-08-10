import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
    markNotificationRead as markInventoryNotificationRead,
    fetchNotifications as fetchInventoryNotifications,
} from '../store/slices/notificationsSlice';
import {
    markNotificationRead as markSupplierNotificationRead,
    fetchNotifications as fetchSupplierNotifications,
} from '../store/slices/supplierNotificationSlice';
import { Box, Typography, Button, IconButton, Badge, Tooltip, Divider } from '@mui/material';
import { FiBell, FiTrash2, FiCheckCircle, FiChevronDown, FiChevronUp, FiArrowLeft, FiFilter, FiSettings, FiCalendar, FiSearch, FiDollarSign, FiUsers } from 'react-icons/fi';
import { format } from 'date-fns';

const AllNotifications = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const [clearAllConfirmOpen, setClearAllConfirmOpen] = useState(false);

    // Get module context from query params or navigation state (fallback)
    const moduleContext = searchParams.get('module') || location.state?.module || 'inventory';

    const { items: inventoryNotifications = [] } = useSelector((state) => state.notifications);
    const { items: supplierNotifications = [] } = useSelector((state) => state.supplierNotifications);
    const { user } = useSelector((state) => state.auth);
    const { supplier } = useSelector((state) => state.supplierAuth);

    const notifications = moduleContext === 'supplier' ? supplierNotifications : inventoryNotifications;

    useEffect(() => {
        if (moduleContext === 'supplier') {
            if (supplier?.id) {
                dispatch(fetchSupplierNotifications({ limit: 100 }));
            }
            return;
        }

        if (user?.id) {
            dispatch(fetchInventoryNotifications({ limit: 100 }));
        }
    }, [dispatch, moduleContext, supplier?.id, user?.id]);

    const [statusFilter, setStatusFilter] = useState('all'); // all, unread, read
    const [expandedIds, setExpandedIds] = useState(new Set());
    const [searchTerm, setSearchTerm] = useState('');
    const [hiddenNotificationIds, setHiddenNotificationIds] = useState(new Set());

    // Strict Filtering Logic
    const getFilteredNotifications = () => {
        let list = notifications.filter(n => !hiddenNotificationIds.has(n.id));

        const expenseKeywords = ['expense', 'petty', 'spend', 'travel'];
        // Keep inventory module aligned with Navbar dropdown exclusions only
        const inventoryExcludeKeywords = ['supplier', 'vendor', 'invoice'];
        // Supplier module can include broader supplier-portal terms
        const supplierKeywords = ['supplier', 'vendor', 'invoice', 'purchase order', 'purchase request', 'order', 'delivery', 'delivered', 'catalog', 'product'];

        // Phase 1: Filter by Module Context (Mandatory)
        if (moduleContext === 'inventory') {
            list = list.filter(n =>
                !expenseKeywords.some(k => n.title?.toLowerCase().includes(k) || n.message?.toLowerCase().includes(k)) &&
                !inventoryExcludeKeywords.some(k => n.title?.toLowerCase().includes(k) || n.message?.toLowerCase().includes(k))
            );
        } else if (moduleContext === 'expenses') {
            list = list.filter(n => expenseKeywords.some(k => n.title?.toLowerCase().includes(k) || n.message?.toLowerCase().includes(k)));
        } else if (moduleContext === 'supplier') {
            list = list.filter(n => supplierKeywords.some(k => n.title?.toLowerCase().includes(k) || n.message?.toLowerCase().includes(k)));
        }

        // Phase 2: Filter by Status
        if (statusFilter === 'unread') {
            list = list.filter(n => !n.isRead);
        } else if (statusFilter === 'read') {
            list = list.filter(n => n.isRead);
        }

        // Phase 3: Filter by Search
        if (searchTerm) {
            list = list.filter(n =>
                n.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                n.message?.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        return list;
    };

    const filteredList = getFilteredNotifications();

    const toggleExpand = (id) => {
        const newExpanded = new Set(expandedIds);
        if (newExpanded.has(id)) newExpanded.delete(id);
        else newExpanded.add(id);
        setExpandedIds(newExpanded);
    };

    const handleMarkAsRead = (id) => {
        if (moduleContext === 'supplier') {
            dispatch(markSupplierNotificationRead(id));
            return;
        }
        dispatch(markInventoryNotificationRead(id));
    };

    const handleClear = (id) => {
        setHiddenNotificationIds(prev => new Set(prev).add(id));
    };

    const handleClearAll = () => {
        setClearAllConfirmOpen(true);
    };

    const handleConfirmClearAll = () => {
        setHiddenNotificationIds(new Set(notifications.map(n => n.id)));
        setClearAllConfirmOpen(false);
    };

    const handleCancelClearAll = () => {
        setClearAllConfirmOpen(false);
    };

    const getModuleTitle = () => {
        switch (moduleContext) {
            case 'inventory': return 'Inventory Notifications';
            case 'expenses': return 'Expense Notifications';
            case 'supplier': return 'Supplier Notifications';
            default: return 'Notifications Center';
        }
    };

    return (
        <div className="p-4 md:p-8 bg-[#F8FAFC] min-h-screen" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {/* Header Area */}
            <div className="max-w-6xl mx-auto mb-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate(-1)}
                            className="p-2 bg-white rounded-xl shadow-sm hover:bg-gray-50 transition-colors border border-[#E2E8F0]"
                        >
                            <FiArrowLeft size={20} className="text-[#64748B]" />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold text-[#1E293B]">{getModuleTitle()}</h1>
                            <p className="text-[#64748B] text-sm">Managing alerts for {moduleContext === 'supplier' ? 'Supplier Portal' : moduleContext.charAt(0).toUpperCase() + moduleContext.slice(1) + ' Module'}.</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleClearAll}
                            className="flex items-center gap-2 px-4 py-2 border border-[#E2E8F0] bg-white rounded-xl text-sm font-semibold text-[#64748B] hover:text-[#EF4444] hover:border-[#FEE2E2] transition-all"
                        >
                            <FiTrash2 size={16} />
                            Clear All
                        </button>
                    </div>
                </div>
            </div>

            {/* Content Area */}
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8">
                {/* Sidebar Filters */}
                <div className="space-y-6">
                    <div className="bg-white rounded-2xl p-5 border border-[#E2E8F0] shadow-sm">
                        <h3 className="text-sm font-bold text-[#1E293B] uppercase tracking-wider mb-4 flex items-center gap-2">
                            <FiFilter className="text-[#5D87FF]" />
                            Status Filter
                        </h3>
                        <div className="space-y-1">
                            {[
                                { id: 'all', label: 'All Alerts', icon: FiBell, color: '#5D87FF' },
                                { id: 'unread', label: 'Unread Only', icon: FiBell, color: '#FFAE1F' },
                                { id: 'read', label: 'Already Read', icon: FiCheckCircle, color: '#13DEB9' },
                            ].map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => setStatusFilter(item.id)}
                                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-all ${statusFilter === item.id
                                        ? 'bg-[#F0F7FF] text-[#5D87FF]'
                                        : 'text-[#64748B] hover:bg-gray-50'
                                        }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <item.icon size={18} className={statusFilter === item.id ? 'text-[#5D87FF]' : 'text-[#94A3B8]'} />
                                        {item.label}
                                    </div>
                                    {statusFilter === item.id && <div className="w-1.5 h-1.5 rounded-full bg-[#5D87FF]"></div>}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="bg-[#5D87FF] rounded-2xl p-6 text-white shadow-lg relative overflow-hidden group">
                        <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                        <h4 className="text-lg font-bold mb-2 relative z-10">Context Locked 🔒</h4>
                        <p className="text-sm text-white/80 leading-relaxed relative z-10">
                            You are viewing notifications specifically for the {moduleContext} dashboard.
                        </p>
                    </div>
                </div>

                {/* Notifications List */}
                <div className="space-y-4">
                    {/* Search Bar */}
                    <div className="flex items-center gap-4 bg-white p-2 rounded-2xl border border-[#E2E8F0] shadow-sm">
                        <div className="flex-1 flex items-center gap-3 px-4">
                            <FiSearch className="text-[#94A3B8]" />
                            <input
                                type="text"
                                placeholder="Search notifications by title or message..."
                                className="w-full bg-transparent border-none outline-none text-sm text-[#1E293B] placeholder:text-[#94A3B8]"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="px-4 py-2 bg-[#F8FAFC] rounded-xl text-[12px] font-bold text-[#64748B]">
                            {filteredList.length} total
                        </div>
                    </div>

                    {/* List */}
                    {filteredList.length === 0 ? (
                        <div className="bg-white rounded-[24px] border border-[#E2E8F0] p-16 text-center shadow-sm">
                            <div className="w-20 h-20 bg-[#F0F7FF] rounded-full flex items-center justify-center mx-auto mb-6">
                                <FiBell size={32} className="text-[#5D87FF]" />
                            </div>
                            <h3 className="text-xl font-bold text-[#1E293B] mb-2">Workspace is Clear</h3>
                            <p className="text-[#64748B] max-w-sm mx-auto">
                                No notifications found for this selection.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredList.map((notification) => {
                                const isExpanded = expandedIds.has(notification.id);
                                const isEvent = notification.title?.toLowerCase().includes('event');
                                const isSettings = notification.title?.toLowerCase().includes('settings');
                                const iconColor = isEvent ? '#49BEFF' : isSettings ? '#5D87FF' : '#FA896B';
                                const bgColor = isEvent ? '#E8F7FF' : isSettings ? '#F2F6FA' : '#FDEDE8';

                                return (
                                    <div
                                        key={notification.id}
                                        className={`bg-white rounded-2xl border transition-all duration-300 ${isExpanded ? 'border-[#5D87FF] shadow-md ring-1 ring-[#5D87FF]/10' : 'border-[#E2E8F0] shadow-sm hover:border-[#CBD5E1]'
                                            }`}
                                    >
                                        <div
                                            className="p-4 md:p-5 flex items-start gap-4 cursor-pointer"
                                            onClick={() => toggleExpand(notification.id)}
                                        >
                                            <div
                                                className="w-12 h-12 rounded-xl shrink-0 flex items-center justify-center text-xl"
                                                style={{ backgroundColor: bgColor, color: iconColor }}
                                            >
                                                {isEvent ? '📅' : isSettings ? '⚙️' : '🔔'}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-4 mb-1">
                                                    <h3 className={`text-[15px] font-bold truncate ${notification.isRead ? 'text-[#64748B]' : 'text-[#1E293B]'}`}>
                                                        {notification.title}
                                                    </h3>
                                                    <span className="text-[12px] font-medium text-[#94A3B8] flex items-center gap-1 shrink-0">
                                                        <FiCalendar size={12} />
                                                        {notification.createdAt && !isNaN(new Date(notification.createdAt).getTime())
                                                            ? format(new Date(notification.createdAt), 'MMM d, h:mm a')
                                                            : 'Recently'}
                                                    </span>
                                                </div>
                                                <p className={`text-sm leading-relaxed ${isExpanded ? '' : 'truncate'} ${notification.isRead ? 'text-[#94A3B8]' : 'text-[#475569]'}`}>
                                                    {notification.message}
                                                </p>

                                                {isExpanded && (
                                                    <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex flex-wrap items-center gap-3">
                                                        {!notification.isRead && (
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleMarkAsRead(notification.id); }}
                                                                className="flex items-center gap-2 px-3 py-1.5 bg-[#F0F7FF] text-[#5D87FF] rounded-lg text-xs font-bold hover:bg-[#E0EFFF] transition-colors"
                                                            >
                                                                <FiCheckCircle />
                                                                Mark as read
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); handleClear(notification.id); }}
                                                            className="flex items-center gap-2 px-3 py-1.5 bg-[#FFF1F2] text-[#F43F5E] rounded-lg text-xs font-bold hover:bg-[#FFE4E6] transition-colors"
                                                        >
                                                            <FiTrash2 />
                                                            Clear alert
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="pt-1">
                                                {isExpanded ? <FiChevronUp className="text-[#94A3B8]" /> : <FiChevronDown className="text-[#94A3B8]" />}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                    {clearAllConfirmOpen && (
                        <div
                            className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
                            onClick={handleCancelClearAll}
                        >
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="w-full max-w-sm bg-white rounded-[24px] shadow-2xl overflow-hidden"
                            >
                                <div className="p-7 pb-2 flex flex-col items-center text-center">
                                    <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mb-4">
                                        <FiTrash2 size={24} className="text-red-500" />
                                    </div>
                                    <h3 className="text-lg font-bold text-[#1E293B]">Clear All Notifications?</h3>
                                    <p className="text-sm text-[#64748B] font-medium mt-2 leading-relaxed">
                                        This will clear every notification in this list. You can't undo this action.
                                    </p>
                                </div>
                                <div className="p-6 pt-4 flex gap-3">
                                    <button
                                        onClick={handleCancelClearAll}
                                        className="flex-1 h-11 rounded-xl border-2 border-[#E2E8F0] text-[#64748B] font-bold text-sm hover:bg-gray-50 transition-all"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleConfirmClearAll}
                                        className="flex-1 h-11 rounded-xl bg-[#EF4444] text-white font-bold text-sm hover:bg-red-600 transition-all"
                                    >
                                        Clear All
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AllNotifications;
