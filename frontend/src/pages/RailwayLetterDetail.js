import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import {
    Search,
    Plus,
    Eye,
    Download,
    FileText,
    CheckCircle,
    Clock,
    AlertCircle,
    ChevronDown,
    Filter,
    Trash2,
    Edit,
    Table as TableIcon,
    LayoutGrid,
    FileDown,
    ExternalLink,
    X,
    User,
    Calendar,
    MapPin,
    Tag,
    Info,
    Users
} from 'lucide-react';
import { 
    Dialog, 
    DialogTitle, 
    DialogContent, 
    DialogActions, 
    Button, 
    IconButton,
    Snackbar,
    Alert,
    CircularProgress,
    Tooltip
} from '@mui/material';
import * as XLSX from 'xlsx';
import api from '../services/api';
import { fetchlocationStates } from '../store/slices/assetSlice';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const RailwayLetterDetail = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { user } = useSelector(state => state.auth);
    const { states, divisions, stationNames } = useSelector((state) => state.assets);
    
    // State Management
    const [letters, setLetters] = useState([]);
    const [allUsers, setAllUsers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [viewMode, setViewMode] = useState('table');
    
    
    // Filter States
    const [searchQuery, setSearchQuery] = useState('');
    const [stateFilter, setStateFilter] = useState('All');
    const [divisionFilter, setDivisionFilter] = useState('All');
    const [stationFilter, setStationFilter] = useState('All');
    const [userFilter, setUserFilter] = useState('All');
    
    const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1 });
    
    // UI States
    const [selectedLetter, setSelectedLetter] = useState(null);
    const [viewDialogOpen, setViewDialogOpen] = useState(false);
    const [expandedRow, setExpandedRow] = useState(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [letterToDelete, setLetterToDelete] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const isPrivileged = useMemo(() => {
        const role = user?.role?.toUpperCase();
        return ['CEO', 'ADMIN', 'MANAGER'].includes(role);
    }, [user]);

    const fetchLetters = useCallback(async () => {
        setLoading(true);
        try {
            const params = {
                page: pagination.currentPage,
                search: searchQuery,
                state: stateFilter === 'All' ? '' : stateFilter,
                division: divisionFilter === 'All' ? '' : divisionFilter,
                stationName: stationFilter === 'All' ? '' : stationFilter,
                userId: userFilter === 'All' ? '' : userFilter
            };
            const response = await api.get('/railwayLetter', { params });
            if (response.data.success) {
                setLetters(response.data.data.letters);
                setPagination(response.data.data.pagination);
            }
        } catch (error) {
            console.error('Error fetching letters:', error);
            setSnackbar({ open: true, message: 'Failed to fetch railway letters', severity: 'error' });
        } finally {
            setLoading(false);
        }
    }, [pagination.currentPage, searchQuery, stateFilter, divisionFilter, stationFilter, userFilter]);

    const fetchUsers = async () => {
        if (!isPrivileged) return;
        try {
            const response = await api.get('/users?limit=1000');
            if (response.data.success) {
                setAllUsers(response.data.data.users);
            }
        } catch (error) {
            console.error('Error fetching users:', error);
        }
    };

    useEffect(() => {
        dispatch(fetchlocationStates());
        fetchUsers();
    }, [dispatch, isPrivileged]);

    useEffect(() => {
        fetchLetters();
    }, [fetchLetters]);

    const getDocUrl = (path) => {
        if (!path) return '';
        const baseUrl = (process.env.REACT_APP_API_URL || 'https://api.inventory.indianrailwayads.com').replace(/\/$/, '');
        const cleanPath = path.replace(/^\//, '');
        return `${baseUrl}/${cleanPath}`;
    };

    const handleExportExcel = () => {
        if (letters.length === 0) {
            setSnackbar({ open: true, message: 'No data to export', severity: 'warning' });
            return;
        }

        const exportData = letters.map((l, idx) => {
            const docUrl = getDocUrl(l.letterDocument);
            
            return {
                'S.no': idx + 1,
                'lt.No': l.letterNumber,
                'Letter Subject': l.letterSubject,
                'Reference Date': new Date(l.referrenceDate).toLocaleDateString('en-GB'),
                'State': l.state,
                'Division': l.division,
                'Station Name': l.stationName,
                'Category': l.category,
                'Created By': `${l.creator?.firstName} ${l.creator?.lastName}`,
                'Description': l.descritpion,
                'Document Link': docUrl
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        
        // Add Hyperlinks to Excel
        const range = XLSX.utils.decode_range(worksheet['!ref']);
        for (let rowNum = range.s.r + 1; rowNum <= range.e.r; rowNum++) {
            const cellAddress = XLSX.utils.encode_cell({ r: rowNum, c: 10 }); // Column K (10th index)
            const cell = worksheet[cellAddress];
            if (cell && cell.v) {
                cell.l = { Target: cell.v, Tooltip: 'Click to open document' };
                cell.s = { font: { color: { rgb: "0000FF" }, underline: true } }; // Blue & Underline
            }
        }

        XLSX.utils.book_append_sheet(workbook, worksheet, 'Railway Letters');
        
        // Custom column widths
        const wscols = [
            { wch: 5 }, { wch: 15 }, { wch: 40 }, { wch: 15 }, 
            { wch: 15 }, { wch: 15 }, { wch: 20 }, { wch: 15 }, 
            { wch: 20 }, { wch: 50 }, { wch: 60 }
        ];
        worksheet['!cols'] = wscols;

        XLSX.writeFile(workbook, `Railway_Letters_${new Date().toISOString().split('T')[0]}.xlsx`);
        setSnackbar({ open: true, message: 'Excel file generated successfully', severity: 'success' });
    };

    const handleDownloadPDF = (letter) => {
        try {
            const doc = new jsPDF();
            
            // Premium Header Styling
            doc.setFillColor(0, 133, 219); // #0085db
            doc.rect(0, 0, 210, 40, 'F');
            
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.setFont('helvetica', 'bold');
            doc.text('RAILWAY LETTER', 105, 20, { align: 'center' });
            
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text('OFFICIAL DOCUMENTATION SYSTEM', 105, 30, { align: 'center' });
            
            // Content Section
            doc.setTextColor(30, 41, 59); // #1E293B
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('LETTER INFORMATION', 14, 55);
            
            // Details Table
            const details = [
                ['Letter Number', letter.letterNumber, 'Category', letter.category],
                ['Reference Date', new Date(letter.referrenceDate).toLocaleDateString('en-GB'), 'Created By', `${letter.creator?.firstName} ${letter.creator?.lastName}`],
                ['State', letter.state, 'Division', letter.division],
                ['Station Name', letter.stationName, 'Generated On', new Date().toLocaleDateString('en-GB')]
            ];
            
            autoTable(doc, {
                startY: 60,
                body: details,
                theme: 'grid',
                styles: { fontSize: 9, cellPadding: 5 },
                columnStyles: {
                    0: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [100, 116, 139] },
                    2: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [100, 116, 139] }
                }
            });
            
            // Subject
            const finalY = doc.lastAutoTable.finalY + 15;
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.text('Subject:', 14, finalY);
            doc.setFont('helvetica', 'normal');
            doc.text(letter.letterSubject, 35, finalY);
            
            // Description
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('Description:', 14, finalY + 12);
            
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(71, 85, 105);
            const splitDescription = doc.splitTextToSize(letter.descritpion || 'No description provided.', 180);
            doc.text(splitDescription, 14, finalY + 20);
            
            // Add Link to original document
            if (letter.letterDocument) {
                const linkY = finalY + 20 + (splitDescription.length * 5) + 10;
                doc.setFontSize(10);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(0, 133, 219); // #0085db
                
                const docUrl = `https://api.inventory.indianrailwayads.com/${letter.letterDocument}`;
                doc.text('View Original Letter Attachment', 14, linkY);
                
                // Add actual link area
                const textWidth = doc.getTextWidth('View Original Letter Attachment');
                doc.link(14, linkY - 5, textWidth, 10, { url: docUrl });
                
                // Underline
                doc.setDrawColor(0, 133, 219);
                doc.line(14, linkY + 1, 14 + textWidth, linkY + 1);
            }
            
            // Footer
            const pageHeight = doc.internal.pageSize.height;
            doc.setDrawColor(226, 232, 240);
            doc.line(14, pageHeight - 20, 196, pageHeight - 20);
            doc.setFontSize(8);
            doc.setTextColor(148, 163, 184);
            doc.text(`This is a computer-generated document. ID: ${letter.id}`, 105, pageHeight - 12, { align: 'center' });
            
            doc.save(`Railway_Letter_${letter.letterNumber}.pdf`);
            setSnackbar({ open: true, message: 'PDF generated and downloaded!', severity: 'success' });
        } catch (error) {
            console.error('PDF generation error:', error);
            setSnackbar({ open: true, message: 'Failed to generate PDF', severity: 'error' });
        }
    };

    const handleDelete = async () => {
        if (!letterToDelete) return;
        try {
            const response = await api.delete(`/railwayLetter/${letterToDelete.id}`);
            if (response.data.success) {
                setSnackbar({ open: true, message: 'Letter deleted successfully', severity: 'success' });
                setDeleteDialogOpen(false);
                setLetterToDelete(null);
                fetchLetters();
            }
        } catch (error) {
            console.error('Error deleting letter:', error);
            setSnackbar({ open: true, message: 'Failed to delete letter', severity: 'error' });
        }
    };

    const stats = [
        { label: 'Total Letters', value: pagination.totalLetters || '0', icon: <FileText size={24} />, accent: 'bg-amber-400' },
        { label: 'This Month', value: letters.filter(l => new Date(l.created_at).getMonth() === new Date().getMonth()).length, icon: <Calendar size={24} />, accent: 'bg-indigo-400' },
        { label: 'My Letters', value: letters.filter(l => l.createdBy === user?.id).length, icon: <User size={24} />, accent: 'bg-orange-400' },
        { label: 'Categories', value: [...new Set(letters.map(l => l.category))].length, icon: <Tag size={24} />, accent: 'bg-teal-400' },
    ];

    const canEdit = (letter) => user?.id === letter.createdBy || user?.role?.toUpperCase() === 'CEO';
    const canDelete = () => user?.role?.toUpperCase() === 'CEO';

    const renderLetterDetails = (letter) => (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-2">
            <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Letter Number</p>
                    <p className="text-base font-bold text-[#1E293B]">{letter.letterNumber}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Subject</p>
                    <p className="text-base font-bold text-[#1E293B]">{letter.letterSubject}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Reference Date</p>
                    <p className="text-base font-bold text-[#1E293B]">{new Date(letter.referrenceDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                </div>
            </div>
            <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Location Details</p>
                    <div className="flex items-center gap-2 text-slate-700">
                        <MapPin size={16} className="text-[#0085db]" />
                        <span className="text-sm font-bold">{letter.stationName} ({letter.division}, {letter.state})</span>
                    </div>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Category</p>
                    <span className="px-3 py-1 bg-[#0085db]/10 text-[#0085db] rounded-full text-xs font-black uppercase tracking-wider">{letter.category}</span>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Created By</p>
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-[#0085db] flex items-center justify-center text-white text-[10px] font-bold uppercase">
                            {letter.creator?.firstName?.[0]}{letter.creator?.lastName?.[0]}
                        </div>
                        <span className="text-sm font-bold text-slate-700">{letter.creator?.firstName} {letter.creator?.lastName}</span>
                    </div>
                </div>
            </div>
            <div className="md:col-span-2 bg-slate-50 p-4 rounded-2xl">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Detailed Description</p>
                <p className="text-sm text-slate-600 leading-relaxed font-medium whitespace-pre-wrap">{letter.descritpion}</p>
            </div>
            <div className="md:col-span-2">
                <div className="flex flex-col md:flex-row gap-4">
                    <button 
                        onClick={() => handleDownloadPDF(letter)}
                        className="flex-1 flex items-center justify-center gap-3 bg-[#0085db] text-white py-4 rounded-2xl font-black uppercase tracking-wider hover:bg-[#0071ba] transition-all shadow-lg shadow-[#0085db]/20"
                    >
                        <FileText size={20} />
                        <span>Download Formatted PDF</span>
                    </button>
                    {letter.letterDocument && (
                        <a 
                            href={`https://api.inventory.indianrailwayads.com/${letter.letterDocument}`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex-1 flex items-center justify-center gap-3 border-2 border-[#0085db] text-[#0085db] py-3.5 rounded-2xl font-black uppercase tracking-wider hover:bg-[#0085db]/5 transition-all"
                        >
                            <ExternalLink size={20} />
                            <span>View Original Attachment</span>
                        </a>
                    )}
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8 font-['Plus_Jakarta_Sans',sans-serif]">
            <Snackbar 
                open={snackbar.open} 
                autoHideDuration={4000} 
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>

            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 max-w-7xl mx-auto">
                <div className="flex items-center gap-4">
                    <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 transition-transform hover:scale-105">
                        <img src="/railway_icon.png" alt="Railway" className="w-12 h-12 object-contain" onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/512/3112/3112104.png'; }} />
                    </div>
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black text-[#1E293B] tracking-tight uppercase">Railway Letters</h1>
                        <p className="text-slate-500 text-sm md:text-base font-medium">Manage and track official railway communications and documents</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => navigate('/create-railway-letter')}
                        className="flex items-center gap-2 bg-[#0085db] hover:bg-[#0071ba] text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-[#0085db]/20 transition-all active:scale-95"
                    >
                        <Plus size={20} strokeWidth={3} />
                        <span>Create Letter</span>
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8 md:mb-10 max-w-7xl mx-auto">
                {stats.map((stat, idx) => (
                    <div key={idx} className="relative overflow-hidden group rounded-[24px] bg-[#0085db] p-5 md:p-6 text-white shadow-xl shadow-[#0085db]/20 transition-all hover:translate-y-[-4px]">
                        {/* Decorative Accent Arc */}
                        <div className={`absolute -right-6 -top-2 w-24 h-24 rounded-full opacity-80 transition-transform group-hover:scale-110 ${stat.accent}`} style={{ clipPath: 'circle(50% at 50% 50%)' }}></div>
                        
                        <div className="relative z-10">
                            <div className="flex items-center gap-4 mb-8">
                                <div className="border-2 border-white/30 p-2.5 rounded-xl backdrop-blur-sm">
                                    {React.cloneElement(stat.icon, { className: 'text-white', size: 20 })}
                                </div>
                                <span className="text-3xl md:text-4xl font-black tracking-tighter">{stat.value}</span>
                            </div>
                            <p className="text-white/90 font-bold text-[10px] md:text-[12px] uppercase tracking-wider">{stat.label}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Main Content Card */}
            <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden max-w-7xl mx-auto">
                {/* Filter Section Header */}
                <div className="p-8 border-b border-slate-50">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
                        <div>
                            <h2 className="text-xl font-black text-[#1E293B] uppercase tracking-tight">All Railway Letters</h2>
                            <p className="text-slate-400 text-sm font-medium mt-1">View and filter all submitted official letters</p>
                        </div>
                        <div className="flex items-center gap-3">
                        
                            <button 
                                onClick={handleExportExcel}
                                className="flex items-center gap-2 bg-[#0085db] text-white px-5 py-2.5 rounded-xl font-bold shadow-md shadow-[#0085db]/20 hover:bg-[#0071ba] transition-all"
                            >
                                <FileDown size={18} />
                                <span>Export Data</span>
                            </button>
                        </div>
                    </div>

                    {/* Filters Grid */}
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Search Letter</label>
                            <div className="relative group">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#0085db] transition-colors" size={16} />
                                <input 
                                    type="text" 
                                    placeholder="ID, subject..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-xl py-2.5 pl-10 pr-4 text-[13px] font-semibold outline-none transition-all placeholder:text-slate-300"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Filter By State</label>
                            <div className="relative">
                                <select 
                                    value={stateFilter}
                                    onChange={(e) => setStateFilter(e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-xl py-2.5 px-4 text-[13px] font-semibold outline-none appearance-none cursor-pointer"
                                >
                                    <option value="All">All States</option>
                                    {states.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Filter By Division</label>
                            <div className="relative">
                                <select 
                                    value={divisionFilter}
                                    onChange={(e) => setDivisionFilter(e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-xl py-2.5 px-4 text-[13px] font-semibold outline-none appearance-none cursor-pointer"
                                >
                                    <option value="All">All Divisions</option>
                                    {[...new Set(divisions.map(d => d.division))].map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Filter By Station</label>
                            <div className="relative">
                                <select 
                                    value={stationFilter}
                                    onChange={(e) => setStationFilter(e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-xl py-2.5 px-4 text-[13px] font-semibold outline-none appearance-none cursor-pointer"
                                >
                                    <option value="All">All Stations</option>
                                    {stationNames.map(s => <option key={s.station_name} value={s.station_name}>{s.station_name}</option>)}
                                </select>
                                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                            </div>
                        </div>

                        {isPrivileged && (
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Filter By Users</label>
                                <div className="relative">
                                    <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
                                    <select 
                                        value={userFilter}
                                        onChange={(e) => setUserFilter(e.target.value)}
                                        className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-xl py-2.5 pl-10 pr-4 text-[13px] font-semibold outline-none appearance-none cursor-pointer"
                                    >
                                        <option value="All">All Users</option>
                                        {allUsers.map(u => (
                                            <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
                                        ))}
                                    </select>
                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Table Section */}
                <div className="overflow-x-auto min-h-[400px]">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <CircularProgress size={40} thickness={4} sx={{ color: '#0085db' }} />
                            <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">Loading Railway Letters...</p>
                        </div>
                    ) : (
                        <table className="w-full border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50">
                                    <th className="px-4 py-5 text-left text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">S.no</th>
                                    <th className="hidden md:table-cell px-6 py-5 text-left text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">lt.No</th>
                                    <th className="px-6 py-5 text-left text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Letter Details</th>
                                    <th className="hidden md:table-cell px-6 py-5 text-left text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">State</th>
                                    <th className="hidden md:table-cell px-6 py-5 text-left text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Division</th>
                                    <th className="px-6 py-5 text-left text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Station Name</th>
                                    <th className="hidden md:table-cell px-6 py-5 text-left text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Category</th>
                                    <th className="hidden md:table-cell px-6 py-5 text-left text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Created By</th>
                                    <th className="px-6 py-5 text-center text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {letters.map((letter, idx) => (
                                    <React.Fragment key={letter.id}>
                                        <tr 
                                            className={`group hover:bg-slate-50/80 transition-all cursor-pointer md:cursor-default ${expandedRow === letter.id ? 'bg-slate-50' : ''}`}
                                            onClick={() => {
                                                if (window.innerWidth < 768) {
                                                    setExpandedRow(expandedRow === letter.id ? null : letter.id);
                                                }
                                            }}
                                        >
                                            <td className="px-4 py-5">
                                                <span className="text-slate-400 font-bold text-sm">{(idx + 1 + (pagination.currentPage - 1) * 10).toString().padStart(2, '0')}</span>
                                            </td>
                                            <td className="hidden md:table-cell px-6 py-5">
                                                <span className="text-[13px] font-black text-[#0085db] uppercase tracking-wider">{letter.letterNumber}</span>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex flex-col">
                                                    <span className="text-[13px] font-black text-[#1E293B] line-clamp-1">{letter.letterSubject}</span>
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{new Date(letter.referrenceDate).toLocaleDateString('en-GB')}</span>
                                                </div>
                                            </td>
                                            <td className="hidden md:table-cell px-6 py-5">
                                                <span className="text-[13px] font-bold text-slate-600">{letter.state}</span>
                                            </td>
                                            <td className="hidden md:table-cell px-6 py-5">
                                                <span className="text-[13px] font-bold text-slate-600">{letter.division}</span>
                                            </td>
                                            <td className="px-6 py-5">
                                                <span className="text-[13px] font-bold text-slate-600">{letter.stationName}</span>
                                            </td>
                                            <td className="hidden md:table-cell px-6 py-5">
                                                <span className="px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                                                    {letter.category}
                                                </span>
                                            </td>
                                            <td className="hidden md:table-cell px-6 py-5">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-7 h-7 rounded-full bg-[#0085db] flex items-center justify-center text-white text-[10px] font-black shadow-sm">
                                                        {letter.creator?.firstName?.[0]}{letter.creator?.lastName?.[0]}
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="text-[12px] font-bold text-slate-700 leading-none">{letter.creator?.firstName}</span>
                                                        <span className="text-[10px] font-medium text-slate-400">{letter.creator?.lastName}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex items-center justify-center gap-2">
                                                    <div className="hidden md:flex items-center gap-2">
                                                        <Tooltip title="View Details">
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); setSelectedLetter(letter); setViewDialogOpen(true); }}
                                                                className="p-2.5 hover:bg-[#0085db]/10 text-[#0085db] rounded-xl transition-all"
                                                            >
                                                                <Eye size={18} />
                                                            </button>
                                                        </Tooltip>
                                                        {canEdit(letter) && (
                                                            <Tooltip title="Edit Letter">
                                                                <button 
                                                                    onClick={(e) => { e.stopPropagation(); navigate(`/create-railway-letter?id=${letter.id}`); }}
                                                                    className="p-2.5 hover:bg-emerald-50 text-emerald-600 rounded-xl transition-all"
                                                                >
                                                                    <Edit size={18} />
                                                                </button>
                                                            </Tooltip>
                                                        )}
                                                        {canDelete() && (
                                                            <Tooltip title="Delete Letter">
                                                                <button 
                                                                    onClick={(e) => { e.stopPropagation(); setLetterToDelete(letter); setDeleteDialogOpen(true); }}
                                                                    className="p-2.5 hover:bg-rose-50 text-rose-500 rounded-xl transition-all"
                                                                >
                                                                    <Trash2 size={18} />
                                                                </button>
                                                            </Tooltip>
                                                        )}
                                                        <Tooltip title="Download as PDF">
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); handleDownloadPDF(letter); }}
                                                                className="p-2.5 hover:bg-rose-50 text-rose-500 rounded-xl transition-all"
                                                            >
                                                                <FileText size={18} />
                                                            </button>
                                                        </Tooltip>
                                                    </div>
                                                    <div className="md:hidden">
                                                        <IconButton size="small" className={`transition-transform duration-300 ${expandedRow === letter.id ? 'rotate-180' : ''}`}>
                                                            <ChevronDown size={20} />
                                                        </IconButton>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                        
                                        {/* Mobile Expanded Row */}
                                        {expandedRow === letter.id && (
                                            <tr className="md:hidden bg-slate-50/50">
                                                <td colSpan="5" className="px-6 py-6">
                                                    <div className="grid grid-cols-2 gap-6">
                                                        <div className="space-y-1">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">State</p>
                                                            <p className="text-sm font-bold text-slate-700">{letter.state}</p>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Division</p>
                                                            <p className="text-sm font-bold text-slate-700">{letter.division}</p>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</p>
                                                            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white text-slate-600 border border-slate-200">
                                                                {letter.category}
                                                            </span>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Created By</p>
                                                            <p className="text-sm font-bold text-slate-700">{letter.creator?.firstName} {letter.creator?.lastName}</p>
                                                        </div>
                                                        <div className="col-span-2 pt-4 border-t border-slate-100">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Actions</p>
                                                            <div className="flex items-center gap-3">
                                                                <button 
                                                                    onClick={(e) => { e.stopPropagation(); setSelectedLetter(letter); setViewDialogOpen(true); }}
                                                                    className="flex-1 flex items-center justify-center gap-2 bg-[#0085db]/10 text-[#0085db] py-3 rounded-xl font-bold text-xs"
                                                                >
                                                                    <Eye size={16} />
                                                                    View
                                                                </button>
                                                                {canEdit(letter) && (
                                                                    <button 
                                                                        onClick={(e) => { e.stopPropagation(); navigate(`/create-railway-letter?id=${letter.id}`); }}
                                                                        className="flex-1 flex items-center justify-center gap-2 bg-emerald-50 text-emerald-600 py-3 rounded-xl font-bold text-xs"
                                                                    >
                                                                        <Edit size={16} />
                                                                        Edit
                                                                    </button>
                                                                )}
                                                                {canDelete() && (
                                                                    <button 
                                                                        onClick={(e) => { e.stopPropagation(); setLetterToDelete(letter); setDeleteDialogOpen(true); }}
                                                                        className="flex-1 flex items-center justify-center gap-2 bg-rose-50 text-rose-500 py-3 rounded-xl font-bold text-xs"
                                                                    >
                                                                        <Trash2 size={16} />
                                                                        Delete
                                                                    </button>
                                                                )}
                                                                <button 
                                                                    onClick={(e) => { e.stopPropagation(); handleDownloadPDF(letter); }}
                                                                    className="p-3 bg-rose-50 text-rose-500 rounded-xl font-bold"
                                                                >
                                                                    <FileText size={16} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Footer / Pagination */}
                <div className="p-6 bg-slate-50/30 flex items-center justify-between border-t border-slate-50">
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">
                        Showing {letters.length} of {pagination.totalLetters || 0} entries
                    </p>
                    <div className="flex items-center gap-2">
                        <button 
                            disabled={pagination.currentPage === 1}
                            onClick={() => setPagination(prev => ({ ...prev, currentPage: prev.currentPage - 1 }))}
                            className="px-4 py-2 bg-white border border-slate-200 text-slate-500 rounded-xl text-xs font-bold hover:bg-slate-50 disabled:opacity-50 transition-all"
                        >
                            Previous
                        </button>
                        <button className="px-4 py-2 bg-[#0085db] text-white rounded-xl text-xs font-bold shadow-md shadow-[#0085db]/20 hover:bg-[#0071ba] transition-all">
                            {pagination.currentPage}
                        </button>
                        <button 
                            disabled={!pagination.hasNext}
                            onClick={() => setPagination(prev => ({ ...prev, currentPage: prev.currentPage + 1 }))}
                            className="px-4 py-2 bg-white border border-slate-200 text-slate-500 rounded-xl text-xs font-bold hover:bg-slate-50 disabled:opacity-50 transition-all"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>

            {/* View Dialog */}
            <Dialog 
                open={viewDialogOpen} 
                onClose={() => setViewDialogOpen(false)}
                maxWidth="md"
                fullWidth
                PaperProps={{
                    sx: { borderRadius: '32px', padding: '16px' }
                }}
            >
                <DialogTitle sx={{ p: 3, pb: 0 }}>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="bg-[#0085db]/10 p-2 rounded-xl text-[#0085db]">
                                <Info size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-[#1E293B] uppercase tracking-tight">Letter Details</h3>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">Viewing ID: {selectedLetter?.letterNumber}</p>
                            </div>
                        </div>
                        <IconButton onClick={() => setViewDialogOpen(false)} sx={{ bgcolor: 'slate.50' }}>
                            <X size={20} />
                        </IconButton>
                    </div>
                </DialogTitle>
                <DialogContent sx={{ p: 3 }}>
                    {selectedLetter && renderLetterDetails(selectedLetter)}
                </DialogContent>
                <DialogActions sx={{ p: 3, pt: 0 }}>
                    <Button 
                        onClick={() => setViewDialogOpen(false)}
                        sx={{ 
                            borderRadius: '16px', 
                            px: 4, 
                            py: 1.5, 
                            textTransform: 'none', 
                            fontWeight: 900, 
                            color: 'slate.500',
                            '&:hover': { bgcolor: 'slate.50' }
                        }}
                    >
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog 
                open={deleteDialogOpen} 
                onClose={() => setDeleteDialogOpen(false)}
                PaperProps={{
                    sx: { borderRadius: '24px', padding: '8px' }
                }}
            >
                <DialogTitle>
                    <div className="flex flex-col items-center gap-4 text-center">
                        <div className="bg-rose-50 p-4 rounded-full text-rose-500">
                            <AlertCircle size={40} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-[#1E293B] uppercase tracking-tight">Confirm Deletion</h3>
                            <p className="text-sm font-medium text-slate-500 mt-1 px-4">Are you sure you want to delete this letter? This action cannot be undone.</p>
                        </div>
                    </div>
                </DialogTitle>
                <DialogActions sx={{ p: 3, pt: 1, justifyContent: 'center', gap: 2 }}>
                    <Button 
                        onClick={() => setDeleteDialogOpen(false)}
                        sx={{ borderRadius: '14px', px: 4, py: 1, fontWeight: 800, color: 'slate.400' }}
                    >
                        Cancel
                    </Button>
                    <Button 
                        onClick={handleDelete}
                        variant="contained"
                        sx={{ 
                            borderRadius: '14px', 
                            px: 4, 
                            py: 1, 
                            fontWeight: 900, 
                            bgcolor: '#ef4444', 
                            '&:hover': { bgcolor: '#dc2626' },
                            boxShadow: '0 8px 16px -4px rgba(239, 68, 68, 0.3)'
                        }}
                    >
                        Yes, Delete
                    </Button>
                </DialogActions>
            </Dialog>
        </div>
    );
};

export default RailwayLetterDetail;