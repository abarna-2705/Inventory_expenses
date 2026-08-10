import React, { useEffect, useState } from 'react';
import {
    Box, Typography, Alert, Grid,
    TextField, FormControlLabel, Switch,
    Button, InputAdornment, Paper, Table, TableBody, TableCell, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions,
    IconButton, Chip, TableContainer, Snackbar
} from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { clearError } from '../store/slices/supplierSlice';
import { 
    Search as SearchIcon, 
    Add as AddIcon,
    Close as CloseIcon,
    Edit as EditIcon,
    Delete as DeleteIcon
} from '@mui/icons-material';
import api from '../services/api';
import { Stack } from '@mui/material';

const SupplierDepartment = () => {

    const initialFormState = {
        dept_name: '',
        code: '',
        description: '',
        isActive: true,
    };

    const dispatch = useDispatch();
    const { error } = useSelector((state) => state.suppliers);
    const [searchTerm, setSearchTerm] = useState('');
    const [includeInactive, setIncludeInactive] = useState(false);
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [editingDepartment, setEditingDepartment] = useState(null);
    const [formData, setFormData] = useState(initialFormState);
    const [formError, setFormError] = useState(null);
    const [department, setDepartment] = useState([]);
    const [saving, setSaving] = useState(false);
    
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

    const openDialog = () => {
        setDialogOpen(true);
    };

    const closeDialog = () => {
        setDialogOpen(false);
        setEditDialogOpen(false);
        setEditingDepartment(null);
        setFormData(initialFormState);
        setFormError(null);
    };

    const handleSearchChange = (event) => {
        setSearchTerm(event.target.value);
        setPage(0);
    };

    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 500);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    useEffect(() => {
        fetchDepartment();
    }, [debouncedSearchTerm, includeInactive]);

    const fetchDepartment = async () => {
        try {
            const res = await api.get('/suppliers/supplier-department', {
                params: {
                    q: debouncedSearchTerm,
                    includeInactive: includeInactive
                }
            });
            setDepartment(res.data.data.supplierDepartment);
        } catch (error) {
            console.error("Error fetching department:", error);
        }
    };

    const handleIncludeInactiveToggle = (event) => {
        setIncludeInactive(event.target.checked);
    };

    const handleSubmit = async () => {
        if (!formData.dept_name || !formData.code) {
            setFormError("Department Name and Code are required");
            return;
        }
        setSaving(true);
        try {
            await api.post('/suppliers/supplier-department', formData);
            closeDialog();
            fetchDepartment();
        } catch (error) {
            console.error("Error adding department:", error);
            setFormError(error.response?.data?.message || error.message);
        } finally {
            setSaving(false);
        }
    }

    const handleEditClick = (dept) => {
        setEditingDepartment(dept);
        setFormData({
            dept_name: dept.dept_name,
            code: dept.code,
            description: dept.description || '',
            isActive: dept.isActive
        });
        setEditDialogOpen(true);
    };

    const handleUpdate = async () => {
        if (!formData.dept_name || !formData.code) {
            setFormError("Department Name and Code are required");
            return;
        }
        setSaving(true);
        try {
            await api.put(`/suppliers/supplier-department/${editingDepartment.id}`, formData);
            closeDialog();
            fetchDepartment();
        } catch (error) {
            console.error("Error updating department:", error);
            setFormError(error.response?.data?.message || error.message);
        } finally {
            setSaving(false);
        }
    };

    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [pendingDeleteDept, setPendingDeleteDept] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const deleteDepartment = (dept) => {
        const departmentObj = typeof dept === 'object' ? dept : department.find(d => (d.id || d._id) === dept) || { id: dept };
        setPendingDeleteDept(departmentObj);
        setDeleteConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!pendingDeleteDept) return;
        setIsDeleting(true);
        const deptId = pendingDeleteDept.id || pendingDeleteDept._id;
        try {
            await api.delete(`/suppliers/supplier-department/${deptId}`);
            setSnackbar({ open: true, message: 'Department deleted successfully', severity: 'success' });
            fetchDepartment();
        } catch (error) {
            console.error("Error deleting department:", error);
            setSnackbar({ open: true, message: 'Failed to delete department', severity: 'error' });
        } finally {
            setIsDeleting(false);
            setDeleteConfirmOpen(false);
            setPendingDeleteDept(null);
        }
    };

    const handleCancelDelete = () => {
        setDeleteConfirmOpen(false);
        setPendingDeleteDept(null);
    };

    return (
        <Box sx={{ p: 2, bgcolor: '#F1F5F9', minHeight: '100vh', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <img src="/assets/supplier.svg" alt="Supplier" style={{ width: '150px', height: '150px', objectFit: 'contain' }} />
                    <Box>
                        <Typography variant="h4" sx={{ 
                            fontWeight: 800, 
                            color: '#1A335E', 
                            mb: 0.5, 
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            textTransform: 'uppercase',
                            letterSpacing: '0.02em'
                        }}>
                            Supplier Department
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#64748B', fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            Define and manage internal departments involved with suppliers
                        </Typography>
                    </Box>
                </Box>
                <Button 
                    variant="contained" 
                    startIcon={<AddIcon />} 
                    onClick={openDialog}
                    sx={{ 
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
                    Add Department
                </Button>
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
                        placeholder="Search departments..."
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
                <Box sx={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: 1,
                    px: 2,
                    py: 0.8,
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    bgcolor: '#F8FAFC'
                }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#64748B', fontSize: '0.8rem' }}>SHOW INACTIVE</Typography>
                    <Switch 
                        size="small"
                        checked={includeInactive} 
                        onChange={handleIncludeInactiveToggle} 
                        sx={{
                            '& .MuiSwitch-switchBase.Mui-checked': {
                                color: '#3B82F6',
                            },
                            '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
                                backgroundColor: '#3B82F6',
                            },
                        }}
                    />
                </Box>
            </Box>

            <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Department Name</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Code</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Description</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Status</TableCell>
                            <TableCell align="right" sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {Array.isArray(department) && department.map((dept) => (
                            <TableRow key={dept.id || dept._id} hover sx={{ '&:hover': { bgcolor: '#F8FAFC' } }}>
                                <TableCell sx={{ fontWeight: 600, color: '#1E293B', fontSize: '0.85rem' }}>{dept.dept_name}</TableCell>
                                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{dept.code}</TableCell>
                                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{dept.description || '—'}</TableCell>
                                <TableCell>
                                    <Chip
                                        label={dept.isActive ? 'Active' : 'Inactive'}
                                        sx={{
                                            backgroundColor: dept.isActive ? '#DCFCE7' : '#F1F5F9',
                                            color: dept.isActive ? '#15803D' : '#64748B',
                                            fontWeight: 700,
                                            fontSize: '0.7rem',
                                            height: '22px',
                                        }}
                                        size="small"
                                    />
                                </TableCell>
                                <TableCell align="right" sx={{ pr: 3 }}>
                                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                                        <div className="relative group flex items-center justify-center">
                                            <IconButton 
                                                size="small" 
                                                onClick={() => handleEditClick(dept)}
                                                sx={{ 
                                                    color: '#0085db',
                                                    backgroundColor: 'rgba(0, 133, 219, 0.08)',
                                                    '&:hover': { backgroundColor: 'rgba(0, 133, 219, 0.15)' }
                                                }}
                                            >
                                                <EditIcon sx={{ fontSize: 18 }} />
                                            </IconButton>
                                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-[#1A335E] text-white text-[11px] font-semibold rounded shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-[9999] scale-90 group-hover:scale-100 origin-bottom">
                                                Edit Department
                                                <div className="absolute top-full left-1/2 -translate-x-1/2 border-[4px] border-transparent border-t-[#1A335E]" />
                                            </div>
                                        </div>

                                        <div className="relative group flex items-center justify-center">
                                            <IconButton 
                                                size="small" 
                                                onClick={() => deleteDepartment(dept.id || dept._id)}
                                                sx={{ 
                                                    color: '#ef4444',
                                                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                                    '&:hover': { backgroundColor: 'rgba(239, 68, 68, 0.15)' }
                                                }}
                                            >
                                                <DeleteIcon sx={{ fontSize: 18 }} />
                                            </IconButton>
                                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-[#1A335E] text-white text-[11px] font-semibold rounded shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-[9999] scale-90 group-hover:scale-100 origin-bottom">
                                                Delete Department
                                                <div className="absolute top-full left-1/2 -translate-x-1/2 border-[4px] border-transparent border-t-[#1A335E]" />
                                            </div>
                                        </div>
                                    </Stack>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>

            {/* Combined Dialog */}
            <Dialog 
                open={dialogOpen || editDialogOpen} 
                onClose={closeDialog}
                PaperProps={{
                    sx: { borderRadius: '16px', p: 1 }
                }}
                maxWidth="md"
                fullWidth
            >
                <DialogTitle sx={{ p: 2, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        {editDialogOpen ? 'Edit Department' : 'Add New Department'}
                    </Typography>
                    <IconButton onClick={closeDialog} size="small" sx={{ color: '#64748B' }}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 2, pt: 1 }}>
                    <Grid container spacing={2.5}>
                        {formError && (
                            <Grid item xs={12}>
                                <Alert severity="error" sx={{ borderRadius: '10px', mb: 2 }}>{formError}</Alert>
                            </Grid>
                        )}
                        <Grid item xs={12} md={6}>
                            <Typography sx={labelStyle}>DEPARTMENT NAME *</Typography>
                            <TextField
                                autoFocus
                                placeholder="Enter department name"
                                fullWidth
                                value={formData.dept_name}
                                onChange={(e) => setFormData({ ...formData, dept_name: e.target.value })}
                                sx={inputBaseStyle}
                            />
                        </Grid>
                        <Grid item xs={12} md={6}>
                            <Typography sx={labelStyle}>DEPARTMENT CODE *</Typography>
                            <TextField
                                placeholder="e.g. FIN, MKT"
                                fullWidth
                                value={formData.code}
                                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                sx={inputBaseStyle}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <Typography sx={labelStyle}>DESCRIPTION</Typography>
                            <TextField
                                placeholder="Enter department description"
                                fullWidth
                                multiline
                                rows={3}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                sx={inputBaseStyle}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography sx={{ ...labelStyle, mb: 0 }}>ACTIVE STATUS</Typography>
                                <Switch 
                                    checked={formData.isActive} 
                                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                                    disabled={saving}
                                    size="small"
                                />
                            </Box>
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
                        disabled={saving}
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
                        {editDialogOpen ? 'Save Changes' : 'Create Department'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={deleteConfirmOpen}
                onClose={handleCancelDelete}
                maxWidth="xs"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
            >
                <DialogTitle sx={{ fontWeight: 800, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    Delete Department?
                </DialogTitle>
                <DialogContent>
                    <Typography sx={{ color: '#64748B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Are you sure you want to delete department <strong>"{pendingDeleteDept?.dept_name || 'this item'}"</strong>? This action cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2, gap: 1 }}>
                    <Button
                        onClick={handleCancelDelete}
                        disabled={isDeleting}
                        sx={{ color: '#64748B', fontWeight: 600, textTransform: 'none' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        onClick={handleConfirmDelete}
                        disabled={isDeleting}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                    >
                        {isDeleting ? 'Deleting...' : 'Delete Department'}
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

export default SupplierDepartment;
