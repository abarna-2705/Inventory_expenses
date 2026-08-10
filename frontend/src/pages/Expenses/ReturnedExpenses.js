import React, { useState, useEffect } from 'react';

import { useNavigate } from "react-router-dom";

import { useSelector } from "react-redux";

import { FiAlertTriangle, FiEye, FiEdit, FiSearch, FiClock, FiChevronRight, FiDollarSign, FiTrendingUp, FiChevronDown, FiChevronUp, FiRepeat, FiCheck } from 'react-icons/fi';
import { expensesAPI } from '../../services/api';

import { useMemo } from 'react';

import { format } from 'date-fns';
import { useMediaQuery } from '@mui/material';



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



const ReturnedExpenses = () => {

    const [expenses, setExpenses] = useState([]);

    const [filteredExpenses, setFilteredExpenses] = useState([]);

    const [searchTerm, setSearchTerm] = useState('');

    const [loading, setLoading] = useState(true);

    const authUser = useSelector((state) => state.auth.user);

    const navigate = useNavigate();

    const [expandedRow, setExpandedRow] = useState(null);

    const [page, setPage] = useState(1);

    const [itemsPerPage, setItemsPerPage] = useState(10);

    const isTableCompact = useMediaQuery('(max-width:301px)');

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



    const toggleRow = (id) => {

        setExpandedRow(expandedRow === id ? null : id);

    };



    useEffect(() => {

        fetchReturnedExpenses();

    }, []);



    const fetchReturnedExpenses = async () => {

        try {

            setLoading(true);

            const response = await expensesAPI.getExpenses({ status: 'returned', onlyExtracted: 'true' });

            const data = response.data.expenses || [];

            setExpenses(data);

            setFilteredExpenses(data);

        } catch (error) {

            console.error('Error fetching returned expenses:', error);

        } finally {

            setLoading(false);

        }

    };



    useEffect(() => {

        if (searchTerm) {

            setFilteredExpenses(expenses.filter(exp =>

                (exp.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||

                (exp.purpose || '').toLowerCase().includes(searchTerm.toLowerCase())

            ));

        } else {

            setFilteredExpenses(expenses);

        }

        setPage(1);

    }, [searchTerm, expenses]);



    const sortedExpenses = useMemo(() => {
        const arr = [...filteredExpenses];
        arr.sort((a, b) => {
            let cmp = 0;
            if (sortBy === 'name') {
                cmp = String(a.title || '').localeCompare(String(b.title || ''));
            } else if (sortBy === 'amount') {
                cmp = (Number(a.totalAmount) || Number(a.total_amount) || 0) - (Number(b.totalAmount) || Number(b.total_amount) || 0);
            } else { // 'date' — sorts by returned date, falling back to start date
                const dateA = new Date(a.returnedAt || a.returned_at || a.startDate || 0);
                const dateB = new Date(b.returnedAt || b.returned_at || b.startDate || 0);
                cmp = dateA - dateB;
            }
            return sortOrder === 'asc' ? cmp : -cmp;
        });
        return arr;
    }, [filteredExpenses, sortBy, sortOrder]);

    const paginatedExpenses = useMemo(() => {
        return sortedExpenses.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [sortedExpenses, page, itemsPerPage]);

    const totalPages = Math.ceil(sortedExpenses.length / itemsPerPage);



    if (loading) {

        return (

            <div className="bg-page min-h-screen p-6 flex items-center justify-center">

                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand"></div>

            </div>

        );

    }



    return (

        <div className="bg-page min-h-screen p-4 md:p-8 font-sans" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

            <div className="max-w-[1600px] mx-auto space-y-14">

                {/* Header */}

                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">

                    <div className="flex items-center gap-6">

                        <div className="w-24 h-24 flex items-center justify-center bg-transparent">

                            <img

                                src="/assets/Pending_expenses.svg"

                                className="w-full h-full object-contain"

                                alt="Returned Expenses Logo"

                            />

                        </div>

                        <div>

                            <h1 className="text-[32px] md:text-[40px] font-black text-[#1E293B] uppercase tracking-tight leading-none">Returned Expenses</h1>

                            <p className="text-[#64748B] text-base md:text-lg font-medium mt-2">

                                Review and correct expenses that have been sent back for revisions.

                            </p>

                        </div>

                    </div>

                </div>



                {/* KPI Section */}

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">

                    <StatCard

                        title="Needs Action"

                        value={filteredExpenses.length}

                        icon={FiAlertTriangle}

                        cornerPatternColor="#ef4444"

                    />

                    {(() => {

                        const total = filteredExpenses.reduce((sum, exp) => sum + (Number(exp.totalAmount) || Number(exp.total_amount) || 0), 0);

                        const avg = filteredExpenses.length > 0 ? total / filteredExpenses.length : 0;

                        return (

                            <>

                                <StatCard

                                    title="Returned Amnt"

                                    value={`₹${total.toLocaleString()}`}

                                    icon={FiDollarSign}

                                    cornerPatternColor="#ffae1f"

                                />

                                <StatCard

                                    title="Avg. Return"

                                    value={`₹${Math.round(avg).toLocaleString()}`}

                                    icon={FiTrendingUp}

                                    cornerPatternColor="#5D87FF"

                                    className="col-span-2 md:col-span-1"

                                />

                            </>

                        );

                    })()}

                </div>



                {/* Main Content Area */}

                <div className="bg-white rounded-card shadow-card overflow-hidden">

                    {/* Toolbar */}

                    <div className="p-8 border-b border-[#E2E8F0] flex flex-col lg:flex-row justify-between gap-6 bg-[#F8FAFC]/50 backdrop-blur-sm">
                        <div className="relative flex-1 max-w-md group">
                            <FiSearch className="absolute left-5 top-1/2 -translate-y-1/2 text-[#64748B] group-focus-within:text-[#0085db] transition-colors" />
                            <input
                                type="text"
                                placeholder="Search by title or purpose..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full h-[60px] pl-14 pr-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] text-[15px] font-bold text-card-text placeholder:text-[#94A3B8]/60 focus:ring-4 focus:ring-[#0085db]/5 focus:border-[#0085db] focus:bg-white transition-all outline-none"
                            />
                        </div>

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
                                        { key: 'name', label: 'Title' },
                                        { key: 'date', label: 'Returned Date' },
                                        { key: 'amount', label: 'Amount' },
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



                    {/* Table Section */}

                    <div className="overflow-x-auto">

                        {filteredExpenses.length === 0 ? (

                            <div className="text-center py-20">

                                <div className="w-20 h-20 bg-page rounded-full flex items-center justify-center mx-auto mb-4">

                                    <FiAlertTriangle className="w-10 h-10 text-muted" />

                                </div>

                                <h3 className="text-xl font-bold text-card-text">No returned expenses</h3>

                                <p className="text-muted text-sm mt-1">Excellent! No revisions are required currently.</p>

                            </div>

                        ) : (

                            <table className="w-full text-left border-collapse min-w-full">

                                <thead className="border-b-2 border-brand-pale bg-page/30">

                                    <tr>

                                        <th className="px-4 md:px-6 py-4 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8 w-[40%] md:w-auto">Expense Details</th>

                                        <th className="px-2 md:px-6 py-4 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8 w-[30%] md:w-auto">Period</th>

                                        <th className="hidden md:table-cell px-6 py-4 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8">Amount</th>

                                        <th className={`${isTableCompact ? 'hidden' : ''} px-4 md:px-6 py-4 text-[12px] font-black text-brand-dark uppercase tracking-widest border-r border-eef0f8 w-[30%] md:w-auto`}>Return Info</th>

                                        <th className="hidden md:table-cell px-6 py-4 text-[12px] font-black text-brand-dark uppercase tracking-widest text-right">Actions</th>

                                    </tr>

                                </thead>

                                <tbody>

                                    {paginatedExpenses.map((expense) => {

                                        const isExpanded = expandedRow === expense.id;

                                        return (

                                            <React.Fragment key={expense.id}>

                                                <tr

                                                    className={`group hover:bg-page/40 transition-colors border-b border-eef0f8 md:cursor-default cursor-pointer ${isExpanded ? 'bg-page/20' : 'last:border-0'}`}

                                                    onClick={() => { if (window.innerWidth < 768) toggleRow(expense.id); }}

                                                >

                                                    <td className="px-4 md:px-6 py-5">

                                                        <div className="min-w-0">

                                                            <p className="text-[12px] md:text-[13px] font-bold text-card-text group-hover:text-brand transition-colors truncate">{expense.title}</p>

                                                            <span className="text-muted text-[10px] md:text-[11px] font-medium uppercase tracking-tight truncate block">{expense.category || 'Expense'}</span>

                                                        </div>

                                                    </td>

                                                    <td className="px-2 md:px-6 py-5">

                                                        <div className="text-[10px] md:text-[12px] font-bold text-card-text whitespace-nowrap">

                                                            <div>{new Date(expense.startDate).toLocaleDateString()}</div>

                                                            <div className="text-muted text-[9px] md:hidden">to</div>

                                                            <div className="md:inline md:before:content-['_-'] before:mx-1">{new Date(expense.endDate).toLocaleDateString()}</div>

                                                        </div>

                                                    </td>

                                                    <td className="hidden md:table-cell px-6 py-5">

                                                        <span className="text-[14px] font-extrabold text-[#5d87ff] bg-[#ecf2ff] px-3 py-1 rounded-lg whitespace-nowrap">

                                                            ₹{(Number(expense.totalAmount) || Number(expense.total_amount) || 0).toLocaleString()}

                                                        </span>

                                                    </td>

                                                    <td className={`${isTableCompact ? 'hidden' : ''} px-4 md:px-6 py-5`}>

                                                        <div className="flex items-center justify-between md:justify-start gap-2">

                                                            <div className="bg-brand/5 border border-brand/10 p-2 md:p-3 rounded-xl max-w-[160px] md:max-w-xs min-w-0 flex-1">

                                                                <p className="text-[9px] md:text-[10px] font-bold text-brand uppercase tracking-wider mb-0.5 md:mb-1">

                                                                    Returned by: {expense.returner ? `${expense.returner.firstName} ${expense.returner.lastName}` : 'N/A'}

                                                                </p>

                                                                <p className="text-[10px] md:text-[12px] font-medium text-card-text line-clamp-2" title={expense.returnComments}>

                                                                    {expense.returnComments || 'No remarks provided.'}

                                                                </p>

                                                                <p className="text-[8px] md:text-[9.5px] text-muted mt-1 font-bold">

                                                                    {(() => {

                                                                        const rawDate = expense.returnedAt || expense.returned_at;

                                                                        if (!rawDate) return 'N/A';

                                                                        try {

                                                                            const d = new Date(rawDate);

                                                                            return isNaN(d.getTime()) ? 'N/A' : format(d, 'dd MMM yyyy, hh:mm a');

                                                                        } catch (e) {

                                                                            return 'N/A';

                                                                        }

                                                                    })()}

                                                                </p>

                                                            </div>

                                                            <div className="md:hidden text-[#94A3B8] shrink-0">

                                                                {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}

                                                            </div>

                                                        </div>

                                                    </td>

                                                    <td className="hidden md:table-cell px-6 py-5 text-right">

                                                        <div className="flex justify-end gap-2">

                                                            <button onClick={(e) => { e.stopPropagation(); navigate(`/my_expenses/${expense.id}`); }} className="p-2 bg-page text-muted hover:text-brand rounded-lg transition-all" title="View"><FiEye size={16} /></button>

                                                            <button onClick={(e) => { e.stopPropagation(); navigate(`/edit_expenses/${expense.id}`); }} className="flex items-center gap-1.5 px-4 py-2 bg-brand text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5" title="Edit & Resubmit">

                                                                <FiEdit size={14} /> Edit

                                                            </button>

                                                        </div>

                                                    </td>

                                                </tr>

                                                {/* Mobile Expanded Row */}

                                                {isExpanded && (

                                                    <tr className="md:hidden bg-slate-50 border-b border-eef0f8 shadow-inner animate-in fade-in slide-in-from-top-2 duration-200">

                                                        <td colSpan={4} className="px-4 py-4">

                                                            <div className="flex flex-col gap-3">
                                                                {isTableCompact && (
                                                                    <div className="flex flex-col bg-red-50/60 border border-red-100 p-3 rounded-xl shadow-sm gap-1">
                                                                        <span className="text-[11px] font-black text-red-600 uppercase tracking-wider">Returned Info</span>
                                                                        <p className="text-[9px] md:text-[10px] font-bold text-brand uppercase tracking-wider mb-0.5 md:mb-1">

                                                                            Returned by: {expense.returner ? `${expense.returner.firstName} ${expense.returner.lastName}` : 'N/A'}

                                                                        </p>

                                                                        <p className="text-[10px] md:text-[12px] font-medium text-card-text line-clamp-2" title={expense.returnComments}>

                                                                            {expense.returnComments || 'No remarks provided.'}

                                                                        </p>

                                                                        <p className="text-[8px] md:text-[9.5px] text-muted mt-1 font-bold">

                                                                            {(() => {

                                                                                const rawDate = expense.returnedAt || expense.returned_at;

                                                                                if (!rawDate) return 'N/A';

                                                                                try {

                                                                                    const d = new Date(rawDate);

                                                                                    return isNaN(d.getTime()) ? 'N/A' : format(d, 'dd MMM yyyy, hh:mm a');

                                                                                } catch (e) {

                                                                                    return 'N/A';

                                                                                }

                                                                            })()}

                                                                        </p>

                                                                    </div>
                                                                )}

                                                                {/* Amount Mobile */}

                                                                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100 shadow-sm">

                                                                    <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Amount</span>

                                                                    <span className="text-[14px] font-extrabold text-[#5d87ff]">

                                                                        ₹{(Number(expense.totalAmount) || Number(expense.total_amount) || 0).toLocaleString()}

                                                                    </span>

                                                                </div>



                                                                {/* Actions Mobile */}

                                                                <div className="flex justify-end gap-2 mt-2">

                                                                    <button

                                                                        onClick={() => navigate(`/my_expenses/${expense.id}`)}

                                                                        className="flex flex-1 items-center justify-center gap-2 px-4 py-3 bg-white text-brand border border-eef0f8 rounded-xl text-xs font-bold shadow-sm transition-all"

                                                                    >

                                                                        <FiEye size={14} /> View

                                                                    </button>

                                                                    <button

                                                                        onClick={() => navigate(`/edit_expenses/${expense.id}`)}

                                                                        className="flex flex-1 items-center justify-center gap-2 px-4 py-3 bg-brand text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all"

                                                                    >

                                                                        <FiEdit size={14} /> Edit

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



                    {filteredExpenses.length > 0 && (

                        <div className="p-8 border-t border-eef0f8 flex flex-col sm:flex-row justify-between items-center gap-6 bg-page/30">

                            <div className="flex items-center gap-4">

                                <p className="text-muted text-xs font-bold uppercase tracking-widest">

                                    Displaying {paginatedExpenses.length} of {filteredExpenses.length} records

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

            </div>

        </div>

    );

};



export default ReturnedExpenses;

