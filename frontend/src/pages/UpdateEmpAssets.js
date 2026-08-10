import React, { useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux';
import {
    Box,
    Typography,
    Button,
    TextField,
    Grid,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    RadioGroup,
    FormControlLabel,
    Radio,
    FormLabel,
    Snackbar,
    Alert
} from '@mui/material';
import {
    ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import {
    fetchAssets,
    updateHOAssets,
    fetchAssetsType
} from '../store/slices/assetSlice';
import api from '../services/api';
import { useNavigate, useParams } from 'react-router-dom';
import { useMediaQuery } from '@mui/material';

const UpdateEmpAssets = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { id } = useParams();
    const { user } = useSelector(state => state.auth);

    const [formData, setFormData] = useState({
        assets_type: '',
        categoryId: '',
        assets_code: '',
        mobile_number: '',
        sim_name: '',
        plan_type: '',
        plan_amount: '',
        validity_days: '',
        model: '',
        brand: '',
        status: '',
        assigned_by: '',
        assigned_to: '',
        department: '',
        location: '',
        purchase_date: '',
        purchase_cost: '',
        purchased_by: '',
        vendor_supplier: '',
        warranty_details: '',
        warranty_end_date: '',
        warranty_start_date: '',
        assets_document: null,
        billing_document: null,
        warranty_document: null,
    });

    const [assetsFile, setAssetsFile] = useState(null);
    const [billingFile, setBillingFile] = useState(null);
    const [warrantyFile, setWarrantyFile] = useState(null);

    const isUltraCompact = useMediaQuery('(max-width:600px)');

    const [hasWarranty, setHasWarranty] = useState('no');
    const [isExtending, setIsExtending] = useState(false);
    const [oldEndDate, setOldEndDate] = useState(null);
    const [warrantyChange, setWarrantyChange] = useState(null);
    const [originalEndDate, setOriginalEndDate] = useState(null);

    const [assetUsers, setAssetUsers] = useState([]);
    const [allDepartments, setAllDepartments] = useState([]);
    const [allCategories, setAllCategories] = useState([]);

    const [showSuccess, setshowSuccess] = useState(false);
    const [showError, setshowError] = useState(false);

    const [originalAssignedTo, setOriginalAssignedTo] = useState(null);

    // Dropdown states
    const [openDropdown, setOpenDropdown] = useState(null); // 'assets_type', 'plan_type', 'category', 'status', 'assigned_to', 'department'
    const [searchTerms, setSearchTerms] = useState({ assets_type: '', category: '', assigned_to: '', department: '' });

    // Handle click outside to close dropdowns
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!event.target.closest('.custom-dropdown')) {
                setOpenDropdown(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);


    const dropdownPanelStyle = "absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-[4px] shadow-2xl z-[100] overflow-hidden";
    const dropdownTriggerStyle = "w-full flex items-center justify-between px-4 py-2 border border-black/40 rounded-[4px] bg-white text-gray-900 hover:border-gray-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all duration-100 h-[42px] shadow-sm";
    const dropdownItemStyle = "w-full text-left px-4 py-2.5 text-sm font-semibold transition-all duration-75 hover:bg-blue-600 hover:text-white text-gray-700 flex items-center gap-2";
    const dropdownSearchInputStyle = "w-full px-4 py-2.5 text-sm border-b border-gray-100 focus:outline-none focus:bg-gray-50 placeholder:text-gray-400 font-medium";

    const fileInputStyle = {
        '& .MuiOutlinedInput-root': {
            backgroundColor: '#F5F9FF',
            borderRadius: '4px',
            padding: '4px 10px',
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#5D87FF' },
        },
        '& input::file-selector-button': {
            backgroundColor: '#5D87FF',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            padding: '2px 10px',
            cursor: 'pointer',
            fontSize: '0.7rem',
            fontWeight: 700,
            marginRight: '12px',
            transition: 'all 0.2s',
            '&:hover': { backgroundColor: '#4570EA' }
        },
    };

    const fetchAssetById = async () => {
        try {
            const res = await api.get(`/hoAssets/${id}`);
            const data = res.data.data;
            setFormData({
                ...data,
                purchase_date: data.purchase_date?.split('T')[0] || '',
                warranty_start_date: data.warranty_start_date?.split('T')[0] || '',
                warranty_end_date: data.warranty_end_date?.split('T')[0] || '',
            });
            setOriginalAssignedTo(data.assigned_to || null);
            setOriginalEndDate(data.warranty_end_date?.split('T')[0] || null);
            setHasWarranty(data.warranty_details === "Yes" ? "yes" : "no");
        } catch (error) {
            console.error('Error fetching asset:', error);
        }
    };

    const fetchAssetUsers = async () => {
        try {
            const response = await api.get('/assets/hoUsers');
            setAssetUsers(response.data.users);
        } catch (error) {
            console.error('Error fetching users:', error);
        }
    };

    const fetchDepartments = async () => {
        try {
            const response = await api.get('/hoAssets/departments');
            setAllDepartments(response.data);
        } catch (error) {
            console.error('Error fetching departments:', error);
        }
    };

    const fetchCategories = async () => {
        try {
            const response = await api.get('/assets/category');
            setAllCategories(response.data.category);
        } catch (error) {
            console.error('Error fetching categories:', error);
        }
    };


    useEffect(() => {
        fetchAssetById();
        fetchAssetUsers();
        fetchDepartments();
        fetchCategories();
        dispatch(fetchAssetsType());
    }, [id, dispatch]);

    const assetsList = useSelector((state) => state.assets.assetsList) || [];
    const uniqueAssetTypes = [...new Set(assetsList.map(item => item.assets_type))];

    const filteredAssetUsers = React.useMemo(() => {
        if (!user) return assetUsers;
        if (['CEO', 'ADMIN'].includes(user.role)) return assetUsers;
        if (user.role === 'MANAGER') return assetUsers.filter(u => u.department === user.department);
        if (user.role === 'STAFF') return assetUsers.filter(u => u.id === user.id);
        return assetUsers;
    }, [assetUsers, user]);

    const handleUpdate = async () => {
        if (!formData.assets_code) {
            alert("Asset Code is required");
            return;
        }

        const data = new FormData();
        Object.entries(formData).forEach(([key, value]) => {
            if (value !== null && value !== undefined && value !== '' && !['assets_document', 'billing_document', 'warranty_document'].includes(key)) {
                data.append(key, value);
            }
        });

        // ✅ Send old assigned_to only if it actually changed
        if (originalAssignedTo && String(originalAssignedTo) !== String(formData.assigned_to)) {
            data.append("old_assigned_to", originalAssignedTo);
        }

        if (isExtending && warrantyChange) {
            data.append("old_warranty_end_date", oldEndDate);
            data.append("new_warranty_end_date", formData.warranty_end_date);
            data.append("warranty_change_type", warrantyChange.type);
            data.append("warranty_change_days", warrantyChange.days);
        }

        if (assetsFile) data.append('assets_document', assetsFile);
        if (billingFile) data.append('billing_document', billingFile);
        if (warrantyFile) data.append('warranty_document', warrantyFile);

        dispatch(updateHOAssets({ id, assetsData: data }))
            .unwrap()
            .then(() => {
                setshowSuccess(true);
                navigate('/inventory/ho_assets');
                dispatch(fetchAssets());
            })
            .catch((err) => {
                console.error(err);
                setshowError(true);
            });
    };

    return (
        <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
            {/* Branded Header */}
            <Box sx={{ display: 'flex', flexDirection: isUltraCompact ? 'column' : 'row', alignItems: isUltraCompact ? 'flex-start' : 'center', gap: isUltraCompact ? 2 : 0, justifyContent: 'space-between', mb: 4 }}>
                <Box sx={{ display: 'flex' }}>
                    <Box
                        component="img"
                        src="/assets/employee_assets.svg"
                        sx={{
                            width: isUltraCompact ? 64 : 104,
                            height: isUltraCompact ? 64 : 104,
                        }}
                    />
                    <Box>
                        <Typography variant="h4" sx={{ fontWeight: 700, color: '#2A3547', lineHeight: 1.2, fontSize: isUltraCompact ? '23px' : undefined }}>
                            Edit Employee Asset
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#5A6A85', fontWeight: 400, mt: 0.5, fontSize: isUltraCompact ? '13px' : undefined }}>
                            Modify asset details, assignments, and warranty information
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ width: isUltraCompact ? '100%' : 'auto' }}>
                    <Button
                        variant="contained"
                        onClick={() => navigate('/inventory/ho_assets')}
                        startIcon={<ArrowBackIcon />}
                        fullWidth={isUltraCompact}
                        sx={{
                            backgroundColor: '#0085db',
                            color: 'white',
                            borderRadius: '12px',
                            px: 3.5,
                            py: 1.5,
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: '15px',
                            boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
                            '&:hover': {
                                backgroundColor: '#006bbd',
                                transform: 'translateY(-2px)'
                            }
                        }}
                    >
                        Back to Assets
                    </Button>
                </Box>
            </Box>

            {/* Form Container */}
            <Box
                component="form"
                className="mesh-surface"
                sx={{
                    mt: 2, p: 4, backgroundColor: 'transparent', borderRadius: '24px',
                    border: '1px solid rgba(255, 255, 255, 0.4)',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
                    '& .MuiOutlinedInput-root': {
                        '& fieldset': {
                            borderWidth: '1px !important',
                            borderColor: 'rgba(0, 0, 0, 0.4) !important',
                        },
                        '&:hover fieldset': {
                            borderColor: 'rgba(0, 0, 0, 0.6) !important',
                        },
                        '&.Mui-focused fieldset': {
                            borderColor: '#0085db !important',
                            borderWidth: '1px !important',
                        },
                        backgroundColor: '#ffffff'
                    }
                }}
            >
                {/* Asset Details Section */}
                <Box sx={{ mb: 6 }}>
                    <Typography
                        variant="h6"
                        sx={{
                            mb: 3, fontWeight: 700, color: '#2A3547',
                            display: 'flex', alignItems: 'center', gap: 1.5
                        }}
                    >
                        <Box sx={{ width: 4, height: 24, bgcolor: '#5D87FF', borderRadius: 1 }} />
                        Asset Information
                    </Typography>

                    <Grid container spacing={3}>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Asset Type *</Typography>
                            <div className="relative w-full custom-dropdown">
                                <button
                                    type="button"
                                    onClick={() => setOpenDropdown(openDropdown === 'assets_type' ? null : 'assets_type')}
                                    className={dropdownTriggerStyle}
                                >
                                    <span className={formData.assets_type ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                        {formData.assets_type || 'Select Type'}
                                    </span>
                                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'assets_type' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {openDropdown === 'assets_type' && (
                                    <div className={dropdownPanelStyle}>
                                        <div className="p-2 border-b border-gray-100">
                                            <input
                                                autoFocus
                                                type="text"
                                                placeholder="Search type..."
                                                value={searchTerms.assets_type}
                                                onChange={(e) => setSearchTerms({ ...searchTerms, assets_type: e.target.value })}
                                                className={dropdownSearchInputStyle}
                                            />
                                        </div>
                                        <div className="max-h-60 overflow-y-auto">
                                            {uniqueAssetTypes.filter(t => t.toLowerCase().includes(searchTerms.assets_type.toLowerCase())).map((type) => (
                                                <button
                                                    key={type}
                                                    type="button"
                                                    className={dropdownItemStyle}
                                                    onClick={() => {
                                                        setFormData({ ...formData, assets_type: type });
                                                        setOpenDropdown(null);
                                                        setSearchTerms({ ...searchTerms, assets_type: '' });
                                                    }}
                                                >
                                                    {type}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Asset Code *</Typography>
                            <TextField
                                fullWidth size="small"
                                value={formData.assets_code}
                                disabled
                                onChange={(e) => setFormData({ ...formData, assets_code: e.target.value })}
                            />
                        </Grid>

                        {formData.assets_type === 'SIM' && (
                            <>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Mobile Number</Typography>
                                    <TextField
                                        fullWidth size="small"
                                        value={formData.mobile_number || ''}
                                        onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                                        inputProps={{ maxLength: 10 }}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>SIM Name</Typography>
                                    <TextField
                                        fullWidth size="small"
                                        value={formData.sim_name || ''}
                                        onChange={(e) => setFormData({ ...formData, sim_name: e.target.value })}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Plan Type</Typography>
                                    <div className="relative w-full custom-dropdown">
                                        <button
                                            type="button"
                                            onClick={() => setOpenDropdown(openDropdown === 'plan_type' ? null : 'plan_type')}
                                            className={dropdownTriggerStyle}
                                        >
                                            <span className={formData.plan_type ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                                {formData.plan_type || 'Select Plan'}
                                            </span>
                                            <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'plan_type' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                        {openDropdown === 'plan_type' && (
                                            <div className={dropdownPanelStyle}>
                                                <div className="max-h-60 overflow-y-auto">
                                                    {['Monthly', 'Yearly', 'Day Pack', 'Custom'].map((type) => (
                                                        <button
                                                            key={type}
                                                            type="button"
                                                            className={dropdownItemStyle}
                                                            onClick={() => {
                                                                setFormData({ ...formData, plan_type: type });
                                                                setOpenDropdown(null);
                                                            }}
                                                        >
                                                            {type}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Plan Amount</Typography>
                                    <TextField
                                        fullWidth size="small" type="number"
                                        value={formData.plan_amount || ''}
                                        onChange={(e) => setFormData({ ...formData, plan_amount: e.target.value })}
                                    />
                                </Grid>
                                {formData.plan_type === 'Custom' && (
                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Validity (Days)</Typography>
                                        <TextField
                                            fullWidth size="small" type="number"
                                            value={formData.validity_days || ''}
                                            onChange={(e) => setFormData({ ...formData, validity_days: e.target.value })}
                                        />
                                    </Grid>
                                )}
                            </>
                        )}

                        {formData.assets_type !== 'SIM' && (
                            <>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Model</Typography>
                                    <TextField
                                        fullWidth size="small"
                                        value={formData.model}
                                        onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Brand</Typography>
                                    <TextField
                                        fullWidth size="small"
                                        value={formData.brand}
                                        onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                                    />
                                </Grid>
                            </>
                        )}

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Category *</Typography>
                            <div className="relative w-full custom-dropdown">
                                <button
                                    type="button"
                                    onClick={() => setOpenDropdown(openDropdown === 'category' ? null : 'category')}
                                    className={dropdownTriggerStyle}
                                >
                                    <span className={formData.categoryId ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                        {allCategories.find(c => c.id === formData.categoryId)?.name || 'Select Category'}
                                    </span>
                                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'category' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {openDropdown === 'category' && (
                                    <div className={dropdownPanelStyle}>
                                        <div className="p-2 border-b border-gray-100">
                                            <input
                                                autoFocus
                                                type="text"
                                                placeholder="Search category..."
                                                value={searchTerms.category}
                                                onChange={(e) => setSearchTerms({ ...searchTerms, category: e.target.value })}
                                                className={dropdownSearchInputStyle}
                                            />
                                        </div>
                                        <div className="max-h-60 overflow-y-auto">
                                            {allCategories.filter(c => c.name.toLowerCase().includes(searchTerms.category.toLowerCase())).map((cat) => (
                                                <button
                                                    key={cat.id}
                                                    type="button"
                                                    className={dropdownItemStyle}
                                                    onClick={() => {
                                                        setFormData({ ...formData, categoryId: cat.id });
                                                        setOpenDropdown(null);
                                                        setSearchTerms({ ...searchTerms, category: '' });
                                                    }}
                                                >
                                                    {cat.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Status</Typography>
                            <div className="relative w-full custom-dropdown">
                                <button
                                    type="button"
                                    onClick={() => setOpenDropdown(openDropdown === 'status' ? null : 'status')}
                                    className={dropdownTriggerStyle}
                                >
                                    <span className={formData.status ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                        {formData.status || 'Select Status'}
                                    </span>
                                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'status' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {openDropdown === 'status' && (
                                    <div className={dropdownPanelStyle}>
                                        <div className="max-h-60 overflow-y-auto">
                                            {['Available', 'Assigned', 'In Repair', 'Damaged', 'Retired'].map((stat) => (
                                                <button
                                                    key={stat}
                                                    type="button"
                                                    className={dropdownItemStyle}
                                                    onClick={() => {
                                                        setFormData({ ...formData, status: stat });
                                                        setOpenDropdown(null);
                                                    }}
                                                >
                                                    {stat}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Assets Document</Typography>
                            <TextField
                                fullWidth size="small" type="file"
                                InputLabelProps={{ shrink: true }} sx={fileInputStyle}
                                onChange={(e) => setAssetsFile(e.target.files[0])}
                            />
                            {formData.assets_document && (
                                <Typography variant="caption" color="textSecondary" sx={{ ml: 1, display: 'block' }}>
                                    Current: {formData.assets_document.split('/').pop()}
                                </Typography>
                            )}
                        </Grid>
                    </Grid>
                </Box>

                {/* Assignment Section */}
                <Box sx={{ mb: 6 }}>
                    <Typography
                        variant="h6"
                        sx={{
                            mb: 3, fontWeight: 700, color: '#2A3547',
                            display: 'flex', alignItems: 'center', gap: 1.5
                        }}
                    >
                        <Box sx={{ width: 4, height: 24, bgcolor: '#5D87FF', borderRadius: 1 }} />
                        User Details
                    </Typography>

                    <Grid container spacing={3}>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Assigned To *</Typography>
                            <div className="relative w-full custom-dropdown">
                                <button
                                    type="button"
                                    onClick={() => setOpenDropdown(openDropdown === 'assigned_to' ? null : 'assigned_to')}
                                    className={dropdownTriggerStyle}
                                >
                                    <span className={formData.assigned_to ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                        {filteredAssetUsers.find(u => u.id === formData.assigned_to)?.firstName ?
                                            `${filteredAssetUsers.find(u => u.id === formData.assigned_to).firstName} (${filteredAssetUsers.find(u => u.id === formData.assigned_to).lastName})`
                                            : 'Select User'}
                                    </span>
                                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'assigned_to' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {openDropdown === 'assigned_to' && (
                                    <div className={dropdownPanelStyle}>
                                        <div className="p-2 border-b border-gray-100">
                                            <input
                                                autoFocus
                                                type="text"
                                                placeholder="Search user..."
                                                value={searchTerms.assigned_to}
                                                onChange={(e) => setSearchTerms({ ...searchTerms, assigned_to: e.target.value })}
                                                className={dropdownSearchInputStyle}
                                            />
                                        </div>
                                        <div className="max-h-60 overflow-y-auto">
                                            {filteredAssetUsers.filter(u => u.firstName.toLowerCase().includes(searchTerms.assigned_to.toLowerCase())).map((u) => (
                                                <button
                                                    key={u.id}
                                                    type="button"
                                                    className={dropdownItemStyle}
                                                    onClick={() => {
                                                        const userId = u.id;
                                                        const selectedUser = assetUsers.find(u => u.id === userId);
                                                        const matchedDept = allDepartments.find(d => d.name === selectedUser?.department);
                                                        setFormData({
                                                            ...formData,
                                                            assigned_to: userId,
                                                            department: matchedDept ? matchedDept.id : '',
                                                            location: selectedUser?.location || ''
                                                        });
                                                        setOpenDropdown(null);
                                                        setSearchTerms({ ...searchTerms, assigned_to: '' });
                                                    }}
                                                >
                                                    {u.firstName} {u.lastName}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Department *</Typography>
                            <div className="relative w-full custom-dropdown">
                                <button
                                    type="button"
                                    onClick={() => setOpenDropdown(openDropdown === 'department' ? null : 'department')}
                                    className={dropdownTriggerStyle}
                                >
                                    <span className={formData.department ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                        {allDepartments.find(d => d.id === formData.department)?.name || 'Select Department'}
                                    </span>
                                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'department' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {openDropdown === 'department' && (
                                    <div className={dropdownPanelStyle}>
                                        <div className="p-2 border-b border-gray-100">
                                            <input
                                                autoFocus
                                                type="text"
                                                placeholder="Search department..."
                                                value={searchTerms.department}
                                                onChange={(e) => setSearchTerms({ ...searchTerms, department: e.target.value })}
                                                className={dropdownSearchInputStyle}
                                            />
                                        </div>
                                        <div className="max-h-60 overflow-y-auto">
                                            {allDepartments.filter(d => d.name.toLowerCase().includes(searchTerms.department.toLowerCase())).map((dept) => (
                                                <button
                                                    key={dept.id}
                                                    type="button"
                                                    className={dropdownItemStyle}
                                                    onClick={() => {
                                                        setFormData({ ...formData, department: dept.id });
                                                        setOpenDropdown(null);
                                                        setSearchTerms({ ...searchTerms, department: '' });
                                                    }}
                                                >
                                                    {dept.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Location</Typography>
                            <TextField
                                fullWidth size="small"
                                value={formData.location || ''}
                                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                            />
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Assigned By</Typography>
                            <TextField
                                fullWidth size="small"
                                value={formData.assigned_by}
                                onChange={(e) => setFormData({ ...formData, assigned_by: e.target.value })}
                            />
                        </Grid>
                    </Grid>
                </Box>

                {/* Purchase & Warranty Section */}
                <Box>
                    <Typography
                        variant="h6"
                        sx={{
                            mb: 3, fontWeight: 700, color: '#2A3547',
                            display: 'flex', alignItems: 'center', gap: 1.5
                        }}
                    >
                        <Box sx={{ width: 4, height: 24, bgcolor: '#5D87FF', borderRadius: 1 }} />
                        Purchase & Warranty Details
                    </Typography>

                    <Grid container spacing={3}>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Purchase Date *</Typography>
                            <TextField
                                fullWidth size="small" type="date"
                                InputLabelProps={{ shrink: true }}
                                value={formData.purchase_date}
                                onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Purchase Cost *</Typography>
                            <TextField
                                fullWidth size="small"
                                value={formData.purchase_cost}
                                onChange={(e) => setFormData({ ...formData, purchase_cost: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Who Purchased</Typography>
                            <TextField
                                fullWidth size="small"
                                value={formData.purchased_by}
                                onChange={(e) => setFormData({ ...formData, purchased_by: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Vendor/Supplier *</Typography>
                            <TextField
                                fullWidth size="small"
                                value={formData.vendor_supplier}
                                onChange={(e) => setFormData({ ...formData, vendor_supplier: e.target.value })}
                            />
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Billing Document</Typography>
                            <TextField
                                fullWidth size="small" type="file"
                                InputLabelProps={{ shrink: true }} sx={fileInputStyle}
                                onChange={(e) => setBillingFile(e.target.files[0])}
                            />
                            {formData.billing_document && (
                                <Typography variant="caption" color="textSecondary" sx={{ ml: 1, display: 'block' }}>
                                    Current: {formData.billing_document.split('/').pop()}
                                </Typography>
                            )}
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Warranty Document</Typography>
                            <TextField
                                fullWidth size="small" type="file"
                                InputLabelProps={{ shrink: true }} sx={fileInputStyle}
                                onChange={(e) => setWarrantyFile(e.target.files[0])}
                            />
                            {formData.warranty_document && (
                                <Typography variant="caption" color="textSecondary" sx={{ ml: 1, display: 'block' }}>
                                    Current: {formData.warranty_document.split('/').pop()}
                                </Typography>
                            )}
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <FormControl component="fieldset">
                                <FormLabel component="legend" sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#5A6A85', mb: 1 }}>
                                    Has Warranty?
                                </FormLabel>
                                <RadioGroup
                                    row
                                    value={hasWarranty}
                                    onChange={(e) => {
                                        const value = e.target.value;
                                        setHasWarranty(value);
                                        if (value === 'no') {
                                            setFormData(prev => ({
                                                ...prev,
                                                warranty_details: "No",
                                                warranty_start_date: '',
                                                warranty_end_date: ''
                                            }));
                                        } else {
                                            setFormData(prev => ({ ...prev, warranty_details: "Yes" }));
                                        }
                                    }}
                                >
                                    <FormControlLabel value="yes" control={<Radio size="small" />} label="Yes" />
                                    <FormControlLabel value="no" control={<Radio size="small" />} label="No" />
                                </RadioGroup>
                            </FormControl>
                        </Grid>

                        {hasWarranty === 'yes' && (
                            <>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Warranty Start Date</Typography>
                                    <TextField
                                        fullWidth size="small" type="date"
                                        InputLabelProps={{ shrink: true }}
                                        value={formData.warranty_start_date || ""}
                                        onChange={(e) => setFormData({ ...formData, warranty_start_date: e.target.value })}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Warranty End Date</Typography>
                                    <TextField
                                        fullWidth size="small" type="date"
                                        InputLabelProps={{ shrink: true }}
                                        value={formData.warranty_end_date || ""}
                                        onChange={(e) => {
                                            const newDateValue = e.target.value;
                                            setFormData(prev => ({ ...prev, warranty_end_date: newDateValue }));
                                            if (!isExtending || !originalEndDate || !newDateValue) return;
                                            const oldDate = new Date(originalEndDate + "T00:00:00");
                                            const newDate = new Date(newDateValue + "T00:00:00");
                                            const diffTime = newDate.getTime() - oldDate.getTime();
                                            const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
                                            if (diffDays > 0) {
                                                setWarrantyChange({ type: "EXTENSION", days: diffDays });
                                            } else if (diffDays < 0) {
                                                setWarrantyChange({ type: "REDUCTION", days: Math.abs(diffDays) });
                                            } else {
                                                setWarrantyChange(null);
                                            }
                                        }}
                                    />
                                </Grid>

                                <Grid item xs={12} sm={3} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    {!isExtending ? (
                                        <Button
                                            size="small" variant="outlined"
                                            onClick={() => {
                                                setOldEndDate(formData.warranty_end_date);
                                                setIsExtending(true);
                                            }}
                                            sx={{ textTransform: 'none', borderRadius: '8px' }}
                                        >
                                            Modify Warranty
                                        </Button>
                                    ) : (
                                        <Button
                                            size="small" variant="text" color="error"
                                            onClick={() => {
                                                setIsExtending(false);
                                                setWarrantyChange(null);
                                                setFormData({ ...formData, warranty_end_date: oldEndDate });
                                            }}
                                            sx={{ textTransform: 'none' }}
                                        >
                                            Cancel
                                        </Button>
                                    )}
                                </Grid>

                                {warrantyChange && (
                                    <Grid item xs={12}>
                                        <Typography variant="caption" sx={{ color: warrantyChange.type === "EXTENSION" ? "green" : "red", fontWeight: 700 }}>
                                            {warrantyChange.type === "EXTENSION" ? `+ Extended by ${warrantyChange.days} days` : `- Reduced by ${warrantyChange.days} days`}
                                        </Typography>
                                    </Grid>
                                )}
                            </>
                        )}
                    </Grid>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 4 }}>
                    {/* <Button
                        onClick={() => navigate('/inventory/add_EMPassets')}
                        variant="outlined"
                        sx={{
                            borderRadius: '12px',
                            px: 4,
                            py: 1.5,
                            textTransform: 'none',
                            fontWeight: 700,
                            color: '#0085db',
                            borderColor: '#0085db',
                            '&:hover': {
                                borderColor: '#006bbd',
                                backgroundColor: '#F0F9FF'
                            }
                        }}
                    >
                        Add Assets
                    </Button> */}
                    <Button
                        onClick={() => navigate('/inventory/ho_assets')}
                        variant="outlined"
                        sx={{
                            borderRadius: '12px', px: 4, py: 1.5, textTransform: 'none',
                            fontWeight: 700, color: '#5A6A85', borderColor: '#EAEFF4'
                        }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleUpdate}
                        variant="contained"
                        sx={{
                            borderRadius: '12px', px: 6, py: 1.5, textTransform: 'none',
                            fontWeight: 700, backgroundColor: '#5D87FF',
                            boxShadow: '0 4px 10px rgba(93, 135, 255, 0.3)',
                            '&:hover': { backgroundColor: '#49BEFF' }
                        }}
                    >
                        Update Asset
                    </Button>
                </Box>
            </Box>

            <Snackbar
                open={showSuccess}
                autoHideDuration={3000}
                onClose={() => setshowSuccess(false)}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert onClose={() => setshowSuccess(false)} severity="success" sx={{ width: '100%' }}>
                    Asset updated successfully!
                </Alert>
            </Snackbar>

            <Snackbar
                open={showError}
                autoHideDuration={3000}
                onClose={() => setshowError(false)}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert onClose={() => setshowError(false)} severity="error" sx={{ width: '100%' }}>
                    Update failed!
                </Alert>
            </Snackbar>
        </Box>
    )
}

export default React.memo(UpdateEmpAssets);
