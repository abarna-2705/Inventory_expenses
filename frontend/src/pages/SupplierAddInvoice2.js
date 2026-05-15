import React, { useEffect, useState, useRef } from "react";
import {
    Typography,
    Box,
    Button,
    Grid,
    TextField,
    Paper,
    Alert,
    Snackbar,
    CircularProgress,
    IconButton
} from "@mui/material";
import api, { procurementAPI } from "../services/api";
import { useNavigate } from "react-router-dom";

import { ChevronLeft as BackIcon, FileText as InvoiceIcon, Calendar as CalendarIcon, Tag as TagIcon, ChevronDown } from 'lucide-react';
import { Plus as AddIcon, UploadCloud as UploadIcon, X as ClearIcon } from 'lucide-react';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';

const SupplierAddInvoice2 = () => {
    const [uploading, setUploading] = useState(false);
    const [formError, setFormError] = useState(null);
    const [showPoDropdown, setShowPoDropdown] = useState(false);
    const navigate = useNavigate();
    const dropdownRef = useRef(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const getCurrentDate = () => new Date().toISOString().split("T")[0];

    const [formData, setFormData] = useState({
        invoiceNumber: '',
        invoiceDate: getCurrentDate(),
        poId: '',
        invoiceDescription: '',
        invoiceFile: null,
    });

    const [purchaseOrders, setPurchaseOrders] = useState([]);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowPoDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const fetchInvoiceNumber = async () => {
            try {
                const res = await api.get('/procurement/invoices/next-number');
                setFormData(prev => ({ ...prev, invoiceNumber: res.data.invoiceNumber }));
            } catch (err) {
                console.error("Failed to fetch invoice number:", err);
            }
        };
        fetchInvoiceNumber();
    }, []);

    useEffect(() => {
        const fetchSupplierItems = async () => {
            try {
                const res = await api.get('/supplierAuth/purchase-orders');
                if (res.data?.success) {
                    setPurchaseOrders(res.data.data.purchaseOrders || []);
                }
            } catch (err) {
                console.error("Failed to fetch PO:", err);
            }
        };
        fetchSupplierItems();
    }, []);

    const handleInputChange = (event) => {
        const { name, value } = event.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleFileSelect = (event) => {
        const file = event.target.files[0];
        if (file) {
            const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
            if (!validTypes.includes(file.type)) {
                setFormError('Only PDF and image files are allowed');
                return;
            }
            if (file.size > 10 * 1024 * 1024) {
                setFormError('File size must be less than 10MB');
                return;
            }
            setFormData((prev) => ({ ...prev, invoiceFile: file }));
            setFormError(null);
        }
    };

    const handleSubmitInvoice = async (e) => {
        if (e) e.preventDefault();
        if (!formData.invoiceNumber) { setFormError('Invoice number is required'); return; }
        if (!formData.invoiceDate) { setFormError('Invoice date is required'); return; }
        if (!formData.poId) { setFormError('PO Number is required'); return; }
        if (!formData.invoiceFile) { setFormError('Please select an invoice file'); return; }

        setUploading(true);
        setFormError(null);

        try {
            const formDataToSend = new FormData();
            formDataToSend.append('file', formData.invoiceFile);
            formDataToSend.append('invoiceNumber', formData.invoiceNumber);
            formDataToSend.append('poId', formData.poId);
            formDataToSend.append('invoiceDate', formData.invoiceDate);
            formDataToSend.append('invoiceDescription', formData.invoiceDescription || '');

            const response = await procurementAPI.uploadSupplierInvoice(formDataToSend);

            if (response.data?.success) {
                setSnackbar({ open: true, message: 'Invoice Created Successfully', severity: 'success' });
                navigate('/supplier_invoices');
            } else {
                setFormError(response.data?.message || 'Failed to upload invoice');
            }
        } catch (err) {
            setFormError(err.response?.data?.message || err.message || 'Failed to upload invoice');
        } finally {
            setUploading(false);
        }
    };

    const inputStyles = {
        '& .MuiOutlinedInput-root': {
            borderRadius: '12px',
            backgroundColor: '#F9FBFF',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            '& fieldset': { borderColor: '#E0E7FF' },
            '&:hover fieldset': { borderColor: '#0085db' },
            '&.Mui-focused fieldset': { borderColor: '#0085db' },
        },
        '& .MuiInputLabel-root': { color: '#64748B', fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" },
        '& .MuiInputLabel-root.Mui-focused': { color: '#0085db' },
        '& .MuiOutlinedInput-input': { fontFamily: "'Plus Jakarta Sans', sans-serif" }
    };

    const currentPoLabel = purchaseOrders.find(po => String(po.id) === String(formData.poId))?.poNumber || 'Select Purchase Order';

    return (
        <Box sx={{ p: { xs: 1.5, lg: 3 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
            <SupplierPageHeader 
                title="Add New Invoice"
                subtitle="Upload and submit your invoice for processing"
                icon="/assets/Invoice-rafiki.svg"
                actionClick={() => navigate('/supplier_invoices')}
                actionLabel="Back to Invoices"
                actionIcon={<BackIcon size={18} />}
            />

            {formError && <Alert severity="error" sx={{ mb: 4, borderRadius: '12px' }} onClose={() => setFormError(null)}>{formError}</Alert>}

            <Box className="mesh-surface" sx={{ p: { xs: 2.5, md: 4 }, borderRadius: '24px', backgroundColor: 'white', border: '1px solid #EFF2F7' }}>
                <Grid container spacing={4}>
                    <Grid item xs={12} md={6}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <TextField
                                fullWidth
                                label="Invoice Number"
                                name="invoiceNumber"
                                value={formData.invoiceNumber}
                                variant="outlined"
                                InputProps={{ readOnly: true, startAdornment: <TagIcon size={20} color="#94A3B8" className="mr-2" /> }}
                                sx={inputStyles}
                            />
                            <TextField
                                fullWidth
                                label="Invoice Date"
                                name="invoiceDate"
                                value={formData.invoiceDate}
                                variant="outlined"
                                type="date"
                                onChange={handleInputChange}
                                InputLabelProps={{ shrink: true }}
                                InputProps={{ startAdornment: <CalendarIcon size={20} color="#94A3B8" className="mr-2" /> }}
                                sx={inputStyles}
                            />
                            
                            {/* Custom Tailwind Dropdown for PO Selection */}
                            <div className="flex flex-col gap-1.5" ref={dropdownRef}>
                                <label className="text-sm font-medium text-slate-500 ml-1 font-['Plus_Jakarta_Sans',sans-serif]">Purchase Order Number</label>
                                <div className="relative">
                                    <button
                                        type="button"
                                        onClick={() => setShowPoDropdown(!showPoDropdown)}
                                        className="flex items-center justify-between w-full h-[56px] px-4 bg-[#F9FBFF] border border-[#E0E7FF] rounded-xl hover:border-[#0085db] focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                                    >
                                        <span className={`text-sm font-medium truncate ${formData.poId ? 'text-slate-700' : 'text-slate-400'}`}>
                                            {currentPoLabel}
                                        </span>
                                        <ChevronDown size={20} className={`text-slate-400 shrink-0 transition-transform ${showPoDropdown ? 'rotate-180' : ''}`} />
                                    </button>

                                    {showPoDropdown && (
                                        <div className="absolute left-0 mt-2 w-full max-h-[250px] overflow-y-auto bg-white rounded-xl shadow-[0_10px_25px_rgba(0,0,0,0.1)] border border-gray-100 py-2 z-[100]">
                                            {purchaseOrders.length === 0 ? (
                                                <div className="px-4 py-3 text-sm text-slate-400 text-center italic font-['Plus_Jakarta_Sans',sans-serif]">No Purchase Orders available</div>
                                            ) : (
                                                purchaseOrders.map((po) => (
                                                    <div
                                                        key={po.id}
                                                        onClick={() => {
                                                            setFormData(prev => ({ ...prev, poId: po.id }));
                                                            setShowPoDropdown(false);
                                                        }}
                                                        className={`px-4 py-3 text-sm font-medium cursor-pointer transition-colors font-['Plus_Jakarta_Sans',sans-serif]
                                                            ${String(formData.poId) === String(po.id) 
                                                                ? 'bg-[#F2F6FA] text-[#0085db]' 
                                                                : 'text-slate-600 hover:bg-[#F9FBFF] hover:text-[#0085db]'}`}
                                                    >
                                                        {po.poNumber}
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <TextField
                                fullWidth
                                label="Description"
                                placeholder="Add notes or details about this invoice"
                                name="invoiceDescription"
                                value={formData.invoiceDescription}
                                onChange={handleInputChange}
                                multiline
                                rows={2}
                                variant="outlined"
                                sx={inputStyles}
                            />
                        </Box>
                    </Grid>

                    <Grid item xs={12} md={6}>
                        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                            <Typography variant="subtitle2" sx={{ mb: 1, ml: 1, color: '#64748B', fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Invoice File Upload</Typography>
                            <Paper
                                variant="outlined"
                                sx={{
                                    flexGrow: 1,
                                    p: 4,
                                    textAlign: 'center',
                                    border: '2px dashed',
                                    borderColor: formData.invoiceFile ? '#10B981' : '#E0E7FF',
                                    borderRadius: '20px',
                                    backgroundColor: formData.invoiceFile ? '#F0FDF4' : '#F9FBFF',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    transition: 'all 0.3s ease',
                                    '&:hover': {
                                        borderColor: '#0085db',
                                        backgroundColor: '#EFF6FF',
                                    },
                                }}
                                onClick={() => document.getElementById('file-input-form').click()}
                            >
                                <input id="file-input-form" type="file" hidden onChange={handleFileSelect} accept=".pdf,.jpg,.jpeg,.png" />
                                <Box sx={{ backgroundColor: formData.invoiceFile ? '#10B98120' : '#0085db20', p: 2, borderRadius: '50%', mb: 2 }}>
                                    <UploadIcon size={32} color={formData.invoiceFile ? '#10B981' : '#0085db'} />
                                </Box>
                                <Typography variant="h6" sx={{ color: '#1A335E', fontWeight: 600, mb: 1, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                    {formData.invoiceFile ? formData.invoiceFile.name : 'Choose Invoice File'}
                                </Typography>
                                <Typography variant="body2" sx={{ color: '#64748B', mb: 2, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                    {formData.invoiceFile ? `Size: ${(formData.invoiceFile.size / 1024 / 1024).toFixed(2)} MB` : 'PDF, JPEG, PNG (Max 10MB)'}
                                </Typography>
                                {formData.invoiceFile && (
                                    <Button 
                                        variant="outlined" 
                                        color="error" 
                                        size="small" 
                                        onClick={(e) => { e.stopPropagation(); setFormData(p => ({ ...p, invoiceFile: null })); }}
                                        startIcon={<ClearIcon size={14} />}
                                        sx={{ borderRadius: '8px', textTransform: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                                    >
                                        Remove File
                                    </Button>
                                )}
                            </Paper>
                        </Box>
                    </Grid>

                    <Grid item xs={12}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 2 }}>
                            <Button
                                variant="text"
                                onClick={() => setFormData({ ...formData, poId: '', invoiceDescription: '', invoiceFile: null })}
                                sx={{ color: '#64748B', fontWeight: 600, textTransform: 'none', px: 4, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                            >
                                Reset Form
                            </Button>
                            <Button
                                variant="contained"
                                size="large"
                                onClick={handleSubmitInvoice}
                                disabled={uploading}
                                sx={{ 
                                    borderRadius: '12px',
                                    backgroundColor: '#0085db',
                                    px: 6,
                                    py: 1.5,
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                                    boxShadow: '0 4px 14px 0 rgba(0,133,219,0.39)',
                                    '&:hover': { backgroundColor: '#006fb8' }
                                }}
                            >
                                {uploading ? <CircularProgress size={24} sx={{ color: 'white' }} /> : 'Submit Invoice'}
                            </Button>
                        </Box>
                    </Grid>
                </Grid>
            </Box>
            <Snackbar
                open={snackbar.open}
                autoHideDuration={3000}
                onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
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

export default SupplierAddInvoice2;
