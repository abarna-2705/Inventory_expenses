import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography, Collapse,
  useMediaQuery
} from '@mui/material';
import Autocomplete from '@mui/material/Autocomplete';
import { alpha } from '@mui/material/styles';
import { Add as PlusIcon, Delete as DeleteIcon, Edit as EditIcon, LockReset as LockResetIcon, Search as SearchIcon, Info as InfoIcon, CheckCircle as CheckCircleIcon, Cancel as CancelIcon, Close as CloseIcon, Visibility as VisibilityIcon, VisibilityOff as VisibilityOffIcon, KeyboardArrowDown as KeyboardArrowDownIcon, KeyboardArrowUp as KeyboardArrowUpIcon } from '@mui/icons-material';
import { fetchUsers, createUser, updateUser, deactivateUser, permanentDeleteUser, clearError, setFilters, resetUserPassword } from '../store/slices/userSlice';
import { syncCurrentUser } from '../store/slices/authSlice';
import api, { departmentAPI } from '../services/api';

const ROLE_OPTIONS = [
  { value: 'CEO', label: 'CEO' },
  { value: 'ADMIN', label: 'Administrator' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'STAFF', label: 'Staff' }
];

const MODULE_PERMISSION_OPTIONS = [
  { value: 'INVENTORY', label: 'Inventory' },
  { value: 'EXPENSES', label: 'Expenses' },
  { value: 'BOTH', label: 'Inventory & Expenses' },
];

const STATUS_FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'pending', label: 'Pending Approval' },
  { value: 'all', label: 'All' },
];

const initialFormState = {
  firstName: '',
  lastName: '',
  email: '',
  username: '',
  password: '',
  role: 'STAFF',
  modulePermission: 'INVENTORY',
  department: '',
  location: '',
  managerType: '',
  managerId: '',
  phone: '',
  isActive: true,
};

