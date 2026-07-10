import { useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux';
import {
    Box,
    Paper,
    Typography,
    Button,
    TextField,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    Chip,
    Snackbar,
    Alert,
    Card,
    CardContent,
    Stack,
    Grid,
    InputAdornment,
    TableRow,
    Pagination,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Tooltip,
    IconButton, Select,MenuItem
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Save as SaveIcon,
    Close as CloseIcon,
    LocationOn as LocationIcon,
    Visibility as VisibilityIcon,
} from '@mui/icons-material';
import { Building2, Users, Search, MapPin, Plus } from 'lucide-react';
import {
    createAssetType,
    fetchAssetsType,
    updateAssetsType,
    deleteAssetsType
} from '../store/slices/assetTypeSlice';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';




const ViewLocationsIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path strokeLinecap="round" d="M9 4.46A9.8 9.8 0 0 1 12 4c4.182 0 7.028 2.5 8.725 4.704C21.575 9.81 22 10.361 22 12c0 1.64-.425 2.191-1.275 3.296C19.028 17.5 16.182 20 12 20s-7.028-2.5-8.725-4.704C2.425 14.192 2 13.639 2 12c0-1.64.425-2.191 1.275-3.296A14.5 14.5 0 0 1 5 6.821"/>
            <path d="M15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z"/>
        </g>
    </svg>
);

const CustomEditIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/1900/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path strokeLinecap="round" d="M22 10.5V12c0 4.714 0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12s0-7.071 1.464-8.536C4.93 2 7.286 2 12 2h1.5" opacity="0.5"/>
            <path d="m17.3 2.806l-.648.65l-5.965 5.964c-.404.404-.606.606-.78.829q-.308.395-.524.848c-.121.255-.211.526-.392 1.068L8.412 13.9l-.374 1.123a.742.742 0 0 0 .94.939l1.122-.374l1.735-.579c.542-.18.813-.27 1.068-.392q.453-.217.848-.524c.223-.174.425-.376.83-.78l5.964-5.965l.649-.649A2.753 2.753 0 0 0 17.3 2.806Z"/>
            <path d="M16.652 3.455s.081 1.379 1.298 2.595c1.216 1.217 2.595 1.298 2.595 1.298M10.1 15.588L8.413 13.9" opacity="0.5"/>
        </g>
    </svg>
);

const CustomDeleteIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path strokeLinecap="round" d="M20.5 6h-17m15.333 2.5l-.46 6.9c-.177 2.654-.265 3.981-1.13 4.79s-2.195.81-4.856.81h-.774c-2.66 0-3.99 0-4.856-.81c-.865-.809-.953-2.136-1.13-4.79l-.46-6.9"/>
            <path strokeLinecap="round" d="m9.5 11l.5 5m4.5-5l-.5 5" opacity="0.5"/>
            <path d="M6.5 6h.11a2 2 0 0 0 1.83-1.32l.034-.103l.097-.291c.083-.249.125-.373.18-.479a1.5 1.5 0 0 1 1.094-.788C9.962 3 10.093 3 10.355 3h3.29c.262 0 .393 0 .51.019a1.5 1.5 0 0 1 1.094.788c.055.106.097.23.18.479l.097.291A2 2 0 0 0 17.5 6" opacity="0.5"/>
        </g>
    </svg>
);

const AnalyticsIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path d="M16 22c-1.886 0-2.828 0-3.414-.586S12 19.886 12 18V6c0-1.886 0-2.828.586-3.414S14.114 2 16 2h2c1.886 0 2.828 0 3.414.586S22 4.114 22 6v12c0 1.886 0 2.828-.586 3.414S19.886 22 18 22z"/>
            <path stroke-linecap="round" d="M12 12h2m-2-6h2m-2 12h2m-2-3h3m-3-6h3" opacity="0.5"/>
        </g>
    </svg>
);

