import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  Snackbar,
  Chip,
  FormControl,
  useMediaQuery,
  Autocomplete, Switch, FormControlLabel
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';
import { ChevronDown, Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { procurementAPI } from '../services/api';
import { fetchSuppliers, fetchInvoices } from '../store/slices/supplierSlice';
import api from '../services/api';

const AddInvoice = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const { suppliers, loading: suppliersLoading } = useSelector((state) => state.suppliers);

  // Dropdown States
  const [isSupplierDropdownOpen, setIsSupplierDropdownOpen] = useState(false);
  const [isPODropdownOpen, setIsPODropdownOpen] = useState(false);
  const [supplierSearchTerm, setSupplierSearchTerm] = useState('');
  const supplierRef = useRef(null);
  const poRef = useRef(null);

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const getCurrentDate = () => {
    return new Date().toISOString().split("T")[0];
  };

  const formatDisplayDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    return `${day}-${month}-${year}`;
  };

  const [formData, setFormData] = useState({
    invoiceNumber: '',
    invoiceDate: getCurrentDate(),
    supplierId: '',
    poId: '',
    invoiceDescription: '',
    invoiceFile: null,
  });
  const [formError, setFormError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const isUltraCompact = useMediaQuery('(max-width:400px)');

  const [hasPO, setHasPO] = useState(true);
  const [manualSupplierName, setManualSupplierName] = useState('');


  // Filtered Suppliers
  const filteredSuppliers = useMemo(() => {
    if (!supplierSearchTerm) return suppliers || [];
    const lower = supplierSearchTerm.toLowerCase();
    return (suppliers || []).filter(s =>
      (s.companyName || s.name || '').toLowerCase().includes(lower)
    );
  }, [suppliers, supplierSearchTerm]);

  // Fetch suppliers on component mount
  useEffect(() => {
    dispatch(fetchSuppliers());
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchInvoices());
  }, [dispatch]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (supplierRef.current && !supplierRef.current.contains(event.target)) {
        setIsSupplierDropdownOpen(false);
      }
      if (poRef.current && !poRef.current.contains(event.target)) {
        setIsPODropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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
    const fetchInvoiceNumber = async () => {
      const res = await api.get('/procurement/invoices/next-number');
      setFormData(prev => ({
        ...prev,
        invoiceNumber: res.data.invoiceNumber
      }));
    };

    fetchInvoiceNumber();
  }, []);

  const handleSubmitInvoice = async () => {
    if (!formData.invoiceNumber.trim()) { setFormError('Invoice number is required'); return; }
    if (!formData.invoiceDate.trim()) { setFormError('Invoice date is required'); return; }
    if (!formData.supplierId && !manualSupplierName.trim()) { setFormError('Select a supplier or enter a supplier name'); return; }
    if (hasPO && !formData.poId) { setFormError('Po Number is required'); return; }
    if (!hasPO && !formData.invoiceAmount) { setFormError('Invoice amount is required when there is no PO'); return; }
    if (!formData.invoiceDescription.trim()) { setFormError('Invoice description is required'); return; }
    if (!formData.invoiceFile) { setFormError('Please select an invoice file'); return; }

    setUploading(true);
    setFormError(null);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('file', formData.invoiceFile);
      formDataToSend.append('invoiceNumber', formData.invoiceNumber.trim());
      formDataToSend.append('invoiceDate', formData.invoiceDate.trim());
      if (formData.supplierId) formDataToSend.append('supplierId', formData.supplierId);
      if (!formData.supplierId && manualSupplierName) formDataToSend.append('supplierName', manualSupplierName.trim());
      if (hasPO && formData.poId) formDataToSend.append('poId', formData.poId);
      if (!hasPO && formData.invoiceAmount) formDataToSend.append('invoiceAmount', formData.invoiceAmount);
      formDataToSend.append('invoiceDescription', formData.invoiceDescription.trim());

      const response = await procurementAPI.uploadInvoice(formDataToSend);

      setSnackbar({ open: true, message: 'Invoice Created Successfully', severity: 'success' });
      setFormData({
        invoiceNumber: '',
        invoiceDate: getCurrentDate(),
        supplierId: '',
        poId: '',
        invoiceDescription: '',
        invoiceFile: null,
      })
      if (response.success) {
        // Reset form
        setFormData({
          invoiceNumber: '',
          invoiceDate: getCurrentDate(),
          supplierId: '',
          poId: '',
          invoiceDescription: '',
          invoiceFile: null,
        });
        // Navigate to View Invoice
        navigate('/invoices/view');
      }
    } catch (err) {
      setFormError(err.message || 'Failed to upload invoice');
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
    <Box sx={{ p: 2, bgcolor: '#F1F5F9', minHeight: '100vh', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Header */}
      <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: isUltraCompact ? 2 : 4 }}>
        <img
          src="/assets/Invoice-rafiki.svg"
          alt="Invoice"
          style={{
            objectFit: 'contain',
            width: isUltraCompact ? '100px' : '150px',
            height: isUltraCompact ? '100px' : '150px',
          }}
        />
        <Box>
          <Typography variant="h4" sx={{
            fontWeight: 800,
            color: '#1A335E',
            mb: 0.5,
            textTransform: 'uppercase',
            letterSpacing: '0.02em',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            fontSize: isUltraCompact ? '25px' : '30px',
          }}>
            Add Invoice
          </Typography>
          <Typography variant="body1" sx={{ color: '#64748B', fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Upload a new invoice with all required details
          </Typography>
        </Box>
      </Box>

      {/* Form Card */}
      <Paper elevation={0} sx={{
        p: 4,
        borderRadius: '24px',
        bgcolor: 'white',
        border: '1px solid #E2E8F0',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)'
      }}>
        {formError && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }}>
            {formError}
          </Alert>
        )}

        <Grid container spacing={4}>
          {/* Invoice Number & Date */}
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Invoice Number"
              name="invoiceNumber"
              value={formData.invoiceNumber}
              variant="outlined"
              InputProps={{ readOnly: true }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: '12px',
                  bgcolor: '#F8FAFC',
                  '& fieldset': { borderColor: '#E2E8F0' },
                }
              }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Invoice Date"
              name="invoiceDate"
              value={formatDisplayDate(formData.invoiceDate)}
              variant="outlined"
              InputProps={{ readOnly: true }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: '12px',
                  bgcolor: '#F8FAFC',
                  '& fieldset': { borderColor: '#E2E8F0' },
                }
              }}
            />
          </Grid>

          <Grid item xs={12}>
            <Grid container spacing={2} alignItems="center">
              {/* Left Side - Toggle */}
              <Grid item xs={12} md={6}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={hasPO}
                      onChange={(e) => {
                        setHasPO(e.target.checked);

                        if (!e.target.checked) {
                          setFormData((prev) => ({
                            ...prev,
                            poId: "",
                          }));
                          setPurchaseOrders([]);
                        }
                      }}
                    />
                  }
                  label="This Invoice has a PO Number"
                />
              </Grid>

              {/* Right Side - Invoice Amount (Only when No PO) */}
              {!hasPO && (
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Invoice Amount"
                    type="number"
                    value={formData.invoiceAmount || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        invoiceAmount: e.target.value,
                      }))
                    }
                    placeholder="Enter total invoice amount"
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: "12px",
                        bgcolor: "#F8FAFC",
                      },
                    }}
                  />
                </Grid>
              )}
            </Grid>

            {/* PO Number Dropdown (Only when PO is enabled) */}
            {hasPO && (
              <Grid container sx={{ mt: 0 }}>
                <Grid item xs={12}>
                  {/* Your existing PO Number dropdown goes here */}
                </Grid>
              </Grid>
            )}
          </Grid>

          {/* Supplier Name */}
          <Grid item xs={12} sm={6}>
            <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1.5 ml-1">
              Supplier Name
            </label>
            <Autocomplete
              freeSolo
              options={suppliers || []}
              getOptionLabel={(opt) => typeof opt === 'string' ? opt : (opt.companyName || opt.name || '')}
              value={suppliers.find(s => s.id === formData.supplierId) || manualSupplierName || null}
              onChange={(_, val) => {
                if (typeof val === 'string') {
                  // user typed a free-text name (not selecting an option)
                  setManualSupplierName(val);
                  setFormData(prev => ({ ...prev, supplierId: '', poId: '' }));
                } else if (val && val.id) {
                  // user picked an existing supplier
                  setManualSupplierName('');
                  setFormData(prev => ({ ...prev, supplierId: val.id, poId: '' }));
                  api.get(`/procurement/invoices/purchase-orders?supplierId=${val.id}`)
                    .then(res => { if (res.data?.success) setPurchaseOrders(res.data.data.purchaseOrders || []); })
                    .catch(() => { });
                } else {
                  setManualSupplierName('');
                  setFormData(prev => ({ ...prev, supplierId: '', poId: '' }));
                }
              }}
              onInputChange={(_, val, reason) => {
                if (reason === 'input') setManualSupplierName(val);
              }}
              renderInput={(params) => (
                <TextField {...params} placeholder="Search existing or type a new supplier name"
                  size="small"
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '12px', bgcolor: '#F8FAFC' } }} />
              )}
            />
            {!formData.supplierId && manualSupplierName && (
              <p className="text-[10px] font-medium text-[#0085db] mt-1 ml-1">
                This supplier isn't in your records — the invoice will save their name as text only.
              </p>
            )}
          </Grid>

          {/* PO Number */}
          <Grid item xs={12} sm={6}>
            <div className="relative" ref={poRef}>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1.5 ml-1">
                PO Number
              </label>
              <button
                type="button"
                disabled={!formData.supplierId}
                onClick={() => setIsPODropdownOpen(!isPODropdownOpen)}
                className={`w-full flex items-center justify-between px-4 py-3 border rounded-xl text-sm font-semibold transition-all
                  ${!formData.supplierId
                    ? 'bg-[#F1F5F9] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#1A335E] hover:border-[#CBD5E1] focus:border-[#0085db] focus:ring-1 focus:ring-[#0085db]/20'
                  }`}
              >
                <span className="truncate">
                  {formData.poId
                    ? (purchaseOrders.find(po => po.id === formData.poId)?.poNumber || 'Selected PO')
                    : 'Select PO Number'
                  }
                </span>
                <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${isPODropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isPODropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-[#E2E8F0] rounded-xl shadow-xl z-[100] max-h-[250px] overflow-y-auto">
                  <div className="py-2">
                    {purchaseOrders.length === 0 ? (
                      <div className="px-4 py-3 text-sm font-medium text-[#64748B] text-center italic">
                        No purchase orders found
                      </div>
                    ) : (
                      purchaseOrders.map((po) => (
                        <button
                          key={po.id}
                          onClick={() => {
                            setFormData(prev => ({ ...prev, poId: po.id }));
                            setIsPODropdownOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm font-semibold transition-colors
                            ${formData.poId === po.id
                              ? 'bg-[#E0F2FE] text-[#0085db]'
                              : 'text-[#1A335E] hover:bg-[#F8FAFC] hover:text-[#0085db]'
                            }`}
                        >
                          {po.poNumber}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
              {!formData.supplierId && (
                <p className="text-[10px] font-bold text-[#EF4444] mt-1.5 ml-1 uppercase tracking-tight">
                  Please select supplier name first
                </p>
              )}
            </div>
          </Grid>

          {/* Product Description */}
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Invoice Description"
              placeholder="Enter details about this invoice..."
              name="invoiceDescription"
              value={formData.invoiceDescription}
              onChange={handleInputChange}
              multiline
              rows={8}
              variant="outlined"
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: '12px',
                  bgcolor: '#F8FAFC',
                  '& fieldset': { borderColor: '#E2E8F0' },
                  '&:hover fieldset': { borderColor: '#CBD5E1' },
                  '&.Mui-focused fieldset': { borderColor: '#0085db' }
                },
                '& .MuiInputLabel-root': {
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: '#64748B',
                  '&.Mui-focused': { color: '#0085db' }
                }
              }}
            />
          </Grid>

          {/* Invoice Upload */}
          <Grid item xs={12} md={6}>
            <Paper
              variant="outlined"
              sx={{
                p: 4,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                border: '2px dashed',
                borderColor: '#CBD5E1',
                bgcolor: '#F8FAFC',
                borderRadius: '16px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                '&:hover': {
                  bgcolor: '#F1F5F9',
                  borderColor: '#0085db',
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
              <Box sx={{
                bgcolor: '#E0F2FE',
                p: 2,
                borderRadius: '50%',
                mb: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <UploadIcon sx={{ fontSize: 40, color: '#0085db' }} />
              </Box>
              <Typography variant="h6" sx={{ color: '#1A335E', fontWeight: 700, mb: 1 }}>
                {formData.invoiceFile ? formData.invoiceFile.name : 'Click to upload or drag and drop'}
              </Typography>
              <Typography variant="body2" sx={{ color: '#64748B' }}>
                PDF, JPG, or PNG (Max 10MB)
              </Typography>
              {formData.invoiceFile && (
                <Chip
                  label={formatFileSize(formData.invoiceFile.size)}
                  sx={{
                    mt: 2,
                    bgcolor: '#E0F2FE',
                    color: '#0369A1',
                    fontWeight: 600,
                  }}
                  onDelete={(e) => {
                    e.stopPropagation();
                    setFormData((prev) => ({ ...prev, invoiceFile: null }));
                  }}
                />
              )}
            </Paper>
          </Grid>

          {/* Action Buttons */}
          <Grid item xs={12}>
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end', mt: 2 }}>
              <Button
                variant="outlined"
                startIcon={<ClearIcon />}
                onClick={() => {
                  setFormData({
                    invoiceNumber: formData.invoiceNumber, // keep the next number
                    invoiceDate: formData.invoiceDate,
                    supplierId: '',
                    poId: '',
                    invoiceDescription: '',
                    invoiceFile: null,
                  });
                  setSupplierSearchTerm('');
                  setPurchaseOrders([]);
                  setFormError(null);
                }}
                disabled={uploading}
                sx={{
                  borderRadius: '12px',
                  px: 4,
                  py: 1.2,
                  textTransform: 'none',
                  fontWeight: 600,
                  borderColor: '#E2E8F0',
                  color: '#64748B',
                  '&:hover': { borderColor: '#CBD5E1', bgcolor: '#F8FAFC' }
                }}
              >
                Clear
              </Button>
              <Button
                variant="contained"
                startIcon={uploading ? <CircularProgress size={20} color="inherit" /> : <UploadIcon />}
                onClick={handleSubmitInvoice}
                disabled={uploading}
                sx={{
                  borderRadius: '12px',
                  px: 4,
                  py: 1.2,
                  textTransform: 'none',
                  fontWeight: 700,
                  bgcolor: '#0085db',
                  boxShadow: '0 4px 6px -1px rgba(0, 133, 219, 0.3)',
                  '&:hover': { bgcolor: '#006bb8', boxShadow: '0 6px 8px -1px rgba(0, 133, 219, 0.4)' }
                }}
              >
                {uploading ? 'Uploading...' : 'Upload Invoice'}
              </Button>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default AddInvoice;
