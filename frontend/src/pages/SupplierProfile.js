import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Avatar,
    Box,
    Button,
    Card,
    CardContent,
    CardHeader,
    Divider,
    Grid,
    Stack,
    TextField,
    Typography,
    Chip,
    CircularProgress,
    IconButton
} from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { updateProfile } from '../store/slices/supplierAuthSlice';
import api from '../services/api';

import { User as UserIcon, Mail as MailIcon, Phone as PhoneIcon, MapPin as MapPinIcon, Briefcase as BriefcaseIcon, CreditCard as CreditCardIcon, FileCheck as FileCheckIcon, Camera as CameraIcon, Save as SaveIcon, ChevronDown, Plus, Trash2 } from 'lucide-react';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';

const SupplierProfile = () => {
    const dispatch = useDispatch();
    const { supplier } = useSelector((state) => state.supplierAuth);

    const [formData, setFormData] = useState({
        name: '',
        ownerName: '',
        category: [],
        contactPerson: '',
        phone: '',
        temporaryPhone: '', // Alternative phone number
        email: '',
        location: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        country: 'India',
        gstNumber: '',
        panNumber: '',
        paymentTerms: ['30 days'],
        creditLimit: '',
        password: '',
        confirm_password: ''
    });
    const [profileImageState, setProfileImageState] = useState({ preview: null, file: null });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [categories, setCategories] = useState([]);
    const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
    const [categorySearch, setCategorySearch] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});

    const fileInputRef = useRef(null);
    const categoryRef = useRef(null);

    const [loading, setLoading] = useState(true);

    const fetchMetadata = async () => {
        try {
            const catRes = await api.get('/supplierAuth/categories');
            if (catRes.data?.success) setCategories(catRes.data.data.supplierCategories || []);
        } catch (err) {
            console.error("Failed to fetch profile metadata:", err);
        }
    };

    const parsePaymentTerms = (terms) => {
        try {
            if (!terms) return ['30 days'];

            let resolved = terms;

            // Handle double-encoded JSON or nested strings
            let safetyCounter = 0;
            while (typeof resolved === 'string' && safetyCounter < 5) {
                safetyCounter++;
                const trimmed = resolved.trim();

                if (trimmed.startsWith('[') || trimmed.startsWith('"')) {
                    try {
                        const parsed = JSON.parse(trimmed);
                        if (parsed === resolved) break;
                        resolved = parsed;
                    } catch (e) {
                        // RECOVERY: If JSON parse fails but it looks like a list, try regex extraction
                        // This handles truncated JSON like ["Point 1", "Point 2
                        if (trimmed.startsWith('[')) {
                            // Match quoted strings, even if last one is unclosed
                            const matches = trimmed.match(/"([^"\\]*(?:\\.[^"\\]*)*)"/g) || [];
                            if (matches.length > 0) {
                                resolved = matches.map(m => m.slice(1, -1).replace(/\\"/g, '"'));
                                break;
                            }

                            // If no quotes found, try splitting by comma if it looks like a list
                            const parts = trimmed.slice(1).split(',').map(p => p.trim().replace(/^"|"$/g, ''));
                            if (parts.length > 0) {
                                resolved = parts.filter(p => p !== '');
                                break;
                            }
                        }
                        break;
                    }
                } else {
                    break;
                }
            }

            if (Array.isArray(resolved)) {
                const clean = resolved.filter(t => t && String(t).trim() !== '').map(t => String(t).trim());
                return clean.length > 0 ? clean : ['30 days'];
            }

            if (typeof resolved === 'string' && resolved.trim() !== '') {
                return [resolved.trim()];
            }

            return ['30 days'];
        } catch (err) {
            console.error("Error parsing payment terms:", err);
            return ['30 days'];
        }
    };

    const fetchProfile = async () => {
        try {
            setLoading(true);
            const res = await api.get('/supplierAuth/profile');
            if (res.data?.success) {
                const s = res.data.data.supplier;
                setFormData({
                    name: s.name || '',
                    ownerName: s.ownerName || '',
                    category: Array.isArray(s.category) ? s.category : (s.category ? [s.category] : []),
                    contactPerson: s.contactPerson || '',
                    phone: s.phone || '',
                    temporaryPhone: s.temporaryPhone || '',
                    email: s.email || '',
                    location: s.location || '',
                    address: s.address || '',
                    city: s.city || '',
                    state: s.state || '',
                    pincode: s.pincode || '',
                    country: s.country || 'India',
                    gstNumber: s.gstNumber || '',
                    panNumber: s.panNumber || '',
                    paymentTerms: parsePaymentTerms(s.paymentTerms),
                    creditLimit: s.creditLimit || '',
                    password: '',
                    confirm_password: ''
                });
                setProfileImageState({ preview: s.profileImage || null, file: null });
            }
        } catch (err) {
            console.error("Failed to fetch fresh profile:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const fetchAll = async () => {
            await Promise.all([fetchMetadata(), fetchProfile()]);
        };
        fetchAll();
    }, []);

    // Close dropdowns when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (categoryRef.current && !categoryRef.current.contains(event.target)) {
                setShowCategoryDropdown(false);
                setCategorySearch('');
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Sync with Redux supplier too if it changes
    useEffect(() => {
        if (supplier) {
            setFormData(prev => {
                const newTerms = parsePaymentTerms(supplier.paymentTerms);
                // Only update if data is different to avoid infinite loops or overwriting user edits
                const isTermsDifferent = JSON.stringify(newTerms) !== JSON.stringify(prev.paymentTerms);

                return {
                    ...prev,
                    name: supplier.name || prev.name,
                    ownerName: supplier.ownerName || prev.ownerName,
                    category: Array.isArray(supplier.category) ? supplier.category : (supplier.category ? [supplier.category] : prev.category),
                    phone: supplier.phone || prev.phone,
                    temporaryPhone: supplier.temporaryPhone || prev.temporaryPhone,
                    email: supplier.email || prev.email,
                    location: supplier.location || prev.location,
                    address: supplier.address || prev.address,
                    city: supplier.city || prev.city,
                    state: supplier.state || prev.state,
                    country: supplier.country || prev.country,
                    gstNumber: supplier.gstNumber || prev.gstNumber,
                    panNumber: supplier.panNumber || prev.panNumber,
                    paymentTerms: isTermsDifferent ? newTerms : prev.paymentTerms,
                    creditLimit: supplier.creditLimit || prev.creditLimit
                };
            });
            if (supplier.profileImage) {
                setProfileImageState({ preview: supplier.profileImage, file: null });
            }
        }
    }, [supplier]);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setSuccess(null);
        setError(null);

        // Convert to uppercase for PAN and GST
        const finalValue = (name === 'gstNumber' || name === 'panNumber') ? value.toUpperCase() : value;

        setFormData((prev) => ({ ...prev, [name]: finalValue }));

        // Clear field error when user types
        if (fieldErrors[name]) {
            setFieldErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[name];
                return newErrors;
            });
        }
    };

    const validatePAN = (pan) => {
        const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
        return panRegex.test(pan);
    };

    const validateGST = (gst) => {
        const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        return gstRegex.test(gst);
    };

    const validateEmail = (email) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    };

    const validatePhone = (phone) => {
        // Basic 10 digit Indian mobile number check
        const phoneRegex = /^[6-9]\d{9}$/;
        return phoneRegex.test(phone);
    };

    const handleImageSelect = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setSuccess(null);
        setError(null);
        const previewUrl = URL.createObjectURL(file);
        setProfileImageState({ preview: previewUrl, file: file });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError(null);
        setSuccess(null);
        setFieldErrors({});

        const newFieldErrors = {};

        // Validate email if provided
        if (formData.email && !validateEmail(formData.email)) {
            newFieldErrors.email = "Invalid email address";
        }

        // Validate phone if provided
        if (formData.phone && !validatePhone(formData.phone)) {
            newFieldErrors.phone = "Invalid phone number (10 digits, starting 6-9)";
        }

        // Validate alternate phone if provided (optional field)
        if (formData.temporaryPhone && !validatePhone(formData.temporaryPhone)) {
            newFieldErrors.temporaryPhone = "Invalid phone number (10 digits, starting 6-9)";
        }

        // Validate PAN if provided
        if (formData.panNumber && !validatePAN(formData.panNumber)) {
            newFieldErrors.panNumber = "Invalid PAN format (e.g., ABCDE1234F)";
        }

        // Validate GST if provided
        if (formData.gstNumber && !validateGST(formData.gstNumber)) {
            newFieldErrors.gstNumber = "Invalid GST format (e.g., 36ANUPC8085G1ZI)";
        }

        if (Object.keys(newFieldErrors).length > 0) {
            setFieldErrors(newFieldErrors);
            setError("Please fix the validation errors before saving.");
            setSaving(false);
            return;
        }

        setSaving(true);
        try {
            const formDataToSend = new FormData();
            Object.keys(formData).forEach(key => {
                if (formData[key] !== undefined && key !== 'password' && key !== 'confirm_password') {
                    if ((key === 'category' || key === 'paymentTerms') && Array.isArray(formData[key])) {
                        formDataToSend.append(key, JSON.stringify(formData[key]));
                    } else {
                        formDataToSend.append(key, formData[key]);
                    }
                }
            });
            if (profileImageState?.file) {
                formDataToSend.append('profileImage', profileImageState.file);
            }
            await dispatch(updateProfile(formDataToSend)).unwrap();
            setSuccess('Profile updated successfully.');
        } catch (submissionError) {
            setError(typeof submissionError === 'string' ? submissionError : 'Failed to update profile.');
        } finally {
            setSaving(false);
        }
    };

    const getImageUrl = (imagePath) => {
        if (!imagePath) return null;

        const rawPath = typeof imagePath === 'string'
            ? imagePath
            : (imagePath?.url || imagePath?.path || '');

        const normalizedPath = String(rawPath || '').trim().replace(/\\/g, '/');
        if (!normalizedPath || normalizedPath === 'null' || normalizedPath === 'undefined') return null;

        if (normalizedPath.startsWith('blob:') || normalizedPath.startsWith('data:')) return normalizedPath;
        if (normalizedPath.startsWith('http://') || normalizedPath.startsWith('https://')) return normalizedPath;
        if (normalizedPath.startsWith('//')) return `https:${normalizedPath}`;

        const baseUrl = (process.env.REACT_APP_API_URL?.replace(/\/api\/?$/, '') || 'https://api.inventory.indianrailwayads.com').replace(/\/+$/, '');
        const cleanedPath = normalizedPath.replace(/^\.\//, '');
        const pathWithSlash = cleanedPath.startsWith('/') ? cleanedPath : `/${cleanedPath}`;

        return `${baseUrl}${pathWithSlash}`;
    };

    const inputStyles = {
        '& .MuiOutlinedInput-root, & .MuiInput-root': {
            borderRadius: '12px',
            backgroundColor: '#F9FBFF',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            '& fieldset': { borderColor: '#E0E7FF' },
            '&:hover fieldset': { borderColor: '#0085db' },
            '&.Mui-focused fieldset': { borderColor: '#0085db' },
        },
        '& .MuiInput-root': {
            backgroundColor: 'transparent',
            padding: '4px 0',
        },
        '& .MuiInputLabel-root': { color: '#64748B', fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" },
        '& .MuiInputLabel-root.Mui-focused': { color: '#0085db' },
        '& .MuiOutlinedInput-input, & .MuiInput-input': { fontFamily: "'Plus Jakarta Sans', sans-serif" }
    };

    const currentCategoryLabel = formData.category.length > 0
        ? formData.category.map(id => categories.find(c => String(c.id) === String(id))?.name).filter(Boolean).join(', ')
        : 'Select Category';

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh', flexDirection: 'column', gap: 2 }}>
                <CircularProgress sx={{ color: '#0085db' }} />
                <Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600, color: '#1A335E' }}>
                    Loading Profile...
                </Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: { xs: 1.5, lg: 3 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
            <SupplierPageHeader
                title="Company Profile"
                subtitle="Manage your business information and contact details"
                icon="/assets/supplier.svg"
            />

            <Grid container spacing={4}>
                <Grid item xs={12} lg={4}>
                    <Box className="mesh-surface" sx={{
                        p: 4,
                        borderRadius: '24px',
                        backgroundColor: 'white',
                        border: '1px solid #EFF2F7',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center'
                    }}>
                        <Box sx={{ position: 'relative', mb: 3 }}>
                            <Avatar
                                sx={{ width: 140, height: 140, fontSize: 48, backgroundColor: '#0085db' }}
                                src={getImageUrl(profileImageState.preview) || undefined}
                            >
                                {formData.name?.[0] || 'S'}
                            </Avatar>
                            <Box
                                onClick={() => fileInputRef.current.click()}
                                sx={{
                                    position: 'absolute', bottom: 5, right: 5, backgroundColor: '#0085db', p: 1, borderRadius: '50%', cursor: 'pointer', border: '4px solid white', transition: 'transform 0.2s',
                                    '&:hover': { transform: 'scale(1.1)' }
                                }}
                            >
                                <CameraIcon size={20} color="white" />
                            </Box>
                            <input ref={fileInputRef} type="file" hidden onChange={handleImageSelect} accept="image/*" />
                        </Box>
                        <Typography variant="h5" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{formData.name}</Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, justifyContent: 'center', mb: 3 }}>
                            {formData.category.length > 0
                                ? formData.category.map(id => {
                                    const cat = categories.find(c => String(c.id) === String(id));
                                    return cat ? (
                                        <Chip key={id} label={cat.name} sx={{ backgroundColor: '#0085db15', color: '#0085db', fontWeight: 700, borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} />
                                    ) : null;
                                })
                                : <Chip label="Supplier" sx={{ backgroundColor: '#0085db15', color: '#0085db', fontWeight: 700, borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} />
                            }
                        </Box>
                        <Box sx={{ width: '100%', mt: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, p: 2, backgroundColor: '#F9FBFF', borderRadius: '16px' }}>
                                <MailIcon size={20} color="#64748B" />
                                <Box sx={{ textAlign: 'left' }}>
                                    <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Email Address</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{formData.email || 'N/A'}</Typography>
                                </Box>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, p: 2, backgroundColor: '#F9FBFF', borderRadius: '16px' }}>
                                <PhoneIcon size={20} color="#64748B" />
                                <Box sx={{ textAlign: 'left' }}>
                                    <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Phone Number</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{formData.phone || 'N/A'}</Typography>
                                </Box>
                                <Box sx={{ textAlign: 'left' }}>
                                    <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Alternative Phone Number</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{formData.temporaryPhone || 'N/A'}</Typography>
                                </Box>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, backgroundColor: '#F9FBFF', borderRadius: '16px' }}>
                                <MapPinIcon size={20} color="#64748B" />
                                <Box sx={{ textAlign: 'left' }}>
                                    <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Location</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                        {formData.location || [formData.city, formData.state].filter(Boolean).join(', ') || 'N/A'}
                                    </Typography>
                                </Box>
                            </Box>
                        </Box>
                    </Box>
                </Grid>
                <Grid item xs={12} lg={8}>
                    <Box className="mesh-surface" sx={{ p: { xs: 2.5, md: 4 }, borderRadius: '24px', backgroundColor: 'white', border: '1px solid #EFF2F7' }}>
                        <Typography variant="h6" sx={{ fontWeight: 700, color: '#1A335E', mb: 3, display: 'flex', alignItems: 'center', gap: 1, fontFamily: "'Plus Jakarta Sans', sans-serif" }}><UserIcon size={24} color="#0085db" /> Edit Profile Details</Typography>
                        {success && <Alert severity="success" sx={{ mb: 3, borderRadius: '12px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{success}</Alert>}
                        {error && <Alert severity="error" sx={{ mb: 3, borderRadius: '12px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{error}</Alert>}
                        <Grid container spacing={3}>
                            <Grid item xs={12} md={6}><TextField fullWidth label="Company Name" name="name" value={formData.name} onChange={handleChange} sx={inputStyles} /></Grid>
                            <Grid item xs={12} md={6}><TextField fullWidth label="Owner Name" name="ownerName" value={formData.ownerName} onChange={handleChange} sx={inputStyles} /></Grid>

                            {/* Contact details - Email, Phone, Alternate Phone, Location */}
                            <Grid item xs={12} md={6}>
                                <TextField
                                    fullWidth
                                    label="Email Address"
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    sx={inputStyles}
                                    error={!!fieldErrors.email}
                                    helperText={fieldErrors.email}
                                />
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <TextField
                                    fullWidth
                                    label="Location"
                                    name="location"
                                    placeholder="e.g., Chennai, Tamil Nadu"
                                    value={formData.location}
                                    onChange={handleChange}
                                    sx={inputStyles}
                                />
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <TextField
                                    fullWidth
                                    label="Phone Number"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    sx={inputStyles}
                                    error={!!fieldErrors.phone}
                                    helperText={fieldErrors.phone}
                                    inputProps={{ maxLength: 10 }}
                                />
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <TextField
                                    fullWidth
                                    label="Alternative Phone Number"
                                    name="temporaryPhone"
                                    value={formData.temporaryPhone}
                                    onChange={handleChange}
                                    sx={inputStyles}
                                    error={!!fieldErrors.temporaryPhone}
                                    helperText={fieldErrors.temporaryPhone}
                                    inputProps={{ maxLength: 10 }}
                                />
                            </Grid>

                            {/* Custom Category Dropdown */}
                            <Grid item xs={12} md={6}>
                                <div className="flex flex-col gap-1.5" ref={categoryRef}>
                                    <label className="text-sm font-medium text-slate-500 ml-1 font-['Plus_Jakarta_Sans',sans-serif]">Category</label>
                                    <div className="relative">
                                        <button
                                            type="button"
                                            onClick={() => { setShowCategoryDropdown(v => !v); setCategorySearch(''); }}
                                            className="flex items-center justify-between w-full h-[56px] px-4 bg-[#F9FBFF] border border-[#E0E7FF] rounded-xl hover:border-[#0085db] focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                                        >
                                            <span className={`text-sm font-medium truncate ${formData.category.length > 0 ? 'text-slate-700' : 'text-slate-400'}`}>
                                                {currentCategoryLabel}
                                            </span>
                                            <ChevronDown size={20} className={`text-slate-400 shrink-0 transition-transform ${showCategoryDropdown ? 'rotate-180' : ''}`} />
                                        </button>

                                        {showCategoryDropdown && (
                                            <div className="absolute left-0 mt-2 w-full bg-white rounded-xl shadow-[0_10px_25px_rgba(0,0,0,0.1)] border border-gray-100 z-[100]">
                                                <div className="p-2 border-b border-gray-100">
                                                    <input
                                                        autoFocus
                                                        type="text"
                                                        placeholder="Search category..."
                                                        value={categorySearch}
                                                        onChange={e => setCategorySearch(e.target.value)}
                                                        onClick={e => e.stopPropagation()}
                                                        className="w-full px-3 py-2 text-sm border border-[#E0E7FF] rounded-lg outline-none focus:border-[#0085db] font-['Plus_Jakarta_Sans',sans-serif] bg-[#F9FBFF]"
                                                    />
                                                </div>
                                                <div className="max-h-[200px] overflow-y-auto py-1">
                                                    {categories.filter(cat => cat.name.toLowerCase().includes(categorySearch.toLowerCase())).map((cat) => {
                                                        const selected = Array.isArray(formData.category) && formData.category.some(id => String(id) === String(cat.id));
                                                        return (
                                                            <div
                                                                key={cat.id}
                                                                onClick={() => {
                                                                    setFormData(p => ({
                                                                        ...p,
                                                                        category: Array.isArray(p.category)
                                                                            ? (p.category.some(id => String(id) === String(cat.id))
                                                                                ? p.category.filter(id => String(id) !== String(cat.id))
                                                                                : [...p.category, cat.id])
                                                                            : [cat.id]
                                                                    }));
                                                                }}
                                                                className={`px-4 py-3 text-sm font-medium cursor-pointer transition-colors font-['Plus_Jakarta_Sans',sans-serif] flex items-center gap-2
                                                                ${selected
                                                                        ? 'bg-[#F2F6FA] text-[#0085db]'
                                                                        : 'text-slate-600 hover:bg-[#F9FBFF] hover:text-[#0085db]'}`}
                                                            >
                                                                <span className={`w-4 h-4 flex-shrink-0 rounded border flex items-center justify-center ${selected ? 'bg-[#0085db] border-[#0085db]' : 'border-gray-300'}`}>
                                                                    {selected && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                                                                </span>
                                                                {cat.name}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </Grid>



                            {/* <Grid item xs={12} md={6}><TextField fullWidth label="Contact Person" name="contactPerson" value={formData.contactPerson} onChange={handleChange} sx={inputStyles} /></Grid> */}
                            <Grid item xs={12} md={6}>
                                <TextField
                                    fullWidth
                                    label="GST Number"
                                    name="gstNumber"
                                    value={formData.gstNumber}
                                    onChange={handleChange}
                                    sx={inputStyles}
                                    error={!!fieldErrors.gstNumber}
                                    helperText={fieldErrors.gstNumber}
                                    inputProps={{ maxLength: 15 }}
                                />
                            </Grid>
                            <Grid item xs={12}><TextField fullWidth multiline rows={2} label="Address" name="address" value={formData.address} onChange={handleChange} sx={inputStyles} /></Grid>
                            <Grid item xs={6} md={3}><TextField fullWidth label="City" name="city" value={formData.city} onChange={handleChange} sx={inputStyles} /></Grid>
                            <Grid item xs={6} md={3}><TextField fullWidth label="State" name="state" value={formData.state} onChange={handleChange} sx={inputStyles} /></Grid>
                            <Grid item xs={6} md={3}><TextField fullWidth label="Pincode" name="pincode" value={formData.pincode} onChange={handleChange} sx={inputStyles} /></Grid>
                            <Grid item xs={6} md={3}><TextField fullWidth label="Country" name="country" value={formData.country} onChange={handleChange} sx={inputStyles} /></Grid>
                        </Grid>
                        <Divider sx={{ my: 4 }} />
                        <Typography variant="h6" sx={{ fontWeight: 700, color: '#1A335E', mb: 3, display: 'flex', alignItems: 'center', gap: 1, fontFamily: "'Plus Jakarta Sans', sans-serif" }}><CreditCardIcon size={24} color="#0085db" /> Financial Information</Typography>
                        <Grid container spacing={3}>
                            <Grid item xs={12} md={4}>
                                <TextField
                                    fullWidth
                                    label="PAN Number"
                                    name="panNumber"
                                    value={formData.panNumber}
                                    onChange={handleChange}
                                    sx={inputStyles}
                                    error={!!fieldErrors.panNumber}
                                    helperText={fieldErrors.panNumber}
                                    inputProps={{ maxLength: 10 }}
                                />
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <TextField fullWidth label="Credit Limit" name="creditLimit" value={formData.creditLimit} onChange={handleChange} sx={inputStyles} />
                            </Grid>

                            <Grid item xs={12}>
                                <Box sx={{ mt: 2 }}>
                                    <Typography variant="subtitle1" sx={{ 
                                        fontWeight: 700, 
                                        color: '#1A335E', 
                                        mb: 1, 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        position: 'relative',
                                        pb: 1,
                                        '&::after': {
                                            content: '""',
                                            position: 'absolute',
                                            bottom: 0,
                                            left: 0,
                                            width: '120px',
                                            height: '1px',
                                            backgroundColor: '#1A335E',
                                            opacity: 0.3
                                        }
                                    }}>
                                        Payments Terms
                                    </Typography>

                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                        {formData.paymentTerms.map((term, index) => (
                                            <Box key={index} sx={{ 
                                                display: 'flex', 
                                                alignItems: 'center', 
                                                gap: 1.5,
                                                py: 0.5,
                                                px: 1,
                                                borderRadius: '8px',
                                                '&:hover': { bgcolor: 'rgba(0,0,0,0.01)' }
                                            }}>
                                                <Typography sx={{ 
                                                    minWidth: '20px', 
                                                    fontSize: '0.9rem', 
                                                    color: '#64748B', 
                                                    fontWeight: 500,
                                                    fontFamily: "'Plus Jakarta Sans', sans-serif" 
                                                }}>
                                                    {index + 1}.
                                                </Typography>
                                                
                                                <TextField
                                                    variant="standard"
                                                    fullWidth
                                                    multiline
                                                    minRows={1}
                                                    placeholder="e.g., Payment within 30 days"
                                                    value={term}
                                                    onChange={(e) => {
                                                        const newTerms = [...formData.paymentTerms];
                                                        newTerms[index] = e.target.value;
                                                        setFormData(prev => ({ ...prev, paymentTerms: newTerms }));
                                                    }}
                                                    InputProps={{
                                                        disableUnderline: false,
                                                        sx: { 
                                                            fontFamily: "'Plus Jakarta Sans', sans-serif", 
                                                            fontSize: '0.95rem',
                                                            color: '#1E293B',
                                                            lineHeight: 1.5,
                                                            pt: 0.5,
                                                            pb: 0.5,
                                                            '&:before': { borderBottomColor: 'rgba(0,0,0,0.1)' },
                                                            '&:after': { borderBottomColor: '#0085db' }
                                                        }
                                                    }}
                                                />

                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, ml: 1 }}>
                                                    <Box sx={{ color: '#94A3B8', display: 'flex', opacity: 0.6 }}>
                                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>
                                                    </Box>
                                                    
                                                    {formData.paymentTerms.length > 1 && (
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => {
                                                                const newTerms = formData.paymentTerms.filter((_, i) => i !== index);
                                                                setFormData(prev => ({ ...prev, paymentTerms: newTerms }));
                                                            }}
                                                            sx={{ 
                                                                color: '#EF4444', 
                                                                p: 0.5,
                                                                '&:hover': { bgcolor: '#FEF2F2' } 
                                                            }}
                                                        >
                                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                                        </IconButton>
                                                    )}
                                                </Box>
                                            </Box>
                                        ))}
                                    </Box>

                                    <Button
                                        startIcon={<Plus size={18} />}
                                        onClick={() => setFormData(prev => ({ ...prev, paymentTerms: [...prev.paymentTerms, ''] }))}
                                        sx={{
                                            mt: 2,
                                            textTransform: 'none',
                                            color: '#0085db',
                                            fontWeight: 600,
                                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                                            fontSize: '0.85rem',
                                            '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' }
                                        }}
                                    >
                                        Add New Payment Term
                                    </Button>
                                </Box>
                            </Grid>

                        </Grid>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 4 }}>
                            <Button variant="contained" onClick={handleSubmit} disabled={saving} startIcon={saving ? <CircularProgress size={20} sx={{ color: 'white' }} /> : <SaveIcon size={20} />} sx={{ borderRadius: '12px', backgroundColor: '#0085db', px: 5, py: 1.5, fontWeight: 700, textTransform: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif", boxShadow: '0 4px 14px 0 rgba(0,133,219,0.39)' }}>{saving ? 'Saving...' : 'Update Profile'}</Button>
                        </Box>
                    </Box>
                </Grid>
            </Grid>
        </Box>
    );
};

export default SupplierProfile;