const StatCard = ({ title, value, icon, cornerPatternColor = '#ffae1f' }) => {
    return (
        <Card
            elevation={0}
            sx={{
                height: '100%',
                minHeight: '100px',
                bgcolor: '#0085db',
                color: 'white',
                borderRadius: '24px',
                position: 'relative',
                overflow: 'hidden',
                transition: 'all 0.3s ease',
                '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: '0 12px 24px rgba(0, 133, 219, 0.3)',
                },
            }}
        >
            <Box
                sx={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    width: '110px',
                    height: '110px',
                    pointerEvents: 'none',
                }}
            >
                <svg width="110" height="110" viewBox="0 0 110 110" fill="none" style={{ position: 'absolute', top: -10, right: -10, opacity: 0.15 }}>
                    <path d="M110 0C110 0 90 5 70 30C50 55 50 85 70 100C90 115 110 110 110 110V0Z" fill="white" />
                </svg>
                <svg width="90" height="100" viewBox="0 0 90 100" fill="none" style={{ position: 'absolute', top: 0, right: 0 }}>
                    <path d="M90 0C90 0 75 0 60 15C45 30 45 60 60 80C75 100 90 100 90 100V0Z" fill={cornerPatternColor} />
                    <path d="M90 0C90 0 80 5 70 20C60 35 60 55 70 70C80 85 90 85 90 85V0Z" fill="white" opacity="0.1" />
                </svg>
            </Box>

            <CardContent sx={{ position: 'relative', zIndex: 1, p: '24px', height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'start', mb: 3 }}>
                    <Box
                        sx={{
                            width: 44,
                            height: 44,
                            borderRadius: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: 'transparent',
                            border: '2px solid rgba(255,255,255,1)',
                            '& svg': { fontSize: 24, color: 'white' }
                        }}
                    >
                        {icon}
                    </Box>
                    
                    <Box>
                        <Typography sx={{ fontWeight: 600, fontSize: '30px', lineHeight: 1, ml: 2 }}>
                            {value}
                        </Typography>
                    </Box>
                </Box>
                
                <Box>
                    <Typography variant="body2" sx={{ opacity: 0.85, fontWeight: 400, fontSize:{xs:"14px", sm:'16px'} }}>
                        {title}
                    </Typography>
                </Box>
            </CardContent>
        </Card>
    );
};

