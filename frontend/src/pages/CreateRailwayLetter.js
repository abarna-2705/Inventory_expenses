import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
    ArrowLeft,
    Upload,
    Send,
    FileText,
    MapPin,
    Calendar,
    MessageSquare,
    CheckCircle2,
    Search as SearchIcon,
    ChevronDown,
    X,
    FileCheck,
    RefreshCw,
    ExternalLink
} from 'lucide-react';
import { Snackbar, Alert, CircularProgress } from '@mui/material';
import { fetchlocationStates } from '../store/slices/assetSlice';
import api from '../services/api';

const CreateRailwayLetter = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [searchParams] = useSearchParams();
    const editId = searchParams.get('id');
    const fileInputRef = useRef(null);

    // Redux State
    const { states, divisions, stationNames, stationCodes } = useSelector((state) => state.assets);

    const [formData, setFormData] = useState({
        letterNumber: '',
        subject: '',
        state: '',
        division: '',
        station_name: '',
        station_code: '',
        category: '',
        description: '',
        date: new Date().toISOString().split('T')[0]
    });

    const [file, setFile] = useState(null);
    const [existingDocument, setExistingDocument] = useState(null);
    const [loading, setLoading] = useState(false);
    const [fetchingCode, setFetchingCode] = useState(true);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Selection States
    const [selectedState, setSelectedState] = useState('');
    const [selectedDivision, setSelectedDivision] = useState('');
    const [selectedStationName, setSelectedStationName] = useState('');
    const [selectedStationCode, setSelectedStationCode] = useState('');

    // Dropdown UI States
    const [openDropdown, setOpenDropdown] = useState(null);
    const [searchTerms, setSearchTerms] = useState({ state: '', division: '', station: '' });

    useEffect(() => {
        dispatch(fetchlocationStates());
        if (editId) {
            fetchLetterForEdit(editId);
        } else {
            fetchNextLetterNumber();
        }
    }, [dispatch, editId]);

    const fetchNextLetterNumber = async () => {
        try {
            setFetchingCode(true);
            const res = await api.get('/railwayLetter/next-letter-number');
            if (res.data.success) {
                setFormData(prev => ({ ...prev, letterNumber: res.data.nextNumber }));
            }
        } catch (error) {
            console.error('Failed to fetch next letter number:', error);
        } finally {
            setFetchingCode(false);
        }
    };

    const fetchLetterForEdit = async (id) => {
        try {
            setFetchingCode(true);
            const res = await api.get(`/railwayLetter/${id}`);
            if (res.data.success) {
                const letter = res.data.data;
                setFormData({
                    letterNumber: letter.letterNumber,
                    subject: letter.letterSubject,
                    state: letter.state,
                    division: letter.division,
                    station_name: letter.stationName,
                    station_code: '', // Will be filled by location data
                    category: letter.category,
                    description: letter.descritpion,
                    date: letter.referrenceDate
                });
                setSelectedState(letter.state);
                setSelectedDivision(letter.division);
                setSelectedStationName(letter.stationName);
                setExistingDocument(letter.letterDocument);
            }
        } catch (error) {
            console.error('Failed to fetch letter for edit:', error);
            setSnackbar({ open: true, message: 'Failed to load letter data', severity: 'error' });
        } finally {
            setFetchingCode(false);
        }
    };

    // Auto-update station code when location data arrives and editing
    useEffect(() => {
        if (selectedStationName && stationCodes.length > 0) {
            const codeObj = stationCodes.find(c => c.station_name === selectedStationName);
            if (codeObj) {
                setSelectedStationCode(codeObj.station_code);
                setFormData(prev => ({ ...prev, station_code: codeObj.station_code }));
            }
        }
    }, [selectedStationName, stationCodes]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!event.target.closest('.custom-dropdown')) {
                setOpenDropdown(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const divisionsForState = useMemo(() => {
        if (!selectedState) return [];
        return divisions.filter(d => d.state === selectedState).map(d => d.division);
    }, [selectedState, divisions]);

    const stationsForState = useMemo(() => {
        if (!selectedState) return [];
        return stationNames.filter(s => {
            const matchesState = s.state === selectedState;
            const matchesDivision = !selectedDivision || s.division === selectedDivision;
            return matchesState && matchesDivision;
        });
    }, [selectedState, selectedDivision, stationNames]);

    const handleStationChange = (stationName) => {
        setSelectedStationName(stationName);
        const codeObj = stationCodes.find(c => c.station_name === stationName);
        const code = codeObj ? codeObj.station_code : '';
        setSelectedStationCode(code);
        setFormData(prev => ({
            ...prev,
            station_name: stationName,
            station_code: code
        }));
    };

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            if (selectedFile.size > 5 * 1024 * 1024) {
                setSnackbar({ open: true, message: 'File size exceeds 5MB limit', severity: 'error' });
                return;
            }
            setFile(selectedFile);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!file && !existingDocument) {
            setSnackbar({ open: true, message: 'Please upload the letter document', severity: 'warning' });
            return;
        }

        setLoading(true);
        try {
            const data = new FormData();
            data.append('letterNumber', formData.letterNumber);
            data.append('letterSubject', formData.subject);
            data.append('referrenceDate', formData.date);
            data.append('state', formData.state);
            data.append('division', formData.division);
            data.append('stationName', formData.station_name);
            data.append('category', formData.category);
            data.append('description', formData.description);
            if (file) {
                data.append('letterDocument', file);
            }

            let response;
            if (editId) {
                response = await api.put(`/railwayLetter/${editId}`, data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            } else {
                response = await api.post('/railwayLetter', data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            }

            if (response.data.success) {
                setSnackbar({ 
                    open: true, 
                    message: editId ? 'Railway letter updated successfully!' : 'Railway letter created successfully!', 
                    severity: 'success' 
                });
                setTimeout(() => navigate('/railway-letters'), 1500);
            }
        } catch (error) {
            console.error('Error saving railway letter:', error);
            setSnackbar({ 
                open: true, 
                message: error.response?.data?.message || 'Failed to save railway letter', 
                severity: 'error' 
            });
        } finally {
            setLoading(false);
        }
    };

    const categories = ['Maintenance', 'Security', 'Stationery', 'Staff Training', 'Budget', 'Operations'];

    const dropdownPanelStyle = "absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl z-[100] overflow-hidden slide-in-from-top-2 duration-200";
    const dropdownItemStyle = "w-full text-left px-5 py-3 text-sm font-semibold transition-all hover:bg-[#0085db] hover:text-white text-slate-600 flex items-center gap-2";
    const dropdownSearchInputStyle = "w-full px-5 py-3 text-sm border-b border-slate-100 focus:outline-none focus:bg-slate-50 placeholder:text-slate-300 font-medium";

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

            {/* Header */}
            <div className="mx-auto mb-8 max-w-7xl">
                <button
                    onClick={() => navigate('/railway-letters')}
                    className="flex items-center gap-2 text-slate-500 hover:text-[#0085db] font-bold transition-colors mb-4 group"
                >
                    <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
                    <span>Back to Letters</span>
                </button>
                <div className="flex items-center gap-4">
                    <div className="bg-[#0085db] p-3 rounded-2xl shadow-lg shadow-[#0085db]/20">
                        {editId ? <RefreshCw className="text-white animate-spin-slow" size={28} /> : <FileText className="text-white" size={28} />}
                    </div>
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black text-[#1E293B] tracking-tight uppercase">
                            {editId ? 'Update Railway Letter' : 'Create Railway Letter'}
                        </h1>
                        <p className="text-slate-500 text-sm font-medium">
                            {editId ? `Editing existing record: ${formData.letterNumber}` : 'Compose and submit a new official railway communication'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Form Card */}
            <div className="mx-auto bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden max-w-7xl">
                <form onSubmit={handleSubmit} className="p-8 md:p-12">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 mb-10">
                        {/* Subject - Full Width on Desktop */}
                        <div className="md:col-span-2 space-y-2">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Letter Subject *</label>
                            <input
                                required
                                type="text"
                                placeholder="Enter a descriptive subject..."
                                className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-2xl py-4 px-6 text-base font-semibold outline-none transition-all placeholder:text-slate-300"
                                value={formData.subject}
                                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                            />
                        </div>

                        {/* State Dropdown */}
                        <div className="space-y-2 relative custom-dropdown">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">State *</label>
                            <button
                                type="button"
                                onClick={() => setOpenDropdown(openDropdown === 'state' ? null : 'state')}
                                className="w-full flex items-center justify-between bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-2xl py-4 px-6 text-base font-semibold outline-none transition-all group"
                            >
                                <div className="flex items-center gap-3">
                                    <MapPin size={18} className={selectedState ? "text-[#0085db]" : "text-slate-300"} />
                                    <span className={selectedState ? "text-slate-700" : "text-slate-300"}>
                                        {selectedState || 'Select State'}
                                    </span>
                                </div>
                                <ChevronDown size={18} className={`text-slate-400 transition-transform ${openDropdown === 'state' ? 'rotate-180' : ''}`} />
                            </button>
                            {openDropdown === 'state' && (
                                <div className={dropdownPanelStyle}>
                                    <div className="relative">
                                        <SearchIcon size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" />
                                        <input
                                            autoFocus
                                            type="text"
                                            placeholder="Search state..."
                                            value={searchTerms.state}
                                            onChange={(e) => setSearchTerms({ ...searchTerms, state: e.target.value })}
                                            className={dropdownSearchInputStyle + " pl-12"}
                                        />
                                    </div>
                                    <div className="max-h-60 overflow-y-auto">
                                        {states.filter(s => s.toLowerCase().includes(searchTerms.state.toLowerCase())).map((state) => (
                                            <button
                                                key={state}
                                                type="button"
                                                className={dropdownItemStyle}
                                                onClick={() => {
                                                    setSelectedState(state);
                                                    if (selectedState !== state) {
                                                        setSelectedDivision('');
                                                        setSelectedStationName('');
                                                        setSelectedStationCode('');
                                                        setFormData({ ...formData, state: state, division: '', station_name: '', station_code: '' });
                                                    }
                                                    setOpenDropdown(null);
                                                    setSearchTerms({ ...searchTerms, state: '' });
                                                }}
                                            >
                                                {state}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Division Dropdown */}
                        <div className="space-y-2 relative custom-dropdown">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Division *</label>
                            <button
                                type="button"
                                disabled={!selectedState}
                                onClick={() => setOpenDropdown(openDropdown === 'division' ? null : 'division')}
                                className={`w-full flex items-center justify-between bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-2xl py-4 px-6 text-base font-semibold outline-none transition-all ${!selectedState ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                                <div className="flex items-center gap-3">
                                    <MapPin size={18} className={selectedDivision ? "text-[#0085db]" : "text-slate-300"} />
                                    <span className={selectedDivision ? "text-slate-700" : "text-slate-300"}>
                                        {selectedDivision || 'Select Division'}
                                    </span>
                                </div>
                                <ChevronDown size={18} className={`text-slate-400 transition-transform ${openDropdown === 'division' ? 'rotate-180' : ''}`} />
                            </button>
                            {openDropdown === 'division' && (
                                <div className={dropdownPanelStyle}>
                                    <div className="relative">
                                        <SearchIcon size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" />
                                        <input
                                            autoFocus
                                            type="text"
                                            placeholder="Search division..."
                                            value={searchTerms.division}
                                            onChange={(e) => setSearchTerms({ ...searchTerms, division: e.target.value })}
                                            className={dropdownSearchInputStyle + " pl-12"}
                                        />
                                    </div>
                                    <div className="max-h-60 overflow-y-auto">
                                        {divisionsForState.filter(d => d.toLowerCase().includes(searchTerms.division.toLowerCase())).map((div) => (
                                            <button
                                                key={div}
                                                type="button"
                                                className={dropdownItemStyle}
                                                onClick={() => {
                                                    setSelectedDivision(div);
                                                    if (selectedDivision !== div) {
                                                        setSelectedStationName('');
                                                        setSelectedStationCode('');
                                                        setFormData({ ...formData, division: div, station_name: '', station_code: '' });
                                                    }
                                                    setOpenDropdown(null);
                                                    setSearchTerms({ ...searchTerms, division: '' });
                                                }}
                                            >
                                                {div}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Station Name Dropdown */}
                        <div className="space-y-2 relative custom-dropdown">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Station Name *</label>
                            <button
                                type="button"
                                disabled={!selectedDivision}
                                onClick={() => setOpenDropdown(openDropdown === 'station' ? null : 'station')}
                                className={`w-full flex items-center justify-between bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-2xl py-4 px-6 text-base font-semibold outline-none transition-all ${!selectedDivision ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                                <div className="flex items-center gap-3">
                                    <MapPin size={18} className={selectedStationName ? "text-[#0085db]" : "text-slate-300"} />
                                    <span className={selectedStationName ? "text-slate-700" : "text-slate-300"}>
                                        {selectedStationName || 'Select Station'}
                                    </span>
                                </div>
                                <ChevronDown size={18} className={`text-slate-400 transition-transform ${openDropdown === 'station' ? 'rotate-180' : ''}`} />
                            </button>
                            {openDropdown === 'station' && (
                                <div className={dropdownPanelStyle}>
                                    <div className="relative">
                                        <SearchIcon size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" />
                                        <input
                                            autoFocus
                                            type="text"
                                            placeholder="Search station..."
                                            value={searchTerms.station}
                                            onChange={(e) => setSearchTerms({ ...searchTerms, station: e.target.value })}
                                            className={dropdownSearchInputStyle + " pl-12"}
                                        />
                                    </div>
                                    <div className="max-h-60 overflow-y-auto">
                                        {stationsForState.filter(s => s.station_name.toLowerCase().includes(searchTerms.station.toLowerCase())).map((s) => (
                                            <button
                                                key={s.station_name}
                                                type="button"
                                                className={dropdownItemStyle}
                                                onClick={() => {
                                                    handleStationChange(s.station_name);
                                                    setOpenDropdown(null);
                                                    setSearchTerms({ ...searchTerms, station: '' });
                                                }}
                                            >
                                                {s.station_name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Category */}
                        <div className="space-y-2">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Category *</label>
                            <div className="relative group">
                                <select
                                    required
                                    className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-2xl py-4 px-6 text-base font-semibold outline-none appearance-none cursor-pointer transition-all pr-12"
                                    value={formData.category}
                                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                >
                                    <option value="" disabled>Select Category</option>
                                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                                <ChevronDown size={18} className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            </div>
                        </div>

                        {/* Date */}
                        <div className="space-y-2">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Reference Date *</label>
                            <div className="relative group">
                                <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#0085db] transition-colors" size={20} />
                                <input
                                    required
                                    type="date"
                                    className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-2xl py-4 pl-14 pr-6 text-base font-semibold outline-none transition-all"
                                    value={formData.date}
                                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Description + File Upload - Responsive Row */}
                        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">

                            {/* Detailed Description */}
                            <div className="space-y-2">
                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Detailed Description *</label>
                                <textarea
                                    required
                                    rows="5"
                                    placeholder="Write the content of the letter here..."
                                    className="w-full bg-slate-50 border-2 border-slate-50 focus:border-[#0085db]/20 focus:bg-white rounded-2xl py-4 px-6 text-base font-semibold outline-none transition-all resize-none"
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                ></textarea>
                            </div>

                            {/* File Upload */}
                            <div className="space-y-2">
                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Upload the Letter *</label>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileChange}
                                    className="hidden"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                />
                                <div
                                    onClick={() => fileInputRef.current.click()}
                                    className={`border-2 border-dashed rounded-3xl p-6 flex flex-col items-center justify-center transition-all cursor-pointer group h-[164px] ${file ? 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50 hover:border-[#0085db]/30'
                                        }`}
                                >
                                    {file ? (
                                        <>
                                            <div className="bg-white p-2.5 rounded-xl shadow-sm mb-3 text-emerald-500">
                                                <FileCheck size={24} />
                                            </div>
                                            <h3 className="text-sm font-black text-[#1E293B] line-clamp-1">{file.name}</h3>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setFile(null); }}
                                                className="mt-2 text-[10px] font-bold text-rose-500 hover:underline uppercase"
                                            >
                                                Remove File
                                            </button>
                                        </>
                                    ) : existingDocument ? (
                                        <>
                                            <div className="bg-white p-2.5 rounded-xl shadow-sm mb-3 text-[#0085db]">
                                                <FileText size={24} />
                                            </div>
                                            <h3 className="text-sm font-black text-[#1E293B]">Existing Document</h3>
                                            <a 
                                                href={`https://api.inventory.indianrailwayads.com/${existingDocument}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                onClick={(e) => e.stopPropagation()}
                                                className="mt-2 flex items-center gap-1 text-[10px] font-bold text-[#0085db] hover:underline uppercase"
                                            >
                                                <ExternalLink size={10} />
                                                View Current
                                            </a>
                                            <p className="text-slate-400 text-[10px] font-medium mt-1">Click to Replace</p>
                                        </>
                                    ) : (
                                        <>
                                            <div className="bg-white p-2.5 rounded-xl shadow-sm mb-3 group-hover:scale-110 transition-transform text-[#0085db]">
                                                <Upload size={24} />
                                            </div>
                                            <h3 className="text-sm font-black text-[#1E293B]">Attach Document</h3>
                                            <p className="text-slate-400 text-[10px] font-medium mt-1">PDF, PNG, JPG (Max 5MB)</p>
                                        </>
                                    )}
                                </div>
                            </div>

                        </div>

                    </div>

                    {/* Footer Actions */}
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 pt-10 border-t border-slate-100">
                        <div className={`flex items-center gap-3 px-4 py-2 rounded-xl transition-all ${(formData.letterNumber && formData.subject && formData.state && formData.division && formData.station_name && (file || existingDocument))
                                ? 'text-emerald-600 bg-emerald-50' : 'text-slate-400 bg-slate-50'
                            }`}>
                            <CheckCircle2 size={18} />
                            <span className="text-xs font-black uppercase tracking-wider">
                                {(formData.letterNumber && formData.subject && formData.state && formData.division && formData.station_name && (file || existingDocument))
                                    ? 'All required fields are valid' : 'Please fill all required fields'}
                            </span>
                        </div>
                        <div className="flex items-center gap-4 w-full md:w-auto">
                            <button
                                type="button"
                                disabled={loading}
                                onClick={() => navigate('/railway-letters')}
                                className="flex-1 md:flex-none px-8 py-4 text-slate-500 font-bold hover:bg-slate-50 rounded-2xl transition-all disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading || fetchingCode}
                                className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-[#0085db] hover:bg-[#0071ba] text-white px-10 py-4 rounded-2xl font-black shadow-xl shadow-[#0085db]/20 transition-all active:scale-95 disabled:opacity-70"
                            >
                                {loading ? <CircularProgress size={20} color="inherit" /> : <Send size={20} />}
                                <span>{loading ? 'Processing...' : editId ? 'Update Letter' : 'Submit Letter'}</span>
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CreateRailwayLetter;