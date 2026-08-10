import React, { useState, useEffect, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux';
import {
    Box,
    Paper,
    Typography,
    Button,
    TextField,
    IconButton,
    Grid,
    Stack,
    FormControl,
    FormLabel,
    RadioGroup,
    FormControlLabel,
    Radio,
    InputLabel,
    MenuItem,
    Snackbar,
    Alert, Autocomplete
} from '@mui/material';
import {
    Add as AddIcon,
    Close as CloseIcon,
    Visibility as VisibilityIcon,
    ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import {
    fetchlocationStates,
    fetchAssets,
    updateAssets,
    deleteAssets,
    setFilters,
    fetchAssetsType,
    createBulkAssets
} from '../store/slices/assetSlice';
import { AllCommunityModule, ModuleRegistry } from 'ag-charts-community';
import api from '../services/api';
import { Navigate, useNavigate } from 'react-router-dom';

const AddStationAssets = () => {
    const dispatch = useDispatch();

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const [showMasterWarning, setShowMasterWarning] = useState(false);
    const showMessage = (msg, severity = 'success') => setSnackbar({ open: true, message: msg, severity });
    const handleCloseSnackbar = () => setSnackbar({ ...snackbar, open: false });

    const [formData, setFormData] = useState({
        // Master Fields
        assigned_by: '',
        assigned_to: '',
        department: '',
        state: '',
        division: '',
        station_name: '',
        station_code: '',

        // Asset Fields (kept for backward compatibility or individual edits)
        assets_type: '',
        category: '',
        assets_code: '',
        mobile_number: '',
        sim_name: '',
        plan_type: '',
        plan_amount: '',
        validity_days: '',
        model: '',
        brand: '',
        status: '',
        remarks:'',

        purchase_date: '',
        purchase_cost: '',
        purchased_by: '',
        vendor_supplier: '',
        warranty_details: '',
        warranty_end_date: '',
        warranty_start_date: '',
        billing_document: '',
        warranty_document: '',
    });

    // New state for multiple assets
    const [assetEntries, setAssetEntries] = useState([]);
    const [suppliersList, setSuppliersList] = useState([]);

    const [files, setFiles] = useState(null);

    const [selectedState, setSelectedState] = useState('');
    const [showAssetForm, setShowAssetForm] = useState(false);
    const [hasWarranty, setHasWarranty] = useState('no'); // 'yes' or 'no'
    const { states, divisions, stationNames, stationCodes, filters } = useSelector((state) => state.assets);

    const [openViewDialog, setOpenViewDialog] = useState(false);
    const { assets } = useSelector(state => state.assets);
    const { user } = useSelector(state => state.auth);
    const [startDate, setStartDate] = useState(null);
    const [endDate, setEndDate] = useState(null);
    const [daysDifference, setDaysDifference] = useState(0);

    const [selectedDivision, setSelectedDivision] = useState('');
    const [selectedStationName, setSelectedStationName] = useState('');
    const [selectedStationCode, setSelectedStationCode] = useState('');
    const [selectedAssetsType, setSelectedAssetsType] = useState('');

    const [isExtending, setIsExtending] = useState(false);
    const [oldEndDate, setOldEndDate] = useState(null);
    const [extensionInfo, setExtensionInfo] = useState(null);
    const [warrantyChange, setWarrantyChange] = useState(null);
    const [originalEndDate, setOriginalEndDate] = useState(null);

    const [assetUsers, setAssetUsers] = useState([]);
    const [allDepartments, setAllDepartments] = useState([]);
    const [allCategories, setAllCategories] = useState([]);
    const [assignedByUsers, setAssignedByUsers] = useState([]);

    // Dropdown states
    const [openDropdown, setOpenDropdown] = useState(null); // 'state', 'division', 'station', 'assigned_to', 'assigned_by', 'department', 'asset_type_X', 'category_X', 'status_X', 'plan_type_X'
    const [searchTerms, setSearchTerms] = useState({ state: '', division: '', station: '', assigned_to: '', assigned_by: '', department: '', asset_type: '', category: '', status: '', plan_type: '' });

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

    useEffect(() => {
        api.get('/suppliers/supplier_id')
            .then(res => {
                const list = res.data || [];
                setSuppliersList(list.map(s => s.name).filter(Boolean));
            })
            .catch(() => { });
    }, []);

    const navigate = useNavigate();
    const dropdownPanelStyle = "absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-[4px] shadow-2xl z-[100] overflow-hidden";
    const dropdownTriggerStyle = "w-full flex items-center justify-between px-4 py-2 border border-black/40 rounded-[4px] bg-white text-gray-900 hover:border-gray-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all duration-100 h-[42px] shadow-sm";
    const dropdownItemStyle = "w-full text-left px-4 py-2.5 text-sm font-semibold transition-all duration-75 hover:bg-blue-600 hover:text-white text-gray-700 flex items-center gap-2";
    const dropdownSearchInputStyle = "w-full px-4 py-2.5 text-sm border-b border-gray-100 focus:outline-none focus:bg-gray-50 placeholder:text-gray-400 font-medium";

    const fileInputStyle = {
        '& .MuiOutlinedInput-root': {
            backgroundColor: '#F5F9FF',
            borderRadius: '4px',
            padding: '4px 10px',
            '&:hover .MuiOutlinedInput-notchedOutline': {
                borderColor: '#5D87FF',
            },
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
            '&:hover': {
                backgroundColor: '#4570EA',
            }
        },
    };

    const filteredAssetUsers = React.useMemo(() => {
        if (!user) return assetUsers;
        if (user.role === 'STAFF') {
            return assetUsers.filter(u => u.id === user.id);
        }
        // CEO, ADMIN, MANAGER all see the full Technical Operation user list
        return assetUsers;
    }, [assetUsers, user]);

    useEffect(() => {
        if (user && user.role === 'STAFF' && allDepartments.length > 0) {
            setFormData(prev => ({
                ...prev,
                assigned_to: user.id,
                department: allDepartments.find(d => d.name === user.department)?.id || ''
            }));
        }
    }, [user, allDepartments]);


    // 🔥 Function to calculate extension
    const calculateExtension = (oldDateStr, newDateStr) => {
        const oldDate = new Date(oldDateStr);
        const newDate = new Date(newDateStr);

        const diffTime = newDate - oldDate;
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays <= 0) {
            setExtensionInfo(null);
            return;
        }

        // Accurate month difference
        const months =
            (newDate.getFullYear() - oldDate.getFullYear()) * 12 +
            (newDate.getMonth() - oldDate.getMonth());

        const remainingDays = diffDays - (months * 30);

        setExtensionInfo({
            days: diffDays,
            months,
            remainingDays
        });
    };

    const handleUserChange = (e) => {
        const userId = Number(e.target.value);

        const selectedUser = assetUsers.find(
            user => user.id === userId
        );

        if (selectedUser) {

            const matchedDept = allDepartments.find(
                dept => dept.name === selectedUser.department
            );

            setFormData(prev => ({
                ...prev,
                assigned_to: userId,
                department: matchedDept ? matchedDept.id : '',
                location: selectedUser.location || ''
            }));
        }
    };

    // Enable all Community features
    ModuleRegistry.registerModules([AllCommunityModule]);

    const [selectedAsset, setSelectedAsset] = useState(null);
    const [baseAssetCodeSequence, setBaseAssetCodeSequence] = useState(null);

    const fetchNextAssetCode = async () => {
        try {
            // Station assets should share the same sequence logic as HO assets
            const res = await api.get('/assets/next-asset-code');
            const code = res.data.nextCode;
            if (code && code.startsWith('NMC_AST_ST_')) {
                const seq = parseInt(code.match(/(\d+)$/)[1], 10);
                if (!isNaN(seq)) {
                    setBaseAssetCodeSequence(seq);
                    // Initialize first entry after sequence is ready
                    setAssetEntries([{
                        assets_type: '',
                        assets_code: `NMC_AST_ST_${String(seq).padStart(3, '0')}`,
                        category: '',
                        brand: '',
                        model: '',
                        status: '',
                        remarks:'',
                        mobile_number: '',
                        sim_name: '',
                        plan_type: '',
                        plan_amount: '',
                        validity_days: '',
                        purchase_date: '',
                        purchase_cost: '',
                        vendor_supplier: '',
                        warranty_details: '',
                        warranty_start_date: '',
                        warranty_end_date: '',
                    }]);
                }
            }
        } catch (error) {
            console.error('Failed to fetch next asset code:', error);
            setBaseAssetCodeSequence(1);
            setAssetEntries([{
                assets_type: '',
                assets_code: 'NMC_AST_ST_001',
                category: '',
                brand: '',
                model: '',
                remarks:'',
                status: '',
                mobile_number: '',
                sim_name: '',
                plan_type: '',
                plan_amount: '',
                validity_days: '',
                purchase_date: '',
                purchase_cost: '',
                vendor_supplier: '',
                warranty_details: '',
                warranty_start_date: '',
                warranty_end_date: '',
            }]);
        }
    };

    useEffect(() => {
        fetchNextAssetCode();
    }, []);

    useEffect(() => {
        dispatch(fetchlocationStates());
    }, [dispatch]);

    // ... (rest of useEffects)

    const generateAssetCode = (currentEntries = assetEntries) => {
        const base = baseAssetCodeSequence || 1;
        let maxLocal = base - 1;

        currentEntries.forEach(entry => {
            if (entry.assets_code && entry.assets_code.startsWith('NMC_AST_ST_')) {
                const match = entry.assets_code.match(/(\d+)$/);
                if (match) {
                    const num = parseInt(match[1], 10);
                    if (!isNaN(num) && num > maxLocal) maxLocal = num;
                }
            }
        });

        const nextNum = maxLocal + 1;
        return `NMC_AST_ST_${String(nextNum).padStart(3, '0')}`;
    };

    const handleOpenAddDialog = () => {
        setFormData({
            // Master Fields
            assigned_by: '',
            assigned_to: '',
            department: '',
            state: '',
            division: '',
            station_name: '',
            station_code: '',

            // Reset others
            assets_type: '',
            category: '',
            assets_code: '',
            mobile_number: '',
            sim_name: '',
            plan_type: '',
            plan_amount: '',
            validity_days: '',
            model: '',
            brand: '',
            remarks:'',
            status: '',
            purchase_date: '',
            purchase_cost: '',
            purchased_by: '',
            vendor_supplier: '',
            warranty_details: '',
            warranty_end_date: '',
            warranty_start_date: '',
        });

        if (baseAssetCodeSequence !== null) {
            const newAssetCode = generateAssetCode([]);
            setAssetEntries([{
                assets_type: '',
                assets_code: newAssetCode,
                category: '',
                brand: '',
                model: '',
                status: '',
                remarks:'',
                mobile_number: '',
                sim_name: '',
                plan_type: '',
                plan_amount: '',
                validity_days: '',
                purchase_date: '',
                purchase_cost: '',
                vendor_supplier: '',
                warranty_details: '',
                warranty_start_date: '',
                warranty_end_date: '',
            }]);
        }
    };

    const assetsList = useSelector(
        (state) => state.assets.assetsList
    ) || [];

    const uniqueAssetTypes = [
        ...new Set(assetsList.map(item => item.assets_type))
    ];



    const validateMasterFields = () => {
        if (!selectedState) return "State is required";
        if (!selectedDivision) return "Division is required";
        if (!selectedStationName) return "Station Name is required";
        if (!selectedStationCode) return "Station Code is required";
        if (!formData.assigned_to) return "Assigned To is required";
        if (!formData.department) return "Department is required";
        if (!formData.location) return "Location is required";
        if (!formData.assigned_by) return "Assigned By is required";
        return null;
    };

    const validateAssetEntries = () => {
        for (let i = 0; i < assetEntries.length; i++) {
            const entry = assetEntries[i];
            const prefix = `Asset #${i + 1}: `;

            if (!entry.assets_type) return `${prefix}Asset Type is required`;
            if (!entry.category) return `${prefix}Category is required`;
            if (!entry.assets_code) return `${prefix}Asset Code is required`;

            const categoryName = allCategories.find(c => String(c.id) === String(entry.category))?.name || '';
            const isSim = categoryName.toLowerCase().includes('sim');
            const isRouter = categoryName.toLowerCase().includes('router');

            if (isSim) {
                if (!entry.mobile_number) return `${prefix}Mobile Number is required for SIM`;
                if (!entry.sim_name) return `${prefix}SIM Name is required for SIM`;
                if (!entry.status) return `${prefix}Status is required`;
            } else if (!isRouter) {
                // Physical assets (excluding SIM and Router as per user request)
                if (!entry.model) return `${prefix}Model is required`;
                if (!entry.brand) return `${prefix}Brand is required`;
                if (!entry.status) return `${prefix}Status is required`;
                if (!entry.purchase_date) return `${prefix}Purchase Date is required`;
                if (!entry.purchase_cost) return `${prefix}Purchase Cost is required`;
                if (!entry.purchased_by) return `${prefix}Who Purchased is required`;
                if (!entry.vendor_supplier) return `${prefix}Vendor/Supplier is required`;
            }

            if (entry.warranty_details === 'Yes') {
                if (!entry.warranty_start_date) return `${prefix}Warranty Start Date is required`;
                if (!entry.warranty_end_date) return `${prefix}Warranty End Date is required`;
                if (!formData.warranty_document) return `${prefix}Warranty Document is required when Warranty is 'Yes'`;
            }
        }
        return null;
    };

    // Auto-dismiss warning when all required Location + User Assignment fields are filled
    const isMasterComplete = !!(selectedState && selectedDivision && selectedStationName && selectedStationCode && formData.assigned_to && formData.department && formData.assigned_by);
    useEffect(() => {
        if (isMasterComplete) {
            setShowMasterWarning(false);
        }
    }, [isMasterComplete]);

    const handleAddAssetEntry = () => {
        const error = validateMasterFields();
        if (error) {
            setShowMasterWarning(true);
            return;
        }

        setAssetEntries([
            ...assetEntries,
            {
                id: Date.now(),
                assets_type: '',
                assets_code: generateAssetCode(),
                category: '',
                brand: '',
                model: '',
                remarks:'',
                router_name: '',
                status: '',
                mobile_number: '',
                sim_name: '',
                plan_type: '',
                plan_amount: '',
                validity_days: '',
                purchase_date: '',
                purchase_cost: '',
                purchased_by: '',
                vendor_supplier: '',
                warranty_details: 'No',
                warranty_start_date: '',
                warranty_end_date: '',
            }
        ]);
    };

    const handleRemoveAssetEntry = (id) => {
        if (assetEntries.length === 1) {
            showMessage("At least one asset is required", "error");
            return;
        }
        setAssetEntries(assetEntries.filter(entry => entry.id !== id));
    };

    const handleAssetTypeChange = (id, field, value) => {
        const selectedType = assetsList.find(
            item => item.assets_type === value
        );

        setAssetEntries(prevEntries =>
            prevEntries.map(entry => {
                if (entry.id === id) {
                    return {
                        ...entry,
                        assets_type: value,
                        category: selectedType ? (selectedType.categoryId || selectedType.category_id || '') : ''
                    };
                }
                return entry;
            })
        );
    };


    const handleAssetDetailsChange = (id, field, value) => {
        setAssetEntries(prevEntries =>
            prevEntries.map(entry => {
                if (entry.id === id) {
                    const updatedEntry = { ...entry, [field]: value };

                    // If both dates exist, calculate days
                    if (
                        updatedEntry.warranty_start_date &&
                        updatedEntry.warranty_end_date
                    ) {
                        const start = new Date(updatedEntry.warranty_start_date);
                        const end = new Date(updatedEntry.warranty_end_date);

                        const timeDiff = end.getTime() - start.getTime();
                        const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));

                        updatedEntry.daysDifference = days;
                    }

                    return updatedEntry;
                }
                return entry;
            })
        );
    };


    const handleSubmit = async (e) => {
        if (e) e.preventDefault();

        const masterError = validateMasterFields();
        if (masterError) {
            showMessage(masterError, "error");
            return;
        }

        const assetsError = validateAssetEntries();
        if (assetsError) {
            showMessage(assetsError, "error");
            return;
        }

        const masterData = {
            assigned_to: formData.assigned_to,
            assigned_by: formData.assigned_by,
            department: formData.department,
            location: formData.location,
            state: selectedState,
            division: selectedDivision,
            station_name: selectedStationName,
            station_code: selectedStationCode,
        };

        const formDataToSend = new FormData();

        formDataToSend.append("masterData", JSON.stringify(masterData));
        formDataToSend.append("assets", JSON.stringify(assetEntries));

        if (formData.assets_document)
            formDataToSend.append("assets_document", formData.assets_document);

        if (formData.billing_document)
            formDataToSend.append("billing_document", formData.billing_document);

        if (formData.warranty_document)
            formDataToSend.append("warranty_document", formData.warranty_document);

        await dispatch(createBulkAssets(formDataToSend)).unwrap();

        showMessage("Assets added successfully!", "success");
        navigate('/inventory/station_assets');
    };

    const divisionsForState = [
        ...new Set(
            divisions
                .filter(d => d.state === selectedState)
                .map(d => d.division)
        )
    ];

    const stationsForState = stationNames.filter(s => s.state === selectedState);


    // When user selects a station name
    const handleStationChange = (e) => {
        const name = e.target.value;
        setSelectedStationName(name);

        const index = stationNames.findIndex(
            s => s.state === selectedState && s.station_name === name
        );

        setSelectedStationCode(stationCodes[index]?.station_code || '');
    };

    const categories = [
        "IT Equipment",
        "Office Equipment",
        "Networking",
        "Electronics"
    ];


    useEffect(() => {
        dispatch(fetchAssets());
        dispatch(fetchlocationStates());
    }, [dispatch]);

    const fetchAssetUsers = async () => {
        try {
            const response = await api.get('/assets/stationUsers');
            setAssetUsers(response.data.users);
        } catch (error) {
            console.error('Error fetching asset users:', error);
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
            const response = await api.get('/assetsType/categories');
            setAllCategories(response.data.data);
        } catch (error) {
            console.error('Error fetching categories:', error);
        }
    };

    const fetchAssignedByUsers = async () => {
        try {
            const response = await api.get('/assets/assignedByUsers');
            setAssignedByUsers(response.data.users);
        } catch (error) {
            console.error('Error fetching assignedByUsers:', error);
        }
    };

    useEffect(() => {
        fetchAssetUsers();
        fetchDepartments();
        fetchCategories();
        fetchAssignedByUsers();
    }, []);



    const calculateDays = (start, end) => {
        if (start && end) {
            const startDateObj = new Date(start);
            const endDateObj = new Date(end);
            const timeDiff = endDateObj.getTime() - startDateObj.getTime();
            const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
            setDaysDifference(days);
        }
    }

    const handleStartDateChange = (event) => {
        const start = event.target.value;
        setFormData({ ...formData, warranty_start_date: event.target.value })
        setStartDate(start);
        calculateDays(start, endDate);
    };

    const handleEndDateChange = (event) => {
        const end = event.target.value;
        setFormData({ ...formData, warranty_end_date: event.target.value })
        setEndDate(end);
        calculateDays(startDate, end);
    }



    return (
        <>
            <Box sx={{
                height: { md: '150vh', xs: 'auto' },
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: '#f8fafc',
                overflow: 'hidden'
            }}>
                {/* FIXED TOP SECTION */}
                <Box sx={{
                    flexShrink: 0,
                    p: { xs: 1, md: 2 },
                    backgroundColor: '#fff',
                    borderBottom: '1px solid #e2e8f0',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
                    zIndex: 100
                }}>
                    {/* Branded Header */}
                    <Box sx={{
                        display: 'flex',
                        flexDirection: { xs: 'column', md: 'row' },
                        justifyContent: 'space-between',
                        alignItems: { xs: 'flex-start', md: 'center' },
                        gap: 3,
                        mb: 4
                    }}>
                        <Box sx={{
                            display: 'flex',
                            flexDirection: { xs: 'column', md: 'row' },
                            alignItems: { xs: 'flex-start', md: 'center' },
                            gap: 2.5,
                            width: '100%'
                        }}>
                            <Box
                                component="img"
                                src="/assets/stationwise_assets.svg"
                                sx={{
                                    width: { xs: 80, md: 104 },
                                    height: { xs: 80, md: 104 },
                                    backgroundColor: 'transparent',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    alignSelf: { xs: 'center', md: 'flex-start' }
                                }}
                            />
                            <Box sx={{ textAlign: { xs: 'center', md: 'left' }, width: '100%' }}>
                                <Typography variant="h4" sx={{
                                    fontWeight: 700,
                                    color: '#2A3547',
                                    lineHeight: 1.2,
                                    fontSize: { xs: '1.75rem', md: '2.125rem' }
                                }}>
                                    Add New Station Assets
                                </Typography>
                                <Typography variant="body1" sx={{
                                    color: '#5A6A85',
                                    fontWeight: 400,
                                    mt: 0.5,
                                    fontSize: { xs: '0.875rem', md: '1rem' }
                                }}>
                                    Add individually or bulk upload assets for efficient inventory tracking
                                </Typography>
                            </Box>
                        </Box>
                        <Box sx={{ width: { xs: '100%', md: 'auto' } }}>
                            <Button
                                variant="contained"
                                onClick={() => navigate('/inventory/station_assets')}
                                startIcon={<ArrowBackIcon />}
                                fullWidth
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
                                    '&:hover': { backgroundColor: '#006bbd', transform: 'translateY(-2px)' }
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
                            mt: 2,
                            p: 4,
                            backgroundColor: 'transparent',
                            borderRadius: '24px',
                            border: '1px solid rgba(255, 255, 255, 0.4)',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
                            overflow: 'visible', // Prevent clipping of non-portal dropdowns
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
                        {/* Master Details Section */}
                        <Box sx={{
                            mb: 6,
                            position: 'sticky',
                            top: 0,
                            zIndex: 100,
                            backgroundColor: '#fff',
                            p: { xs: 2, md: 3 },
                            mx: { xs: -2, md: -4 },
                            mt: { xs: -2, md: -4 },
                            borderRadius: '24px 24px 0 0',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
                            borderBottom: '1px solid rgba(0,0,0,0.1)',
                            overflow: 'visible'
                        }}>
                            <Typography
                                variant="h6"
                                sx={{
                                    mb: 3,
                                    fontWeight: 700,
                                    color: '#2A3547',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1.5
                                }}
                            >
                                <Box sx={{ width: 4, height: 24, bgcolor: '#5D87FF', borderRadius: 1 }} />
                                Location & User Assignment
                            </Typography>

                            <Box sx={{ mb: 4 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2.5 }}>
                                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                        Location Details
                                    </Typography>
                                </Box>
                                <Grid container spacing={3}>
                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>State *</Typography>
                                        <div className="relative w-full custom-dropdown">
                                            <button
                                                type="button"
                                                onClick={() => setOpenDropdown(openDropdown === 'state' ? null : 'state')}
                                                className={dropdownTriggerStyle}
                                            >
                                                <span className={selectedState ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                                    {selectedState || 'Select State'}
                                                </span>
                                                <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'state' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                </svg>
                                            </button>
                                            {openDropdown === 'state' && (
                                                <div className={dropdownPanelStyle}>
                                                    <div className="p-2 border-b border-gray-100">
                                                        <input
                                                            autoFocus
                                                            type="text"
                                                            placeholder="Search state..."
                                                            value={searchTerms.state}
                                                            onChange={(e) => setSearchTerms({ ...searchTerms, state: e.target.value })}
                                                            className={dropdownSearchInputStyle}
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
                                                                    } else {
                                                                        setFormData({ ...formData, state: state });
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
                                    </Grid>
                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Division *</Typography>
                                        <div className="relative w-full custom-dropdown">
                                            <input
                                                type="text"
                                                disabled={!selectedState}
                                                placeholder="Type or select division..."
                                                value={selectedDivision}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setSelectedDivision(val);
                                                    setFormData({ ...formData, division: val });
                                                    setOpenDropdown(val ? 'division' : null);
                                                    setSearchTerms({ ...searchTerms, division: val });
                                                }}
                                                onFocus={() => setOpenDropdown('division')}
                                                className={`${dropdownTriggerStyle} ${!selectedState ? 'bg-gray-50 opacity-60 cursor-not-allowed' : ''}`}
                                                style={{ cursor: 'text' }}
                                            />
                                            {openDropdown === 'division' && divisionsForState.filter(d => d.toLowerCase().includes((searchTerms.division || '').toLowerCase())).length > 0 && (
                                                <div className={dropdownPanelStyle}>
                                                    <div className="max-h-60 overflow-y-auto">
                                                        {divisionsForState.filter(d => d.toLowerCase().includes((searchTerms.division || '').toLowerCase())).map((div) => (
                                                            <button
                                                                key={div}
                                                                type="button"
                                                                className={dropdownItemStyle}
                                                                onClick={() => {
                                                                    setSelectedDivision(div);
                                                                    setFormData({ ...formData, division: div });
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
                                    </Grid>
                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Station Name *</Typography>
                                        <div className="relative w-full custom-dropdown">
                                            <input
                                                type="text"
                                                disabled={!selectedState}
                                                placeholder="Type or select station..."
                                                value={selectedStationName}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setSelectedStationName(val);
                                                    setFormData({ ...formData, station_name: val });
                                                    setOpenDropdown(val ? 'station' : null);
                                                    setSearchTerms({ ...searchTerms, station: val });
                                                    setSelectedStationCode('');
                                                }}
                                                onFocus={() => setOpenDropdown('station')}
                                                className={`${dropdownTriggerStyle} ${!selectedState ? 'bg-gray-50 opacity-60 cursor-not-allowed' : ''}`}
                                                style={{ cursor: 'text' }}
                                            />
                                            {openDropdown === 'station' && stationsForState.filter(s => s.station_name.toLowerCase().includes((searchTerms.station || '').toLowerCase())).length > 0 && (
                                                <div className={dropdownPanelStyle}>
                                                    <div className="max-h-60 overflow-y-auto">
                                                        {stationsForState.filter(s => s.station_name.toLowerCase().includes((searchTerms.station || '').toLowerCase())).map((s) => (
                                                            <button
                                                                key={s.station_name}
                                                                type="button"
                                                                className={dropdownItemStyle}
                                                                onClick={() => {
                                                                    handleStationChange({ target: { value: s.station_name } });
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
                                    </Grid>
                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Station Code</Typography>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            placeholder="Enter station code"
                                            value={selectedStationCode || ''}
                                            onChange={(e) => {
                                                setSelectedStationCode(e.target.value);
                                                setFormData({ ...formData, station_code: e.target.value });
                                            }}
                                            InputProps={{ readOnly: true }}
                                        />
                                    </Grid>
                                </Grid>
                            </Box>

                            <Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2.5 }}>
                                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                        User Details
                                    </Typography>
                                </Box>
                                <Grid container spacing={3}>
                                    {user?.role === 'STAFF' ? (
                                        <Grid item xs={12} sm={3}>
                                            <TextField
                                                fullWidth
                                                size="small"
                                                label="Assigned To"
                                                value={`${user.firstName} ${user.lastName || ''}`.trim()}
                                                InputProps={{ readOnly: true }}
                                            />
                                        </Grid>
                                    ) : (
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
                                                                        setFormData({ ...formData, assigned_to: u.id });
                                                                        handleUserChange({ target: { value: u.id } });
                                                                        setOpenDropdown(null);
                                                                        setSearchTerms({ ...searchTerms, assigned_to: '' });
                                                                    }}
                                                                >
                                                                    {u.firstName} ({u.lastName})
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </Grid>
                                    )}

                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Department *</Typography>
                                        <div className="relative w-full custom-dropdown">
                                            <button
                                                type="button"
                                                disabled={user?.role === 'STAFF'}
                                                onClick={() => setOpenDropdown(openDropdown === 'department' ? null : 'department')}
                                                className={`${dropdownTriggerStyle} ${user?.role === 'STAFF' ? 'bg-gray-50 opacity-60 cursor-not-allowed' : ''}`}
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
                                            fullWidth
                                            size="small"
                                            value={formData.location || ''}
                                            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Assigned By</Typography>
                                        <div className="relative w-full custom-dropdown">
                                            <button
                                                type="button"
                                                onClick={() => setOpenDropdown(openDropdown === 'assigned_by' ? null : 'assigned_by')}
                                                className={dropdownTriggerStyle}
                                            >
                                                <span className={formData.assigned_by ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                                    {formData.assigned_by || 'Select Person'}
                                                </span>
                                                <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'assigned_by' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                </svg>
                                            </button>
                                            {openDropdown === 'assigned_by' && (
                                                <div className={dropdownPanelStyle}>
                                                    <div className="p-2 border-b border-gray-100">
                                                        <input
                                                            autoFocus
                                                            type="text"
                                                            placeholder="Search name..."
                                                            value={searchTerms.assigned_by}
                                                            onChange={(e) => setSearchTerms({ ...searchTerms, assigned_by: e.target.value })}
                                                            className={dropdownSearchInputStyle}
                                                        />
                                                    </div>
                                                    <div className="max-h-60 overflow-y-auto">
                                                        {assignedByUsers
                                                            .filter(u => `${u.firstName} ${u.lastName}`.toLowerCase().includes(searchTerms.assigned_by.toLowerCase()))
                                                            .map((u) => (
                                                                <button
                                                                    key={u.id}
                                                                    type="button"
                                                                    className={dropdownItemStyle}
                                                                    onClick={() => {
                                                                        setFormData({ ...formData, assigned_by: `${u.firstName} ${u.lastName}` });
                                                                        setOpenDropdown(null);
                                                                        setSearchTerms({ ...searchTerms, assigned_by: '' });
                                                                    }}
                                                                >
                                                                    <span>{u.firstName} {u.lastName}</span>
                                                                    <span className="ml-auto text-xs text-gray-400 font-normal">{u.role}</span>
                                                                </button>
                                                            ))
                                                        }
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </Grid>
                                </Grid>
                            </Box>
                        </Box>

                        {/* Inline Warning Banner */}
                        {showMasterWarning && (
                            <Box sx={{
                                mt: 2,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.5,
                                px: 2.5,
                                py: 1.5,
                                borderRadius: '10px',
                                backgroundColor: '#FFF8E1',
                                border: '1.5px solid #FFB300',
                                boxShadow: '0 2px 8px rgba(255, 179, 0, 0.15)'
                            }}>
                                <Box sx={{
                                    width: 28,
                                    height: 28,
                                    borderRadius: '50%',
                                    backgroundColor: '#FFB300',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    <Typography sx={{ color: '#fff', fontWeight: 800, fontSize: '0.85rem', lineHeight: 1 }}>!</Typography>
                                </Box>
                                <Typography sx={{ color: '#7A4F00', fontWeight: 600, fontSize: '0.875rem', flex: 1 }}>
                                    Please fill the above details to add your assets (Location &amp; User Assignment details are required).
                                </Typography>
                                <IconButton size="small" onClick={() => setShowMasterWarning(false)} sx={{ color: '#FFB300', p: 0.5 }}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                        )}
                    </Box>

                </Box>

                {/* Asset Items List (Scrollable) */}
                <Box sx={{
                    flex: 1,
                    overflowY: 'auto',
                    p: { xs: 2, md: 4 },
                    pt: 2,
                    backgroundColor: '#fdfdff',
                    '&::-webkit-scrollbar': { width: '8px' },
                    '&::-webkit-scrollbar-thumb': { backgroundColor: '#cbd5e1', borderRadius: '10px' },
                    '&::-webkit-scrollbar-thumb:hover': { backgroundColor: '#94a3b8' }
                }}>
                    <Typography variant="h6" sx={{ mb: 3, fontWeight: 700, color: '#2A3547', display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box sx={{ width: 4, height: 24, bgcolor: '#5D87FF', borderRadius: 1 }} />
                        Asset Items (Bulk Entry)
                    </Typography>

                    {assetEntries.map((entry, index) => (
                        <Paper
                            key={entry.id}
                            elevation={0}
                            sx={{
                                p: { xs: '0px', sm: '24px' },
                                mb: 3,
                                position: 'relative',
                                borderRadius: '16px',
                                border: { xs: '0px', sm: '1px solid #EAEFF4' },
                                backgroundColor: { xs: 'none', sm: '#F9FBFF' }
                            }}
                        >
                            <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleRemoveAssetEntry(entry.id)}
                                sx={{ position: 'absolute', top: 5, right: 5 }}
                            >
                                <CloseIcon />
                            </IconButton>

                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#2A3547', mb: 1 }}>
                                Asset #{index + 1}
                            </Typography>

                            <Grid container spacing={3}>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Asset Type *</Typography>
                                    <div className="relative w-full custom-dropdown">
                                        <button
                                            type="button"
                                            onClick={() => setOpenDropdown(openDropdown === `asset_type_${entry.id}` ? null : `asset_type_${entry.id}`)}
                                            className={dropdownTriggerStyle}
                                        >
                                            <span className={entry.assets_type ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                                {entry.assets_type || 'Select Type'}
                                            </span>
                                            <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === `asset_type_${entry.id}` ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                        {openDropdown === `asset_type_${entry.id}` && (
                                            <div className={dropdownPanelStyle}>
                                                <div className="p-2 border-b border-gray-100">
                                                    <input
                                                        autoFocus
                                                        type="text"
                                                        placeholder="Search type..."
                                                        value={searchTerms.asset_type}
                                                        onChange={(e) => setSearchTerms({ ...searchTerms, asset_type: e.target.value })}
                                                        className={dropdownSearchInputStyle}
                                                    />
                                                </div>
                                                <div className="max-h-60 overflow-y-auto">
                                                    {uniqueAssetTypes.filter(t => t.toLowerCase().includes(searchTerms.asset_type.toLowerCase())).map((type) => (
                                                        <button
                                                            key={type}
                                                            type="button"
                                                            className={dropdownItemStyle}
                                                            onClick={() => {
                                                                handleAssetTypeChange(entry.id, 'assets_type', type);
                                                                setOpenDropdown(null);
                                                                setSearchTerms({ ...searchTerms, asset_type: '' });
                                                            }}
                                                        >
                                                            {type}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="p-2 border-t border-gray-100">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setOpenDropdown(null);
                                                            setSearchTerms({ ...searchTerms, asset_type: '' });
                                                            navigate('/inventory/assets_type');
                                                        }}
                                                        className="w-full flex items-center justify-center gap-1.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 rounded-md py-2 transition-colors"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                                        </svg>
                                                        Add Asset Type
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </Grid>

                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Category *</Typography>
                                    <div className="relative w-full custom-dropdown">
                                        <button
                                            type="button"
                                            onClick={() => setOpenDropdown(openDropdown === `category_${entry.id}` ? null : `category_${entry.id}`)}
                                            className={dropdownTriggerStyle}
                                        >
                                            <span className={entry.category ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                                {allCategories.find(c => String(c.id) === String(entry.category))?.name || 'Select Category'}
                                            </span>
                                            <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === `category_${entry.id}` ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                        {openDropdown === `category_${entry.id}` && (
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
                                                                handleAssetDetailsChange(entry.id, 'category', cat.id);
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
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Asset Code *</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        value={entry.assets_code}
                                        onChange={(e) => handleAssetDetailsChange(entry.id, 'assets_code', e.target.value)}
                                        InputProps={{
                                            readOnly: true,
                                        }}
                                        sx={{
                                            '& .MuiInputBase-root': {
                                                backgroundColor: '#f5f5f5',
                                                cursor: 'not-allowed',
                                            }
                                        }}
                                    />
                                </Grid>

                                {(() => {
                                    const categoryName = allCategories.find(c => c.id === entry.category)?.name;
                                    const isSim = categoryName === 'SIM Cards' || categoryName === 'SIM Card';
                                    const isRouter = categoryName === 'WIFI Router' || categoryName === 'Wifi Router';

                                    return (
                                        <>
                                            {isSim && (
                                                <>
                                                    <Grid item xs={12} sm={3}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Mobile Number</Typography>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            value={entry.mobile_number}
                                                            onChange={(e) => handleAssetDetailsChange(entry.id, 'mobile_number', e.target.value)}
                                                            inputProps={{ maxLength: 10 }}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={3}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>SIM Name</Typography>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            value={entry.sim_name}
                                                            onChange={(e) => handleAssetDetailsChange(entry.id, 'sim_name', e.target.value)}
                                                        />
                                                    </Grid>
                                                </>
                                            )}

                                            {isRouter && (
                                                <Grid item xs={12} sm={3}>
                                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Router Name</Typography>
                                                    <TextField
                                                        fullWidth
                                                        size="small"
                                                        value={entry.router_name || ''}
                                                        onChange={(e) => handleAssetDetailsChange(entry.id, 'router_name', e.target.value)}
                                                    />
                                                </Grid>
                                            )}

                                            {!isSim && !isRouter && (
                                                <>
                                                    <Grid item xs={12} sm={3}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Model</Typography>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            value={entry.model}
                                                            onChange={(e) => handleAssetDetailsChange(entry.id, 'model', e.target.value)}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={3}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Brand</Typography>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            value={entry.brand}
                                                            onChange={(e) => handleAssetDetailsChange(entry.id, 'brand', e.target.value)}
                                                        />
                                                    </Grid>
                                                </>
                                            )}
                                        </>
                                    );
                                })()}

                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Status</Typography>
                                    <div className="relative w-full custom-dropdown">
                                        <button
                                            type="button"
                                            onClick={() => setOpenDropdown(openDropdown === `status_${entry.id}` ? null : `status_${entry.id}`)}
                                            className={dropdownTriggerStyle}
                                        >
                                            <span className={entry.status ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                                {entry.status || 'Select Status'}
                                            </span>
                                            <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === `status_${entry.id}` ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                        {openDropdown === `status_${entry.id}` && (
                                            <div className={dropdownPanelStyle}>
                                                <div className="max-h-60 overflow-y-auto">
                                                    {['Available', 'Assigned', 'In Repair', 'Damaged', 'Retired'].map((stat) => (
                                                        <button
                                                            key={stat}
                                                            type="button"
                                                            className={dropdownItemStyle}
                                                            onClick={() => {
                                                                handleAssetDetailsChange(entry.id, 'status', stat);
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
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Asset Img/Doc</Typography>
                                    <TextField
                                        fullWidth
                                        type="file"
                                        size="small"
                                        InputLabelProps={{ shrink: true }}
                                        sx={fileInputStyle}
                                        onChange={(e) =>
                                            setFormData(prev => ({
                                                ...prev,
                                                assets_document: e.target.files[0]
                                            }))
                                        }
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>
                                        Remarks
                                    </Typography>
                                    <TextField
                                        fullWidth
                                        multiline
                                        minRows={1}
                                        size="small"
                                        value={entry.remarks}
                                        onChange={(e) => handleAssetDetailsChange(entry.id, 'remarks', e.target.value)}
                                        sx={{
                                            '& .MuiInputBase-root': {
                                                alignItems: 'flex-start', // keeps padding aligned nicely when resized
                                            },
                                            '& .MuiInputBase-input': {
                                                resize: 'vertical',   // allows drag-to-resize (use 'both' if you also want horizontal)
                                                overflow: 'auto',
                                            },
                                        }}
                                    />
                                </Grid>

                            </Grid>

                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#2A3547', mt: 3, mb: 1 }}>
                                Purchase & Warranty Details
                            </Typography>

                            <Grid container spacing={3}>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Purchase Date *</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="date"
                                        InputLabelProps={{ shrink: true }}
                                        value={entry.purchase_date}
                                        onChange={(e) => handleAssetDetailsChange(entry.id, 'purchase_date', e.target.value)}
                                        required
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Purchase Cost *</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        value={entry.purchase_cost}
                                        onChange={(e) => handleAssetDetailsChange(entry.id, 'purchase_cost', e.target.value)}
                                        required
                                    />
                                </Grid>

                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Who Purchased</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        value={entry.purchased_by}
                                        onChange={(e) => handleAssetDetailsChange(entry.id, 'purchased_by', e.target.value)}
                                    />
                                </Grid>

                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Vendor / Supplier *</Typography>
                                    <Box sx={{ position: 'relative' }}>
                                        <Autocomplete
                                            freeSolo
                                            disablePortal
                                            openOnFocus
                                            options={suppliersList}
                                            inputValue={entry.vendor_supplier || ''}
                                            onInputChange={(_, newVal) => handleAssetDetailsChange(entry.id, 'vendor_supplier', newVal || '')}
                                            onChange={(_, newValue) => {
                                                const resolvedValue = typeof newValue === 'string' ? newValue : (newValue || '');
                                                handleAssetDetailsChange(entry.id, 'vendor_supplier', resolvedValue);
                                            }}
                                            ListboxProps={{
                                                style: {
                                                    maxHeight: 220,
                                                    fontSize: '0.9rem',
                                                    color: '#1A335E',
                                                    fontWeight: 600,
                                                },
                                            }}
                                            sx={{
                                                '& .MuiAutocomplete-popper': {
                                                    zIndex: 1600,
                                                },
                                                '& .MuiAutocomplete-paper': {
                                                    mt: '4px',
                                                    border: '1px solid #E2E8F0',
                                                    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
                                                },
                                                '& .MuiAutocomplete-option': {
                                                    color: '#1A335E',
                                                    fontWeight: 600,
                                                },
                                            }}
                                            renderInput={(params) => (
                                                <TextField
                                                    {...params}
                                                    fullWidth
                                                    required
                                                    size="small"
                                                    placeholder="Select or type supplier"
                                                    InputProps={{
                                                        ...params.InputProps,
                                                        sx: {
                                                            color: '#1A335E',
                                                            fontWeight: 600,
                                                            backgroundColor: '#fff',
                                                        },
                                                    }}
                                                />
                                            )}
                                        />
                                    </Box>
                                </Grid>                          <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Billing Document</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="file"
                                        InputLabelProps={{ shrink: true }}
                                        sx={fileInputStyle}
                                        onChange={(e) =>
                                            setFormData(prev => ({
                                                ...prev,
                                                billing_document: e.target.files[0]
                                            }))
                                        }
                                    />
                                </Grid>



                                <Grid item xs={12} sm={3}>
                                    <FormControl component="fieldset">
                                        <FormLabel component="legend" sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#5A6A85', mb: 1 }}>
                                            Has Warranty?
                                        </FormLabel>
                                        <RadioGroup
                                            row
                                            name="warranty_details"
                                            value={entry.warranty_details}
                                            onChange={(e) => handleAssetDetailsChange(entry.id, 'warranty_details', e.target.value)}
                                        >
                                            <FormControlLabel value="Yes" control={<Radio size="small" />} label="Yes" />
                                            <FormControlLabel value="No" control={<Radio size="small" />} label="No" />
                                        </RadioGroup>
                                    </FormControl>
                                </Grid>

                                {entry.warranty_details === "Yes" && (
                                    <>
                                        <Grid item xs={12} sm={3}>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Warranty Document</Typography>
                                            <TextField
                                                fullWidth
                                                size="small"
                                                type="file"
                                                InputLabelProps={{ shrink: true }}
                                                sx={fileInputStyle}
                                                onChange={(e) =>
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        warranty_document: e.target.files[0]
                                                    }))
                                                }
                                            />
                                        </Grid>
                                        <Grid item xs={12} sm={3}>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Warranty Start</Typography>
                                            <TextField
                                                fullWidth
                                                size="small"
                                                type="date"
                                                InputLabelProps={{ shrink: true }}
                                                value={entry.warranty_start_date}
                                                onChange={(e) => handleAssetDetailsChange(entry.id, 'warranty_start_date', e.target.value)}
                                            />
                                        </Grid>
                                        <Grid item xs={12} sm={3}>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Warranty End</Typography>
                                            <TextField
                                                fullWidth
                                                size="small"
                                                type="date"
                                                InputLabelProps={{ shrink: true }}
                                                value={entry.warranty_end_date}
                                                onChange={(e) => handleAssetDetailsChange(entry.id, 'warranty_end_date', e.target.value)}
                                            />
                                            {entry.daysDifference !== undefined && !isNaN(entry.daysDifference) && (
                                                <Typography variant="caption" sx={{ color: '#5D87FF', fontWeight: 600, mt: 0.5, display: 'block' }}>
                                                    Duration: {entry.daysDifference} Days
                                                </Typography>
                                            )}
                                        </Grid>
                                    </>
                                )}
                            </Grid>
                        </Paper>
                    ))}

                    <Box sx={{ display: 'flex', justifyContent: 'center', mb: 4 }}>
                        <Button
                            startIcon={<AddIcon />}
                            variant="contained"
                            onClick={handleAddAssetEntry}
                            sx={{
                                py: 0.8,
                                px: 3,
                                borderRadius: '8px',
                                backgroundColor: '#ECF2FF',
                                color: '#5D87FF',
                                fontWeight: 700,
                                fontSize: '0.875rem',
                                border: '2px dashed #5D87FF',
                                boxShadow: 'none',
                                textTransform: 'none',
                                '&:hover': {
                                    backgroundColor: '#DDE7FF',
                                    border: '2px dashed #5D87FF',
                                    boxShadow: 'none'
                                }
                            }}
                        >
                            Add Another Asset Item
                        </Button>
                    </Box>

                </Box>
            </Box>

            {/* FIXED FOOTER SECTION */}
            <Box sx={{
                flexShrink: 0,
                p: { xs: 1.5, md: 2 },
                backgroundColor: '#fff',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 2,
                zIndex: 100
            }}>
                <Button
                    onClick={() => navigate('/inventory/station_assets')}
                    variant="outlined"
                    sx={{
                        borderRadius: '12px',
                        px: 4,
                        py: 1.5,
                        textTransform: 'none',
                        fontWeight: 700,
                        color: '#5A6A85',
                        borderColor: '#EAEFF4'
                    }}
                >
                    Cancel
                </Button>
                <Button
                    onClick={handleSubmit}
                    variant="contained"
                    sx={{
                        borderRadius: '12px',
                        px: 6,
                        py: 1.5,
                        textTransform: 'none',
                        fontWeight: 700,
                        backgroundColor: '#5D87FF',
                        boxShadow: '0 4px 10px rgba(93, 135, 255, 0.3)',
                        '&:hover': {
                            backgroundColor: '#49BEFF'
                        }
                    }}
                >
                    Save All Assets
                </Button>
            </Box>
            <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={handleCloseSnackbar} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>
    );
};

export default React.memo(AddStationAssets);
