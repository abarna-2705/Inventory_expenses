import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon
} from '@mui/icons-material';
import { fetchSuppliers, createSupplier, updateSupplier, deleteSupplier, clearError } from '../store/slices/supplierSlice';
import InputAdornment from '@mui/material/InputAdornment';
import api from '../services/api';

const phoneRegex = /^[+]?\d{7,16}$/;
const pincodeRegex = /^[1-9][0-9]{5}$/;

const initialFormState = {
  name: '',
  category: [],
  department: '',
  contactPerson: '',
  phone: '',
  email: '',
  location: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  country: 'India',
  gstNumber: '',
  panNumber: '',
  paymentTerms: '30 days',
  creditLimit: ''
};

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

const SupplierManagement = () => {
  const dispatch = useDispatch();
  const { suppliers, loading, error, pagination } = useSelector((state) => state.suppliers);
  const { user } = useSelector((state) => state.auth);

  const supplierList = useMemo(() => (Array.isArray(suppliers) ? suppliers : []), [suppliers]);

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState(null);
  const [supplierCategories, setSupplierCategories] = useState([]);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [catSearch, setCatSearch] = useState('');

  useEffect(() => {
    api.get('/supplierAuth/categories').then(res => {
      if (res.data?.success) setSupplierCategories(res.data.data.supplierCategories || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('.custom-dropdown')) setCatDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const buildQuery = useCallback(() => {
    const params = {
      page: page + 1,
      limit: rowsPerPage,
      active: showInactive ? 'false' : 'true',
      sortBy: 'name',
      sortOrder: 'ASC'
    };
    const trimmedSearch = searchTerm.trim();
    if (trimmedSearch) {
      params.search = trimmedSearch;
    }
    return params;
  }, [page, rowsPerPage, showInactive, searchTerm]);

  const refreshSuppliers = useCallback(() => {
    dispatch(fetchSuppliers(buildQuery()));
  }, [dispatch, buildQuery]);

  useEffect(() => {
    refreshSuppliers();
  }, [refreshSuppliers]);

  useEffect(() => () => {
    dispatch(clearError());
  }, [dispatch]);

  const canManage = ['CEO', 'ADMIN', 'MANAGER'].includes(user?.role?.toUpperCase());

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
    setPage(0);
  };

  const handleToggleInactive = (event) => {
    setShowInactive(event.target.checked);
    setPage(0);
  };

  const openDialog = (supplier = null) => {
    if (supplier) {
      setEditingSupplier(supplier);
      setFormData({
        name: supplier.name || '',
        category: Array.isArray(supplier.categoryIds) && supplier.categoryIds.length > 0
          ? supplier.categoryIds
          : [],
        department: supplier.department || user?.department || '',
        contactPerson: supplier.contactPerson || '',
        phone: supplier.contactNumber || supplier.phone || '',
        email: supplier.email || '',
        location: supplier.location || '',
        address: supplier.address || '',
        city: supplier.city || '',
        state: supplier.state || '',
        pincode: supplier.pincode || '',
        country: supplier.country || 'India',
        gstNumber: supplier.gstNumber || '',
        panNumber: supplier.panNumber || '',
        paymentTerms: supplier.paymentTerms || '30 days',
        creditLimit: supplier.creditLimit !== null && supplier.creditLimit !== undefined ? String(supplier.creditLimit) : ''
      });
    } else {
      setEditingSupplier(null);
      setFormData({
        ...initialFormState,
        department: user?.department || ''
      });
    }
    setFormError(null);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingSupplier(null);
    setFormData(initialFormState);
    setFormError(null);
    setCatDropdownOpen(false);
    setCatSearch('');
  };

  const sanitizePayload = (data) => {
    const payload = {
      name: data.name?.trim(),
      category: data.category,
      department: data.department?.trim(),
      contactPerson: data.contactPerson?.trim(),
      phone: data.phone?.trim(),
      email: data.email?.trim(),
      location: data.location?.trim(),
      address: data.address?.trim(),
      city: data.city?.trim(),
      state: data.state?.trim(),
      pincode: data.pincode?.trim(),
      country: data.country?.trim() || 'India',
      gstNumber: data.gstNumber?.trim(),
      panNumber: data.panNumber?.trim(),
      paymentTerms: data.paymentTerms?.trim() || '30 days',
      creditLimit: data.creditLimit !== '' ? Number(data.creditLimit) : undefined
    };

    return Object.fromEntries(
      Object.entries(payload).filter(([key, value]) => {
        if (['creditLimit'].includes(key)) {
          return value !== undefined && !Number.isNaN(value);
        }
        return value !== undefined && value !== '';
      })
    );
  };

  const validateForm = () => {
    if (!formData.name.trim() || formData.category.length === 0 || !formData.department.toString().trim()) {
      return 'Company name, category, and department are required.';
    }
    if (!formData.phone.trim() || !phoneRegex.test(formData.phone.trim())) {
      return 'Please provide a valid contact number.';
    }
    if (!formData.location.trim()) {
      return 'Location is required.';
    }
    if (formData.pincode && !pincodeRegex.test(formData.pincode.trim())) {
      return 'Please provide a valid pincode.';
    }
    return null;
  };

  const handleSubmit = async () => {
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    try {
      const payload = sanitizePayload(formData);
      if (editingSupplier) {
        await dispatch(updateSupplier({ id: editingSupplier.id || editingSupplier._id, supplierData: payload })).unwrap();
      } else {
        await dispatch(createSupplier(payload)).unwrap();
        setPage(0);
      }
      closeDialog();
      refreshSuppliers();
    } catch (err) {
      setFormError(typeof err === 'string' ? err : 'Failed to save supplier. Please try again.');
    }
  };

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDeleteSupplier, setPendingDeleteSupplier] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteSupplier = (supplier) => {
    const supplierObj = typeof supplier === 'object' ? supplier : supplierList.find(s => (s.id || s._id) === supplier) || { id: supplier };
    setPendingDeleteSupplier(supplierObj);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteSupplier) return;
    setIsDeleting(true);
    const id = pendingDeleteSupplier.id || pendingDeleteSupplier._id;
    try {
      await dispatch(deleteSupplier(id)).unwrap();
      refreshSuppliers();
    } catch (err) {
      setFormError(typeof err === 'string' ? err : 'Failed to deactivate supplier.');
    } finally {
      setIsDeleting(false);
      setDeleteConfirmOpen(false);
      setPendingDeleteSupplier(null);
    }
  };

  const handleCancelDelete = () => {
    setDeleteConfirmOpen(false);
    setPendingDeleteSupplier(null);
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
                            All Suppliers
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#64748B', fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            Manage and monitor your trusted supplier network
                        </Typography>
                    </Box>
                </Box>
        {canManage && (
          <Button 
            variant="contained" 
            startIcon={<AddIcon />} 
            onClick={() => openDialog()}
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
            Add Supplier
          </Button>
        )}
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
            placeholder="Search by company name, category, or location..."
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
            checked={showInactive} 
            onChange={handleToggleInactive} 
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

      <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Company Name</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Category</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Department</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Contact Person</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Phone</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Email</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Location</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Rating</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Status</TableCell>
              {canManage && <TableCell align="right" sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {supplierList.map((supplier) => (
              <TableRow key={supplier.id || supplier._id} hover sx={{ '&:hover': { bgcolor: '#F8FAFC' } }}>
                <TableCell sx={{ fontWeight: 600, color: '#1E293B', fontSize: '0.85rem' }}>{supplier.name}</TableCell>
                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{supplier.category}</TableCell>
                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{supplier.department}</TableCell>
                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{supplier.contactPerson || '—'}</TableCell>
                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{supplier.contactNumber || supplier.phone || '—'}</TableCell>
                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{supplier.email || '—'}</TableCell>
                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{supplier.location || '—'}</TableCell>
                <TableCell sx={{ color: '#475569', fontSize: '0.85rem' }}>{supplier.rating !== undefined ? supplier.rating : '—'}</TableCell>
                <TableCell>
                  <Chip
                    label={supplier.isActive ? 'Active' : 'Inactive'}
                    sx={{
                      backgroundColor: supplier.isActive ? '#DCFCE7' : '#F1F5F9',
                      color: supplier.isActive ? '#15803D' : '#64748B',
                      fontWeight: 700,
                      fontSize: '0.7rem',
                      height: '22px',
                    }}
                    size="small"
                  />
                </TableCell>
                {canManage && (
                  <TableCell align="right" sx={{ pr: 3 }}>
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      {/* Edit Tooltip */}
                      <div className="relative group flex items-center justify-center">
                        <IconButton 
                          size="small" 
                          onClick={() => openDialog(supplier)}
                          sx={{ 
                            color: '#0085db',
                            backgroundColor: 'rgba(0, 133, 219, 0.08)',
                            '&:hover': { backgroundColor: 'rgba(0, 133, 219, 0.15)' }
                          }}
                        >
                          <EditIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-[#1A335E] text-white text-[11px] font-semibold rounded shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-[9999] scale-90 group-hover:scale-100 origin-bottom">
                          Edit Supplier
                          <div className="absolute top-full left-1/2 -translate-x-1/2 border-[4px] border-transparent border-t-[#1A335E]" />
                        </div>
                      </div>

                      {/* Deactivate Tooltip */}
                      <div className="relative group flex items-center justify-center">
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteSupplier(supplier)}
                          disabled={!supplier.isActive}
                          sx={{ 
                            color: '#ef4444',
                            backgroundColor: 'rgba(239, 68, 68, 0.08)',
                            '&:hover': { backgroundColor: 'rgba(239, 68, 68, 0.15)' },
                            '&.Mui-disabled': { color: '#CBD5E1', backgroundColor: '#F1F5F9' }
                          }}
                        >
                          <DeleteIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-[#1A335E] text-white text-[11px] font-semibold rounded shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-[9999] scale-90 group-hover:scale-100 origin-bottom">
                          {supplier.isActive ? 'Deactivate' : 'Already inactive'}
                          <div className="absolute top-full left-1/2 -translate-x-1/2 border-[4px] border-transparent border-t-[#1A335E]" />
                        </div>
                      </div>
                    </Stack>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {loading && supplierList.length === 0 && (
              <TableRow>
                <TableCell colSpan={canManage ? 10 : 9} align="center">
                  Loading suppliers...
                </TableCell>
              </TableRow>
            )}
            {!loading && supplierList.length === 0 && (
              <TableRow>
                <TableCell colSpan={canManage ? 10 : 9} align="center">
                  No suppliers found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={pagination?.totalSuppliers ?? supplierList.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </TableContainer>

      <Dialog 
        open={dialogOpen} 
        onClose={closeDialog} 
        maxWidth="md" 
        fullWidth
        PaperProps={{
          sx: { borderRadius: '16px', p: 1 }
        }}
      >
        <DialogTitle sx={{ p: 2, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
          </Typography>
          <IconButton onClick={closeDialog} size="small" sx={{ color: '#64748B' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 2, pt: 1 }}>
          <Grid container spacing={2.5}>
            {formError && (
              <Grid item xs={12}>
                <Alert severity="error" sx={{ borderRadius: '10px' }}>{formError}</Alert>
              </Grid>
            )}
            
            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>COMPANY NAME *</Typography>
              <TextField
                placeholder="Enter company name"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>
            
            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>CATEGORY *</Typography>
              <div className="relative w-full custom-dropdown">
                <button
                  type="button"
                  onClick={() => { setCatDropdownOpen(o => !o); setCatSearch(''); }}
                  style={{
                    width: '100%', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8,
                    padding: '9px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    cursor: 'pointer', fontSize: '0.875rem', color: formData.category.length > 0 ? '#1E293B' : '#94A3B8'
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {formData.category.length > 0
                      ? formData.category.map(id => supplierCategories.find(c => c.id === id)?.name).filter(Boolean).join(', ')
                      : 'Select categories…'}
                  </span>
                  <svg style={{ width: 16, height: 16, flexShrink: 0, transform: catDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} fill="none" stroke="#94A3B8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {catDropdownOpen && (
                  <div style={{ position: 'absolute', zIndex: 999, width: '100%', background: '#fff', border: '1px solid #E2E8F0', borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', marginTop: 4 }}>
                    <div style={{ padding: '8px', borderBottom: '1px solid #F1F5F9' }}>
                      <input
                        autoFocus
                        type="text"
                        placeholder="Search…"
                        value={catSearch}
                        onChange={e => setCatSearch(e.target.value)}
                        style={{ width: '100%', border: '1px solid #E2E8F0', borderRadius: 6, padding: '6px 10px', fontSize: '0.8rem', outline: 'none' }}
                      />
                    </div>
                    <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                      {supplierCategories.filter(c => c.name.toLowerCase().includes(catSearch.toLowerCase())).map(cat => {
                        const sel = formData.category.includes(cat.id);
                        return (
                          <button key={cat.id} type="button" onClick={() => {
                            setFormData(prev => ({
                              ...prev,
                              category: sel ? prev.category.filter(id => id !== cat.id) : [...prev.category, cat.id]
                            }));
                          }}
                            style={{ width: '100%', textAlign: 'left', padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 10, background: sel ? '#EFF6FF' : 'transparent', cursor: 'pointer', fontSize: '0.85rem', color: sel ? '#2563EB' : '#374151', border: 'none', borderBottom: '1px solid #F8FAFC' }}>
                            <span style={{ width: 16, height: 16, border: `2px solid ${sel ? '#2563EB' : '#D1D5DB'}`, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: sel ? '#2563EB' : 'transparent' }}>
                              {sel && <svg style={{ width: 10, height: 10 }} fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                            </span>
                            {cat.name}
                          </button>
                        );
                      })}
                    </div>
                    {formData.category.length > 0 && (
                      <div style={{ padding: '6px 14px', borderTop: '1px solid #F1F5F9', background: '#FAFAFA' }}>
                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, category: [] }))} style={{ fontSize: '0.75rem', color: '#EF4444', fontWeight: 600, border: 'none', background: 'transparent', cursor: 'pointer' }}>Clear all</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>DEPARTMENT *</Typography>
              <TextField
                placeholder="Associated department"
                value={formData.department}
                onChange={(e) => setFormData((prev) => ({ ...prev, department: e.target.value }))}
                fullWidth
                disabled={!canManage}
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>CONTACT PERSON</Typography>
              <TextField
                placeholder="Name of contact person"
                value={formData.contactPerson}
                onChange={(e) => setFormData((prev) => ({ ...prev, contactPerson: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>PHONE NUMBER *</Typography>
              <TextField
                placeholder="Enter contact number"
                value={formData.phone}
                onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>EMAIL ADDRESS</Typography>
              <TextField
                placeholder="example@company.com"
                value={formData.email}
                onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                fullWidth
                type="email"
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>LOCATION *</Typography>
              <TextField
                placeholder="City or primary location"
                value={formData.location}
                onChange={(e) => setFormData((prev) => ({ ...prev, location: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>ADDRESS</Typography>
              <TextField
                placeholder="Full office address"
                value={formData.address}
                onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Typography sx={labelStyle}>CITY</Typography>
              <TextField
                placeholder="City"
                value={formData.city}
                onChange={(e) => setFormData((prev) => ({ ...prev, city: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Typography sx={labelStyle}>STATE</Typography>
              <TextField
                placeholder="State"
                value={formData.state}
                onChange={(e) => setFormData((prev) => ({ ...prev, state: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Typography sx={labelStyle}>PINCODE</Typography>
              <TextField
                placeholder="6-digit code"
                value={formData.pincode}
                onChange={(e) => setFormData((prev) => ({ ...prev, pincode: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>COUNTRY</Typography>
              <TextField
                placeholder="India"
                value={formData.country}
                onChange={(e) => setFormData((prev) => ({ ...prev, country: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>GST NUMBER</Typography>
              <TextField
                placeholder="Enter GSTIN"
                value={formData.gstNumber}
                onChange={(e) => setFormData((prev) => ({ ...prev, gstNumber: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>PAN NUMBER</Typography>
              <TextField
                placeholder="Enter PAN"
                value={formData.panNumber}
                onChange={(e) => setFormData((prev) => ({ ...prev, panNumber: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>PAYMENT TERMS</Typography>
              <TextField
                placeholder="e.g. 30 days"
                value={formData.paymentTerms}
                onChange={(e) => setFormData((prev) => ({ ...prev, paymentTerms: e.target.value }))}
                fullWidth
                sx={inputBaseStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography sx={labelStyle}>CREDIT LIMIT</Typography>
              <TextField
                placeholder="Enter limit amount"
                value={formData.creditLimit}
                onChange={(e) => setFormData((prev) => ({ ...prev, creditLimit: e.target.value }))}
                fullWidth
                type="number"
                sx={inputBaseStyle}
              />
            </Grid>
          </Grid>
          <Box sx={{ height: '20px' }} /> {/* Small spacer */}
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
            onClick={handleSubmit} 
            disabled={loading}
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
            {editingSupplier ? 'Update Supplier' : 'Create Supplier'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete / Deactivate Confirmation Dialog */}
      <Dialog
        open={deleteConfirmOpen}
        onClose={handleCancelDelete}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          Deactivate Supplier?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: '#64748B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Are you sure you want to deactivate <strong>"{pendingDeleteSupplier?.name || 'this supplier'}"</strong>? They will no longer appear in active lists.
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
            {isDeleting ? 'Deactivating...' : 'Deactivate'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default React.memo(SupplierManagement);
