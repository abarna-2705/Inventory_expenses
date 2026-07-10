import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    Box,
    Paper,
    Typography,
    Button,
    TextField,
    Grid,
    CircularProgress,
    Alert,
    Chip,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Autocomplete,
    Checkbox,
    ListItemText,
    Snackbar
} from '@mui/material';
import {
    CloudUpload as UploadIcon,
    Clear as ClearIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { fetchSuppliers, fetchInvoices } from '../store/slices/supplierSlice';
import api from '../services/api';
import { useParams } from 'react-router-dom';

const EditInvoice = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { suppliers, loading: suppliersLoading } = useSelector((state) => state.suppliers);
    const { id } = useParams();
    const apiUrl = process.env.REACT_APP_API_URL || 'https://api.inventory.indianrailwayads.com';

    const [formData, setFormData] = useState({
        invoiceNumber: '',
        supplierName: '',
        productDescription: '',
        purchasedBy: '',
        department: '',
        approvedBy: [],
        invoiceFile: null,
        existingFilePath: '',
    });
    const [formError, setFormError] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [users, setUsers] = useState([]);

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Fetch suppliers on component mount
    useEffect(() => {
        dispatch(fetchSuppliers());
    }, [dispatch]);

    // useEffect(() => {
    //     dispatch(fetchInvoices());
    // }, [dispatch]);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const res = await api.get('/users');
                console.log(res.data);
                setUsers(res.data.data || res.data);
            } catch (err) {
                console.error(err);
            }
        };

        fetchUsers();
    }, []);

    const handleInputChange = (event) => {
        const { name, value } = event.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleFileSelect = (event) => {
        const file = event.target.files[0];
        if (file) {
            // Validate file type (accept PDF and images)
            const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
            if (!validTypes.includes(file.type)) {
                setFormError('Only PDF and image files are allowed');
                return;
            }
            // Validate file size (max 10MB)
            if (file.size > 10 * 1024 * 1024) {
                setFormError('File size must be less than 10MB');
                return;
            }
            setFormData((prev) => ({
                ...prev,
                invoiceFile: file,
            }));
            setFormError(null);
        }
    };

    useEffect(() => {
        const fetchInvoiceById = async () => {
            try {
                const res = await api.get(`/procurement/invoices/${id}`);
                const invoice = res.data.data || res.data;

                const desc =
                    typeof invoice.description === "string"
                        ? JSON.parse(invoice.description)
                        : invoice.description;

                setFormData({
                    invoiceNumber: invoice.invoiceNumber || '',
                    supplierName: desc?.supplierName || '',
                    productDescription: desc?.productDescription || '',
                    purchasedBy: desc?.purchasedBy || '',
                    department: desc?.department || '',
                    approvedBy: invoice.approvals?.map(a => a.approver?.id) || [],
                    invoiceFile: null,
                    existingFilePath: invoice.filePath || (invoice.fileName ? `uploads/invoices/${invoice.fileName}` : ''),
                });

            } catch (err) {
                console.error("Failed to fetch invoice", err);
            }
        };

        if (id) {
            fetchInvoiceById();
        }
    }, [id]);

    const handleEditInvoice = async () => {
        if (!formData.supplierName.trim()) {
            setFormError("Supplier name is required");
            return;
        }

        setUploading(true);
        setFormError(null);

        try {
            const formDataToSend = new FormData();

            // Only append file if new file selected
            if (formData.invoiceFile) {
                formDataToSend.append("file", formData.invoiceFile);
            }

            formDataToSend.append("invoiceNumber", formData.invoiceNumber);
            formDataToSend.append(
                "description",
                JSON.stringify({
                    supplierName: formData.supplierName,
                    productDescription: formData.productDescription,
                    purchasedBy: formData.purchasedBy,
                    department: formData.department,
                })
            );

            formData.approvedBy.forEach((id) => {
                formDataToSend.append("approvedBy[]", id);
            });

            // 🔥 IMPORTANT: CALL UPDATE API
            await api.put(`/procurement/invoices/${id}`, formDataToSend);

            setSnackbar({ open: true, message: 'Invoice Updated Successfully', severity: 'success' });

            navigate("/invoices/approval");

        } catch (err) {
            setFormError(err.response?.data?.message || "Failed to update invoice");
        } finally {
            setUploading(false);
        }
    };

    const formatFileSize = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    };

    return (
        <Box sx={{ pb: 4 }}>
            {/* Header */}
            <Box sx={{ mb: 4 }}>
                <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                    Edit Invoice
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    Edit invoice details
                </Typography>
            </Box>

            {/* Form Card */}
            <Paper elevation={2} sx={{ p: 4, borderRadius: 2 }}>
                {formError && (
                    <Alert severity="error" sx={{ mb: 3 }}>
                        {formError}
                    </Alert>
                )}

                <Grid container spacing={3}>
                    {/* Invoice Number */}
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Invoice Number"
                            name="invoiceNumber"
                            value={formData.invoiceNumber}
                            variant="outlined"
                            InputProps={{ readOnly: true }}
                        />
                    </Grid>

                    {/* Supplier Name */}
                    <Grid item xs={12} sm={6}>
                        <Autocomplete
                            freeSolo
                            options={suppliers || []}
                            getOptionLabel={(option) => {
                                if (typeof option === 'string') return option;
                                return option.companyName || option.name || '';
                            }}
                            value={formData.supplierName}
                            onChange={(event, newValue) => {
                                setFormData((prev) => ({
                                    ...prev,
                                    supplierName: typeof newValue === 'string' ? newValue : (newValue?.companyName || newValue?.name || ''),
                                }));
                            }}
                            onInputChange={(event, newInputValue) => {
                                setFormData((prev) => ({
                                    ...prev,
                                    supplierName: newInputValue,
                                }));
                            }}
                            loading={suppliersLoading}
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                    label="Supplier Name"
                                    placeholder="Select or enter supplier name"
                                    variant="outlined"
                                    InputProps={{
                                        ...params.InputProps,
                                        endAdornment: (
                                            <>
                                                {suppliersLoading ? <CircularProgress color="inherit" size={20} /> : null}
                                                {params.InputProps.endAdornment}
                                            </>
                                        ),
                                    }}
                                />
                            )}
                            renderOption={(props, option) => (
                                <li {...props}>
                                    <Box>
                                        <Typography variant="body2" fontWeight={500}>
                                            {option.companyName || option.name}
                                        </Typography>
                                        {option.contactPerson && (
                                            <Typography variant="caption" color="text.secondary">
                                                Contact: {option.contactPerson}
                                            </Typography>
                                        )}
                                    </Box>
                                </li>
                            )}
                        />
                    </Grid>

                    {/* Product Description */}
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Product Description"
                            placeholder="Enter product description"
                            name="productDescription"
                            value={formData.productDescription}
                            onChange={handleInputChange}
                            multiline
                            rows={3}
                            variant="outlined"
                        />
                    </Grid>

                    {/* Purchased By */}
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Purchased By"
                            placeholder="Enter person name"
                            name="purchasedBy"
                            value={formData.purchasedBy}
                            onChange={handleInputChange}
                            variant="outlined"
                        />
                    </Grid>

                    {/* Department */}
                    <Grid item xs={12} sm={6}>
                        <FormControl fullWidth>
                            <InputLabel>Department</InputLabel>
                            <Select
                                name="department"
                                value={formData.department}
                                onChange={handleInputChange}
                                label="Department"
                            >
                                <MenuItem value="">Select Department</MenuItem>
                                <MenuItem value="Finance">Finance</MenuItem>
                                <MenuItem value="IT">IT</MenuItem>
                                <MenuItem value="HR">HR</MenuItem>
                                <MenuItem value="Technical Operation">Technical Operation</MenuItem>
                                <MenuItem value="Sales">Sales</MenuItem>
                                <MenuItem value="Marketing">Marketing</MenuItem>
                                <MenuItem value="Procurement">Procurement</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>

                    {/* Approved By */}
                    {/* <Grid item xs={12} sm={6}>
                        <FormControl fullWidth>
                            <InputLabel id="approved-by-label">Approved By</InputLabel>
                            <Select
                                labelId="approved-by-label"
                                multiple
                                value={formData.approvedBy}
                                label="Approved By"
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        approvedBy: e.target.value,
                                    }))
                                }
                                renderValue={(selected) =>
                                    users
                                        .filter((user) => selected.includes(user.id))
                                        .map((user) => `${user.firstName} ${user.lastName}`)
                                        .join(", ")
                                }
                            >
                                {Array.isArray(users) && users.map((user) => (
                                    <MenuItem key={user.id} value={user.id}>
                                        <Checkbox checked={formData.approvedBy.includes(user.id)} />
                                        <ListItemText primary={`${user.firstName} ${user.lastName}`} />
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>  
                    </Grid> */}

                    {/* Existing File View */}
                    {formData.existingFilePath && !formData.invoiceFile && (
                        <Box sx={{ mb: 2 }}>
                            <Typography variant="body2">
                                Existing File:{" "}
                                <a
                                    href={`${apiUrl}/${formData.existingFilePath}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    View Invoice
                                </a>
                            </Typography>
                        </Box>
                    )}

                    {/* Invoice Upload */}
                    <Grid item xs={12}>
                        <Paper
                            variant="outlined"
                            sx={{
                                p: 3,
                                textAlign: 'center',
                                border: '2px dashed',
                                borderColor: 'primary.main',
                                bgcolor: 'action.hover',
                                cursor: 'pointer',
                                transition: 'all 0.3s ease',
                                '&:hover': {
                                    bgcolor: 'action.selected',
                                    borderColor: 'primary.dark',
                                },
                            }}
                            onClick={() => document.getElementById('file-input-form').click()}
                        >
                            <input
                                id="file-input-form"
                                type="file"
                                hidden
                                onChange={handleFileSelect}
                                accept=".pdf,.jpg,.jpeg,.png"
                            />
                            <UploadIcon sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />
                            <Typography variant="body1" sx={{ mb: 0.5, fontWeight: 500 }}>
                                {formData.invoiceFile ? formData.invoiceFile.name : 'Click to upload or drag and drop'}
                            </Typography>
                            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                                PDF or images (max 10MB)
                            </Typography>
                            {formData.invoiceFile && (
                                <Chip
                                    label={formatFileSize(formData.invoiceFile.size)}
                                    sx={{ mt: 2 }}
                                    onDelete={() => setFormData((prev) => ({ ...prev, invoiceFile: null }))}
                                />
                            )}
                        </Paper>
                    </Grid>

                    {/* Action Buttons */}
                    <Grid item xs={12}>
                        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                            <Button
                                variant="outlined"
                                startIcon={<ClearIcon />}
                                onClick={() => {
                                    setFormData({
                                        invoiceNumber: '',
                                        supplierName: '',
                                        productDescription: '',
                                        purchasedBy: '',
                                        department: '',
                                        approvedBy: '',
                                        invoiceFile: null,
                                    });
                                    setFormError(null);
                                }}
                                disabled={uploading}
                            >
                                Clear
                            </Button>
                            <Button
                                variant="contained"
                                startIcon={uploading ? <CircularProgress size={20} /> : <UploadIcon />}
                                onClick={handleEditInvoice}
                                disabled={uploading}
                            >
                                {uploading ? 'Updating...' : 'Update Invoice'}
                            </Button>
                        </Box>
                    </Grid>
                </Grid>
            </Paper>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={3000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar({ ...snackbar, open: false })}
                    severity={snackbar.severity}
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default EditInvoice;