const CustomEditIcon = ({ size = 24, color = "currentColor", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    {...props}
  >
    <g fill="none" stroke={color} strokeWidth="1.5">
      <path strokeLinecap="round" d="M22 10.5V12c0 4.714 0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12s0-7.071 1.464-8.536C4.93 2 7.286 2 12 2h1.5" opacity="0.5" />
      <path d="m17.3 2.806l-.648.65l-5.965 5.964c-.404.404-.606.606-.78.829q-.308.395-.524.848c-.121.255-.211.526-.392 1.068L8.412 13.9l-.374 1.123a.742.742 0 0 0 .94.939l1.122-.374l1.735-.579c.542-.18.813-.27 1.068-.392q.453-.217.848-.524c.223-.174.425-.376.83-.78l5.964-5.965l.649-.649A2.753 2.753 0 0 0 17.3 2.806Z" />
      <path d="M16.652 3.455s.081 1.379 1.298 2.595c1.216 1.217 2.595 1.298 2.595 1.298M10.1 15.588L8.413 13.9" opacity="0.5" />
    </g>
  </svg>
);

const CustomDeleteIcon = ({ size = 24, color = "currentColor", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    {...props}
  >
    <g fill="none" stroke={color} strokeWidth="1.5">
      <path strokeLinecap="round" d="M20.5 6h-17m15.333 2.5l-.46 6.9c-.177 2.654-.265 3.981-1.13 4.79s-2.195.81-4.856.81h-.774c-2.66 0-3.99 0-4.856-.81c-.865-.809-.953-2.136-1.13-4.79l-.46-6.9" />
      <path strokeLinecap="round" d="m9.5 11l.5 5m4.5-5l-.5 5" opacity="0.5" />
      <path d="M6.5 6h.11a2 2 0 0 0 1.83-1.32l.034-.103l.097-.291c.083-.249.125-.373.18-.479a1.5 1.5 0 0 1 1.094-.788C9.962 3 10.093 3 10.355 3h3.29c.262 0 .393 0 .51.019a1.5 1.5 0 0 1 1.094.788c.055.106.097.23.18.479l.097.291A2 2 0 0 0 17.5 6" opacity="0.5" />
    </g>
  </svg>
);

const CustomPermanentDeleteIcon = ({ size = 24, color = "currentColor", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    {...props}
  >
    <g fill="none" stroke={color} strokeWidth="1.5">
      <path strokeLinecap="round" d="M20.5 6h-17m15.333 2.5l-.46 6.9c-.177 2.654-.265 3.981-1.13 4.79s-2.195.81-4.856.81h-.774c-2.66 0-3.99 0-4.856-.81c-.865-.809-.953-2.136-1.13-4.79l-.46-6.9" />
      <path strokeLinecap="round" d="M6.5 6h.11a2 2 0 0 0 1.83-1.32l.034-.103l.097-.291c.083-.249.125-.373.18-.479a1.5 1.5 0 0 1 1.094-.788C9.962 3 10.093 3 10.355 3h3.29c.262 0 .393 0 .51.019a1.5 1.5 0 0 1 1.094.788c.055.106.097.23.18.479l.097.291A2 2 0 0 0 17.5 6" opacity="0.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m10 11l4 4m0-4l-4 4" />
    </g>
  </svg>
);

const CustomResetIcon = ({ size = 24, color = "currentColor", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    {...props}
  >
    <g fill="none" stroke={color} strokeWidth="1.5">
      <path strokeLinecap="round" d="M4 12.875C4 16.81 7.134 20 11 20c3.866 0 7-3.19 7-7.125s-3.134-7.125-7-7.125H3" opacity="0.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m5.5 8.5l-3-3l3-3" />
      <path d="M11 15v-4" strokeLinecap="round" opacity="0.5" />
      <circle cx="11" cy="9" r="0.5" fill={color} />
    </g>
  </svg>
);

const StatCard = ({ title, value, icon, cornerPatternColor = '#ffae1f', isUltraCompact = false }) => {
  return (
    <Card
      elevation={0}
      sx={{
        height: '100%',
        minHeight: isUltraCompact ? '100px' : '160px',
        bgcolor: '#0085db',
        color: 'white',
        borderRadius: isUltraCompact ? '14px' : '24px',
        position: 'relative',
        overflow: 'hidden',
        transition: 'all 0.3s ease',
        flex: 1,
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
          width: isUltraCompact ? '60px' : '110px',
          height: isUltraCompact ? '60px' : '110px',
          pointerEvents: 'none',
        }}
      >
        <svg width={isUltraCompact ? 60 : 110} height={isUltraCompact ? 60 : 110} viewBox="0 0 110 110" fill="none" style={{ position: 'absolute', top: -10, right: -10, opacity: 0.15 }}>
          <path d="M110 0C110 0 90 5 70 30C50 55 50 85 70 100C90 115 110 110 110 110V0Z" fill="white" />
        </svg>
        <svg width={isUltraCompact ? 50 : 90} height={isUltraCompact ? 55 : 100} viewBox="0 0 90 100" fill="none" style={{ position: 'absolute', top: 0, right: 0 }}>
          <path d="M90 0C90 0 75 0 60 15C45 30 45 60 60 80C75 100 90 100 90 100V0Z" fill={cornerPatternColor} />
          <path d="M90 0C90 0 80 5 70 20C60 35 60 55 70 70C80 85 90 85 90 85V0Z" fill="white" opacity="0.1" />
        </svg>
      </Box>

      <CardContent sx={{
        position: 'relative',
        zIndex: 1,
        p: isUltraCompact ? '10px !important' : '24px',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: isUltraCompact ? 'center' : 'flex-start',
      }}>

        {isUltraCompact ? (
          // ✅ UltraCompact Layout: Icon + Number in row, Title below
          <>
            <Box sx={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 1,
              mb: 0.8,
            }}>
              {/* Icon */}
              <Box sx={{
                width: 28,
                height: 28,
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: 'transparent',
                border: '2px solid rgba(255,255,255,0.6)',
                flexShrink: 0,
                '& svg': { fontSize: 15, color: 'white' }
              }}>
                {icon}
              </Box>

              {/* Number */}
              <Typography sx={{
                fontWeight: 700,
                fontSize: '20px',
                lineHeight: 1,
                fontFamily: "'Plus Jakarta Sans', sans-serif"
              }}>
                {value}
              </Typography>
            </Box>

            {/* Title below */}
            <Typography variant="body2" sx={{
              opacity: 0.9,
              fontWeight: 600,
              fontSize: '9px',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              textTransform: 'uppercase',
              letterSpacing: '0.03em'
            }}>
              {title}
            </Typography>
          </>

        ) : (
          // ✅ Normal Layout: original design
          <>
            <Box sx={{
              width: 40,
              height: 40,
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'transparent',
              border: '2px solid rgba(255,255,255,0.6)',
              mb: 3,
              '& svg': { fontSize: 22, color: 'white' }
            }}>
              {icon}
            </Box>

            <Box sx={{ mt: 'auto' }}>
              <Typography sx={{
                fontWeight: 700,
                fontSize: '28px',
                lineHeight: 1,
                mb: 0.5,
                fontFamily: "'Plus Jakarta Sans', sans-serif"
              }}>
                {value}
              </Typography>
              <Typography variant="body2" sx={{
                opacity: 0.9,
                fontWeight: 600,
                fontSize: '14px',
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                textTransform: 'uppercase',
                letterSpacing: '0.03em'
              }}>
                {title}
              </Typography>
            </Box>
          </>
        )}

      </CardContent>
    </Card>
  );
};

const UserManagement = () => {
  const dispatch = useDispatch();
  const { users, pagination, filters, loading, saving, error, resettingUserId } = useSelector((state) => state.users);
  const { user: currentUser } = useSelector((state) => state.auth);

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [departments, setDepartments] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetError, setResetError] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const isUltraCompact = useMediaQuery('(max-width:400px)');

  const handleSnackbarClose = (event, reason) => {
    if (reason === 'clickaway') return;
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  useEffect(() => {
    if (error) {
      setSnackbar({ open: true, message: typeof error === 'string' ? error : 'An error occurred', severity: 'error' });
    }
  }, [error]);


  const [managerOptions, setManagerOptions] = useState([]);
  const [openDropdown, setOpenDropdown] = useState(null); // 'role', 'department', 'status', 'managerType', 'managerId'
  const [searchTerms, setSearchTerms] = useState({ role: '', department: '', status: '', managerType: '', managerId: '' });

  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  const SORT_OPTIONS = [
    { value: 'name', label: 'Name' },
    { value: 'role', label: 'Role' },
    { value: 'department', label: 'Department' },
    { value: 'status', label: 'Status' },
    { value: 'lastLogin', label: 'Last Login' },
  ];

  // Styles for Tailwind Dropdowns
  const dropdownPanelStyle = "absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-[8px] shadow-2xl z-[100] overflow-hidden";
  const dropdownTriggerStyle = "w-full flex items-center justify-between px-3 py-1.5 border border-black/20 rounded-[8px] bg-[#F8FAFC] text-gray-700 hover:border-gray-400 focus:outline-none focus:border-[#0085db] focus:ring-2 focus:ring-[#0085db]/10 transition-all duration-200 h-[40px] text-sm";
  const dropdownItemStyle = "w-full text-left px-4 py-2 text-sm font-medium transition-all duration-75 hover:bg-[#0085db] hover:text-white text-gray-700 flex items-center gap-2";
  const dropdownSearchInputStyle = "w-full px-3 py-2 text-sm border-b border-gray-100 focus:outline-none focus:bg-gray-50 placeholder:text-gray-400 font-medium";

  const MANAGER_TYPE_OPTIONS = [
    { value: 'REPORTING_MANAGER', label: 'Reporting Manager' },
    { value: 'MANAGER', label: 'Manager' }
  ];

  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'CEO';
  const currentUserDepartment = currentUser?.department || '';
  const isCEO = currentUser?.role === "CEO";
  const isStaff = currentUser?.role === 'STAFF';
  const isManager = currentUser?.role === 'MANAGER';

  const loadUsers = useCallback(() => {
    const params = {
      page: page + 1,
      limit: rowsPerPage,
      status: filters.status || 'all',
    };

    if (filters.search) params.search = filters.search;
    if (filters.role) params.role = filters.role;

    // Managers are always scoped to their own department; only admin/CEO can pick freely
    if (isManager) {
      params.department = currentUserDepartment;
    } else if (filters.department) {
      params.department = filters.department;
    }

    dispatch(fetchUsers(params));
  }, [dispatch, page, rowsPerPage, filters, isManager, currentUserDepartment]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const response = await departmentAPI.getDepartments({ includeInactive: true });
        const list = response.data?.data?.departments || [];
        const names = list
          .map((department) => department?.name)
          .filter(Boolean)
          .filter((value, index, self) => self.indexOf(value) === index);
        setDepartments(names);
      } catch (err) {
        // Swallow department load errors; UI will simply show empty dropdown.
      }
    };

    fetchDepartments();
  }, []);

  useEffect(() => () => {
    dispatch(clearError());
  }, [dispatch]);

  const handleSearchChange = (event) => {
    dispatch(setFilters({ search: event.target.value }));
    setPage(0);
  };

  const handleRoleFilterChange = (event) => {
    dispatch(setFilters({ role: event.target.value }));
    setPage(0);
  };

  const handleStatusFilterChange = (event) => {
    dispatch(setFilters({ status: event.target.value }));
    setPage(0);
  };

  const handleDepartmentFilterChange = (event) => {
    dispatch(setFilters({ department: event.target.value }));
    setPage(0);
  };

  useEffect(() => {
    setPage(0);
  }, [sortBy, sortOrder]);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const fetchManagers = async (type) => {
    try {
      const url = type ? `/users/managers?type=${type}` : '/users/managers';
      const res = await api.get(url);
      setManagerOptions(res.data);
    } catch (error) {
      setManagerOptions([]);
    }
  };

  const selectMenuProps = {
    PaperProps: {
      sx: {
        mt: 1,
        boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
        borderRadius: '12px',
        maxHeight: 300,
        '& .MuiList-root': {
          padding: '8px 0',
        },
        '& .MuiMenuItem-root': {
          fontSize: '0.875rem',
          borderRadius: '8px',
          mx: 1,
          my: 0.5,
          px: 1.5,
          transition: 'all 0.2s',
          '&:hover': {
            backgroundColor: '#ECF2FF',
            color: '#5D87FF',
          },
          '&.Mui-selected': {
            backgroundColor: '#5D87FF !important',
            color: 'white',
            '&:hover': {
              backgroundColor: '#4570EA',
            }
          }
        }
      }
    },
    anchorOrigin: {
      vertical: 'bottom',
      horizontal: 'left',
    },
    transformOrigin: {
      vertical: 'top',
      horizontal: 'left',
    },
    disableScrollLock: true,
    getContentAnchorEl: null,
  };

  useEffect(() => {
    if (formData.role === 'STAFF' && formData.managerType) {
      fetchManagers(formData.managerType);
    }
  }, [formData.managerType, formData.role]);



  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.custom-dropdown')) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const openDialog = (user = null) => {
    if (user) {
      setEditingUser(user);
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        email: user.email || '',
        username: user.username || '',
        password: '',
        role: user.role || 'STAFF',
        modulePermission: user.role === 'CEO' ? 'BOTH' : (user.modulePermission || 'INVENTORY'),
        department: user.department || '',
        phone: user.phone || '',
        isActive: Boolean(user.isActive),
        managerType: user.managerType || '',
        managerId: user.managerId || user.manager?.id || '',
      });
      if (isAdmin) {
        fetchManagers();
      }
    } else {
      setEditingUser(null);
      setFormData({
        ...initialFormState,
        department: filters.department || currentUserDepartment || '',
      });
    }
    setFormError(null);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingUser(null);
    setFormData(initialFormState);
    setFormError(null);
  };

  const openResetDialog = (user) => {
    setResetTarget(user);
    setResetPasswordValue('');
    setResetPasswordConfirm('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setResetError(null);
    setResetDialogOpen(true);
  };

  const closeResetDialog = () => {
    setResetDialogOpen(false);
    setResetTarget(null);
    setResetPasswordValue('');
    setResetPasswordConfirm('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setResetError(null);
  };

  const validateForm = () => {
    if (!formData.firstName.trim()) {
      return 'First name is required.';
    }
    if (!formData.lastName.trim()) {
      return 'Last name is required.';
    }
    if (!formData.email.trim()) {
      return 'Email is required.';
    }
    if (!formData.username.trim()) {
      return 'Username is required.';
    }
    if (!editingUser && !formData.password.trim()) {
      return 'Password is required for new users.';
    }
    return null;
  };

  const refreshAfterMutation = useCallback(async () => {
    await loadUsers();
  }, [loadUsers]);

  const handleSubmit = async () => {
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    try {
      if (editingUser) {
        const payload = {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          email: formData.email.trim(),
          department: formData.department?.trim() || undefined,
          phone: formData.phone?.trim() || undefined,
        };

        if (isAdmin) {
          payload.role = formData.role;
          payload.modulePermission = formData.role === 'CEO' ? 'BOTH' : formData.modulePermission;
          payload.isActive = formData.isActive ? true : false;
          payload.managerId = formData.managerId ? Number(formData.managerId) : null;
        }

        const isBeingActivated = editingUser.isActive === false && formData.isActive === true;

        if (
          isAdmin &&
          isBeingActivated &&
          formData.role !== 'CEO' &&
          formData.modulePermission === 'INVENTORY'
        ) {
          setSnackbar({
            open: true,
            message:
              "This user’s module permission is set to Inventory by default. Should it be changed?",
            severity: 'warning',
          });
        }


        const updatedUser = await dispatch(updateUser({ id: editingUser.id, data: payload })).unwrap();
        // If editing own profile, keep auth state in sync so sidebar reflects changes
        if (updatedUser && editingUser.id === currentUser?.id) {
          dispatch(syncCurrentUser(updatedUser));
        }
      } else {
        const payload = {
          username: formData.username.trim(),
          email: formData.email.trim(),
          password: formData.password,
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          role: formData.role,
          modulePermission: formData.role === 'CEO' ? 'BOTH' : formData.modulePermission,
          location: formData.location || null,
          managerType: formData.managerType || null,
          managerId: formData.managerId ? Number(formData.managerId) : null,
          department: formData.department?.trim() || undefined,
          phone: formData.phone?.trim() || undefined,
        };

        await dispatch(createUser(payload)).unwrap();
        setPage(0);
      }

      await refreshAfterMutation();
      closeDialog();
    } catch (err) {
      setFormError(typeof err === 'string' ? err : 'Unable to save user. Please try again.');
    }
  };

  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    type: '', // 'deactivate' | 'permanentDelete'
    user: null
  });
  const [actionProcessing, setActionProcessing] = useState(false);

  const handleDeactivateUser = (userId) => {
    const target = users.find((item) => item.id === userId || item._id === userId);
    if (!target) return;
    if (target.id === currentUser?.id) {
      setFormError('You cannot deactivate your own account.');
      return;
    }
    setConfirmDialog({ open: true, type: 'deactivate', user: target });
  };

  const handlePermanentDeleteUser = (userId) => {
    const target = users.find((item) => item.id === userId || item._id === userId);
    if (!target) return;
    if (target.id === currentUser?.id) {
      setFormError('You cannot permanently delete your own account.');
      return;
    }
    setConfirmDialog({ open: true, type: 'permanentDelete', user: target });
  };

  const handleConfirmAction = async () => {
    const { type, user } = confirmDialog;
    if (!user) return;
    setActionProcessing(true);
    try {
      if (type === 'deactivate') {
        await dispatch(deactivateUser(user.id)).unwrap();
        setSnackbar({ open: true, message: 'User deactivated successfully', severity: 'success' });
      } else if (type === 'permanentDelete') {
        await dispatch(permanentDeleteUser(user.id)).unwrap();
        setSnackbar({ open: true, message: 'User permanently deleted', severity: 'success' });
      }
      await refreshAfterMutation();
    } catch (err) {
      const msg = typeof err === 'string' ? err : 'Failed to complete action.';
      setSnackbar({ open: true, message: msg, severity: 'error' });
    } finally {
      setActionProcessing(false);
      setConfirmDialog({ open: false, type: '', user: null });
    }
  };

  const handleCancelAction = () => {
    setConfirmDialog({ open: false, type: '', user: null });
  };

  const handleResetPassword = async () => {
    if (!resetTarget) {
      return;
    }

    setResetError('');
    const trimmedPassword = resetPasswordValue.trim();
    const trimmedConfirm = resetPasswordConfirm.trim();

    if (!trimmedPassword) {
      setResetError('New password is required.');
      return;
    }
    if (trimmedPassword.length < 6) {
      setResetError('Password must be at least 6 characters long.');
      return;
    }
    if (!/[A-Z]/.test(trimmedPassword)) {
      setResetError('Password must include at least one uppercase letter.');
      return;
    }
    if (!/[a-z]/.test(trimmedPassword)) {
      setResetError('Password must include at least one lowercase letter.');
      return;
    }
    if (!/\d/.test(trimmedPassword)) {
      setResetError('Password must include at least one number.');
      return;
    }
    if (trimmedPassword !== trimmedConfirm) {
      setResetError('Passwords do not match.');
      return;
    }

    try {
      const targetLabel = resetTarget.email || resetTarget.username;
      await dispatch(resetUserPassword({ id: resetTarget.id, newPassword: trimmedPassword })).unwrap();
      closeResetDialog();
      setSnackbar(`Password reset successfully for ${targetLabel}. Share the new credentials securely.`);
      setTimeout(() => setSnackbar(''), 5000);
    } catch (err) {
      console.error('Password reset error:', err);
      const errorMessage = typeof err === 'string' ? err : (err?.message || 'Failed to reset password. Please try again.');
      setResetError(errorMessage);
    }
  };

  const usersList = useMemo(() => {
    const arr = Array.isArray(users) ? [...users] : [];
    arr.sort((a, b) => {
      let valA, valB;
      switch (sortBy) {
        case 'role':
          valA = (a.role || '').toLowerCase();
          valB = (b.role || '').toLowerCase();
          return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        case 'department':
          valA = (a.department || '').toLowerCase();
          valB = (b.department || '').toLowerCase();
          return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        case 'status': {
          const rank = (u) => (!u.isApproved ? 0 : u.isActive ? 2 : 1);
          valA = rank(a);
          valB = rank(b);
          return sortOrder === 'asc' ? valA - valB : valB - valA;
        }
        case 'lastLogin':
          valA = a.lastLogin ? new Date(a.lastLogin).getTime() : 0;
          valB = b.lastLogin ? new Date(b.lastLogin).getTime() : 0;
          return sortOrder === 'asc' ? valA - valB : valB - valA;
        case 'name':
        default:
          valA = `${a.firstName || ''} ${a.lastName || ''}`.trim().toLowerCase();
          valB = `${b.firstName || ''} ${b.lastName || ''}`.trim().toLowerCase();
          return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
    });
    return arr;
  }, [users, sortBy, sortOrder]);

  const visibleUsers = useMemo(() => {
    if (isStaff) {
      return usersList.filter((user) => user.id === currentUser?.id);
    }
    if (isManager) {
      return usersList.filter(
        (user) =>
          user.id === currentUser?.id ||
          (user.department && user.department === currentUserDepartment)
      );
    }
    // ADMIN / CEO see everyone
    return usersList;
  }, [usersList, isStaff, isManager, currentUser?.id, currentUserDepartment]);

  const ceoProfile = useMemo(() => (
    usersList.find((user) => {
      const departmentLabel = (user.department || '').toLowerCase();
      const username = (user.username || '').toLowerCase();
      return departmentLabel === 'chief executive office' || (user.role === 'admin' && username === 'ceo');
    }) || null
  ), [usersList]);

  // Ensure the create dialog preselects the most relevant department option.
  useEffect(() => {
    if (!dialogOpen || editingUser) {
      return;
    }

    const departmentFromList = departments.length === 1 ? departments[0] : '';
    const preferredDepartment =
      formData.department || filters.department || currentUserDepartment || departmentFromList || '';

    if (preferredDepartment && preferredDepartment !== formData.department) {
      setFormData((prev) => ({ ...prev, department: preferredDepartment }));
    }
  }, [dialogOpen, editingUser, departments, filters.department, currentUserDepartment, formData.department]);

  const statusSummary = useMemo(() => (
    visibleUsers.reduce(
      (acc, user) => {
        acc.total += 1;
        if (user.approvalStatus === 'pending') {
          acc.pending += 1;
        } else if (user.isActive) {
          acc.active += 1;
        } else {
          acc.inactive += 1;
        }
        return acc;
      },
      { total: 0, active: 0, pending: 0, inactive: 0 }
    )
  ), [visibleUsers]);

  const totalUsers = isStaff ? statusSummary.total : pagination?.totalUsers ?? statusSummary.total;

  const metricCards = useMemo(() => ([
    {
      label: 'Total Members',
      value: totalUsers,
      accent: '#2563eb',
    },
    {
      label: 'Active',
      value: statusSummary.active,
      accent: '#059669',
    },
    {
      label: 'Pending Approval',
      value: statusSummary.pending,
      accent: '#0085db',
    },
    {
      label: 'Inactive',
      value: statusSummary.inactive,
      accent: '#6366f1',
    },
  ]), [statusSummary, totalUsers]);

  return (
    <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
      {/* Header Section */}
      <Box sx={{
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'flex-start', md: 'center' },
        mb: 6,
        gap: 3
      }}>
        <Box sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'flex-start', sm: 'center' },
          gap: { xs: 2, sm: 2.5 }
        }}>
          <Box
            component="img"
            src="/assets/employee_assets.svg"
            sx={{
              width: { xs: 100, sm: 120 },
              height: { xs: 100, sm: 120 },
              p: 0,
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
              lineHeight: 1.2,
              textTransform: 'uppercase',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: { xs: '1.5rem', sm: '1.8rem', md: '2.125rem' }
            }}>
              TEAM DIRECTORY
            </Typography>
            <Typography variant="body1" sx={{
              color: '#5A6A85',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontWeight: 500,
              mt: 0.5,
              opacity: 0.8
            }}>
              Manage onboarding, access levels, and account health from one place
            </Typography>
          </Box>
        </Box>
        {isAdmin && (
          <Button
            variant="contained"
            startIcon={<PlusIcon sx={{ fontSize: 20 }} />}
            onClick={() => openDialog()}
            sx={{
              width: { xs: '100%', md: 'auto' },
              borderRadius: '12px',
              px: 3.5,
              py: 1.5,
              height: '48px',
              backgroundColor: '#0085db',
              boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
              '&:hover': { backgroundColor: '#006bbd', transform: 'translateY(-2px)' },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '15px'
            }}
          >
            Create User
          </Button>
        )}
      </Box>

      {ceoProfile && (
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3 },
            borderRadius: '16px',
            border: '1px solid rgba(145, 158, 171, 0.2)',
            backgroundColor: 'white',
            boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
            mb: 4
          }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems={{ md: 'center' }} justifyContent="space-between">
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Chief Executive Officer
              </Typography>
              <Typography variant="body2" sx={{ color: '#5A6A85', fontWeight: 500, mt: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                {`${ceoProfile.firstName || ''} ${ceoProfile.lastName || ''}`.trim() || 'Ranjith Chakkath'}
              </Typography>
              <Typography variant="body2" sx={{ color: '#5A6A85', opacity: 0.8, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                {ceoProfile.email || 'ranjith.chakkath@company.com'}
              </Typography>
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <Chip
                label="Executive Control"
                sx={{
                  fontWeight: 600,
                  backgroundColor: 'rgba(0, 133, 219, 0.1)',
                  color: '#0085db',
                  borderRadius: '8px'
                }}
              />
              <Chip
                label={`Department: ${ceoProfile.department || 'Chief Executive Office'}`}
                variant="outlined"
                sx={{
                  fontWeight: 500,
                  borderColor: 'rgba(145, 158, 171, 0.3)',
                  borderRadius: '8px'
                }}
              />
            </Stack>
          </Stack>
        </Paper>
      )}
      {/* Metric Cards Section */}
      <Box sx={{ mb: 6 }}>
        <Grid container spacing={isUltraCompact ? 1 : 3}>
          {metricCards.map((card, index) => (
            <Grid item xs={6} sm={6} md={4} lg={3} key={card.label}>
              <StatCard
                title={card.label}
                value={card.value}
                isUltraCompact={isUltraCompact}
                icon={
                  index === 0 ? <PlusIcon /> :
                    index === 1 ? <CheckCircleIcon /> :
                      index === 2 ? <InfoIcon /> :
                        <CancelIcon />
                }
                cornerPatternColor={
                  index === 0 ? '#ffae1f' :
                    index === 1 ? '#00e676' :
                      index === 2 ? '#ff9100' :
                        '#ff5252'
                }
              />
            </Grid>
          ))}
        </Grid>
      </Box>

      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, md: 3 },
          borderRadius: '16px',
          backgroundColor: 'white',
          border: '1px solid rgba(145, 158, 171, 0.2)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
          mb: 4
        }}
      >
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2.5} alignItems={{ lg: 'center' }}>
          <TextField
            fullWidth
            size="small"
            label="Search"
            placeholder="Search by name, email, or username"
            value={filters.search}
            onChange={handleSearchChange}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '12px',
                backgroundColor: '#F8FAFC'
              }
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" sx={{ color: '#64748B' }} />
                </InputAdornment>
              ),
            }}
          />
          <Stack direction="row" spacing={1} sx={{ width: { xs: '100%', lg: 'auto' }, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
            <div className="relative flex-1 min-w-[140px] sm:w-[160px] sm:flex-none custom-dropdown">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'filter-role' ? null : 'filter-role')}
                className={dropdownTriggerStyle}
              >
                <span className={filters.role ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                  {ROLE_OPTIONS.find(r => r.value === filters.role)?.label || 'All Roles'}
                </span>
                <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'filter-role' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {openDropdown === 'filter-role' && (
                <div className={dropdownPanelStyle}>
                  <div className="max-h-40 overflow-y-auto py-1">
                    <button
                      type="button"
                      className={dropdownItemStyle}
                      onClick={() => {
                        dispatch(setFilters({ role: '' }));
                        setPage(0);
                        setOpenDropdown(null);
                      }}
                    >
                      All Roles
                    </button>
                    {ROLE_OPTIONS.map((role) => (
                      <button
                        key={role.value}
                        type="button"
                        className={dropdownItemStyle}
                        onClick={() => {
                          dispatch(setFilters({ role: role.value }));
                          setPage(0);
                          setOpenDropdown(null);
                        }}
                      >
                        {role.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative flex-1 min-w-[140px] sm:w-[160px] sm:flex-none custom-dropdown">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'filter-status' ? null : 'filter-status')}
                className={dropdownTriggerStyle}
              >
                <span className={filters.status ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                  {STATUS_FILTERS.find(s => s.value === filters.status)?.label || 'Status'}
                </span>
                <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'filter-status' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {openDropdown === 'filter-status' && (
                <div className={dropdownPanelStyle}>
                  <div className="max-h-40 overflow-y-auto py-1">
                    {STATUS_FILTERS.map((status) => (
                      <button
                        key={status.value}
                        type="button"
                        className={dropdownItemStyle}
                        onClick={() => {
                          dispatch(setFilters({ status: status.value }));
                          setPage(0);
                          setOpenDropdown(null);
                        }}
                      >
                        {status.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative w-full sm:w-[180px] custom-dropdown">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'filter-dept' ? null : 'filter-dept')}
                className={dropdownTriggerStyle}
              >
                <span className={filters.department ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                  {filters.department || 'All Departments'}
                </span>
                <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'filter-dept' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {openDropdown === 'filter-dept' && (
                <div className={dropdownPanelStyle}>
                  <div className="p-2 border-b border-gray-100">
                    <input
                      autoFocus
                      type="text"
                      placeholder="Search dept..."
                      value={searchTerms.department}
                      onChange={(e) => setSearchTerms({ ...searchTerms, department: e.target.value })}
                      className={dropdownSearchInputStyle}
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto">
                    <button
                      type="button"
                      className={dropdownItemStyle}
                      onClick={() => {
                        dispatch(setFilters({ department: '' }));
                        setPage(0);
                        setOpenDropdown(null);
                        setSearchTerms({ ...searchTerms, department: '' });
                      }}
                    >
                      All Departments
                    </button>
                    {departments.filter(d => d.toLowerCase().includes(searchTerms.department.toLowerCase())).map((dept) => (
                      <button
                        key={dept}
                        type="button"
                        className={dropdownItemStyle}
                        onClick={() => {
                          dispatch(setFilters({ department: dept }));
                          setPage(0);
                          setOpenDropdown(null);
                          setSearchTerms({ ...searchTerms, department: '' });
                        }}
                      >
                        {dept}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative flex-1 min-w-[140px] sm:w-[170px] sm:flex-none custom-dropdown">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'sort-by' ? null : 'sort-by')}
                className={dropdownTriggerStyle}
              >
                <span className="text-gray-800 font-medium">
                  Sort: {SORT_OPTIONS.find(s => s.value === sortBy)?.label}
                </span>
                <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'sort-by' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {openDropdown === 'sort-by' && (
                <div className={dropdownPanelStyle}>
                  <div className="max-h-40 overflow-y-auto py-1">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={dropdownItemStyle}
                        onClick={() => {
                          setSortBy(opt.value);
                          setOpenDropdown(null);
                        }}
                      >
                        {sortBy === opt.value ? '✓ ' : ''}{opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-gray-100 max-h-40 overflow-y-auto py-1">
                    <button
                      type="button"
                      className={dropdownItemStyle}
                      onClick={() => { setSortOrder('asc'); setOpenDropdown(null); }}
                    >
                      {sortOrder === 'asc' ? '✓ ' : ''}Ascending
                    </button>
                    <button
                      type="button"
                      className={dropdownItemStyle}
                      onClick={() => { setSortOrder('desc'); setOpenDropdown(null); }}
                    >
                      {sortOrder === 'desc' ? '✓ ' : ''}Descending
                    </button>
                  </div>
                </div>
              )}
            </div>
          </Stack>
        </Stack>
      </Paper>

      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          borderRadius: '16px',
          overflowX: 'hidden',
          border: '1px solid rgba(145, 158, 171, 0.2)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
          backgroundColor: 'white'
        }}
      >
        <Table
          size="small"
          sx={{
            width: '100%',
            tableLayout: 'fixed',
            '& .MuiTableCell-root': {
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }
          }}
        >
          <TableHead sx={{
            '& .MuiTableCell-head': {
              backgroundColor: '#0085db !important',
              color: 'white !important',
              fontWeight: 700,
              borderBottom: 'none',
              textTransform: 'uppercase',
              fontSize: { xs: '11px', md: '13px' },
              letterSpacing: '0.05em',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              py: 2
            }
          }}>
            <TableRow sx={{ backgroundColor: '#0085db !important' }}>
              <TableCell sx={{ borderTopLeftRadius: '16px', width: 56 }}>S.NO</TableCell>
              <TableCell sx={{ width: { xs: '34%', md: '18%' } }}>NAME</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '22%' }}>EMAIL</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '12%' }}>USERNAME</TableCell>
              <TableCell sx={{ width: { xs: '22%', md: '10%' } }}>ROLE</TableCell>
              <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, width: '16%' }}>REPORTING MANAGER</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '14%' }}>DEPARTMENT</TableCell>
              <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, width: '10%' }}>PHONE</TableCell>
              <TableCell sx={{ width: { xs: '24%', md: '10%' } }}>STATUS</TableCell>
              <TableCell sx={{ width: 44, borderTopRightRadius: '16px' }}></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && visibleUsers.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} align="center" sx={{ py: 6 }}>
                  Loading users...
                </TableCell>
              </TableRow>
            )}

            {!loading && visibleUsers.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} align="center" sx={{ py: 6 }}>
                  No users found.
                </TableCell>
              </TableRow>
            )}

            {visibleUsers.map((user, index) => {
              const isSelf = user.id === currentUser?.id;
              const isExpanded = expandedId === user.id;
              const roleLabel = ROLE_OPTIONS.find((role) => role.value === user.role)?.label || user.role;
              const statusLabel =
                !user.isApproved
                  ? "Pending Approval"
                  : user.isActive
                    ? "Active"
                    : "Inactive";
              const statusColor =
                !user.isApproved
                  ? "warning"
                  : user.isActive
                    ? "success"
                    : "error";

              return (
                <React.Fragment key={user.id}>
                  <TableRow
                    hover
                    sx={{
                      '&:not(:last-of-type) td': {
                        borderBottomColor: 'rgba(148,163,184,0.25)',
                      },
                    }}
                  >
                    <TableCell sx={{ fontSize: { xs: '12px', md: '14px' } }}>{index + 1}</TableCell>
                    <TableCell sx={{ fontWeight: 600, color: '#1a202c', fontSize: { xs: '13px', md: '14px' } }}>{`${user.firstName || ''} ${user.lastName || ''}`.trim()}</TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }} title={user.email}>{user.email}</TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }} title={user.username}>{user.username}</TableCell>
                    <TableCell sx={{ fontSize: { xs: '12px', md: '14px' } }}>{roleLabel}</TableCell>
                    <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }} title={user.manager ? `${user.manager.firstName} ${user.manager.lastName}`.trim() : undefined}>
                      {user.manager ? `${user.manager.firstName} ${user.manager.lastName}`.trim() : '—'}
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }} title={user.department}>{user.department || '—'}</TableCell>
                    <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }} title={user.phone}>{user.phone || '—'}</TableCell>
                    <TableCell>
                      <Chip
                        label={statusLabel}
                        color={statusColor}
                        size="small"
                        sx={{ fontWeight: 600, textTransform: 'uppercase', fontSize: '10px', height: '20px' }}
                      />
                    </TableCell>
                    <TableCell sx={{ px: 1 }}>
                      <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : user.id)}>
                        {isExpanded ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
                      </IconButton>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={10}>
                      <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                        <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                          <Grid container spacing={2}>
                            <Grid
                              item
                              xs={12}
                              sx={{
                                display: {
                                  xs: 'block',
                                  md: 'none'
                                }
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 800,
                                  color: '#5A6A85',
                                  display: 'block',
                                  mb: 0.5
                                }}
                              >
                                EMAIL
                              </Typography>

                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {user.email}
                              </Typography>
                            </Grid>

                            <Grid
                              item
                              xs={6}
                              sx={{
                                display: {
                                  xs: 'block',
                                  md: 'none'
                                }
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 800,
                                  color: '#5A6A85',
                                  display: 'block',
                                  mb: 0.5
                                }}
                              >
                                USERNAME
                              </Typography>

                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {user.username}
                              </Typography>
                            </Grid>
                            <Grid
                              item
                              xs={6}
                              sx={{
                                display: {
                                  xs: 'block',
                                  md: 'block',
                                  lg: 'none'
                                }
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 800,
                                  color: '#5A6A85',
                                  display: 'block',
                                  mb: 0.5
                                }}
                              >
                                PHONE
                              </Typography>

                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {user.phone || '—'}
                              </Typography>
                            </Grid>
                            <Grid
                              item
                              xs={6}
                              sx={{
                                display: {
                                  xs: 'block',
                                  md: 'none'
                                }
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 800,
                                  color: '#5A6A85',
                                  display: 'block',
                                  mb: 0.5
                                }}
                              >
                                DEPARTMENT
                              </Typography>

                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {user.department || '—'}
                              </Typography>
                            </Grid>
                            <Grid item xs={6} sx={{ display: { xs: 'block', md: 'none' } }}>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 0.5 }}>MANAGER</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{user.manager ? `${user.manager.firstName} ${user.manager.lastName}`.trim() : '—'}</Typography>
                            </Grid>
                            <Grid
                              item
                              xs={6}
                              sx={{
                                display: {
                                  xs: 'block',
                                  md: 'block',
                                  lg: 'none'
                                }
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 800,
                                  color: '#5A6A85',
                                  display: 'block',
                                  mb: 0.5
                                }}
                              >
                                REPORTING MANAGER
                              </Typography>

                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {user.manager
                                  ? `${user.manager.firstName} ${user.manager.lastName}`.trim()
                                  : '—'}
                              </Typography>
                            </Grid>
                            <Grid item xs={12} md={6}>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 0.5 }}>LAST LOGIN</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{user.lastLogin ? new Date(user.lastLogin).toLocaleString() : '—'}</Typography>
                            </Grid>
                            <Grid item xs={12}>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', display: 'block', mb: 1 }}>ACTIONS</Typography>
                              <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                                {!isStaff && (
                                  <Button size="small" variant="outlined" startIcon={<EditIcon sx={{ fontSize: 14 }} />} onClick={() => openDialog(user)}>Edit</Button>
                                )}
                                {isCEO && (
                                  <>
                                    <Button size="small" variant="outlined" color="secondary" startIcon={<LockResetIcon sx={{ fontSize: 14 }} />} onClick={() => openResetDialog(user)}>Reset PWD</Button>
                                    <Button size="small" variant="outlined" color="error" startIcon={<DeleteIcon sx={{ fontSize: 14 }} />} onClick={() => handleDeactivateUser(user.id)} disabled={!user.isActive || isSelf}>Deactivate</Button>
                                    <Button size="small" variant="contained" color="error" startIcon={<DeleteIcon sx={{ fontSize: 14 }} />} onClick={() => handlePermanentDeleteUser(user.id)} disabled={isSelf}>Delete</Button>
                                  </>
                                )}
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

        {/* Custom Pagination */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', px: 2, py: 1, gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <span style={{ fontSize: 14, color: '#475569' }}>Rows per page:</span>
            <select
              value={rowsPerPage}
              onChange={handleChangeRowsPerPage}
              style={{
                fontSize: 14,
                padding: '2px 6px',
                borderRadius: 4,
                border: '1px solid #cbd5e1',
                color: '#1e293b',
                background: 'white',
                cursor: 'pointer'
              }}
            >
              {[5, 10, 25].map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </Box>
          <span style={{ fontSize: 14, color: '#475569' }}>
            {page * rowsPerPage + 1}–{Math.min((page + 1) * rowsPerPage, pagination.totalUsers ?? visibleUsers.length)} of {pagination.totalUsers ?? visibleUsers.length}
          </span>
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <IconButton size="small" onClick={(e) => handleChangePage(e, page - 1)} disabled={page === 0}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
            </IconButton>
            <IconButton size="small" onClick={(e) => handleChangePage(e, page + 1)} disabled={(page + 1) * rowsPerPage >= (pagination.totalUsers ?? visibleUsers.length)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>
            </IconButton>
          </Box>
        </Box>
      </TableContainer>

      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 4,
            boxShadow: '0 32px 70px rgba(15,23,42,0.35)',
            overflow: 'visible', // Allow absolute dropdowns to show outside the paper
          },
        }}
      >
        <DialogTitle sx={{
          pb: 1,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pr: 2
        }}>
          <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {editingUser ? 'Edit User' : 'Create User'}
          </Typography>
          <IconButton onClick={closeDialog} size="small" sx={{ color: '#5A6A85' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 0, overflow: 'visible' }}>
          <Grid container spacing={2.4} sx={{ mt: 0.5 }}>
            {formError && (
              <Grid item xs={12}>
                <Alert severity="error">{formError}</Alert>
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>First Name *</Typography>
              <TextField
                value={formData.firstName}
                onChange={(event) => setFormData((prev) => ({ ...prev, firstName: event.target.value }))}
                fullWidth
                required
                size="small"
                placeholder="Enter first name"
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#F8FAFC' },
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.2)' }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Last Name *</Typography>
              <TextField
                value={formData.lastName}
                onChange={(event) => setFormData((prev) => ({ ...prev, lastName: event.target.value }))}
                fullWidth
                required
                size="small"
                placeholder="Enter last name"
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#F8FAFC' },
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.2)' }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Email *</Typography>
              <TextField
                type="email"
                value={formData.email}
                onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))}
                fullWidth
                required
                size="small"
                placeholder="Enter email address"
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#F8FAFC' },
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.2)' }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Phone</Typography>
              <TextField
                value={formData.phone}
                onChange={(event) => setFormData((prev) => ({ ...prev, phone: event.target.value }))}
                fullWidth
                size="small"
                placeholder="Enter phone number"
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#F8FAFC' },
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.2)' }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Username *</Typography>
              <TextField
                value={formData.username}
                onChange={(event) => setFormData((prev) => ({ ...prev, username: event.target.value }))}
                fullWidth
                required
                disabled={Boolean(editingUser)}
                size="small"
                placeholder="Enter username"
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#F8FAFC' },
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.2)' }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Role *</Typography>
              <div className="relative w-full custom-dropdown">
                <button
                  type="button"
                  disabled={!isAdmin && Boolean(editingUser)}
                  onClick={() => setOpenDropdown(openDropdown === 'role' ? null : 'role')}
                  className={`${dropdownTriggerStyle} ${(!isAdmin && Boolean(editingUser)) ? 'bg-gray-50 opacity-60 cursor-not-allowed' : ''}`}
                >
                  <span className={formData.role ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                    {ROLE_OPTIONS.find(r => r.value === formData.role)?.label || 'Select Role'}
                  </span>
                  <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'role' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {openDropdown === 'role' && (
                  <div className={dropdownPanelStyle}>
                    <div className="max-h-40 overflow-y-auto py-1">
                      {ROLE_OPTIONS.map((role) => (
                        <button
                          key={role.value}
                          type="button"
                          className={dropdownItemStyle}
                          onClick={() => {
                            setFormData((prev) => ({
                              ...prev,
                              role: role.value,
                              modulePermission: role.value === 'CEO' ? 'BOTH' : prev.modulePermission,
                              managerType: '',
                              managerId: ''
                            }));
                            setOpenDropdown(null);
                          }}
                        >
                          {role.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Module Permission *</Typography>
              <TextField
                select
                fullWidth
                size="small"
                value={formData.role === 'CEO' ? 'BOTH' : formData.modulePermission}
                onChange={(event) => setFormData((prev) => ({ ...prev, modulePermission: event.target.value }))}
                disabled={formData.role === 'CEO'}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '8px',
                    backgroundColor: '#F8FAFC',
                    '& fieldset': { borderColor: 'rgba(0,0,0,0.2)' }
                  }
                }}
              >
                {MODULE_PERMISSION_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            {formData.role !== "CEO" && formData.role !== "ADMIN" && (
              <>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Department</Typography>
                  <div className="relative w-full custom-dropdown">
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(openDropdown === 'department' ? null : 'department')}
                      className={dropdownTriggerStyle}
                    >
                      <span className={formData.department ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                        {formData.department || 'Select Department'}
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
                        <div className="max-h-40 overflow-y-auto">
                          {departments.filter(d => d.toLowerCase().includes(searchTerms.department.toLowerCase())).map((dept) => (
                            <button
                              key={dept}
                              type="button"
                              className={dropdownItemStyle}
                              onClick={() => {
                                setFormData((prev) => ({ ...prev, department: dept }));
                                setOpenDropdown(null);
                                setSearchTerms({ ...searchTerms, department: '' });
                              }}
                            >
                              {dept}
                            </button>
                          ))}
                          {departments.filter(d => d.toLowerCase().includes(searchTerms.department.toLowerCase())).length === 0 && (
                            <div className="px-4 py-3 text-sm text-gray-400 italic">No results found</div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </Grid>
              </>
            )}

            {(formData.role === 'MANAGER' || formData.role === 'STAFF') && (
              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Manager Type</Typography>
                <TextField
                  select
                  fullWidth
                  value={formData.managerType}
                  onChange={(event) => {
                    const nextType = event.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      managerType: nextType,
                      managerId: ''
                    }));
                    if (formData.role === 'STAFF' && nextType) {
                      fetchManagers(nextType);
                    }
                  }}
                  size="small"
                  variant="outlined"
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
                >
                  {MANAGER_TYPE_OPTIONS.map((type) => (
                    <MenuItem key={type.value} value={type.value}>
                      {type.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}

            {formData.role === 'STAFF' && formData.managerType && (
              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Manager Name</Typography>
                <div className="relative w-full custom-dropdown">
                  <button
                    type="button"
                    disabled={!isAdmin && Boolean(editingUser)}
                    onClick={() => setOpenDropdown(openDropdown === 'managerId' ? null : 'managerId')}
                    className={`${dropdownTriggerStyle} ${(!isAdmin && Boolean(editingUser)) ? 'bg-gray-50 opacity-60 cursor-not-allowed' : ''}`}
                  >
                    <span className={formData.managerId ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                      {managerOptions.find(m => String(m.id) === String(formData.managerId))
                        ? `${managerOptions.find(m => String(m.id) === String(formData.managerId)).firstName} ${managerOptions.find(m => String(m.id) === String(formData.managerId)).lastName}`
                        : 'Select Manager'}
                    </span>
                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'managerId' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {openDropdown === 'managerId' && (
                    <div className={dropdownPanelStyle}>
                      <div className="p-2 border-b border-gray-100">
                        <input
                          autoFocus
                          type="text"
                          placeholder="Search manager..."
                          value={searchTerms.managerId}
                          onChange={(e) => setSearchTerms({ ...searchTerms, managerId: e.target.value })}
                          className={dropdownSearchInputStyle}
                        />
                      </div>
                      <div className="max-h-40 overflow-y-auto">
                        {managerOptions.filter(m => `${m.firstName} ${m.lastName}`.toLowerCase().includes(searchTerms.managerId.toLowerCase())).map((manager) => (
                          <button
                            key={manager.id}
                            type="button"
                            className={dropdownItemStyle}
                            onClick={() => {
                              setFormData(prev => ({ ...prev, managerId: manager.id }));
                              setOpenDropdown(null);
                              setSearchTerms({ ...searchTerms, managerId: '' });
                            }}
                          >
                            {manager.firstName} {manager.lastName}
                          </button>
                        ))}
                        {managerOptions.filter(m => `${m.firstName} ${m.lastName}`.toLowerCase().includes(searchTerms.managerId.toLowerCase())).length === 0 && (
                          <div className="px-4 py-3 text-sm text-gray-400 italic">No managers found</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </Grid>
            )}
            {!editingUser && (
              <Grid item xs={12}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Temporary Password *</Typography>
                <TextField
                  type="password"
                  value={formData.password}
                  onChange={(event) => setFormData((prev) => ({ ...prev, password: event.target.value }))}
                  fullWidth
                  required
                  helperText="Password must contain upper & lower case letters and a number."
                  size="small"
                  placeholder="Create a temporary password"
                  sx={{
                    '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#F8FAFC' },
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.2)' }
                  }}
                />
              </Grid>
            )}
            {editingUser && isAdmin && (
              <>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Reporting Manager</Typography>
                  <div className="relative w-full custom-dropdown">
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(openDropdown === 'edit-managerId' ? null : 'edit-managerId')}
                      className={dropdownTriggerStyle}
                    >
                      <span className={formData.managerId ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                        {managerOptions.find(m => String(m.id) === String(formData.managerId))
                          ? `${managerOptions.find(m => String(m.id) === String(formData.managerId)).firstName} ${managerOptions.find(m => String(m.id) === String(formData.managerId)).lastName}`
                          : 'Select Reporting Manager'}
                      </span>
                      <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'edit-managerId' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    {openDropdown === 'edit-managerId' && (
                      <div className={dropdownPanelStyle}>
                        <div className="p-2 border-b border-gray-100">
                          <input
                            autoFocus
                            type="text"
                            placeholder="Search manager..."
                            value={searchTerms.managerId}
                            onChange={(e) => setSearchTerms({ ...searchTerms, managerId: e.target.value })}
                            className={dropdownSearchInputStyle}
                          />
                        </div>
                        <div className="max-h-40 overflow-y-auto">
                          <button
                            type="button"
                            className={dropdownItemStyle}
                            onClick={() => {
                              setFormData(prev => ({ ...prev, managerId: '' }));
                              setOpenDropdown(null);
                              setSearchTerms({ ...searchTerms, managerId: '' });
                            }}
                          >
                            — None —
                          </button>
                          {managerOptions
                            .filter(m => `${m.firstName} ${m.lastName}`.toLowerCase().includes((searchTerms.managerId || '').toLowerCase()))
                            .map((manager) => (
                              <button
                                key={manager.id}
                                type="button"
                                className={dropdownItemStyle}
                                onClick={() => {
                                  setFormData(prev => ({ ...prev, managerId: manager.id }));
                                  setOpenDropdown(null);
                                  setSearchTerms({ ...searchTerms, managerId: '' });
                                }}
                              >
                                {manager.firstName} {manager.lastName}
                              </button>
                            ))}
                          {managerOptions.filter(m => `${m.firstName} ${m.lastName}`.toLowerCase().includes((searchTerms.managerId || '').toLowerCase())).length === 0 && (
                            <div className="px-4 py-3 text-sm text-gray-400 italic">No managers found</div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Account Status</Typography>
                  <div className="relative w-full custom-dropdown">
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(openDropdown === 'status' ? null : 'status')}
                      className={dropdownTriggerStyle}
                    >
                      <span className="text-gray-800 font-medium">
                        {formData.isActive ? 'Active' : 'Inactive'}
                      </span>
                      <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'status' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    {openDropdown === 'status' && (
                      <div className={dropdownPanelStyle}>
                        <div className="max-h-40 overflow-y-auto py-1">
                          <button
                            type="button"
                            className={dropdownItemStyle}
                            onClick={() => {
                              setFormData(prev => ({ ...prev, isActive: true }));
                              setOpenDropdown(null);
                            }}
                          >
                            Active
                          </button>
                          <button
                            type="button"
                            className={dropdownItemStyle}
                            onClick={() => {
                              setFormData(prev => ({ ...prev, isActive: false }));
                              setOpenDropdown(null);
                            }}
                          >
                            Inactive
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </Grid>
              </>
            )}
          </Grid>
          {/* Spacer to prevent absolute dropdowns from being clipped by the Dialog footer */}
          <Box sx={{ height: openDropdown ? '100px' : '20px', transition: 'height 0.2s' }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, justifyContent: 'space-between' }}>
          <Box>
            {editingUser && isCEO && editingUser.id !== currentUser?.id && (editingUser.isActive !== false) && (
              <Button
                variant="outlined"
                color="error"
                onClick={() => { closeDialog(); handleDeactivateUser(editingUser.id); }}
              >
                Deactivate Account
              </Button>
            )}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button onClick={closeDialog} variant="outlined">
              Cancel
            </Button>
            <Button variant="contained" onClick={handleSubmit} disabled={saving}>
              {editingUser ? 'Update User' : 'Create User'}
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>

      <Dialog
        open={resetDialogOpen}
        onClose={closeResetDialog}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 4,
            boxShadow: '0 28px 60px rgba(15,23,42,0.35)',
          },
        }}
      >
        <DialogTitle sx={{
          fontWeight: 700,
          pb: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pr: 2
        }}>
          <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Reset Password
          </Typography>
          <IconButton onClick={closeResetDialog} size="small" sx={{ color: '#5A6A85' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 0 }}>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Set a temporary password for <strong>{resetTarget?.email || resetTarget?.username}</strong>. Share it securely and prompt the user to change it after signing in.
            </Typography>
            {resetError && <Alert severity="error">{resetError}</Alert>}
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>New Password</Typography>
              <TextField
                type={showNewPassword ? 'text' : 'password'}
                value={resetPasswordValue}
                onChange={(event) => setResetPasswordValue(event.target.value)}
                fullWidth
                size="small"
                autoFocus
                placeholder="Enter new password"
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#F8FAFC' },
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.2)' }
                }}
                helperText="Must include upper & lowercase letters and a number."
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setShowNewPassword((v) => !v)} edge="end">
                        {showNewPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', mb: 0.8, display: 'block', fontSize: '0.85rem' }}>Confirm Password</Typography>
              <TextField
                type={showConfirmPassword ? 'text' : 'password'}
                value={resetPasswordConfirm}
                onChange={(event) => setResetPasswordConfirm(event.target.value)}
                fullWidth
                size="small"
                placeholder="Confirm new password"
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '8px', backgroundColor: '#F8FAFC' },
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(0,0,0,0.2)' }
                }}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setShowConfirmPassword((v) => !v)} edge="end">
                        {showConfirmPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={closeResetDialog} variant="outlined">
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleResetPassword}
            disabled={!resetTarget || resettingUserId === resetTarget.id}
          >
            {resettingUserId === resetTarget?.id ? 'Resetting…' : 'Reset Password'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirmation Dialog for Deactivate / Permanent Delete */}
      <Dialog
        open={confirmDialog.open}
        onClose={handleCancelAction}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          {confirmDialog.type === 'permanentDelete' ? 'Permanently Delete User?' : 'Deactivate User?'}
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: '#64748B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {confirmDialog.type === 'permanentDelete'
              ? `Are you sure you want to PERMANENTLY delete "${confirmDialog.user?.firstName || ''} ${confirmDialog.user?.lastName || ''}"? This will remove the user from the database and CANNOT be undone.`
              : `Are you sure you want to deactivate "${confirmDialog.user?.firstName || ''} ${confirmDialog.user?.lastName || ''}"? They will no longer be able to sign in.`}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button
            onClick={handleCancelAction}
            disabled={actionProcessing}
            sx={{ color: '#64748B', fontWeight: 600, textTransform: 'none' }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmAction}
            disabled={actionProcessing}
            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
          >
            {actionProcessing
              ? 'Processing...'
              : confirmDialog.type === 'permanentDelete'
                ? 'Permanently Delete'
                : 'Deactivate'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={5000}
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          onClose={handleSnackbarClose}
          severity={snackbar.severity}
          variant="filled"
          sx={{
            width: '100%',
            fontWeight: 600,
            borderRadius: '12px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
            '& .MuiAlert-icon': { fontSize: '1.5rem' }
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default React.memo(UserManagement);
