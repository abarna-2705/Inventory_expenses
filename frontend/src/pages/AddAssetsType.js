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
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Grid,
    Stack,
    MenuItem,
    Tooltip,
    Snackbar,
    Alert,
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Save as SaveIcon,
    Close as CloseIcon,
    LocationOn as LocationIcon,
    ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import { Search } from 'lucide-react';
import {
    createAssetType,
    fetchAssetsType,
    updateAssetsType,
    deleteAssetsType
} from '../store/slices/assetTypeSlice';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const CustomLocationIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none" stroke={color} strokeWidth="1.5">
            <circle cx="12" cy="12" r="10" opacity="0.5" />
            <path strokeLinecap="round" d="M15 12h-3m0 0H9m3 0V9m0 3v3" />
        </g>
    </svg>
);

const ViewLocationsIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path strokeLinecap="round" d="M9 4.46A9.8 9.8 0 0 1 12 4c4.182 0 7.028 2.5 8.725 4.704C21.575 9.81 22 10.361 22 12c0 1.64-.425 2.191-1.275 3.296C19.028 17.5 16.182 20 12 20s-7.028-2.5-8.725-4.704C2.425 14.192 2 13.639 2 12c0-1.64.425-2.191 1.275-3.296A14.5 14.5 0 0 1 5 6.821" />
            <path d="M15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z" />
        </g>
    </svg>
);

