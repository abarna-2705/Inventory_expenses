import React, { useState, useEffect, useCallback } from 'react'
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
    TableRow,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Grid,
    Stack,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Card,
    CardContent,
    RadioGroup,
    FormControlLabel,
    Radio,
    FormLabel
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Save as SaveIcon,
    Close as CloseIcon,
    LocationOn as LocationIcon,
    Visibility as VisibilityIcon,
    Download as DownloadIcon,
} from '@mui/icons-material';
import api from '../services/api';

const AssetsUsers = () => {
    const [showAssetForm, setShowAssetForm] = useState(false);
    const [openViewDialog, setOpenViewDialog] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [isEditMode, setIsEditMode] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        department: '',
        phoneNumber: '',
        email: '',
        location: '',
        managerType: 'reporting_managers', // 'reporting_manager' or 'manager_name'
        managerName: '',
    });
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchDepartments();
        fetchUsers();
    }, []);

    const fetchDepartments = async () => {
        try {
            setLoading(true);
            const response = await api.get('/assets/departments');
            setDepartments(response.data);
        } catch (error) {
            console.error('Error fetching departments:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchUsers = async () => {
        try {
            setLoading(true);
            const response = await api.get('/assets/fetchAssetsUsers');
            setUsers(response.data);
        } catch (error) {
            console.error('Error fetching users:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenAddDialog = () => {
        setIsEditMode(false);
        setSelectedUser(null);
        setFormData({
            name: '',
            department: '',
            phoneNumber: '',
            email: '',
            location: '',
            managerType: 'reporting_managers',
            managerName: '',
        });
        setDialogOpen(true);
    };

    const getDepartmentName = (deptId) => {
        const dept = departments.find(d => d.id === parseInt(deptId));
        return dept ? dept.name : 'N/A';
    };

    const handleEditUser = (user) => {
        setIsEditMode(true);
        setSelectedUser(user);
        setFormData({
            name: user.name,
            department: user.department,
            phoneNumber: user.phoneNumber,
            email: user.email,
            location: user.location,
            managerType: user.managerType,
            managerName: user.managerName || '',
        });
        setDialogOpen(true);
    };

    const handleCloseDialog = useCallback(() => {
        setDialogOpen(false);
        setIsEditMode(false);
        setSelectedUser(null);
        setFormData({
            name: '',
            department: '',
            phoneNumber: '',
            email: '',
            location: '',
            managerType: 'reporting_managers',
            managerName: '',
        });
    }, []);

    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleManagerTypeChange = (e) => {
        setFormData((prev) => ({
            ...prev,
            managerType: e.target.value,
            managerName: '',
        }));
    };

    const handleSaveUser = async () => {
        try {
            if (isEditMode && selectedUser) {
                // Update user
                const response = await api.put(`/assets/assets-users/${selectedUser.id}`, formData);
                if (response.status === 200) {
                    handleCloseDialog();
                    alert("User Updated Successfully");
                    fetchUsers();
                }
            } else {
                // Create new user
                const response = await api.post('/assets/assets-users', formData);
                if (response.status === 201 || response.status === 200) {
                    handleCloseDialog();
                    alert("User Created Successfully");
                    fetchUsers();
                }
            }
        } catch (error) {
            console.error('Error saving user:', error);
            alert('Error saving user');
        }
    };

    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState(null);

    const handleDeleteUser = (id) => {
        setUserToDelete(id);
        setDeleteConfirmOpen(true);
    };

    const confirmDeleteUser = async () => {
        if (!userToDelete) return;
        try {
            await api.delete(`/assets/deleteUsers/${userToDelete}`);
            alert('User deleted successfully');
            fetchUsers();
        } catch (error) {
            console.error('Error deleting user:', error);
        } finally {
            setDeleteConfirmOpen(false);
            setUserToDelete(null);
        }
    };

    return (
        <>
            <Box sx={{ p: 1.5 }}>
                <Paper elevation={3} sx={{ p: 1.5, mb: 1.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Box>
                            <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.3 }}>
                                <LocationIcon color="primary" />
                                Employee Details
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Manage and track Employees across departments and locations
                            </Typography>
                        </Box>
                        <Stack direction="row" spacing={1}>
                            <Button
                                variant="contained"
                                color="primary"
                                startIcon={<AddIcon />}
                                onClick={() => {
                                    setShowAssetForm(true);
                                    handleOpenAddDialog();
                                }}
                            >
                                Create Users
                            </Button>
                        </Stack>
                    </Box>
                </Paper>

                {/* Users Table */}
                <TableContainer component={Paper}>
                    <Table sx={{ minWidth: 650 }}>
                        <TableHead sx={{
                            background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                            '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                        }}>
                            <TableRow>
                                <TableCell>Name</TableCell>
                                <TableCell>Department</TableCell>
                                <TableCell>Email</TableCell>
                                <TableCell>Phone Number</TableCell>
                                <TableCell>Location</TableCell>
                                <TableCell>Manager Type</TableCell>
                                <TableCell>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {users.length > 0 ? (
                                users.map((user) => (
                                    <TableRow key={user.id} hover>
                                        <TableCell>{user.name}</TableCell>
                                        <TableCell>{getDepartmentName(user.department)}</TableCell>
                                        <TableCell>{user.email}</TableCell>
                                        <TableCell>{user.phoneNumber}</TableCell>
                                        <TableCell>{user.location}</TableCell>
                                        <TableCell>{user.managerType}</TableCell>
                                        <TableCell>
                                            <Stack direction="row" spacing={1}>
                                                <IconButton
                                                    size="small"
                                                    color="primary"
                                                    onClick={() => handleEditUser(user)}
                                                >
                                                    <EditIcon />
                                                </IconButton>
                                                <IconButton size="small" color="error" onClick={() => handleDeleteUser(user.id)}>
                                                    <DeleteIcon />
                                                </IconButton>
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={7} align="center" sx={{ py: 3 }}>
                                        <Typography color="text.secondary">No users found</Typography>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>

                {/* Add/Edit Dialog */}
                <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
                    <DialogTitle>
                        {isEditMode ? 'Edit User' : 'Add New Users'}
                    </DialogTitle>
                    <DialogContent sx={{ pt: 3 }}>
                        <Grid container spacing={2} mt={0}>
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    label="Name"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleFormChange}
                                    placeholder="Enter employee name"
                                />
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <FormControl fullWidth>
                                    <InputLabel>Department</InputLabel>
                                    <Select
                                        name="department"
                                        value={formData.department}
                                        onChange={handleFormChange}
                                        label="Department"
                                    >
                                        {departments.map((dept) => (
                                            <MenuItem key={dept.id} value={dept.id}>
                                                {dept.name}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    label="Phone Number"
                                    name="phoneNumber"
                                    value={formData.phoneNumber}
                                    onChange={handleFormChange}
                                    placeholder="Enter phone number"
                                />
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    label="Email"
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleFormChange}
                                    placeholder="Enter email address"
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Location"
                                    name="location"
                                    value={formData.location}
                                    onChange={handleFormChange}
                                    placeholder="Enter location"
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <FormControl component="fieldset">
                                    <FormLabel component="legend">Manager Details</FormLabel>
                                    <RadioGroup
                                        row
                                        name="managerType"
                                        value={formData.managerType}
                                        onChange={handleManagerTypeChange}
                                    >
                                        <FormControlLabel
                                            value="reporting_managers"
                                            control={<Radio />}
                                            label="Reporting Managers"
                                        />
                                        <FormControlLabel
                                            value="manager"
                                            control={<Radio />}
                                            label="Manager"
                                        />
                                    </RadioGroup>
                                </FormControl>
                            </Grid>
                            {formData.managerType === 'reporting_managers' && (
                                <Grid item xs={12}>
                                    <TextField
                                        fullWidth
                                        label="Manager Name"
                                        name="managerName"
                                        value={formData.managerName}
                                        onChange={handleFormChange}
                                        placeholder="Enter manager name"
                                    />
                                </Grid>
                            )}
                        </Grid>
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        <Button onClick={handleCloseDialog} color="inherit">
                            Cancel
                        </Button>
                        <Button onClick={handleSaveUser} variant="contained" color="primary">
                            {isEditMode ? 'Update User' : 'Save User'}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* Delete Confirmation Dialog */}
                <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)} maxWidth="xs" fullWidth>
                    <DialogTitle>Confirm Delete</DialogTitle>
                    <DialogContent>
                        <Typography>Are you sure you want to delete this user?</Typography>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setDeleteConfirmOpen(false)} color="inherit">Cancel</Button>
                        <Button onClick={confirmDeleteUser} variant="contained" color="error">Delete</Button>
                    </DialogActions>
                </Dialog>

            </Box>
        </>
    )
}

export default React.memo(AssetsUsers);