import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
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
  TablePagination,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Alert,
  IconButton,
  Tooltip,
  Link,
  Chip,
  TextField,
  Stack,
  Grid,
  useMediaQuery
} from '@mui/material';
import {
  Download as DownloadIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Close as CloseIcon,
  CloudUpload as UploadIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { ChevronDown } from 'lucide-react';
import { fetchPoItems } from '../store/slices/supplierSlice';
import { useNavigate } from 'react-router-dom';
import { procurementAPI } from '../services/api';


const ViewInvoice = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { poItems } = useSelector((state) => state.suppliers);
  const isUltraCompact = useMediaQuery('(max-width:400px)');
  
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Fetch invoices and items on mount
  useEffect(() => {
    fetchInvoices();
    dispatch(fetchPoItems());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // Click outside listener for dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await procurementAPI.getInvoices();

      // ✅ Correctly extract invoices array
      const invoiceList =
        response.data?.data?.invoices ?? [];

      setInvoices(Array.isArray(invoiceList) ? invoiceList : []);
    } catch (err) {
      setError(err.message || 'Failed to fetch invoices');
      console.error('Error fetching invoices:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDownloadInvoice = async (invoice) => {
    try {
      const response = await procurementAPI.downloadInvoice(invoice.id);

      const blob = new Blob([response.data], {
        type: response.headers['content-type']
      });

      const url = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = `${invoice.invoiceNumber}.${invoice.fileType}`;

      document.body.appendChild(link);
      link.click();

      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading invoice:', err);
    }
  };


  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDeleteInvoiceId, setPendingDeleteInvoiceId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteInvoice = (invoiceId) => {
    setPendingDeleteInvoiceId(invoiceId);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteInvoiceId) return;
    setIsDeleting(true);
    try {
      await procurementAPI.deleteInvoice(pendingDeleteInvoiceId);
      setInvoices((prevInvoices) =>
        prevInvoices.filter((inv) => inv.id !== pendingDeleteInvoiceId)
      );
    } catch (err) {
      setError(err.message || 'Failed to delete invoice');
    } finally {
      setIsDeleting(false);
      setDeleteConfirmOpen(false);
      setPendingDeleteInvoiceId(null);
    }
  };

  const handleCancelDelete = () => {
    setDeleteConfirmOpen(false);
    setPendingDeleteInvoiceId(null);
  };

  const getStatusColor = (status) => {
    const colors = {
      completed: 'success',
      pending: 'warning',
      processing: 'info',
      failed: 'error',
      refunded: 'secondary',
      cancelled: 'default'
    };
    return colors[status] || 'default';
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
      return description;
    } catch {
      return {};
    }
  };


  // Filtering Logic
  const filteredInvoices = useMemo(() => {
    let result = Array.isArray(invoices) ? [...invoices] : [];

    // Search term filter
    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      result = result.filter(inv => 
        inv.invoiceNumber?.toLowerCase().includes(lowerSearch) ||
        inv?.supplier?.name?.toLowerCase().includes(lowerSearch) ||
        inv?.department?.name?.toLowerCase().includes(lowerSearch) ||
        inv.purchasedBy?.toLowerCase().includes(lowerSearch)
      );
    }

    // Item filter
    if (selectedItemId) {
      result = result.filter(inv => {
        const desc = parseInvoiceDescription(inv.description);
        return desc.productDescription === selectedItemId; // Matching by name if ID is the name
      });
    }

    return result;
  }, [invoices, searchTerm, selectedItemId]);


  return (
    <Box sx={{ p: 2, bgcolor: '#F1F5F9', minHeight: '100vh', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Header */}
      <Box sx={{ 
        mb: 4, 
        display: 'flex', 
        flexDirection: { xs: 'row', md: 'row' },
        justifyContent: 'space-between', 
        alignItems: 'center',
        gap: 2 
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2.5, md: 4 } }}>
          <Box sx={{ 
                        width: { xs: 80, sm: 100, md: 150 }, 
                        height: { xs: 80, sm: 100, md: 150 },
                        display: 'flex',
                        alignItems: 'center'
                    }}>
            <img 
              src="/assets/Invoice-rafiki.svg" 
              alt="Invoice" 
              style={{ objectFit: 'contain',
                width: isUltraCompact ? '100px' : '150px',
                height: isUltraCompact ? '100px' : '150px'
               }} 
            />
          </Box>
          <Box>
            <Typography variant="h4" sx={{ 
              fontWeight: 800, 
              color: '#1A335E', 
              mb: 0.5, 
              textTransform: 'uppercase',
              letterSpacing: '0.02em',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: isUltraCompact ? '25px' : '30px',
              whiteSpace: 'nowrap'
            }}>
              View Invoice
            </Typography>
            <Typography variant="body1" sx={{ 
              color: '#64748B', 
              fontWeight: 500, 
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: { xs: '0.75rem', sm: '1rem' },
              display: { xs: 'none', sm: 'block' }
            }}>
              Manage and view all uploaded invoices
            </Typography>
          </Box>
        </Box>
        <Button
          variant="contained"
          startIcon={<UploadIcon />}
          onClick={() => navigate('/invoices/add')}
          sx={{ 
            borderRadius: '12px', 
            px: { xs: 2, sm: 4 }, 
            py: 1.2,
            width: { xs: '100%', md: 'auto' },
            textTransform: 'none',
            fontWeight: 700,
            bgcolor: '#0085db',
            boxShadow: '0 4px 6px -1px rgba(0, 133, 219, 0.3)',
            '&:hover': { bgcolor: '#006bb8', boxShadow: '0 6px 8px -1px rgba(0, 133, 219, 0.4)' }
          }}
        >
          Add Invoice
        </Button>
      </Box>

      {/* Filter Bar */}
      <Box sx={{ 
          bgcolor: 'white', 
          p: 2.5, 
          borderRadius: '16px', 
          mb: 3, 
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)',
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          border: '1px solid #E2E8F0',
          position: 'relative'
      }}>
        <TextField
          placeholder="Search by INV No, Supplier, or Dept..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{ 
            flexGrow: 1,
            maxWidth: '400px',
            '& .MuiOutlinedInput-root': {
              borderRadius: '12px',
              bgcolor: '#F8FAFC',
              '& fieldset': { borderColor: '#E2E8F0' },
              '&:hover fieldset': { borderColor: '#CBD5E1' },
            }
          }}
          InputProps={{
            startAdornment: (
              <SearchIcon sx={{ color: '#64748B', mr: 1, fontSize: 20 }} />
            ),
          }}
        />

        {/* Custom Tailwind Dropdown for Filter by Item */}
        <div className="relative" ref={dropdownRef} style={{ width: '280px' }}>
            <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full flex items-center justify-between px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm font-semibold text-[#1A335E] hover:border-[#CBD5E1] transition-all"
            >
                <span className="truncate">
                    {selectedItemId || "Filter by Item"}
                </span>
                <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isDropdownOpen && (
                <div className="absolute top-[calc(100%+4px)] left-0 right-0 bg-white border border-[#E2E8F0] rounded-xl shadow-xl z-[100] max-h-[300px] overflow-y-auto overflow-x-hidden">
                    <div className="py-2">
                        <button
                            onClick={() => {
                                setSelectedItemId('');
                                setIsDropdownOpen(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0085db] transition-colors"
                        >
                            All Items
                        </button>
                        {poItems?.map((item, index) => (
                            <button
                                key={index}
                                onClick={() => {
                                    setSelectedItemId(item.itemDescription || item.itemName);
                                    setIsDropdownOpen(false);
                                }}
                                className={`w-full text-left px-4 py-3 text-sm font-semibold transition-colors
                                    ${selectedItemId === (item.itemDescription || item.itemName) 
                                        ? 'bg-[#E0F2FE] text-[#0085db]' 
                                        : 'text-[#1A335E] hover:bg-[#F8FAFC] hover:text-[#0085db]'
                                    }`}
                            >
                                <div className="flex flex-col">
                                  <span>{item.itemDescription || item.itemName}</span>
                                  <span className="text-[10px] text-[#64748B] font-normal uppercase tracking-tight mt-0.5">
                                    PO #{item.purchaseOrder?.poNumber || item.poNumber || 'N/A'}
                                  </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
      </Box>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }}>
          {error}
        </Alert>
      )}

      {/* Invoices Table */}
      <Paper elevation={0} sx={{ 
        borderRadius: '24px', 
        overflow: 'hidden', 
        border: '1px solid #E2E8F0',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
      }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}>
            <CircularProgress size={40} thickness={4} sx={{ color: '#0085db' }} />
          </Box>
        ) : filteredInvoices.length === 0 ? (
          <Box sx={{ p: 8, textAlign: 'center' }}>
            <Typography variant="h6" sx={{ color: '#1A335E', fontWeight: 600, mb: 1 }}>
              {searchTerm || selectedItemId ? 'No results found' : 'No invoices found'}
            </Typography>
            <Typography variant="body2" sx={{ color: '#64748B', mb: 3 }}>
              {searchTerm || selectedItemId 
                ? 'Try adjusting your search or filters to find what you are looking for.' 
                : 'Start by uploading your first invoice to the system.'}
            </Typography>
            {!searchTerm && !selectedItemId && (
              <Button
                variant="contained"
                startIcon={<UploadIcon />}
                onClick={() => navigate('/invoices/add')}
                sx={{ borderRadius: '12px', bgcolor: '#0085db' }}
              >
                Upload Invoice
              </Button>
            )}
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: '#0085db' }}>
                  {[
                    'S.No.', 'Invoice No.', 'Supplier Name', 'PO Number', 
                    'Item Name', 'Payment Amount', 'Payment Status', 'Invoice File', 'Actions'
                  ].map((head, index) => (
                    <TableCell 
                      key={head}
                      align={index === 0 ? "center" : index === 8 ? "right" : "left"}
                      sx={{ 
                        backgroundColor: '#0085db !important', 
                        color: '#FFFFFF !important', 
                        fontWeight: '800 !important', 
                        py: 2.5, 
                        fontSize: '0.75rem', 
                        textTransform: 'uppercase', 
                        letterSpacing: '0.05em', 
                        borderBottom: 'none',
                        fontFamily: "'Plus Jakarta Sans', sans-serif"
                      }}
                    >
                      {head}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredInvoices.map((invoice, index) => {
                  return (
                    <TableRow key={invoice.id} hover>
                      <TableCell align="center">
                        <Typography variant="body2" sx={{ color: '#64748B', fontWeight: 500 }}>
                          {index + 1}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: '#1A335E' }}>
                          {invoice.invoiceNumber}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ color: '#444' }}>
                          {invoice?.supplier?.name || invoice?.description?.supplierName || 'N/A'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ color: '#444' }}>
                          {invoice.purchaseOrder?.poNumber || 'N/A'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ color: '#444' }}>
                          {invoice.purchaseOrder?.items?.map(it => it.itemDescription).join(', ') || 'N/A'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#1A335E' }}>
                          {invoice.payments?.[0]?.amount ? `Rs. ${invoice.payments[0].amount}` : 'N/A'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={invoice.payments?.[0]?.paymentStatus || invoice.payments?.[0]?.payment_status || "Payment Not completed"}
                          color={getStatusColor(invoice.payments?.[0]?.paymentStatus || invoice.payments?.[0]?.payment_status || "Payment Not completed")}
                          size="small"
                          sx={{ borderRadius: '6px', fontWeight: 600, fontSize: '0.7rem' }}
                        />
                      </TableCell>
                      <TableCell>
                        <Link 
                          href={`${API_BASE}/${invoice.filePath}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          sx={{ color: '#0085db', fontWeight: 600, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
                        >
                          View File
                        </Link>
                      </TableCell>

                      <TableCell align="right">
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
                          <div className="group relative flex items-center justify-center">
                            <IconButton 
                              onClick={() => {
                                setSelectedInvoice(invoice);
                                setViewDialogOpen(true);
                              }}
                              sx={{ 
                                color: '#0085db', 
                                bgcolor: '#E0F2FE',
                                '&:hover': { bgcolor: '#BAE6FD' },
                                width: 32,
                                height: 32
                              }}
                            >
                              <ViewIcon sx={{ fontSize: 16 }} />
                            </IconButton>
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 bg-[#1A335E] text-white text-[10px] font-bold rounded shadow-lg whitespace-nowrap pointer-events-none z-[9999]">
                              VIEW
                              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-0.5 border-4 border-transparent border-t-[#1A335E]"></div>
                            </div>
                          </div>

                          <div className="group relative flex items-center justify-center">
                            <IconButton 
                              onClick={() => handleDownloadInvoice(invoice)}
                              sx={{ 
                                color: '#0085db', 
                                bgcolor: '#E0F2FE',
                                '&:hover': { bgcolor: '#BAE6FD' },
                                width: 32,
                                height: 32
                              }}
                            >
                              <DownloadIcon sx={{ fontSize: 16 }} />
                            </IconButton>
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 bg-[#1A335E] text-white text-[10px] font-bold rounded shadow-lg whitespace-nowrap pointer-events-none z-[9999]">
                              DOWNLOAD
                              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-0.5 border-4 border-transparent border-t-[#1A335E]"></div>
                            </div>
                          </div>

                          <div className="group relative flex items-center justify-center">
                            <IconButton 
                              onClick={() => handleDeleteInvoice(invoice.id)}
                              sx={{ 
                                color: '#EF4444', 
                                bgcolor: '#FEE2E2',
                                '&:hover': { bgcolor: '#FECACA' },
                                width: 32,
                                height: 32
                              }}
                            >
                              <DeleteIcon sx={{ fontSize: 16 }} />
                            </IconButton>
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 bg-[#EF4444] text-white text-[10px] font-bold rounded shadow-lg whitespace-nowrap pointer-events-none z-[9999]">
                              DELETE
                              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-0.5 border-4 border-transparent border-b-[#EF4444]"></div>
                            </div>
                          </div>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* View Invoice Details Dialog */}
      <Dialog 
        open={viewDialogOpen} 
        onClose={() => setViewDialogOpen(false)} 
        maxWidth="md" 
        fullWidth
        PaperProps={{ sx: { borderRadius: '24px', p: 1 } }}
      >
        <DialogTitle sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          pb: 1,
          borderBottom: '1px solid #E2E8F0'
        }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: '#1A335E', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
            Invoice Details
          </Typography>
          <IconButton size="small" onClick={() => setViewDialogOpen(false)} sx={{ color: '#64748B' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ mt: 3 }}>
          {selectedInvoice && (
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Box sx={{ bgcolor: '#F8FAFC', p: 2.5, borderRadius: '16px', height: '100%' }}>
                  <Typography variant="overline" sx={{ color: '#64748B', fontWeight: 700, letterSpacing: '0.1em' }}>Invoice Info</Typography>
                  <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>Number</Typography>
                      <Typography variant="body1" sx={{ color: '#1A335E', fontWeight: 700 }}>{selectedInvoice.invoiceNumber}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>Uploaded Date</Typography>
                      <Typography variant="body1" sx={{ color: '#1A335E', fontWeight: 600 }}>{formatDate(selectedInvoice.createdAt || selectedInvoice.uploadedAt)}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>File Details</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                        <Link
                          component="button"
                          variant="body2"
                          sx={{ color: '#0085db', fontWeight: 700, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
                          onClick={() => window.open(`${API_BASE}/uploads/invoices/${selectedInvoice.fileName}`, '_blank')}
                        >
                          View File
                        </Link>
                        <Typography variant="caption" sx={{ color: '#64748B' }}>
                          ({formatFileSize(selectedInvoice.fileSize || 0)})
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                </Box>
              </Grid>

              <Grid item xs={12} md={6}>
                <Box sx={{ bgcolor: '#F8FAFC', p: 2.5, borderRadius: '16px', height: '100%' }}>
                  <Typography variant="overline" sx={{ color: '#64748B', fontWeight: 700, letterSpacing: '0.1em' }}>Supplier & Context</Typography>
                  {(() => {
                    const desc = parseInvoiceDescription(selectedInvoice.description);
                    return (
                      <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box>
                          <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>Supplier</Typography>
                          <Typography variant="body1" sx={{ color: '#1A335E', fontWeight: 700 }}>{selectedInvoice?.supplier?.name || desc.supplierName || 'N/A'}</Typography>
                        </Box>
                        {desc.productDescription && (
                          <Box>
                            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>Description</Typography>
                            <Typography variant="body2" sx={{ color: '#1A335E' }}>{desc.productDescription}</Typography>
                          </Box>
                        )}
                        <Box sx={{ display: 'flex', gap: 4 }}>
                          <Box>
                            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>Department</Typography>
                            <Typography variant="body2" sx={{ color: '#1A335E', fontWeight: 600 }}>{selectedInvoice?.department?.name || desc.department || 'N/A'}</Typography>
                          </Box>
                          <Box>
                            <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>Purchased By</Typography>
                            <Typography variant="body2" sx={{ color: '#1A335E', fontWeight: 600 }}>{selectedInvoice.purchasedBy || desc.purchasedBy || 'N/A'}</Typography>
                          </Box>
                        </Box>
                      </Box>
                    );
                  })()}
                </Box>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3, borderTop: '1px solid #E2E8F0', mt: 2 }}>
          <Button 
            onClick={() => setViewDialogOpen(false)} 
            sx={{ borderRadius: '12px', color: '#64748B', textTransform: 'none', fontWeight: 600 }}
          >
            Close
          </Button>
          <Button
            onClick={() => selectedInvoice && handleDownloadInvoice(selectedInvoice)}
            variant="contained"
            startIcon={<DownloadIcon />}
            sx={{ borderRadius: '12px', bgcolor: '#0085db', px: 3, textTransform: 'none', fontWeight: 700 }}
          >
            Download Invoice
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
          Delete Invoice?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: '#64748B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Are you sure you want to delete this invoice? This action cannot be undone.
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
            {isDeleting ? 'Deleting...' : 'Delete Invoice'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ViewInvoice;
