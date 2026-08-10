import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  Alert,
  Chip,
  IconButton,
  Tooltip,
  Grid,
  Tab,
  Tabs,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Collapse,
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Download as DownloadIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Close as CloseIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon,
} from '@mui/icons-material';
import { procurementAPI } from '../services/api';


const InvoiceManagement = () => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [deleteInvoiceDialogOpen, setDeleteInvoiceDialogOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState(null);

  // Form fields
  const [formData, setFormData] = useState({
    invoiceNumber: '',
    supplierName: '',
    productDescription: '',
    purchasedBy: '',
    department: '',
    approvedBy: '',
    invoiceFile: null,
  });
  const [formError, setFormError] = useState(null);

  // Fetch invoices on mount
  useEffect(() => {
    fetchInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await procurementAPI.getInvoices();
      // Handle nested data structure from API response
      const invoiceData = Array.isArray(response.data) ? response.data : (response.data?.data || []);
      setInvoices(invoiceData);
    } catch (err) {
      setError(err.message || 'Failed to fetch invoices');
      console.error('Error fetching invoices:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
    setFormError(null);
  };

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
      if (!validTypes.includes(file.type)) { // Fixed from mimetype to type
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

  const handleSubmitInvoice = async () => {
    // Validate form
    if (!formData.invoiceNumber.trim()) {
      setFormError('Invoice number is required');
      return;
    }
    if (!formData.supplierName.trim()) {
      setFormError('Supplier name is required');
      return;
    }
    if (!formData.productDescription.trim()) {
      setFormError('Product description is required');
      return;
    }
    if (!formData.purchasedBy.trim()) {
      setFormError('Purchased by is required');
      return;
    }
    if (!formData.department.trim()) {
      setFormError('Department is required');
      return;
    }
    if (!formData.approvedBy.trim()) {
      setFormError('Approved by is required');
      return;
    }
    if (!formData.invoiceFile) {
      setFormError('Please select an invoice file');
      return;
    }

    setUploading(true);
    setFormError(null);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('file', formData.invoiceFile);
      formDataToSend.append('invoiceNumber', formData.invoiceNumber.trim());
      formDataToSend.append('description', JSON.stringify({
        supplierName: formData.supplierName.trim(),
        productDescription: formData.productDescription.trim(),
        purchasedBy: formData.purchasedBy.trim(),
        department: formData.department.trim(),
        approvedBy: formData.approvedBy.trim(),
      }));

      const response = await procurementAPI.uploadInvoice(formDataToSend);

      if (response.success) {
        setInvoices((prevInvoices) => [response.data, ...prevInvoices]);
        // Reset form
        setFormData({
          invoiceNumber: '',
          supplierName: '',
          productDescription: '',
          purchasedBy: '',
          department: '',
          approvedBy: '',
          invoiceFile: null,
        });
        // Switch to view tab
        setTabValue(1);
      }
    } catch (err) {
      setFormError(err.message || 'Failed to upload invoice');
      console.error('Error uploading invoice:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadInvoice = async (invoice) => {
    try {
      const response = await procurementAPI.downloadInvoice(invoice.id);
      const url = window.URL.createObjectURL(new Blob([response]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${invoice.invoiceNumber}.${invoice.fileType || 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (err) {
      console.error('Error downloading invoice:', err);
    }
  };

  const handleDeleteInvoice = (invoiceId) => {
    const invoice = invoices.find((inv) => inv.id === invoiceId);
    setInvoiceToDelete(invoice || { id: invoiceId });
    setDeleteInvoiceDialogOpen(true);
  };

  const handleConfirmDeleteInvoice = async () => {
    if (!invoiceToDelete) return;
    try {
      await procurementAPI.deleteInvoice(invoiceToDelete.id);
      setInvoices((prevInvoices) =>
        prevInvoices.filter((inv) => inv.id !== invoiceToDelete.id)
      );
    } catch (err) {
      setError(err.message || 'Failed to delete invoice');
    } finally {
      setDeleteInvoiceDialogOpen(false);
      setInvoiceToDelete(null);
    }
  };

  const handleCancelDeleteInvoice = () => {
    setDeleteInvoiceDialogOpen(false);
    setInvoiceToDelete(null);
  };

  const handleViewInvoice = (invoice) => {
    setSelectedInvoice(invoice);
    setViewDialogOpen(true);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const parseInvoiceDescription = (description) => {
    try {
      if (typeof description === 'string') {
        return JSON.parse(description);
      }
      return description || {};
    } catch {
      return {};
    }
  };

  const renderResponsiveTable = (data) => {
    return (
      <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #F0F5FF', borderRadius: '16px', overflow: 'hidden' }}>
        <Table sx={{ minWidth: { xs: 300, md: 800 } }}>
          <TableHead sx={{
            background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
            '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important', py: 2 }
          }}>
            <TableRow>
              <TableCell sx={{ width: { xs: '30px', md: '50px' } }}>#</TableCell>
              <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Invoice #</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Supplier</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Department</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Uploaded Date</TableCell>
              <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Actions</TableCell>
              <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: '40px' }}></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((invoice, index) => {
              const isExpanded = expandedId === invoice.id;
              const desc = parseInvoiceDescription(invoice.description);
              return (
                <React.Fragment key={invoice.id}>
                  <TableRow hover>
                    <TableCell sx={{ fontSize: '0.75rem' }}>{index + 1}</TableCell>
                    <TableCell sx={{ fontWeight: 600, color: '#1e40af', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                      {invoice.invoiceNumber}
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{desc.supplierName || 'N/A'}</TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{desc.department || 'N/A'}</TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatDate(invoice.createdAt || invoice.uploadedAt)}</TableCell>
                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Tooltip title="View">
                          <IconButton size="small" onClick={() => handleViewInvoice(invoice)} color="primary">
                            <ViewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Download">
                          <IconButton size="small" onClick={() => handleDownloadInvoice(invoice)} color="primary">
                            <DownloadIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" onClick={() => handleDeleteInvoice(invoice.id)} color="error">
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                    <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                      <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : invoice.id)}>
                        {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                      </IconButton>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={8}>
                      <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                        <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: { xs: 'block', md: 'none' } }}>
                          <Grid container spacing={2}>
                            <Grid item xs={6}>
                              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Supplier</Typography>
                              <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{desc.supplierName || 'N/A'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Department</Typography>
                              <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{desc.department || 'N/A'}</Typography>
                            </Grid>
                            <Grid item xs={12}>
                              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Purchased By</Typography>
                              <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{desc.purchasedBy || 'N/A'}</Typography>
                            </Grid>
                            <Grid item xs={12}>
                              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                              <Box sx={{ display: 'flex', gap: 1 }}>
                                <Button size="small" variant="contained" onClick={() => handleViewInvoice(invoice)} startIcon={<ViewIcon fontSize="small" />}>View</Button>
                                <Button size="small" variant="outlined" startIcon={<DownloadIcon fontSize="small" />} onClick={() => handleDownloadInvoice(invoice)}>PDF</Button>
                                <Button size="small" variant="outlined" color="error" startIcon={<DeleteIcon fontSize="small" />} onClick={() => handleDeleteInvoice(invoice.id)}>Delete</Button>
                              </Box>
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
    );
  };

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Invoice Management
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Manage all invoices in one centralized location
        </Typography>
      </Box>

      {/* Global Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Tabs */}
      <Paper elevation={2} sx={{ borderRadius: 2, overflow: 'hidden' }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            sx={{ px: 3 }}
          >
            <Tab label="Add Invoice" />
            <Tab label="View Invoice" />
          </Tabs>
        </Box>

        {/* Add Invoice Tab */}
        {tabValue === 0 && (
          <Box sx={{ p: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 3 }}>
              Add Invoice
            </Typography>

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
                  placeholder="Will be auto-generated or entered"
                />
              </Grid>

              {/* Supplier Name */}
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Supplier Name"
                  placeholder="Enter supplier name"
                  name="supplierName"
                  value={formData.supplierName}
                  onChange={handleInputChange}
                  variant="outlined"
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
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Approved By"
                  placeholder="Enter approver name"
                  name="approvedBy"
                  value={formData.approvedBy}
                  onChange={handleInputChange}
                  variant="outlined"
                />
              </Grid>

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

              {/* Submit Button */}
              <Grid item xs={12}>
                <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                  <Button
                    variant="outlined"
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
                    onClick={handleSubmitInvoice}
                    disabled={uploading}
                  >
                    {uploading ? 'Uploading...' : 'Upload Invoice'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        )}

        {/* View Invoice Tab */}
        {tabValue === 1 && (
          <Box sx={{ p: 0 }}>
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
              </Box>
            ) : invoices.length === 0 ? (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant="body1" sx={{ color: 'text.secondary', mb: 2 }}>
                  No invoices uploaded yet
                </Typography>
                <Button
                  variant="outlined"
                  startIcon={<UploadIcon />}
                  onClick={() => setTabValue(0)}
                >
                  Add Your First Invoice
                </Button>
              </Box>
            ) : (
              renderResponsiveTable(invoices)
            )}
          </Box>
        )}
      </Paper>

      {/* View Invoice Details Dialog */}
      <Dialog open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          Invoice Details
          <IconButton size="small" onClick={() => setViewDialogOpen(false)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          {selectedInvoice && (
            <Box>
              <Typography variant="body2" sx={{ mb: 2 }}>
                <strong>Invoice Number:</strong> {selectedInvoice.invoiceNumber}
              </Typography>
              <Typography variant="body2" sx={{ mb: 2 }}>
                <strong>File Name:</strong> {selectedInvoice.fileName}
              </Typography>
              <Typography variant="body2" sx={{ mb: 2 }}>
                <strong>File Size:</strong> {formatFileSize(selectedInvoice.fileSize || 0)}
              </Typography>
              <Typography variant="body2" sx={{ mb: 2 }}>
                <strong>Uploaded Date:</strong> {formatDate(selectedInvoice.createdAt || selectedInvoice.uploadedAt)}
              </Typography>
              {(() => {
                const desc = parseInvoiceDescription(selectedInvoice.description);
                return (
                  <>
                    {desc.supplierName && (
                      <Typography variant="body2" sx={{ mb: 2 }}>
                        <strong>Supplier:</strong> {desc.supplierName}
                      </Typography>
                    )}
                    {desc.productDescription && (
                      <Typography variant="body2" sx={{ mb: 2 }}>
                        <strong>Product:</strong> {desc.productDescription}
                      </Typography>
                    )}
                    {desc.purchasedBy && (
                      <Typography variant="body2" sx={{ mb: 2 }}>
                        <strong>Purchased By:</strong> {desc.purchasedBy}
                      </Typography>
                    )}
                    {desc.department && (
                      <Typography variant="body2" sx={{ mb: 2 }}>
                        <strong>Department:</strong> {desc.department}
                      </Typography>
                    )}
                    {desc.approvedBy && (
                      <Typography variant="body2" sx={{ mb: 2 }}>
                        <strong>Approved By:</strong> {desc.approvedBy}
                      </Typography>
                    )}
                  </>
                );
              })()}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => selectedInvoice && handleDownloadInvoice(selectedInvoice)}
            variant="contained"
            startIcon={<DownloadIcon />}
          >
            Download
          </Button>
          <Button onClick={() => setViewDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={deleteInvoiceDialogOpen}
        onClose={handleCancelDeleteInvoice}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Invoice</DialogTitle>
        <DialogContent>
          <Typography>
            Delete invoice <strong>"{invoiceToDelete?.invoiceNumber || 'this invoice'}"</strong>? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCancelDeleteInvoice}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleConfirmDeleteInvoice}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
      
    </Box>
  );
};

export default InvoiceManagement;
