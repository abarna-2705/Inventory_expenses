import React, { useEffect, useState } from 'react';
import {
    TextField, FormControlLabel, Switch,
    Button, InputAdornment, Paper, Table, TableBody, TableCell, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions,
    IconButton, TableContainer, Snackbar, Collapse,
    Box,
    Typography,
    Grid,
    Stack,
    Card,
    CardContent,
    Alert,
    Tooltip
} from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { clearError } from '../store/slices/supplierSlice';
import { 
    Edit as EditIcon,
    Delete as DeleteIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
    Add as AddIcon,
    Search as SearchIcon,
    Close as CloseIcon
} from '@mui/icons-material';
import api from '../services/api';

const SupplierCategory = () => {

    const initialFormState = {
        name: '',
        description: '',
    };

    const dispatch = useDispatch();
    const { error } = useSelector((state) => state.suppliers);
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState(null);
    const [formData, setFormData] = useState(initialFormState);
    const [formError, setFormError] = useState(null);
    const [categories, setCategories] = useState([]);
    const [expandedId, setExpandedId] = useState(null);

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Premium UI Styles (SPIKE Aesthetic)
    const inputBaseStyle = {
      '& .MuiOutlinedInput-root': {
        borderRadius: '8px',
        backgroundColor: '#F8FAFC',
        fontSize: '0.875rem',
        '& fieldset': {
          borderColor: '#E2E8F0',
        },
        '&:hover fieldset': {
          borderColor: '#CBD5E1',
        },
        '&.Mui-focused fieldset': {
          borderColor: '#3B82F6',
          borderWidth: '1.5px',
        },
        '& input::placeholder': {
          color: '#94A3B8',
          opacity: 1,
        },
      },
    };

    const labelStyle = {
      fontWeight: 700,
      color: '#1A335E',
      mb: 0.8,
      display: 'block',
      fontSize: '0.85rem',
      fontFamily: "'Plus Jakarta Sans', sans-serif"
    };

    const searchInputStyle = {
      '& .MuiOutlinedInput-root': {
        borderRadius: '12px',
        backgroundColor: '#fff',
        height: '45px',
        '& fieldset': {
          borderColor: '#E2E8F0',
        },
        '&:hover fieldset': {
          borderColor: '#CBD5E1',
        },
        '&.Mui-focused fieldset': {
          borderColor: '#3B82F6',
        },
      },
    };

    const openDialog = (supplier = null) => {
        setDialogOpen(true);
    };

    const closeDialog = () => {
        setDialogOpen(false);
        setEditDialogOpen(false);
        setEditingSupplier(null);
        setFormData(initialFormState);
        setFormError(null);
    };

    const handleSearchChange = (event) => {
        setSearchTerm(event.target.value);
        setPage(0);
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const fetchCategories = async () => {
        try {
            const res = await api.get('/suppliers/supplier-category');
            console.log("Categories:", res);
            setCategories(res.data.data.supplierCategories);
        } catch (error) {
            console.error("Error fetching categories:", error);
        }
    };

    const handleSubmit = async () => {
        try {
            const res = await api.post('/suppliers/supplier-category', formData);
            console.log("Category added successfully:", res);
            setSnackbar({ open: true, message: 'Category created successfully', severity: 'success' });
            closeDialog();
            fetchCategories();
            setFormData(initialFormState);
            setFormError(null);
        } catch (error) {
            console.error("Error adding category:", error);
            setFormError(error.message);
        }
    }

    const handleEditClick = (category) => {
        setEditingSupplier(category);
        setFormData(category);
        setEditDialogOpen(true);
    };

    const handleUpdate = async () => {
        try {
            const res = await api.put(`/suppliers/supplier-category/${editingSupplier.id}`, formData);
            console.log("Category updated successfully:", res);
            setSnackbar({ open: true, message: 'Category updated successfully', severity: 'success' });
            closeDialog();
            setFormData(initialFormState);
            setFormError(null);
            fetchCategories();
        } catch (error) {
            console.error("Error updating category:", error);
            setFormError(error.message);
        }
    };

    const deleteCategory = async (id) => {
        const confirmDelete = window.confirm("Are you sure you want to delete this category?");

        if (!confirmDelete) return;

        try {
            await api.delete(`/suppliers/supplier-category/${id}`);
            setSnackbar({ open: true, message: 'Category deleted successfully', severity: 'success' });
            fetchCategories();
        } catch (error) {
            console.error("Error deleting category:", error);
            setSnackbar({ open: true, message: 'Failed to delete category', severity: 'error' });
        }
    };
    return (
        <Box sx={{ p: 2, bgcolor: '#F1F5F9', minHeight: '100vh', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <Box sx={{ 
                mb: 3, 
                display: 'flex', 
                flexDirection: { xs: 'column', md: 'row' },
                justifyContent: 'space-between', 
                alignItems: 'center',
                gap: 2
            }}>
                <Box sx={{ 
                    display: 'flex', 
                    flexDirection: 'row',
                    alignItems: 'center', 
                    gap: { xs: 2.5, sm: 4 } 
                }}>
                    <Box sx={{ 
                        width: { xs: 80, sm: 100, md: 120 }, 
                        height: { xs: 80, sm: 100, md: 120 },
                        display: 'flex',
                        alignItems: 'center'
                    }}>
                        <img src="/assets/supplier.svg" alt="Supplier" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </Box>
                    <Box>
                        <Typography variant="h4" sx={{ 
                            fontWeight: 800, 
                            color: '#1A335E', 
                            mb: 0.5, 
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            textTransform: 'uppercase',
                            letterSpacing: '0.02em',
                            fontSize: { xs: '1.25rem', sm: '1.75rem', md: '2.125rem' }
                        }}>
                            Supplier Category
                        </Typography>
                        <Typography variant="body1" sx={{ 
                            color: '#64748B', 
                            fontWeight: 500, 
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                            display: { xs: '-webkit-box', sm: 'block' },
                            overflow: 'hidden',
                            WebkitBoxOrient: 'vertical',
                            WebkitLineClamp: 1
                        }}>
                            Organize and manage your supplier classifications
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: { xs: 2, md: 0 } }}>
                    <Button 
                        variant="contained" 
                        startIcon={<AddIcon />} 
                        onClick={() => openDialog()}
                        sx={{ 
                            height: '48px',
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                            px: 3,
                            py: 1,
                            backgroundColor: '#3B82F6',
                            boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)',
                            '&:hover': {
                                backgroundColor: '#2563EB',
                                boxShadow: '0 6px 16px rgba(59, 130, 246, 0.35)',
                            }
                        }}
                    >
                        Add Category
                    </Button>
                </Box>
            </Box>

            {error && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }} onClose={() => dispatch(clearError())}>
                    {error}
                </Alert>
            )}

            {/* Filter Bar */}
            <Box sx={{ 
                p: 2, 
                mb: 3, 
                bgcolor: '#fff', 
                borderRadius: '16px', 
                boxShadow: '0 1px 3px rgba(0,0,0,0.05), 0 1px 2px rgba(0,0,0,0.06)',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                flexWrap: 'wrap'
            }}>
                <Box sx={{ flex: 1, minWidth: '300px' }}>
                    <TextField
                        fullWidth
                        placeholder="Search categories..."
                        value={searchTerm}
                        onChange={handleSearchChange}
                        sx={searchInputStyle}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon sx={{ color: '#94A3B8' }} />
                                </InputAdornment>
                            ),
                        }}
                    />
                </Box>
            </Box>

            <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                <Table size="small" sx={{ minWidth: { xs: 300, md: 800 } }}>
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Category Name</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Description</TableCell>
                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>
                            <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, bgcolor: '#0085db !important', color: 'white !important', py: 2.5, borderBottom: 'none', width: 40 }}></TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {Array.isArray(categories) && categories.filter(c =>
                            c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            c.description?.toLowerCase().includes(searchTerm.toLowerCase())
                        ).map((category) => {
                            const isExpanded = expandedId === category.id;
                            return (
                                <React.Fragment key={category.id}>
                                    <TableRow hover sx={{ '&:hover': { bgcolor: '#F8FAFC' } }}>
                                        <TableCell sx={{ fontWeight: 600, color: '#1E293B', fontSize: { xs: '12px', md: '0.85rem' } }}>{category.name}</TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: '#475569', fontSize: '0.85rem' }}>{category.description}</TableCell>
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, pr: 3 }}>
                                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                                                <IconButton 
                                                    size="small" 
                                                    onClick={() => handleEditClick(category)}
                                                    sx={{ 
                                                        color: '#0085db',
                                                        backgroundColor: 'rgba(0, 133, 219, 0.08)',
                                                        '&:hover': { backgroundColor: 'rgba(0, 133, 219, 0.15)' }
                                                    }}
                                                >
                                                    <EditIcon sx={{ fontSize: 18 }} />
                                                </IconButton>

                                                <IconButton 
                                                    size="small" 
                                                    onClick={() => deleteCategory(category.id)}
                                                    sx={{ 
                                                        color: '#ef4444',
                                                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                                        '&:hover': { backgroundColor: 'rgba(239, 68, 68, 0.15)' }
                                                    }}
                                                >
                                                    <DeleteIcon sx={{ fontSize: 18 }} />
                                                </IconButton>
                                            </Stack>
                                        </TableCell>
                                        <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                                            <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : category.id)}>
                                                {isExpanded ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
                                            </IconButton>
                                        </TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={4}>
                                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                <Box sx={{ p: 2, bgcolor: '#f8fafc', display: { xs: 'block', md: 'none' }, borderBottom: '1px solid #e2e8f0' }}>
                                                    <Grid container spacing={2}>
                                                        {category.description && (
                                                            <Grid item xs={12}>
                                                                <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 0.5 }}>DESCRIPTION</Typography>
                                                                <Typography variant="body2">{category.description}</Typography>
                                                            </Grid>
                                                        )}
                                                        <Grid item xs={12}>
                                                            <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 1 }}>ACTIONS</Typography>
                                                            <Stack direction="row" spacing={1}>
                                                                <Button size="small" variant="outlined" startIcon={<EditIcon sx={{ fontSize: 14 }}/>} onClick={() => handleEditClick(category)}>Edit</Button>
                                                                <Button size="small" variant="outlined" color="error" startIcon={<DeleteIcon sx={{ fontSize: 14 }}/>} onClick={() => deleteCategory(category.id)}>Delete</Button>
                                                            </Stack>
                                                        </Grid>
                                                    </Grid>
                                                </Box>
                                            </Collapse>
                                        </TableCell>
                                    </TableRow>
                                </React.Fragment>
                            );
                        })}
                    </TableBody>
                </Table>
            </TableContainer>

            {/* Combined Dialog for Add/Edit */}
            <Dialog 
                open={dialogOpen || editDialogOpen} 
                onClose={closeDialog}
                PaperProps={{
                    sx: { borderRadius: '16px', p: 1, overflow: 'visible' }
                }}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle sx={{ p: 2, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        {editDialogOpen ? 'Edit Category' : 'Add New Category'}
                    </Typography>
                    <IconButton onClick={closeDialog} size="small" sx={{ color: '#64748B' }}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 2, pt: 1, overflow: 'visible' }}>
                    <Grid container spacing={2.5}>
                        {formError && (
                            <Grid item xs={12}>
                                <Alert severity="error" sx={{ borderRadius: '10px' }}>{formError}</Alert>
                            </Grid>
                        )}
                        <Grid item xs={12}>
                            <Typography sx={labelStyle}>CATEGORY NAME *</Typography>
                            <TextField
                                autoFocus
                                placeholder="Enter category name"
                                fullWidth
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                sx={inputBaseStyle}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <Typography sx={labelStyle}>DESCRIPTION</Typography>
                            <TextField
                                placeholder="Enter category description"
                                fullWidth
                                multiline
                                rows={3}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                sx={inputBaseStyle}
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ p: 3, pt: 1, gap: 1.5 }}>
                    <Button 
                        onClick={closeDialog}
                        sx={{ 
                            textTransform: 'none', 
                            fontWeight: 600, 
                            color: '#64748B',
                            '&:hover': { backgroundColor: '#F1F5F9' }
                        }}
                    >
                        Cancel
                    </Button>
                    <Button 
                        variant="contained" 
                        onClick={editDialogOpen ? handleUpdate : handleSubmit}
                        sx={{ 
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                            px: 4,
                            backgroundColor: '#3B82F6',
                            boxShadow: '0 4px 12px rgba(59, 130, 246, 0.2)',
                            '&:hover': {
                                backgroundColor: '#2563EB',
                                boxShadow: '0 6px 16px rgba(59, 130, 246, 0.3)',
                            }
                        }}
                    >
                        {editDialogOpen ? 'Update Category' : 'Create Category'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                    severity={snackbar.severity}
                    sx={{ width: '100%', backgroundColor: snackbar.severity === 'success' ? '#d4edda' : '#f8d7da', color: snackbar.severity === 'success' ? '#155724' : '#721c24' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default SupplierCategory;
