import React, { useState, useEffect, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux';
import {
    Box,
    Paper,
    Typography,
    Button,
    TextField,
    Grid,
    Stack,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    RadioGroup,
    FormControlLabel,
    Radio,
    FormLabel,
    Snackbar,
    Alert,
} from '@mui/material';
import {
    LocationOn as LocationIcon,
    Visibility as VisibilityIcon,
    ArrowBack as ArrowBackIcon
} from '@mui/icons-material';
import {
    fetchlocationStates,
    fetchAssets,
    updateAssets,
    fetchAssetsType
} from '../store/slices/assetSlice';
import { AllCommunityModule, ModuleRegistry } from 'ag-charts-community';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';
import { useParams } from "react-router-dom";
import useMediaQuery from '@mui/material/useMediaQuery';

const UpdateStationAssets = () => {
    const dispatch = useDispatch();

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
        purchase_date: '',
        purchase_cost: '',
        purchased_by: '',
        vendor_supplier: '',
        warranty_details: '',
        warranty_end_date: '',
        warranty_start_date: '',
        billing_document: '',
        warranty_document: '',
        state: '',
        division: '',
        station_name: '',
        station_code: '',
    });

    const navigate = useNavigate();

    const [files, setFiles] = useState(null);

    const [assetsFile, setAssetsFile] = useState(null);
    const [billingFile, setBillingFile] = useState(null);
    const [warrantyFile, setWarrantyFile] = useState(null);

    const [assetEntries, setAssetEntries] = useState([]);

    const [dialogOpen, setDialogOpen] = useState(false);

    const [snackbarOpen, setSnackbarOpen] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState('');
    const [snackbarSeverity, setSnackbarSeverity] = useState('success');

    const [selectedState, setSelectedState] = useState('');
    const [showAssetForm, setShowAssetForm] = useState(false);
    const [hasWarranty, setHasWarranty] = useState('no'); // 'yes' or 'no'
    const { states, divisions, stationNames, stationCodes, filters } = useSelector((state) => state.assets);

    const [openViewDialog, setOpenViewDialog] = useState(false);
    const [openViewAllDialog, setOpenViewAllDialog] = useState(false);
    const [openEditDialog, setOpenEditDialog] = useState(false);
    const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
    const { assets } = useSelector(state => state.assets);
    const { user } = useSelector(state => state.auth);
    const [startDate, setStartDate] = useState(null);
    const [endDate, setEndDate] = useState(null);
    const [daysDifference, setDaysDifference] = useState(0);

    const [selectedDivision, setSelectedDivision] = useState('');
    const [selectedStationName, setSelectedStationName] = useState('');
    const [selectedStationCode, setSelectedStationCode] = useState('');
    const [selectedAssetsType, setSelectedAssetsType] = useState('');

    const isUltraCompact = useMediaQuery('(max-width:600px)');

    const [isExtending, setIsExtending] = useState(false);
    const [oldEndDate, setOldEndDate] = useState(null);
    const [extensionInfo, setExtensionInfo] = useState(null);
    const [warrantyChange, setWarrantyChange] = useState(null);
    const [originalEndDate, setOriginalEndDate] = useState(null);

    const [assetUsers, setAssetUsers] = useState([]);
    const [allDepartments, setAllDepartments] = useState([]);
    const [allCategories, setAllCategories] = useState([]);

    const [originalAssignedTo, setOriginalAssignedTo] = useState(null);

    // Dropdown states
    const [openDropdown, setOpenDropdown] = useState(null); // 'state', 'division', 'station', 'assigned_to', 'department', 'assets_type', 'plan_type', 'categoryId', 'status'
    const [searchTerms, setSearchTerms] = useState({ state: '', division: '', station: '', assigned_to: '', department: '', assets_type: '', plan_type: '', category: '', status: '' });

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

    const { id } = useParams();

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
        if (['CEO', 'ADMIN'].includes(user.role)) {
            return assetUsers;
        }
        if (user.role === 'MANAGER') {
            return assetUsers.filter(u => u.department === user.department);
        }
        if (user.role === 'STAFF') {
            return assetUsers.filter(u => u.id === user.id);
        }
        return assetUsers;
    }, [assetUsers, user]);

    // Force selection to self if staff
    useEffect(() => {
        if (user && user.role === 'STAFF' && allDepartments.length > 0) {
            setFormData(prev => ({
                ...prev,
                assigned_to: user.id,
                department: allDepartments.find(d => d.name === user.department)?.id || ''
            }));
        }
    }, [user, allDepartments]);

    useEffect(() => {
        fetchAssetById();
    }, [id]);

    const fetchAssetById = async () => {
        try {
            const res = await api.get(`/assets/${id}`);
            const data = res.data.data;

            setFormData({
                ...data,
                purchase_date: data.purchase_date?.split('T')[0] || '',
                warranty_start_date: data.warranty_start_date?.split('T')[0] || '',
                warranty_end_date: data.warranty_end_date?.split('T')[0] || '',
            });

            setOriginalAssignedTo(data.assigned_to || null);

            setOriginalEndDate(
                data.warranty_end_date?.split('T')[0] || null
            );

            if (data.warranty_details === "Yes") {
                setHasWarranty("yes");
            } else {
                setHasWarranty("no");
            }

        } catch (error) {
            console.error(error);
        }
    };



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


    useEffect(() => {
        dispatch(fetchlocationStates());
    }, [dispatch]);

    //fetch all assets from redux
    useEffect(() => {
        if (openViewDialog) {
            dispatch(fetchAssets());
        }
    }, [openViewDialog, dispatch]);

    useEffect(() => {
        dispatch(fetchAssetsType());
    }, [dispatch]);


    const formatDateForInput = (date) => {
        if (!date) return '';
        return new Date(date).toISOString().split('T')[0];
    };

    const formatDateForApi = (date) => {
        if (!date) return null;
        return date.includes('T') ? date.split('T')[0] : date;
    };


    const assetsList = useSelector(
        (state) => state.assets.assetsList
    ) || [];

    const uniqueAssetTypes = [
        ...new Set(assetsList.map(item => item.assets_type))
    ];

    const filteredModels = assetsList.filter(
        item => item.assets_type === selectedAssetsType
    );

    const handleAssetsTypeChange = (e) => {
        const value = e.target.value;

        setSelectedAssetsType(value);

        setFormData(prev => ({
            ...prev,
            assets_type: value,   // ✅ THIS FIXES IT
            // model: "",
            // assets_code: "",
        }));
    };

    const handleCloseDialog = useCallback(() => {
        setDialogOpen(false);
        setFormData({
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
            assigned_by: '',
            assigned_to: '',
            purchase_date: '',
            purchase_cost: '',
            purchased_by: '',
            vendor_supplier: '',
            warranty_details: '',
            warranty_end_date: '',
            warranty_start_date: '',
            state: '',
            division: '',
            station_name: '',
            station_code: '',
        });

        setSelectedState(null);
    }, []);



    const divisionsForState = [
        ...new Set(
            divisions
                .filter(d => d.state === selectedState)
                .map(d => d.division)
        )
    ];

    const uniqueDivisions = [
        ...new Set(
            divisions
                .filter(d => d.state === formData.state)
                .map(d => d.division)
        )
    ];

    const uniqueStations = [
        ...new Set(
            stationNames
                .filter(d => d.state === formData.state)
                .map(d => d.station_name)
        )
    ];

    const stationsForState = stationNames.filter(s => s.state === selectedState);

    const stationsCodeForState = stationCodes.filter(s => s.state === selectedState);

    const handleUpdate = async () => {
        // basic validation
        if (!formData.assets_code || !formData.state) {
            setSnackbarMessage("Please fill required fields");
            setSnackbarSeverity("error");
            setSnackbarOpen(true);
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

        if (assetsFile) {
            data.append('assets_document', assetsFile);
        }
        if (billingFile) {
            data.append('billing_document', billingFile);
        }
        if (warrantyFile) {
            data.append('warranty_document', warrantyFile);
        }


        dispatch(updateAssets({
            id: id,
            assetsData: data
        }))
            .unwrap()
            .then(() => {
                setSnackbarMessage("Asset updated successfully");
                setSnackbarSeverity("success");
                setSnackbarOpen(true);
                navigate('/inventory/station_assets');
                fetchAssets();
                setOpenEditDialog(false);
                setOpenViewDialog(true);
            })
            .catch((err) => {
                console.error(err);
                setSnackbarMessage("Update failed");
                setSnackbarSeverity("error");
                setSnackbarOpen(true);
            });
    };


    const isImageFile = (filePath) => {
        if (!filePath) return false;
        return /\.(png|jpg|jpeg|webp)$/i.test(filePath);
    };


    // When user selects a station name
    const handleStationChange = (e) => {
        const name = e.target.value;
        setSelectedStationName(name);

        const index = stationNames.findIndex(
            s => s.state === selectedState && s.station_name === name
        );

        setSelectedStationCode(stationCodes[index]?.station_code || '');
    };

    const handleupdateStationChange = (e) => {
        const name = e.target.value;

        const index = stationNames.findIndex(
            s => s.station_name === name
        );

        const code = stationCodes[index]?.station_code || '';

        setFormData(prev => ({
            ...prev,
            station_name: name,
            station_code: code   // now string
        }));

        console.log("Selected Station Name:", name);
        console.log("Selected Station Code:", code);
    };

    useEffect(() => {
        dispatch(fetchAssets());
        dispatch(fetchlocationStates());
        // dispatch(fetchUsers());
    }, [dispatch]);

    const fetchAssetUsers = async () => {
        try {
            const response = await api.get('/assets/Users');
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
            const response = await api.get('/assets/category');
            setAllCategories(response.data.category);
        } catch (error) {
            console.error('Error fetching departments:', error);
        }
    }

    useEffect(() => {
        fetchAssetUsers();
        fetchDepartments();
        fetchCategories();
    }, []);


    const stateWiseData = Object.values(
        (assets || [])
            .filter(asset => asset && asset.state) // 🔥 Prevent undefined
            .reduce((acc, asset) => {
                const state = asset.state;

                if (!acc[state]) {
                    acc[state] = {
                        state: state,
                        assetCount: 0
                    };
                }

                acc[state].assetCount += 1;
                return acc;
            }, {})
    );


    const modelWiseData = Object.values(
        assets.reduce((acc, asset) => {
            const model = asset.model;

            if (!model) return acc;

            if (!acc[model]) {
                acc[model] = {
                    model: model,
                    count: 0
                };
            }

            acc[model].count += 1;
            return acc;
        }, {})
    );

    useEffect(() => {
        calculateDays(formData.warranty_start_date, formData.warranty_end_date);
    }, [formData.warranty_start_date, formData.warranty_end_date]);


    const calculateDays = (start, end) => {
        if (start && end) {
            // Create Date objects from the input values (which are strings)
            const startDateObj = new Date(start);
            const endDateObj = new Date(end);

            // Calculate the time difference in milliseconds
            const timeDiff = endDateObj.getTime() - startDateObj.getTime();

            // Convert milliseconds to days (1000ms * 60s * 60m * 24h)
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

    const handleRemoveAssetEntry = (id) => {
        if (assetEntries.length === 1) {
            setSnackbarMessage("At least one asset is required");
            setSnackbarSeverity("error");
            setSnackbarOpen(true);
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
                        category: selectedType ? selectedType.category_id : ''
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


    return (
        <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
            {/* Branded Header */}
            <Box
                className="mesh-surface"
                sx={{
                    display: 'flex',
                    flexDirection: isUltraCompact ? 'column' : 'row',
                    justifyContent: 'space-between',
                    alignItems: isUltraCompact ? 'flex-start' : 'center',
                    mb: 6,
                    backgroundColor: 'transparent',
                    p: 3,
                    borderRadius: '24px',
                    border: '1px solid rgba(255, 255, 255, 0.4)',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
                    gap: isUltraCompact ? 2 : 0
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                    <Box
                        component="img"
                        src="/assets/stationwise_assets.svg"
                        sx={{
                            width: isUltraCompact ? 64 : 104,
                            height: isUltraCompact ? 64 : 104,
                            p: 0,
                            backgroundColor: 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                    />
                    <Box>
                        <Typography variant="h4" sx={{ fontWeight: 700, color: '#2A3547', lineHeight: 1.2, fontSize: isUltraCompact ? '23px' : undefined }}>
                            Edit Station Asset
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#5A6A85', fontWeight: 400, mt: 0.5, fontSize: isUltraCompact ? '13px' : undefined }}>
                            Update information and documentation for asset {formData.assets_code}
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ width: isUltraCompact ? '100%' : 'auto' }}>
                    <Button
                        variant="contained"
                        onClick={() => navigate('/inventory/station_assets')}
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
                    overflow: 'visible',
                    '& .MuiOutlinedInput-root': {
                        '& fieldset': {
                            borderWidth: '1px !important',
                            borderColor: 'rgba(0, 0, 0, 0.4) !important',
                        },
                        '&:hover fieldset': {
                            borderColor: 'rgba(0, 0, 0, 0.6) !important',
                        },
                        '&.Mui-focused fieldset': {
                            borderColor: '#5D87FF !important',
                            borderWidth: '1px !important',
                        },
                        backgroundColor: '#ffffff'
                    }
                }}
            >
                {/* Location & User Section */}
                <Box sx={{ mb: 6 }}>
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
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#2A3547', mb: 2.5 }}>
                            Location Details
                        </Typography>
                        <Grid container spacing={3}>
                            <Grid item xs={12} sm={3}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>State *</Typography>
                                <div className="relative w-full custom-dropdown">
                                    <button
                                        type="button"
                                        onClick={() => setOpenDropdown(openDropdown === 'state' ? null : 'state')}
                                        className={dropdownTriggerStyle}
                                    >
                                        <span className={formData.state ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                            {formData.state || 'Select State'}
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
                                                {states.filter(s => s.toLowerCase().includes(searchTerms.state.toLowerCase())).map((s) => (
                                                    <button
                                                        key={s}
                                                        type="button"
                                                        className={dropdownItemStyle}
                                                        onClick={() => {
                                                            setFormData({
                                                                ...formData,
                                                                state: s,
                                                                division: "",
                                                                station_name: "",
                                                                station_code: ""
                                                            });
                                                            setOpenDropdown(null);
                                                            setSearchTerms({ ...searchTerms, state: '' });
                                                        }}
                                                    >
                                                        {s}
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
                                    <button
                                        type="button"
                                        disabled={!formData.state}
                                        onClick={() => setOpenDropdown(openDropdown === 'division' ? null : 'division')}
                                        className={`${dropdownTriggerStyle} ${!formData.state ? 'bg-gray-50 opacity-60 cursor-not-allowed' : ''}`}
                                    >
                                        <span className={formData.division ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                            {formData.division || 'Select Division'}
                                        </span>
                                        <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'division' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                    {openDropdown === 'division' && (
                                        <div className={dropdownPanelStyle}>
                                            <div className="p-2 border-b border-gray-100">
                                                <input
                                                    autoFocus
                                                    type="text"
                                                    placeholder="Search division..."
                                                    value={searchTerms.division}
                                                    onChange={(e) => setSearchTerms({ ...searchTerms, division: e.target.value })}
                                                    className={dropdownSearchInputStyle}
                                                />
                                            </div>
                                            <div className="max-h-60 overflow-y-auto">
                                                {uniqueDivisions.filter(d => d.toLowerCase().includes(searchTerms.division.toLowerCase())).map((div) => (
                                                    <button
                                                        key={div}
                                                        type="button"
                                                        className={dropdownItemStyle}
                                                        onClick={() => {
                                                            setFormData({
                                                                ...formData,
                                                                division: div,
                                                                station_name: "",
                                                                station_code: ""
                                                            });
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
                                    <button
                                        type="button"
                                        disabled={!formData.division}
                                        onClick={() => setOpenDropdown(openDropdown === 'station' ? null : 'station')}
                                        className={`${dropdownTriggerStyle} ${!formData.division ? 'bg-gray-50 opacity-60 cursor-not-allowed' : ''}`}
                                    >
                                        <span className={formData.station_name ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                            {formData.station_name || 'Select Station'}
                                        </span>
                                        <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'station' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                    {openDropdown === 'station' && (
                                        <div className={dropdownPanelStyle}>
                                            <div className="p-2 border-b border-gray-100">
                                                <input
                                                    autoFocus
                                                    type="text"
                                                    placeholder="Search station..."
                                                    value={searchTerms.station}
                                                    onChange={(e) => setSearchTerms({ ...searchTerms, station: e.target.value })}
                                                    className={dropdownSearchInputStyle}
                                                />
                                            </div>
                                            <div className="max-h-60 overflow-y-auto">
                                                {uniqueStations.filter(s => s.toLowerCase().includes(searchTerms.station.toLowerCase())).map((s) => (
                                                    <button
                                                        key={s}
                                                        type="button"
                                                        className={dropdownItemStyle}
                                                        onClick={() => {
                                                            handleupdateStationChange({ target: { value: s } });
                                                            setOpenDropdown(null);
                                                            setSearchTerms({ ...searchTerms, station: '' });
                                                        }}
                                                    >
                                                        {s}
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
                                    value={formData.station_code || ''}
                                    InputProps={{ readOnly: true }}
                                />
                            </Grid>
                        </Grid>
                    </Box>

                    <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#2A3547', mb: 2.5 }}>
                            User Details
                        </Typography>
                        <Grid container spacing={3}>
                            {user?.role === 'STAFF' ? (
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Assigned To</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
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
                                <TextField
                                    fullWidth
                                    size="small"
                                    value={formData.assigned_by}
                                    onChange={(e) => setFormData({ ...formData, assigned_by: e.target.value })}
                                />
                            </Grid>
                        </Grid>
                    </Box>
                </Box>

                {/* Asset Details Section */}
                <Box sx={{ mb: 6 }}>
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
                        Asset Details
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
                                                        handleAssetsTypeChange({ target: { value: type } });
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
                                fullWidth
                                size="small"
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
                                        fullWidth
                                        size="small"
                                        value={formData.mobile_number || ''}
                                        onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                                        inputProps={{ maxLength: 10 }}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>SIM Name</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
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
                                        fullWidth
                                        size="small"
                                        type="number"
                                        value={formData.plan_amount || ''}
                                        onChange={(e) => setFormData({ ...formData, plan_amount: e.target.value })}
                                    />
                                </Grid>
                                {formData.plan_type === 'Custom' && (
                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Validity (Days)</Typography>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            type="number"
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
                                        fullWidth
                                        size="small"
                                        value={formData.model}
                                        onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Brand</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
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
                                    onClick={() => setOpenDropdown(openDropdown === 'categoryId' ? null : 'categoryId')}
                                    className={dropdownTriggerStyle}
                                >
                                    <span className={formData.categoryId ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                        {allCategories.find(c => c.id === formData.categoryId)?.name || 'Select Category'}
                                    </span>
                                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'categoryId' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {openDropdown === 'categoryId' && (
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
                                            {Array.isArray(allCategories) && allCategories.filter(c => c.name.toLowerCase().includes(searchTerms.category.toLowerCase())).map((cat) => (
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
                                fullWidth
                                size="small"
                                type="file"
                                InputLabelProps={{ shrink: true }}
                                sx={fileInputStyle}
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

                {/* Purchase & Warranty Section */}
                <Box>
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
                                value={formData.purchase_date}
                                onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Purchase Cost *</Typography>
                            <TextField
                                fullWidth
                                size="small"
                                value={formData.purchase_cost}
                                onChange={(e) => setFormData({ ...formData, purchase_cost: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Purchased By</Typography>
                            <TextField
                                fullWidth
                                size="small"
                                value={formData.purchased_by}
                                onChange={(e) => setFormData({ ...formData, purchased_by: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Vendor/Supplier *</Typography>
                            <TextField
                                fullWidth
                                size="small"
                                value={formData.vendor_supplier}
                                onChange={(e) => setFormData({ ...formData, vendor_supplier: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={3}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Billing Document</Typography>
                            <TextField
                                fullWidth
                                size="small"
                                type="file"
                                InputLabelProps={{ shrink: true }}
                                sx={fileInputStyle}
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
                                fullWidth
                                size="small"
                                type="file"
                                InputLabelProps={{ shrink: true }}
                                sx={fileInputStyle}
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
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#5A6A85', mb: 0.5, display: 'block' }}>Warranty Start Date</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="date"
                                        InputLabelProps={{ shrink: true }}
                                        value={formData.warranty_start_date || ""}
                                        onChange={(e) => setFormData({ ...formData, warranty_start_date: e.target.value })}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#5A6A85', mb: 0.5, display: 'block' }}>Warranty End Date</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="date"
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
                                            size="small"
                                            variant="outlined"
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
                                            size="small"
                                            variant="text"
                                            color="error"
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
                        onClick={handleUpdate}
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
                        Update Asset
                    </Button>
                </Box>
            </Box>
            <Snackbar
                open={snackbarOpen}
                autoHideDuration={3000}
                onClose={() => setSnackbarOpen(false)}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbarOpen(false)}
                    severity={snackbarSeverity}
                    sx={{ width: '100%', borderRadius: '12px' }}
                >
                    {snackbarMessage}
                </Alert>
            </Snackbar>
        </Box>
    )
}

export default React.memo(UpdateStationAssets);