const AddAssetsType = () => {

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const showMessage = (msg, severity = 'success') => setSnackbar({ open: true, message: msg, severity });
    const handleCloseSnackbar = () => setSnackbar({ ...snackbar, open: false });

    const [categories, setCategories] = useState([]);
    const [openDialog, setOpenDialog] = useState(false);
    const [newCategory, setNewCategory] = useState('');
    const [description, setDescription] = useState('');

    const dispatch = useDispatch();

    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        assets_type: '',
        category: ''

    })

    const handleOpenViewTypes = () => {
        navigate('/inventory/assets_type');
    }

    const handleCloseDialog = () => {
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

        if (!formData.assets_type || !formData.category) {
            showMessage("Please fill required fields", "error");
            return;
        }

        const payload = {
            assets_type: formData.assets_type,
            categoryId: formData.category
        };

        console.log("Submitting:", payload);

        try {
            await dispatch(createAssetType(payload)).unwrap();
            showMessage("Assets Type added Successfully", "success");
            setFormData("");
            navigate('/inventory/assets_type')
        } catch (err) {
            console.error(err);
            const errorMsg = err.message || (err.response && err.response.data && err.response.data.message) || "Failed to create Asset Type";
            showMessage(errorMsg, "error");
        }
    };


    // Fetch categories
    const fetchCategories = async () => {
        try {
            const res = await api.get("/inventory/category");
            setCategories(res.data.data);
            console.log("API Response:", res.data);
        } catch (err) {
            console.error(err);
            showMessage("Failed to fetch categories", "error");
            setCategories([]);
        }
    };


    useEffect(() => {
        fetchCategories();
    }, []);

    // Add category
    const handleAddCategory = async () => {
        if (!newCategory || !description) {
            showMessage("Please fill all category fields", "error");
            return;
        }

        try {
            const res = await api.post("/inventory/category", {
                name: newCategory,
                description: description
            });
            showMessage("Category Added Successfully", "success");
            fetchCategories();

            setNewCategory('');
            setDescription('');
            setOpenDialog(false);

            // Auto select newly created
            setFormData({
                ...formData,
                category: res.data.data.categories.id
            });
        } catch (err) {
            console.error(err);
            const errorMsg = (err.response && err.response.data && err.response.data.message) || "Failed to add category";
            showMessage(errorMsg, "error");
        }
    };

    return (
        <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
            {/* Header Section */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 6 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                    <Box
                        sx={{
                            width: 104,
                            height: 104,
                            p: 2,
                            backgroundColor: '#FFE5EC',
                            borderRadius: '24px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                    >
                        <CustomLocationIcon size={56} color="#FA896B" />
                    </Box>
                    <Box>
                        <Typography variant="h4" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.2 }}>
                            Add Asset Type
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#5A6A85', fontWeight: 400, mt: 0.5 }}>
                            Create a new asset classification for your inventory
                        </Typography>
                    </Box>
                </Box>
                <Stack direction="row" spacing={2.5}>
                    <Button
                        variant="contained"
                        startIcon={<ViewLocationsIcon size={20} />}
                        onClick={handleOpenViewTypes}
                        sx={{
                            borderRadius: '12px',
                            px: 3.5,
                            py: 1.5,
                            backgroundColor: '#FFFFFF',
                            color: '#2A3547',
                            border: '1px solid #EAEFF4',
                            boxShadow: '0 8px 16px rgba(42, 53, 71, 0.05)',
                            '&:hover': { backgroundColor: '#F9FAFB', transform: 'translateY(-2px)' },
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: '15px'
                        }}
                    >
                        View Asset Types
                    </Button>
                </Stack>
            </Box>

            {/* Form Section */}
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                <Paper
                    elevation={0}
                    className="mesh-surface"
                    sx={{
                        p: 4,
                        width: '100%',
                        maxWidth: 600,
                        borderRadius: '24px',
                        border: '1px solid rgba(255, 255, 255, 0.4)',
                        boxShadow: '0 12px 24px rgba(42, 53, 71, 0.05)',
                        backgroundColor: 'transparent'
                    }}
                >
                    <Box sx={{ mb: 4 }}>
                        <Typography variant="h5" sx={{ fontWeight: 700, color: '#2A3547', mb: 1 }}>
                            Type Details
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#5A6A85' }}>
                            Specify the asset type and associate it with a category.
                        </Typography>
                    </Box>

                    <Grid container spacing={3}>
                        <Grid item xs={12}>
                            <Typography
                                variant="subtitle2"
                                sx={{
                                    fontWeight: 700,
                                    color: '#1A335E',
                                    mb: 1.5,
                                    fontSize: '0.85rem',
                                    display: 'block'
                                }}
                            >
                                Asset Type Name *
                            </Typography>
                            <TextField
                                fullWidth
                                placeholder="e.g., MacBook Pro, Office Desk, SIM Card"
                                value={formData.assets_type || ""}
                                onChange={(e) =>
                                    setFormData({ ...formData, assets_type: e.target.value })
                                }
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        borderRadius: '4px',
                                        backgroundColor: '#F5F9FF',
                                        '& fieldset': { borderColor: '#D1E3FF' },
                                        '&:hover fieldset': { borderColor: '#2563EB' },
                                        '&.Mui-focused fieldset': {
                                            borderColor: '#2563EB',
                                            borderWidth: '2px'
                                        }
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
                                    fontSize: '0.85rem',
                                    display: 'block'
                                }}
                            >
                                Category *
                            </Typography>
                            <TextField
                                select
                                fullWidth
                                placeholder="Select a category"
                                value={formData.category || ""}
                                onChange={(e) =>
                                    setFormData({ ...formData, category: e.target.value })
                                }
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        borderRadius: '4px',
                                        backgroundColor: '#F5F9FF',
                                        '& fieldset': { borderColor: '#D1E3FF' },
                                        '&:hover fieldset': { borderColor: '#2563EB' },
                                        '&.Mui-focused fieldset': {
                                            borderColor: '#2563EB',
                                            borderWidth: '2px'
                                        }
                                    }
                                }}
                            >
                                {Array.isArray(categories) &&
                                    categories.map((cat) => (
                                        <MenuItem key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </MenuItem>
                                    ))}

                                <MenuItem
                                    value="add_category"
                                    onClick={() => setOpenDialog(true)}
                                    sx={{ color: '#0085db', fontWeight: 600, borderTop: '1px solid #EAEFF4', mt: 1 }}
                                >
                                    ➕ Add New Category
                                </MenuItem>
                            </TextField>
                        </Grid>
                    </Grid>

                    {/* Buttons */}
                    <Stack direction="row" spacing={2} sx={{ mt: 5 }}>
                        <Button
                            fullWidth
                            variant="contained"
                            onClick={handleSubmit}
                            startIcon={<SaveIcon />}
                            sx={{
                                borderRadius: '4px',
                                py: 1.5,
                                textTransform: 'none',
                                fontWeight: 700,
                                backgroundColor: '#2563EB',
                                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)',
                                '&:hover': { backgroundColor: '#1E40AF', boxShadow: '0 6px 16px rgba(37, 99, 235, 0.3)' }
                            }}
                        >
                            Create Asset Type
                        </Button>

                        <Button
                            fullWidth
                            variant="outlined"
                            onClick={() => navigate(-1)}
                            startIcon={<ArrowBackIcon />}
                            sx={{
                                borderRadius: '4px',
                                py: 1.5,
                                textTransform: 'none',
                                fontWeight: 600,
                                color: '#1A335E',
                                borderColor: '#D1E3FF',
                                '&:hover': { backgroundColor: '#F5F9FF', borderColor: '#2563EB' }
                            }}
                        >
                            Back
                        </Button>
                    </Stack>
                </Paper>
            </Box>

            {/* Add Category Dialog */}
            <Dialog
                open={openDialog}
                onClose={() => setOpenDialog(false)}
                PaperProps={{ sx: { borderRadius: '24px', p: 1 } }}
            >
                <DialogTitle sx={{ fontWeight: 700, color: '#2A3547' }}>Add New Category</DialogTitle>
                <DialogContent>
                    <Box sx={{ mt: 1 }}>
                        <Typography
                            variant="subtitle2"
                            sx={{
                                fontWeight: 700,
                                color: '#1A335E',
                                mb: 1.5,
                                fontSize: '0.85rem'
                            }}
                        >
                            Category Name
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
                                    backgroundColor: '#F5F9FF',
                                    '& fieldset': { borderColor: '#D1E3FF' }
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
                            placeholder="Brief description of the category"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            sx={{
                                '& .MuiOutlinedInput-root': {
                                    borderRadius: '4px',
                                    backgroundColor: '#F5F9FF',
                                    '& fieldset': { borderColor: '#D1E3FF' }
                                }
                            }}
                        />
                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button
                        onClick={() => setOpenDialog(false)}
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
            <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={handleCloseSnackbar} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}

export default AddAssetsType;