const AssetsType = () => {
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const showMessage = (msg, severity = 'success') => setSnackbar({ open: true, message: msg, severity });
    const handleCloseSnackbar = () => setSnackbar({ ...snackbar, open: false });

    const [dialogOpen, setDialogOpen] = useState(false);
    const { assetsType } = useSelector(state => state.assetsType);
    const [openEdit, setOpenEdit] = useState(false);
    const [editData, setEditData] = useState(null);
    const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
    const [selectedAssetType, setSelectedAssetType] = useState(null);
    const [categories, setCategories] = useState([]);

    const navigate = useNavigate();

    const [files, setFiles] = useState(null);

    const dispatch = useDispatch();

    const [formData, setFormData] = useState({
        assets_type: '',
    })

    const [page, setPage] = useState(1);
    const [searchQuery, setSearchQuery] = useState('');
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const [openAddDialog, setOpenAddDialog] = useState(false);
    const [addFormData, setAddFormData] = useState({
        assets_type: '',
        category: ''
    });

    // Add Category State
    const [openCategoryDialog, setOpenCategoryDialog] = useState(false);
    const [newCategory, setNewCategory] = useState('');
    const [newCategoryDescription, setNewCategoryDescription] = useState('');

    const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
    const [categorySearch, setCategorySearch] = useState('');
    const [editCategoryDropdownOpen, setEditCategoryDropdownOpen] = useState(false);
    const [editCategorySearch, setEditCategorySearch] = useState('');

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (!e.target.closest('.category-dropdown-add')) setCategoryDropdownOpen(false);
            if (!e.target.closest('.category-dropdown-edit')) setEditCategoryDropdownOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleOpenAddTypes = () => {
        setAddFormData({ assets_type: '', category: '' });
        setOpenAddDialog(true);
    }

    const handleCloseDialog = () => {
        setDialogOpen(false);
        setFormData({});
    };

    //fetch all assets from redux
    // useEffect(() => {
    //     if (openViewDialog) {
    //         dispatch(fetchAssetsType());
    //     }
    // }, [openViewDialog]);
    useEffect(() => {
        dispatch(fetchAssetsType());
    }, [dispatch]);


    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.assets_type) {
            showMessage("Please fill required fields", "warning");
            return;
        }

        const payload = {
            assets_type: formData.assets_type,

        };

        try {
            await dispatch(createAssetType(payload)).unwrap();
            showMessage("Assets Type added Successfully", "success");
            setDialogOpen(false);
            setFormData("");
            dispatch(fetchAssetsType());
        }
        catch (err) {
            console.error(err);
            const errorMsg = (err.response && err.response.data && err.response.data.message) || "Failed to add Asset Type";
            showMessage(errorMsg, "error");
        }
    }

    const fetchCategories = async () => {
        try {
            const res = await api.get("/inventory/category");
            setCategories(res.data.data);
            console.log("API Response:", res.data);
        } catch (err) {
            console.error(err);
            setCategories([]);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const handleEditClick = (asset) => {
        setEditData({
            id: asset.id,
            assets_type: asset.assets_type || '',
            categoryId: asset.categoryId || ''

        });
        setFiles(null);
        setOpenEdit(true);
    };
    const handleUpdate = () => {
        const payload = {
            assets_type: editData.assets_type,
            categoryId: editData.categoryId
        };

        dispatch(updateAssetsType({
            id: editData.id,
            assetsData: payload
        }))
            .unwrap()
            .then(() => {
                showMessage("Asset Type Updated Successfully", "success");
                setOpenEdit(false);
                dispatch(fetchAssetsType());
            })
            .catch((err) => {
                const errorMsg = (err.response && err.response.data && err.response.data.message) || "Update failed";
                showMessage(errorMsg, "error");
            });
    };


    const handleDeleteClick = (assetsType) => {
        setSelectedAssetType(assetsType)
        setOpenDeleteDialog(true);
    };

    const handleConfirmDelete = () => {
        dispatch(deleteAssetsType(selectedAssetType.id))
            .unwrap()
            .then(() => {
                setOpenDeleteDialog(false);
                setSelectedAssetType(null);
                showMessage("Assets Type Deleted Successfully", "success");
                dispatch(fetchAssetsType());
            })
            .catch((err) => {
                const errorMsg = (err.response && err.response.data && err.response.data.message) || "Delete failed";
                showMessage(errorMsg, "error");
                setOpenDeleteDialog(false);
            });
    };

    const handlePageChange = (event, value) => {
        setPage(value);
    };

    const handleSearchChange = (e) => {
        setSearchQuery(e.target.value);
        setPage(1);
    };

    const filteredAssets = (assetsType || []).filter((asset) => {
        if (!asset) return false;
        const matchesSearch = !searchQuery || 
            asset.assets_type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            asset.category?.name?.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesSearch;
    });

    const paginatedAssets = filteredAssets.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    const totalPages = Math.ceil(filteredAssets.length / itemsPerPage);

    const totalAssetTypes = assetsType?.length || 0;
    const totalCategories = categories?.length || 0;

    const handleAddSubmit = async (e) => {
        if (e) e.preventDefault();
        if (!addFormData.assets_type || !addFormData.category) {
            showMessage("Please fill required fields", "warning");
            return;
        }
        const payload = {
            assets_type: addFormData.assets_type,
            categoryId: addFormData.category
        };
        try {
            await dispatch(createAssetType(payload)).unwrap();
            showMessage("Assets Type added Successfully", "success");
            setOpenAddDialog(false);
            dispatch(fetchAssetsType());
        } catch (err) {
            console.error(err);
            const errorMsg = (err.response && err.response.data && err.response.data.message) || "Failed to add Asset Type";
            showMessage(errorMsg, "error");
        }
    };

    const handleAddCategory = async () => {
        if (!newCategory || !newCategoryDescription) {
            showMessage("Please fill all category fields", "warning");
            return;
        }
        try {
            const res = await api.post("/inventory/category", {
                name: newCategory,
                description: newCategoryDescription
            });
            showMessage("Category Added Successfully", "success");
            await fetchCategories();
            setNewCategory('');
            setNewCategoryDescription('');
            setOpenCategoryDialog(false);
            // Auto-select the new category
            setAddFormData(prev => ({ ...prev, category: res.data.data.categories.id }));
        } catch (err) {
            console.error(err);
            const errorMsg = (err.response && err.response.data && err.response.data.message) || "Failed to add category";
            showMessage(errorMsg, "error");
        }
    };

    return (
        <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
            {/* Header Section */}
            <Box sx={{ 
                display: 'flex', 
                flexDirection: { xs: 'column', md: 'row' },
                justifyContent: 'space-between', 
                alignItems: { xs: 'flex-start', md: 'center' }, 
                gap: { xs: 3, md: 2 },
                mb: { xs: 4, md: 6 } 
            }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, md: 2.5 } }}>
                    <Box 
                        sx={{ 
                            width: { xs: 80, md: 120 }, 
                            height: { xs: 80, md: 120 }, 
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden'
                        }} 
                    >
                        <img src="/assets/Asset_types.svg" alt="Asset Types" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </Box>
                    <Box>
                        <Typography 
                            variant="h4" 
                            sx={{ 
                                fontWeight: 700, 
                                color: '#2A3547', 
                                fontFamily: "'Plus Jakarta Sans', sans-serif", 
                                lineHeight: 1.2, 
                                fontSize: { xs: '1.5rem', md: '2.125rem' },
                                textTransform: 'uppercase' 
                            }}
                        >
                            ASSET TYPES
                        </Typography>
                        <Typography 
                            variant="body1" 
                            sx={{ 
                                color: '#5A6A85', 
                                fontWeight: 400, 
                                mt: 0.5,
                                fontSize: { xs: '0.875rem', md: '1rem' }
                            }}
                        >
                            Manage and track organizational asset types and categories
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ width: { xs: '100%', md: 'auto' } }}>
                    <Button
                        variant="contained"
                        fullWidth
                        startIcon={<Plus size={20} />}
                        onClick={handleOpenAddTypes}
                        sx={{
                            borderRadius: '12px',
                            px: 3.5,
                            py: 1.5,
                            backgroundColor: '#0085db',
                            boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
                            '&:hover': { backgroundColor: '#006bbd', transform: 'translateY(-2px)' },
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: '15px'
                        }}
                    >
                        Add Asset Type
                    </Button>
                </Box>
            </Box>

            {/* Summary Metrics Cards */}
            <Grid container spacing={3} sx={{ mb: 6 }}>
                <Grid item xs={6} sm={4}>
                    <StatCard 
                        title="Total Asset Types"
                        value={totalAssetTypes}
                        icon={<AnalyticsIcon size={24} color="white" />}
                        cornerPatternColor="#ffae1f"
                    />
                </Grid>
                <Grid item xs={6} sm={4}>
                    <StatCard 
                        title="Total Categories"
                        value={totalCategories}
                        icon={<Building2 size={24} color="white" />}
                        cornerPatternColor="#5D87FF"
                    />
                </Grid>
                <Grid item xs={6} sm={4}>
                    <StatCard 
                        title="Filtered Result"
                        value={filteredAssets.length}
                        icon={<Users size={24} color="white" />}
                        cornerPatternColor="#FA896B"
                    />
                </Grid>
            </Grid>

            {/* Main Content Section */}
            <Box 
                sx={{ 
                    backgroundColor: '#FFFFFF', 
                    borderRadius: '16px', 
                    p: 4, 
                    border: '1px solid #EAEFF4',
                    boxShadow: '0 8px 16px rgba(42, 53, 71, 0.05)'
                }} 
            >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: '#2A3547', textTransform: 'uppercase', fontSize:{xs:'19px'} }}>
                        ASSET TYPES OVERVIEW
                    </Typography>
                    <Typography sx={{ color: '#5A6A85', fontSize: '14px', fontWeight: 500 }}>
                        {filteredAssets.length} items
                    </Typography>
                </Box>

                <Box sx={{ mb: 4 }}>
                    <TextField
                        fullWidth
                        variant="outlined"
                        placeholder="Search by asset type or category..."
                        value={searchQuery}
                        onChange={handleSearchChange}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <Search size={20} color="#2563EB" />
                                </InputAdornment>
                            )
                        }}
                        sx={{
                            '& .MuiOutlinedInput-root': {
                                borderRadius: '4px',
                                backgroundColor: '#ffffff',
                                '& fieldset': { 
                                    borderWidth: '1px !important',
                                    borderColor: 'rgba(0, 0, 0, 0.4) !important' 
                                },
                                '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                                '&.Mui-focused fieldset': { 
                                    borderColor: '#0085db !important',
                                    borderWidth: '1px !important'
                                }
                            }
                        }}
                    />
                </Box>

                <TableContainer 
                    component={Paper} 
                    className="mesh-surface"
                    sx={{ 
                        borderRadius: '4px', 
                        border: '1px solid rgba(255, 255, 255, 0.4)', 
                        boxShadow: 'none',
                        backgroundColor: 'transparent'
                    }}
                >
                    <Table>
                        <TableHead sx={{ 
                            '& .MuiTableCell-head': { 
                                backgroundColor: '#0085db !important', 
                                color: 'white !important',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                fontSize:{ xs:'11px', sm: '13px'},
                                letterSpacing: '0.05em'
                            } 
                        }}>
                            <TableRow>
                                <TableCell>Asset Type</TableCell>
                                <TableCell>Categories</TableCell>
                                <TableCell align="center">Actions</TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {paginatedAssets.length > 0 ? (
                                paginatedAssets.map((asset, index) => (
                                    <TableRow 
                                        key={asset.id}
                                        sx={{ 
                                            '&:hover': { backgroundColor: '#F8FAFC' },
                                            transition: 'background-color 0.2s'
                                        }}
                                    >
                                        <TableCell sx={{ fontWeight: 600, color: '#2A3547' }}>
                                            {asset.assets_type}
                                        </TableCell>
                                        <TableCell>
                                            <Chip 
                                                label={asset.category?.name || 'Uncategorized'} 
                                                size="small"
                                                sx={{ 
                                                    backgroundColor: '#ECF2FF', 
                                                    color: '#0085db',
                                                    fontWeight: 600,
                                                    borderRadius: '4px'
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell align="center">
                                            <Stack direction="row" spacing={1} justifyContent="center">
                                                <Tooltip title="Edit">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => handleEditClick(asset)}
                                                        sx={{ color: '#0085db', '&:hover': { backgroundColor: '#ECF2FF' } }}
                                                    >
                                                        <CustomEditIcon size={20} />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Delete">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => handleDeleteClick(asset)}
                                                        sx={{ color: '#FA896B', '&:hover': { backgroundColor: '#FDEFF2' } }}
                                                    >
                                                        <CustomDeleteIcon size={20} />
                                                    </IconButton>
                                                </Tooltip>
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={3} align="center" sx={{ py: 8 }}>
                                        <Typography variant="h6" sx={{ color: '#5A6A85', opacity: 0.5 }}>
                                            No Asset Types Found
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>

                {/* Pagination Section */}
                <Box sx={{ mt: 4, display: 'flex', justifyContent: 'end', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" sx={{ color: '#64748B', fontWeight: 600 }}>
                            Rows per page:
                        </Typography>
                        <Select
                            value={itemsPerPage}
                            onChange={(e) => {
                                setItemsPerPage(e.target.value);
                                setPage(1);
                            }}
                            size="small"
                            sx={{
                                height: '32px',
                                borderRadius: '8px',
                                backgroundColor: 'white',
                                fontSize: '13px',
                                fontWeight: 600,
                                '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
                                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0085db' },
                            }}
                        >
                            {[5, 10, 50, 100].map(option => (
                                <MenuItem key={option} value={option} sx={{ fontSize: '13px', fontWeight: 600 }}>
                                    {option}
                                </MenuItem>
                            ))}
                        </Select>
                    </Box>
                    
                    <Pagination
                        count={Math.max(1, totalPages)}
                        page={page}
                        onChange={handlePageChange}
                        color="primary"
                        sx={{
                            '& .MuiPaginationItem-root': {
                                borderRadius: '8px',
                                fontWeight: 600
                            }
                        }}
                    />
                </Box>
            </Box>

            {/* Add Asset Type Dialog */}
            <Dialog 
                open={openAddDialog} 
                onClose={() => setOpenAddDialog(false)} 
                maxWidth="sm" 
                fullWidth
                PaperProps={{ sx: { borderRadius: '24px', p: 1, overflow: 'visible' } }}
            >
                <DialogTitle sx={{ fontWeight: 700, color: '#2A3547', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Add New Asset Type
                    <IconButton onClick={() => setOpenAddDialog(false)} size="small" sx={{ color: '#5A6A85' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ overflow: 'visible', pt: 1 }}>
                    <Grid container spacing={3} sx={{ mt: 0.5 }}>
                        <Grid item xs={12}>
                            <Typography 
                                variant="subtitle2" 
                                sx={{ 
                                    fontWeight: 700, 
                                    color: '#1A335E', 
                                    mb: 1.5,
                                    fontSize: '0.85rem'
                                }}
                            >
                                Asset Type Name *
                            </Typography>
                            <TextField
                                fullWidth
                                placeholder="e.g., MacBook Pro, Office Desk"
                                value={addFormData.assets_type}
                                onChange={(e) => setAddFormData({ ...addFormData, assets_type: e.target.value })}
                                sx={{ 
                                    '& .MuiOutlinedInput-root': { 
                                        borderRadius: '4px',
                                        backgroundColor: '#ffffff',
                                        '& fieldset': { 
                                            borderWidth: '1px !important',
                                            borderColor: 'rgba(0, 0, 0, 0.4) !important' 
                                        },
                                        '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                                        '&.Mui-focused fieldset': { 
                                            borderColor: '#0085db !important',
                                            borderWidth: '1px !important'
                                        },
                                    } 
                                }}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <Typography 
                                variant="subtitle2" 
                                sx={{ 
                                    fontWeight: 700, 
                                    color: '#1A335E', 
                                    mb: 1.5,
                                    fontSize: '0.85rem'
                                }}
                            >
                                Category *
                            </Typography>
                            <div className="relative w-full category-dropdown-add">
                                {/* Trigger */}
                                <button
                                    type="button"
                                    onClick={() => { setCategoryDropdownOpen(!categoryDropdownOpen); setCategorySearch(''); }}
                                    className="w-full flex items-center justify-between px-4 py-3 border border-black/40 rounded-[4px] bg-white text-gray-900 hover:border-gray-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all duration-200"
                                >
                                    <div className="flex items-center gap-2">
                                        <svg className="w-4 h-4 text-[#2563EB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                        </svg>
                                        <span className={addFormData.category ? 'text-[#1A335E] font-semibold' : 'text-gray-400'}>
                                            {categories.find(c => c.id === addFormData.category)?.name || 'Select or type category *'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        {addFormData.category && (
                                            <span
                                                onClick={(e) => { e.stopPropagation(); setAddFormData({ ...addFormData, category: '' }); }}
                                                className="text-gray-400 hover:text-gray-600 cursor-pointer px-1"
                                            >✕</span>
                                        )}
                                        <svg className={`w-4 h-4 text-gray-400 transition-transform ${categoryDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </button>

                                {/* Dropdown Panel */}
                                {categoryDropdownOpen && (
                                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
                                        {/* Search input */}
                                        <div className="p-2 border-b border-gray-100">
                                            <input
                                                autoFocus
                                                type="text"
                                                placeholder="Search category..."
                                                value={categorySearch}
                                                onChange={(e) => setCategorySearch(e.target.value)}
                                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400"
                                            />
                                        </div>
                                        {/* List */}
                                        <div className="max-h-40 overflow-y-auto">
                                            {categories
                                                .filter(c => c.name.toLowerCase().includes(categorySearch.toLowerCase()))
                                                .map((cat) => (
                                                    <button
                                                        key={cat.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setAddFormData({ ...addFormData, category: cat.id });
                                                            setCategoryDropdownOpen(false);
                                                            setCategorySearch('');
                                                        }}
                                                        className={`w-full text-left px-4 py-3 text-sm font-medium transition-colors hover:bg-blue-50 hover:text-blue-700
                ${addFormData.category === cat.id ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}`}
                                                    >
                                                        {cat.name}
                                                    </button>
                                                ))}
                                            {categories.filter(c => c.name.toLowerCase().includes(categorySearch.toLowerCase())).length === 0 && (
                                                <div className="px-4 py-3 text-sm text-gray-400">No categories found</div>
                                            )}
                                        </div>
                                        {/* Add new */}
                                        <div className="border-t border-gray-100">
                                            <button
                                                type="button"
                                                onClick={() => { setOpenCategoryDialog(true); setCategoryDropdownOpen(false); }}
                                                className="w-full text-left px-4 py-3 text-sm text-blue-600 font-semibold hover:bg-blue-50 transition-colors"
                                            >
                                                ➕ Add New Category
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button 
                        onClick={() => setOpenAddDialog(false)}
                        sx={{ borderRadius: '4px', textTransform: 'none', fontWeight: 600, color: '#1A335E' }}
                    >
                        Cancel
                    </Button>
                    <Button 
                        variant="contained" 
                        onClick={handleAddSubmit}
                        sx={{ 
                            borderRadius: '4px', 
                            px: 4,
                            textTransform: 'none', 
                            fontWeight: 700,
                            backgroundColor: '#2563EB',
                            '&:hover': { backgroundColor: '#1E40AF' }
                        }}
                    >
                        Create
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Add Category Dialog */}
            <Dialog 
                open={openCategoryDialog} 
                onClose={() => setOpenCategoryDialog(false)}
                maxWidth="xs"
                fullWidth
                PaperProps={{ sx: { borderRadius: '24px', p: 1, overflow: 'visible' } }}
            >
                <DialogTitle sx={{ fontWeight: 700, color: '#2A3547', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Add New Category
                    <IconButton onClick={() => setOpenCategoryDialog(false)} size="small" sx={{ color: '#5A6A85' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ overflow: 'visible' }}>
                    <Box sx={{ mt: 0.5 }}>
                        <Typography 
                            variant="subtitle2" 
                            sx={{ 
                                fontWeight: 700, 
                                color: '#1A335E', 
                                mb: 1.5,
                                fontSize: '0.85rem'
                            }}
                        >
                            Category Name *
                        </Typography>
                        <TextField
                            fullWidth
                            placeholder="e.g., Electronics, Furniture"
                            value={newCategory}
                            onChange={(e) => setNewCategory(e.target.value)}
                            sx={{ 
                                mb: 3, 
                                '& .MuiOutlinedInput-root': { 
                                    borderRadius: '4px',
                                    backgroundColor: '#ffffff',
                                    '& fieldset': { 
                                        borderWidth: '1px !important',
                                        borderColor: 'rgba(0, 0, 0, 0.4) !important' 
                                    },
                                    '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                                    '&.Mui-focused fieldset': { 
                                        borderColor: '#0085db !important',
                                        borderWidth: '1px !important'
                                    },
                                } 
                            }}
                        />
                        <Typography 
                            variant="subtitle2" 
                            sx={{ 
                                fontWeight: 700, 
                                color: '#1A335E', 
                                mb: 1.5,
                                fontSize: '0.85rem'
                            }}
                        >
                            Description
                        </Typography>
                        <TextField
                            fullWidth
                            multiline
                            rows={3}
                            placeholder="Brief description"
                            value={newCategoryDescription}
                            onChange={(e) => setNewCategoryDescription(e.target.value)}
                            sx={{ 
                                '& .MuiOutlinedInput-root': { 
                                    borderRadius: '4px',
                                    backgroundColor: '#ffffff',
                                    '& fieldset': { 
                                        borderWidth: '1px !important',
                                        borderColor: 'rgba(0, 0, 0, 0.4) !important' 
                                    },
                                    '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                                    '&.Mui-focused fieldset': { 
                                        borderColor: '#0085db !important',
                                        borderWidth: '1px !important'
                                    },
                                } 
                            }}
                        />
                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button 
                        onClick={() => setOpenCategoryDialog(false)}
                        sx={{ borderRadius: '12px', textTransform: 'none', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button 
                        variant="contained" 
                        onClick={handleAddCategory}
                        sx={{ 
                            borderRadius: '12px', 
                            px: 4,
                            textTransform: 'none', 
                            fontWeight: 700,
                            backgroundColor: '#0085db',
                            '&:hover': { backgroundColor: '#006bbd' }
                        }}
                    >
                        Confirm
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Edit Assets Type */}
            {openEdit && (
                <Dialog 
                    open={openEdit} 
                    onClose={() => setOpenEdit(false)} 
                    maxWidth="xs" 
                    fullWidth
                    PaperProps={{ sx: { borderRadius: '16px', overflow: 'visible' } }}
                >
                    <DialogTitle sx={{ fontWeight: 700, color: '#2A3547', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        Edit Asset Type
                        <IconButton onClick={() => setOpenEdit(false)} size="small" sx={{ color: '#5A6A85' }}>
                            <CloseIcon />
                        </IconButton>
                    </DialogTitle>

                    <DialogContent sx={{ overflow: 'visible', pt: 1 }}>
                        <Grid container spacing={3} sx={{ mt: 0 }}>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Asset Type"
                                    value={editData?.assets_type || ''}
                                    onChange={(e) =>
                                        setEditData({ ...editData, assets_type: e.target.value })
                                    }
                                    sx={{ 
                                        '& .MuiOutlinedInput-root': { 
                                            borderRadius: '12px',
                                            backgroundColor: '#ffffff',
                                            '& fieldset': { 
                                                borderWidth: '1px !important',
                                                borderColor: 'rgba(0, 0, 0, 0.4) !important' 
                                            },
                                            '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                                            '&.Mui-focused fieldset': { 
                                                borderColor: '#0085db !important',
                                                borderWidth: '1px !important'
                                            },
                                        } 
                                    }}
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#2A3547', mb: 1 }}>
                                    Category *
                                </Typography>
                                <div className="relative w-full category-dropdown-edit">
                                    {/* Trigger */}
                                    <button
                                        type="button"
                                        onClick={() => { setEditCategoryDropdownOpen(!editCategoryDropdownOpen); setEditCategorySearch(''); }}
                                        className="w-full flex items-center justify-between px-4 py-3 border border-black/40 rounded-[4px] bg-white text-gray-900 hover:border-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                                    >
                                        <div className="flex items-center gap-2">
                                            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                            </svg>
                                            <span className={editData?.categoryId ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                                                {categories.find(c => c.id === editData?.categoryId)?.name || 'Select or type category *'}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            {editData?.categoryId && (
                                                <span
                                                    onClick={(e) => { e.stopPropagation(); setEditData({ ...editData, categoryId: '' }); }}
                                                    className="text-gray-400 hover:text-gray-600 cursor-pointer px-1"
                                                >✕</span>
                                            )}
                                            <svg className={`w-4 h-4 text-gray-400 transition-transform ${editCategoryDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>
                                    </button>

                                    {/* Dropdown Panel */}
                                    {editCategoryDropdownOpen && (
                                        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
                                            {/* Search input */}
                                            <div className="p-2 border-b border-gray-100">
                                                <input
                                                    autoFocus
                                                    type="text"
                                                    placeholder="Search category..."
                                                    value={editCategorySearch}
                                                    onChange={(e) => setEditCategorySearch(e.target.value)}
                                                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400"
                                                />
                                            </div>
                                            {/* List */}
                                            <div className="max-h-40 overflow-y-auto">
                                                {categories
                                                    .filter(c => c.name.toLowerCase().includes(editCategorySearch.toLowerCase()))
                                                    .map((cat) => (
                                                        <button
                                                            key={cat.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setEditData({ ...editData, categoryId: cat.id });
                                                                setEditCategoryDropdownOpen(false);
                                                                setEditCategorySearch('');
                                                            }}
                                                            className={`w-full text-left px-4 py-3 text-sm font-medium transition-colors hover:bg-blue-50 hover:text-blue-700
                ${editData?.categoryId === cat.id ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}`}
                                                        >
                                                            {cat.name}
                                                        </button>
                                                    ))}
                                                {categories.filter(c => c.name.toLowerCase().includes(editCategorySearch.toLowerCase())).length === 0 && (
                                                    <div className="px-4 py-3 text-sm text-gray-400">No categories found</div>
                                                )}
                                            </div>
                                            {/* Add new */}
                                            <div className="border-t border-gray-100">
                                                <button
                                                    type="button"
                                                    onClick={() => { setOpenCategoryDialog(true); setEditCategoryDropdownOpen(false); }}
                                                    className="w-full text-left px-4 py-3 text-sm text-blue-600 font-semibold hover:bg-blue-50 transition-colors"
                                                >
                                                    ➕ Add New Category
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </Grid>
                        </Grid>
                    </DialogContent>

                    <DialogActions sx={{ p: 3 }}>
                        <Button 
                            variant="outlined" 
                            onClick={() => setOpenEdit(false)}
                            sx={{ borderRadius: '12px', textTransform: 'none', fontWeight: 600 }}
                        >
                            Cancel
                        </Button>
                        <Button 
                            variant="contained" 
                            onClick={handleUpdate}
                            sx={{ 
                                borderRadius: '12px', 
                                textTransform: 'none', 
                                fontWeight: 600,
                                backgroundColor: '#0085db',
                                '&:hover': { backgroundColor: '#006bbd' }
                            }}
                        >
                            Update changes
                        </Button>
                    </DialogActions>
                </Dialog>
            )}

            {/* Delete Assets Dialog */}
            <Dialog 
                open={openDeleteDialog} 
                onClose={() => setOpenDeleteDialog(false)}
                PaperProps={{ sx: { borderRadius: '16px' } }}
            >
                <DialogTitle sx={{ fontWeight: 700, color: '#2A3547' }}>Confirm Delete</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to delete this asset record? This action cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button 
                        onClick={() => setOpenDeleteDialog(false)}
                        sx={{ borderRadius: '12px', textTransform: 'none', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button 
                        color="error" 
                        variant="contained" 
                        onClick={handleConfirmDelete}
                        sx={{ borderRadius: '12px', textTransform: 'none', fontWeight: 600 }}
                    >
                        Delete
                    </Button>
                </DialogActions>
            </Dialog>
            <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={handleCloseSnackbar} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    )
}

export default AssetsType;
