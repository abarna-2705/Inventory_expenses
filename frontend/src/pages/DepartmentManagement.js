import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Alert,
  Box,
  Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
  Divider,
  Fab,
  FormControlLabel,
  Grid,
  IconButton,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  Collapse,
  Pagination,
  MenuItem,
  Select
} from '@mui/material';
import { 
  Edit as EditIcon, 
  Delete as DeleteIcon,
  Close as CloseIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon
} from '@mui/icons-material';
import { 
  Building2, 
  Users, 
  CheckCircle, 
  Plus, 
  Search, 
  XCircle,
  Hash
} from 'lucide-react';
import { departmentAPI } from '../services/api';


const DESIGNATION_LOOKUP = {
  CEO: 'Chief Executive Officer',
  ADMIN: 'Administration Manager',
  SALES: 'Sales Manager',
  HR: 'HR Manager',
  TECH: 'Technical Operation Manager',
  IT: 'IT Manager',
  ACCT: 'Finance Manager',
  DESIGN: 'Graphic Design Manager',
  MKT: 'Marketing Manager',
};

const INITIAL_FORM = {
  id: null,
  name: '',
  code: '',
  description: '',
  isActive: true,
};

const DepartmentManagement = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isStaff = currentUser?.role === 'STAFF';
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [formValues, setFormValues] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [feedback, setFeedback] = useState(null);

  const fetchDepartments = useCallback(
    async (options = {}) => {
      setLoading(true);
      setError(null);

      const showInactive =
        typeof options.includeInactive === 'boolean' ? options.includeInactive : includeInactive;

      try {
        const response = await departmentAPI.getDepartments({ includeInactive: showInactive });
        const list = response.data?.data?.departments || [];
        setDepartments(Array.isArray(list) ? list : []);
      } catch (err) {
        const message = err.response?.data?.message || 'Unable to load departments right now.';
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [includeInactive],
  );

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);


  const filteredDepartments = useMemo(() => {
    return departments.filter(dept => 
      dept.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      dept.code.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [departments, searchQuery]);

  const resolvedDepartments = useMemo(
    () =>
      filteredDepartments.map((department) => ({
        ...department,
        designation: DESIGNATION_LOOKUP[(department.code || '').toUpperCase()] || 'Department Lead',
      })),
    [filteredDepartments],
  );

  const paginatedDepartments = useMemo(() => {
    return resolvedDepartments.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  }, [resolvedDepartments, page, itemsPerPage]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, includeInactive]);

  const resetForm = () => {
    setFormValues(INITIAL_FORM);
  };

  const closeForm = () => {
    if (saving) {
      return;
    }
    setFormOpen(false);
    resetForm();
  };

  const openCreateDialog = () => {
    setFormMode('create');
    resetForm();
    setFormOpen(true);
  };

  const openEditDialog = (department) => {
    setFormMode('edit');
    setFormValues({
      id: department.id,
      name: department.name || '',
      code: (department.code || '').toUpperCase(),
      description: department.description || '',
      isActive: department.isActive !== false,
    });
    setFormOpen(true);
  };

  const handleFormChange = (field) => (event) => {
    const rawValue = field === 'isActive' ? event.target.checked : event.target.value;
    const value = field === 'code' ? rawValue.toUpperCase() : rawValue;
    setFormValues((prev) => ({ ...prev, [field]: value }));
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);

    const payload = {
      name: formValues.name.trim(),
      code: formValues.code.trim().toUpperCase(),
      description: formValues.description.trim() || null,
      isActive: formValues.isActive,
    };

    if (!payload.name || !payload.code) {
      setFeedback({ type: 'error', message: 'Name and code are required.' });
      setSaving(false);
      return;
    }

    try {
      if (formMode === 'create') {
        await departmentAPI.createDepartment(payload);
        setFeedback({ type: 'success', message: 'Department created successfully.' });
      } else {
        await departmentAPI.updateDepartment(formValues.id, payload);
        setFeedback({ type: 'success', message: 'Department updated successfully.' });
      }

      setFormOpen(false);
      resetForm();
      fetchDepartments();
    } catch (err) {
      const message = err.response?.data?.message || 'Unable to save department.';
      setFeedback({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    setDeleting(true);

    try {
      await departmentAPI.deleteDepartment(deleteTarget.id);
      setFeedback({ type: 'success', message: 'Department deleted permanently.' });
      setDeleteTarget(null);
      fetchDepartments();
    } catch (err) {
      const message = err.response?.data?.message || 'Unable to delete department.';
      setFeedback({ type: 'error', message });
    } finally {
      setDeleting(false);
    }
  };

  const handleIncludeInactiveToggle = (event) => {
    const next = event.target.checked;
    setIncludeInactive(next);
    fetchDepartments({ includeInactive: next });
  };



  return (
    <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
      {/* Header Section */}
      <Box sx={{ 
        display: 'flex', 
        flexDirection: { xs: 'column', lg: 'row' },
        justifyContent: 'space-between', 
        alignItems: { xs: 'flex-start', lg: 'center' },
        mb: 4,
        gap: 3
      }}>
        <Box sx={{ 
          display: 'flex', 
          flexDirection: 'row',
          alignItems: 'center', 
          gap: { xs: 2, sm: 3 }, 
          backgroundColor: 'transparent' 
        }}>
          <Box 
            component="img"
            src="/assets/department.svg"
            sx={{ 
              width: { xs: 60, sm: 120 }, 
              height: { xs: 60, sm: 120 }, 
              backgroundColor: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              objectFit: 'contain'
            }} 
          />
          <Box>
            <Typography variant="h4" sx={{ 
              fontWeight: 700, 
              color: '#2A3547', 
              fontFamily: "'Plus Jakarta Sans', sans-serif", 
              lineHeight: 1.2, 
              textTransform: 'uppercase',
              fontSize: { xs: '1.1rem', sm: '1.8rem', md: '2.125rem' },
              whiteSpace: { xs: 'nowrap', sm: 'normal' }
            }}>
              DEPARTMENT MANAGEMENT
            </Typography>
            <Typography variant="body1" sx={{ 
              color: '#5A6A85', 
              fontWeight: 400, 
              mt: 0.5, 
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: { xs: '0.7rem', sm: '1rem' },
              display: { xs: 'none', sm: 'block' }
            }}>
              Organize and manage organizational departments and team structures
            </Typography>
          </Box>
        </Box>
        {
          (currentUser.role==="CEO" && currentUser.role==="ADMIN" && currentUser.role==="MANAGER")?(
        <Stack direction="row" spacing={2.5} sx={{ width: { xs: '100%', lg: 'auto' } }}>
          <Button
            variant="contained"
            fullWidth
            startIcon={<Plus size={20} />}
            onClick={openCreateDialog}
            sx={{
              borderRadius: '12px',
              px: 3.5,
              py: 1.5,
              height: '48px',
              backgroundColor: '#0085db',
              boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
              '&:hover': { backgroundColor: '#006bbd', transform: 'translateY(-2px)' },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '15px',
              fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}
          >
            Add Department
          </Button>
        </Stack>
          ):null
        }
      </Box>


      {/* Main Content mesh-surface */}
      <Box 
        sx={{ 
          backgroundColor: 'transparent', 
          borderRadius: '16px', 
          p: 0, 
        }} 
      >
        <Box 
          sx={{ 
            backgroundColor: 'transparent', 
            borderRadius: '16px', 
            p: 4, 
            border: '1px solid rgba(255, 255, 255, 0.4)',
            mb: 4
          }} 
          className="mesh-surface"
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, color: '#2A3547', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              ALL DEPARTMENTS
            </Typography>
            <FormControlLabel
              control={<Switch checked={includeInactive} onChange={handleIncludeInactiveToggle} />}
              label="Show inactive"
              sx={{ '& .MuiFormControlLabel-label': { fontWeight: 600, color: '#5A6A85', fontSize: '14px' } }}
            />
          </Box>

          <Box sx={{ mb: 4 }}>
            <TextField
              fullWidth
              variant="outlined"
              placeholder="Search by department name or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: <Box sx={{ color: '#5A6A85', mr: 2, display: 'flex' }}><Search size={20} /></Box>
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: '12px',
                  backgroundColor: '#ffffff',
                  '& fieldset': { 
                    borderWidth: '1px !important',
                    borderColor: 'rgba(0, 0, 0, 0.1) !important' 
                  },
                  '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.2) !important' },
                  '&.Mui-focused fieldset': { 
                    borderColor: '#0085db !important',
                    borderWidth: '1px !important'
                  },
                }
              }}
            />
          </Box>

          <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #EAEFF4', borderRadius: '12px', overflow: 'hidden' }}>
            <Table size="small" sx={{ minWidth: { xs: 300, md: 800 } }}>
              <TableHead sx={{ 
                '& .MuiTableCell-head': { 
                  backgroundColor: '#0085db !important', 
                  color: 'white !important',
                  fontWeight: 700,
                  borderBottom: 'none',
                  textTransform: 'uppercase',
                  fontSize: { xs: '11px', md: '13px' },
                  letterSpacing: '0.05em',
                  fontFamily: "'Plus Jakarta Sans', sans-serif"
                } 
              }}>
                <TableRow sx={{ backgroundColor: '#0085db !important' }}>
                  <TableCell sx={{ width: { xs: 50, md: 80 } }}>S.NO</TableCell>
                  <TableCell>NAME</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>CODE</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>DESIGNATION</TableCell>
                  <TableCell>STATUS</TableCell>
                  {!isStaff && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>ACTIONS</TableCell>}
                  <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: 40 }}></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 8 }}>
                      <CircularProgress size={32} />
                    </TableCell>
                  </TableRow>
                ) : error ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Alert severity="error" sx={{ borderRadius: '8px' }}>{error}</Alert>
                    </TableCell>
                  </TableRow>
                ) : resolvedDepartments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 8 }}>
                      <Box sx={{ textAlign: 'center', opacity: 0.5 }}>
                        <Building2 size={48} style={{ marginBottom: '16px' }} />
                        <Typography variant="body1" sx={{ fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                          No departments found matching your search.
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedDepartments.map((department, index) => {
                    const normalizedCode = (department.code || '').toUpperCase();
                    const isProtectedDepartment = normalizedCode === 'CEO';
                    const isExpanded = expandedId === department.id;

                    return (
                      <React.Fragment key={department.id || normalizedCode || index}>
                        <TableRow hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                          <TableCell sx={{ fontWeight: 600, color: '#5A6A85', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '12px', md: '0.875rem' } }}>
                            {(page - 1) * itemsPerPage + index + 1}
                          </TableCell>
                          <TableCell>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '13px', md: '0.9375rem' } }}>
                              {department.name}
                            </Typography>
                            {department.description && (
                              <Typography variant="body2" sx={{ color: '#5A6A85', mt: 0.5, fontSize: { xs: '11px', md: '13px' }, fontFamily: "'Plus Jakarta Sans', sans-serif", display: { xs: 'none', md: 'block' } }}>
                                {department.description}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                            <Chip 
                              label={normalizedCode} 
                              size="small" 
                              sx={{ 
                                bgcolor: '#F2F6FA', 
                                color: '#5D87FF', 
                                fontWeight: 700, 
                                borderRadius: '6px',
                                fontFamily: "'Plus Jakarta Sans', sans-serif"
                              }} 
                            />
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: '#5A6A85', fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            {department.designation}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={department.isActive === false ? 'Inactive' : 'Active'}
                              sx={{
                                fontWeight: 700,
                                borderRadius: '6px',
                                fontFamily: "'Plus Jakarta Sans', sans-serif",
                                bgcolor: department.isActive === false ? '#FDEDE8' : '#E8F7FF',
                                color: department.isActive === false ? '#FA896B' : '#13DEB9',
                                fontSize: { xs: '10px', md: '12px' }
                              }}
                            />
                          </TableCell>
                          {!isStaff && (
                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                              <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
                                <Tooltip title="Edit">
                                  <IconButton 
                                    onClick={() => openEditDialog(department)}
                                    sx={{ 
                                      color: '#5D87FF', 
                                      bgcolor: '#ECF2FF',
                                      '&:hover': { bgcolor: '#DDE7FF' },
                                      width: 32,
                                      height: 32
                                    }}
                                  >
                                    <EditIcon sx={{ fontSize: 16 }} />
                                  </IconButton>
                                </Tooltip>

                                <Tooltip title={isProtectedDepartment ? "Locked" : "Delete"}>
                                  <IconButton
                                    onClick={() => setDeleteTarget(department)}
                                    disabled={isProtectedDepartment}
                                    sx={{ 
                                      color: '#FA896B', 
                                      bgcolor: '#FDEDE8',
                                      '&:hover': { bgcolor: '#FBDDD3' },
                                      '&:disabled': { bgcolor: '#F8FAFC', color: '#CBD5E1' },
                                      width: 32,
                                      height: 32
                                    }}
                                  >
                                    <DeleteIcon sx={{ fontSize: 16 }} />
                                  </IconButton>
                                </Tooltip>
                              </Stack>
                            </TableCell>
                          )}
                          <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                            <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : department.id)}>
                              {isExpanded ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
                            </IconButton>
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={6}>
                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                              <Box sx={{ p: 2, bgcolor: '#f8fafc', display: { xs: 'block', md: 'none' }, borderBottom: '1px solid #e2e8f0' }}>
                                <Grid container spacing={2}>
                                  <Grid item xs={6}>
                                    <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 0.5 }}>CODE</Typography>
                                    <Chip 
                                      label={normalizedCode} 
                                      size="small" 
                                      sx={{ 
                                        bgcolor: '#F2F6FA', 
                                        color: '#5D87FF', 
                                        fontWeight: 700, 
                                        borderRadius: '6px'
                                      }} 
                                    />
                                  </Grid>
                                  <Grid item xs={6}>
                                    <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 0.5 }}>DESIGNATION</Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{department.designation}</Typography>
                                  </Grid>
                                  {department.description && (
                                    <Grid item xs={12}>
                                      <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 0.5 }}>DESCRIPTION</Typography>
                                      <Typography variant="body2" sx={{ color: '#5A6A85' }}>{department.description}</Typography>
                                    </Grid>
                                  )}
                                  {!isStaff && (
                                    <Grid item xs={12}>
                                      <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 1 }}>ACTIONS</Typography>
                                      <Stack direction="row" spacing={1}>
                                        <Button size="small" variant="outlined" startIcon={<EditIcon sx={{ fontSize: 14 }} />} onClick={() => openEditDialog(department)}>Edit</Button>
                                        <Button 
                                          size="small" 
                                          variant="outlined" 
                                          color="error" 
                                          startIcon={<DeleteIcon sx={{ fontSize: 14 }} />} 
                                          disabled={isProtectedDepartment}
                                          onClick={() => setDeleteTarget(department)}
                                        >
                                          Delete
                                        </Button>
                                      </Stack>
                                    </Grid>
                                  )}
                                </Grid>
                              </Box>
                            </Collapse>
                          </TableCell>
                        </TableRow>
                      </React.Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <Box sx={{
            p: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            bgcolor: 'white',
            border: '1px solid #EAEFF4',
            borderTop: 'none',
            borderRadius: '0 0 12px 12px'
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 600 }}>Rows per page:</Typography>
              <Select
                value={itemsPerPage}
                onChange={(e) => { setItemsPerPage(e.target.value); setPage(1); }}
                variant="outlined"
                size="small"
                sx={{ borderRadius: '8px', minWidth: '70px', fontWeight: 600 }}
              >
                {[5, 10, 50, 100].map(val => <MenuItem key={val} value={val}>{val}</MenuItem>)}
              </Select>
            </Box>
            <Pagination
              count={Math.ceil(resolvedDepartments.length / itemsPerPage)}
              page={page}
              onChange={(e, v) => setPage(v)}
              color="primary"
              shape="rounded"
              sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
            />
          </Box>
        </Box>
      </Box>

      {/* Dialogs */}
      <Dialog 
        open={formOpen} 
        onClose={saving ? undefined : closeForm} 
        fullWidth 
        maxWidth="sm" 
        component="form" 
        onSubmit={handleFormSubmit}
        PaperProps={{
          sx: { borderRadius: '16px', p: 1 }
        }}
      >
        <DialogTitle sx={{ 
          fontWeight: 800, 
          color: '#2A3547', 
          fontSize: '1.25rem', 
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          {formMode === 'create' ? 'Create New Department' : 'Edit Department Details'}
          <IconButton 
            onClick={closeForm} 
            size="small" 
            sx={{ color: '#5A6A85' }}
            disabled={saving}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ py: 2 }}>
          <Grid container spacing={2.5} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Department Name"
                placeholder="e.g. Information Technology"
                value={formValues.name}
                onChange={handleFormChange('name')}
                fullWidth
                required
                disabled={saving}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Short Code"
                placeholder="e.g. IT"
                value={formValues.code}
                onChange={handleFormChange('code')}
                fullWidth
                required
                inputProps={{ maxLength: 10, style: { textTransform: 'uppercase' } }}
                disabled={saving}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Description"
                placeholder="Briefly describe the department's role..."
                value={formValues.description}
                onChange={handleFormChange('description')}
                fullWidth
                multiline
                minRows={3}
                disabled={saving}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <Box sx={{ p: 2, bgcolor: '#F8FAFC', borderRadius: '8px', border: '1px solid #EAEFF4' }}>
                <FormControlLabel
                  control={<Switch checked={formValues.isActive} onChange={handleFormChange('isActive')} disabled={saving} />}
                  label={
                    <Box>
                      <Typography sx={{ fontWeight: 700, color: '#2A3547', fontSize: '0.9rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Active Status
                      </Typography>
                      <Typography sx={{ color: '#5A6A85', fontSize: '0.8rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Determines if this department is visible in selection menus
                      </Typography>
                    </Box>
                  }
                />
              </Box>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3, gap: 1 }}>
          <Button 
            onClick={closeForm} 
            disabled={saving} 
            sx={{ 
              borderRadius: '8px', 
              textTransform: 'none', 
              fontWeight: 600, 
              color: '#5A6A85',
              px: 3
            }}
          >
            Cancel
          </Button>
          <Button 
            type="submit" 
            variant="contained" 
            disabled={saving}
            sx={{ 
              borderRadius: '8px', 
              textTransform: 'none', 
              fontWeight: 600, 
              bgcolor: '#0085db',
              px: 4,
              boxShadow: 'none',
              '&:hover': { bgcolor: '#006bbd', boxShadow: 'none' }
            }}
          >
            {saving ? 'Saving...' : 'Save Department'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog 
        open={Boolean(deleteTarget)} 
        onClose={deleting ? undefined : () => setDeleteTarget(null)} 
        maxWidth="xs" 
        fullWidth
        PaperProps={{
          sx: { borderRadius: '16px' }
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          Delete Department
        </DialogTitle>
        <DialogContent dividers sx={{ borderColor: '#EAEFF4' }}>
          <Typography sx={{ color: '#5A6A85', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {`Are you sure you want to permanently delete the `}
            <span style={{ fontWeight: 700, color: '#2A3547' }}>{deleteTarget?.name}</span>
            {` department? This action cannot be undone.`}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, gap: 1 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting} sx={{ textTransform: 'none', fontWeight: 600 }}>
            Cancel
          </Button>
          <Button 
            onClick={handleDelete} 
            color="error" 
            variant="contained" 
            disabled={deleting}
            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600, bgcolor: '#FA896B', boxShadow: 'none', '&:hover': { bgcolor: '#d32f2f' } }}
          >
            {deleting ? 'Deleting...' : 'Yes, Delete Permanently'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(feedback)}
        autoHideDuration={4000}
        onClose={() => setFeedback(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {feedback ? (
          <Alert severity={feedback.type} onClose={() => setFeedback(null)} sx={{ width: '100%', borderRadius: '12px', fontWeight: 600 }}>
            {feedback.message}
          </Alert>
        ) : null}
      </Snackbar>
    </Box>
  );
};

export default React.memo(DepartmentManagement);
