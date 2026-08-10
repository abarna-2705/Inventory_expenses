import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Typography,
  Button,
  TextField,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  InputAdornment,
  CircularProgress,
  Alert,
  Snackbar,
  useTheme,
  Collapse,
  Grid,
  Tooltip,
  LinearProgress,
  Stack,
  Pagination,
  useMediaQuery, Menu
} from '@mui/material';
import {
  Payment as PaymentIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Refresh as RefreshIcon,
  Receipt as ReceiptIcon,
  CreditCard as CreditCardIcon,
  AccountBalance as BankIcon,
  LocalAtm as CashIcon,
  AttachMoney as MoneyIcon,
  Close as CloseIcon,
  Add as PlusIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon,
  Delete as DeleteIcon,
  PictureAsPdf as PdfIcon,
  Sort as SortIcon
} from '@mui/icons-material';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Search } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import api from '../services/api';
import { useSelector } from 'react-redux';
import CustomTailwindSelect from "../components/CustomTailwindSelect";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  XAxis,
  YAxis,
} from 'recharts';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const PaymentManagement = () => {
  const theme = useTheme();
  const [payments, setPayments] = useState([]);
  const [gateways, setGateways] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterGateway, setFilterGateway] = useState('all');
  const isUltraCompact = useMediaQuery('(max-width:400px) and (max-width:301px)');

  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierInvoices, setSupplierInvoices] = useState([]);
  const isIphoneCompact = useMediaQuery('(max-width:301px)');

  const [deletePaymentDialogOpen, setDeletePaymentDialogOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState(null);
  const [cancelPaymentDialogOpen, setCancelPaymentDialogOpen] = useState(false);
  const [paymentToCancel, setPaymentToCancel] = useState(null);

  // Dialog states
  const [openPaymentDialog, setOpenPaymentDialog] = useState(false);
  const [openConfirmDialog, setOpenConfirmDialog] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [sortAnchorEl, setSortAnchorEl] = useState(null);
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');

  const handleSortMenuOpen = (e) => setSortAnchorEl(e.currentTarget);
  const handleSortMenuClose = () => setSortAnchorEl(null);
  const handleSortSelect = (field) => { setSortBy(field); setPage(1); handleSortMenuClose(); };
  const handleOrderSelect = (order) => { setSortOrder(order); setPage(1); handleSortMenuClose(); };
  const [paymentDetailsOpen, setPaymentDetailsOpen] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [expandedPoItemId, setExpandedPoItemId] = useState(null);

  const { user } = useSelector((state) => state.auth);

  const canManagePayments = true;

  // New payment form
  const [newPayment, setNewPayment] = useState({
    invoiceID: '',
    supplierId: '',
    amount: '',
    currency: 'INR',
    paymentGateway: 'razorpay',
    description: '',
    invoiceNumber: '',
    dueDate: ''
  });

  // Manual confirmation form
  const [confirmData, setConfirmData] = useState({
    transactionId: '',
    paymentMethod: '',
    notes: '',
    paidAt: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    // const fetchInvoices = async () => {
    //   try {
    //     const res = await api.get('/procurement/invoice-numbers');
    //     setInvoices(res.data); // ✅ Axios response data
    //   } catch (error) {
    //     console.error('Failed to fetch invoices', error);
    //   }
    // };

    const fetchInvoices = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await api.get('/procurement/invoice-numbers');

        // ✅ response.data IS the array
        setInvoices(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        setError(err.message || 'Failed to fetch invoices');
        console.error('Error fetching invoices:', err);
      } finally {
        setLoading(false);
      }
    };


    fetchInvoices();
  }, []);

  useEffect(() => {
    const fetchSuppliers = async () => {
      try {
        const res = await api.get('/suppliers/supplier_id');
        const raw = res?.data?.data?.suppliers ?? res?.data?.suppliers ?? res?.data ?? [];
        setSuppliers(Array.isArray(raw) ? raw : []);
      } catch (error) {
        console.error('Failed to fetch suppliers', error);
        setSuppliers([]);
      }
    };

    fetchSuppliers();
  }, []);


  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (filterStatus !== 'all') params.status = filterStatus;
      if (filterGateway !== 'all') params.gateway = filterGateway;

      const [paymentsResponse, supplierInvoicesResponse] = await Promise.all([
        api.get('/payments', { params }),
        api.get('/procurement/supplierInvoices')
      ]);

      setPayments(paymentsResponse?.data?.data?.payments || []);
      setSupplierInvoices(supplierInvoicesResponse?.data?.data?.invoices || []);
    } catch (err) {
      setError('Failed to fetch payments');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterGateway]);

  const fetchGateways = useCallback(async () => {
    try {
      const response = await api.get('/payments/gateways');
      setGateways(response.data.data.gateways);
    } catch (err) {
      console.error('Failed to fetch gateways:', err);
    }
  }, []);

  useEffect(() => {
    fetchPayments();
    fetchGateways();
  }, [fetchPayments, fetchGateways]);

  const sortedPayments = React.useMemo(() => {
    const arr = [...(payments || [])];
    arr.sort((a, b) => {
      let valA, valB;
      switch (sortBy) {
        case 'amount':
          valA = parseFloat(a.amount) || 0;
          valB = parseFloat(b.amount) || 0;
          return sortOrder === 'asc' ? valA - valB : valB - valA;
        case 'invoiceNumber':
          valA = (a.Invoice?.invoiceNumber || '').toLowerCase();
          valB = (b.Invoice?.invoiceNumber || '').toLowerCase();
          return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        case 'supplier':
          valA = (a.supplier?.name || '').toLowerCase();
          valB = (b.supplier?.name || '').toLowerCase();
          return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        case 'status':
          valA = (a.paymentStatus || '').toLowerCase();
          valB = (b.paymentStatus || '').toLowerCase();
          return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        case 'date':
        default:
          valA = new Date(a.dueDate || a.createdAt || 0).getTime();
          valB = new Date(b.dueDate || b.createdAt || 0).getTime();
          return sortOrder === 'asc' ? valA - valB : valB - valA;
      }
    });
    return arr;
  }, [payments, sortBy, sortOrder]);

  const paginatedPayments = React.useMemo(() => {
    return sortedPayments.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  }, [sortedPayments, page, itemsPerPage]);

  useEffect(() => {
    setPage(1);
  }, [filterStatus, filterGateway, sortBy, sortOrder]);

  const paymentAnalytics = useMemo(() => {
    const monthlyCompleted = MONTH_NAMES.map((month) => ({ month, completed: 0 }));

    const completedPayments = (payments || []).filter(
      (payment) => String(payment?.paymentStatus || '').toLowerCase() === 'completed'
    );

    completedPayments.forEach((payment) => {
      const rawDate = payment?.paidAt || payment?.createdAt || payment?.dueDate;
      const date = rawDate ? new Date(rawDate) : null;
      if (!date || Number.isNaN(date.getTime())) return;
      monthlyCompleted[date.getMonth()].completed += 1;
    });

    const pendingInvoiceRows = (supplierInvoices || []).filter((invoice) => {
      const paymentStatus = String(invoice?.payments?.[0]?.paymentStatus || 'pending').toLowerCase();
      return ['pending', 'processing'].includes(paymentStatus);
    });

    const pendingByInvoiceMap = new Map();
    pendingInvoiceRows.forEach((invoice) => {
      const invoiceNumber = invoice?.invoiceNumber || invoice?.invoice_number || `INV-${invoice?.id || 'N/A'}`;
      const existing = pendingByInvoiceMap.get(invoiceNumber) || { invoiceNumber, count: 0 };
      existing.count += 1;
      pendingByInvoiceMap.set(invoiceNumber, existing);
    });

    const pendingByInvoice = Array.from(pendingByInvoiceMap.values())
      .sort((left, right) => right.count - left.count)
      .slice(0, 8);

    return {
      monthlyCompleted,
      totalCompleted: completedPayments.length,
      totalPending: pendingInvoiceRows.length,
      pendingByInvoice,
    };
  }, [payments, supplierInvoices]);

  const handleCreatePayment = async () => {
    try {
      setLoading(true);
      const response = await api.post('/payments/create-order', newPayment);

      const { payment, gatewayOrder } = response.data.data;

      // If online payment gateway, open payment window
      if (['razorpay', 'stripe', 'paypal'].includes(payment.paymentGateway)) {
        if (payment.paymentGateway === 'razorpay') {
          openRazorpayCheckout(payment, gatewayOrder);
        } else if (payment.paymentGateway === 'stripe') {
          openStripeCheckout(payment, gatewayOrder);
        } else if (payment.paymentGateway === 'paypal') {
          openPayPalCheckout(payment, gatewayOrder);
        }
      } else {
        setSuccess('Payment order created. Please complete offline payment.');
        setOpenPaymentDialog(false);
        fetchPayments();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create payment');
    } finally {
      setLoading(false);
    }
  };

  const openRazorpayCheckout = (payment, order) => {
    const options = {
      key: 'rzp_test_demo_key', // Replace with actual Razorpay key
      amount: order.amount,
      currency: order.currency,
      name: 'Ninja Media Inventory',
      description: payment.description || 'Payment for Invoice Number',
      order_id: order.id,
      handler: async function (response) {
        await verifyPayment(payment.id, {
          gatewayPaymentId: response.razorpay_payment_id,
          gatewayOrderId: response.razorpay_order_id,
          gatewaySignature: response.razorpay_signature,
          paymentMethod: 'razorpay'
        });
      },
      prefill: {
        name: 'Finance Team',
        email: 'finance@ninjamedia.com'
      },
      theme: {
        color: theme.palette.primary.main
      }
    };

    const razorpay = new window.Razorpay(options);
    razorpay.open();
  };

  const openStripeCheckout = (payment, paymentIntent) => {
    setSuccess('Stripe checkout will open here. Integration in progress.');
    // Implement Stripe Elements integration
  };

  const openPayPalCheckout = (payment, order) => {
    setSuccess('PayPal checkout will open here. Integration in progress.');
    // Implement PayPal checkout
  };

  const verifyPayment = async (paymentId, verificationData) => {
    try {
      await api.post('/payments/verify', {
        paymentId,
        ...verificationData
      });
      setSuccess('Payment completed successfully!');
      setOpenPaymentDialog(false);
      fetchPayments();
    } catch (err) {
      setError('Payment verification failed');
    }
  };

  const handleConfirmPayment = async () => {
    try {
      setLoading(true);
      await api.post(`/payments/${selectedPayment.id}/confirm`, confirmData);
      setSuccess('Payment confirmed successfully');
      setOpenConfirmDialog(false);
      setSelectedPayment(null);
      fetchPayments();
    } catch (err) {
      setError('Failed to confirm payment');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePayment = (paymentId) => {
    const payment = payments.find(p => p.id === paymentId);
    setPaymentToDelete(payment || { id: paymentId });
    setDeletePaymentDialogOpen(true);
  };

  const handleConfirmDeletePayment = async () => {
    if (!paymentToDelete) return;
    try {
      setLoading(true);
      await api.delete(`/payments/${paymentToDelete.id}`);
      setSuccess('Payment deleted successfully');
      fetchPayments();
    } catch (err) {
      setError('Failed to delete payment');
    } finally {
      setLoading(false);
      setDeletePaymentDialogOpen(false);
      setPaymentToDelete(null);
    }
  };

  const toNumber = (value) => {
    if (value === null || value === undefined || value === '') return NaN;
    const parsed = Number(String(value).replace(/,/g, '').trim());
    return Number.isFinite(parsed) ? parsed : NaN;
  };

  const parseDynamicFields = (dynamicFields) => {
    if (!dynamicFields) return {};
    if (typeof dynamicFields === 'object') return dynamicFields;
    try {
      return JSON.parse(dynamicFields);
    } catch {
      return {};
    }
  };

  const getItemUnitPrice = (item) => {
    const dynamic = parseDynamicFields(item?.dynamicFields);
    const candidates = [
      item?.unitPrice,
      item?.amount,
      dynamic.Amount
    ];

    for (const candidate of candidates) {
      const numeric = toNumber(candidate);
      if (!Number.isNaN(numeric)) return numeric;
    }
    return 0;
  };

  const getItemTotal = (item) => {
    const dynamic = parseDynamicFields(item?.dynamicFields);
    const amount = toNumber(dynamic.Amount);
    const gstAmount = toNumber(dynamic.GST_Amount);

    const candidates = [
      item?.totalAmount,
      item?.totalPrice,
      dynamic['Total Amount '],
      dynamic['Total Amount'],
      item?.amount,
      !Number.isNaN(amount) && !Number.isNaN(gstAmount) ? amount + gstAmount : NaN
    ];

    for (const candidate of candidates) {
      const numeric = toNumber(candidate);
      if (!Number.isNaN(numeric)) return numeric;
    }
    return 0;
  };

  const getPoGrandTotal = (purchaseOrder) => {
    const poTotal = toNumber(purchaseOrder?.totalAmount);
    if (!Number.isNaN(poTotal) && poTotal > 0) return poTotal;

    const items = purchaseOrder?.items || [];
    return items.reduce((sum, item) => sum + getItemTotal(item), 0);
  };

  const getItemTax = (item) => {
    const dynamic = parseDynamicFields(item?.dynamicFields);
    const gstRate = toNumber(item?.gstRate);
    const cgst = toNumber(dynamic.CGST);
    const sgst = toNumber(dynamic.SGST);
    const igst = toNumber(dynamic.IGST);

    return {
      gstRate: Number.isNaN(gstRate) ? 0 : gstRate,
      cgst: Number.isNaN(cgst) ? 0 : cgst,
      sgst: Number.isNaN(sgst) ? 0 : sgst,
      igst: Number.isNaN(igst) ? 0 : igst,
    };
  };

  const getPoTaxMode = (items) => {
    const hasIGST = (items || []).some((item) => getItemTax(item).igst > 0);
    if (hasIGST) return 'igst';
    const hasSplitTax = (items || []).some((item) => {
      const tax = getItemTax(item);
      return tax.cgst > 0 || tax.sgst > 0;
    });
    return hasSplitTax ? 'cgst_sgst' : 'none';
  };

  const handleDownloadPDF = (pd) => {
    if (!pd) return;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFillColor(0, 133, 219);
    doc.rect(0, 0, pageWidth, 38, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text('PAYMENT RECEIPT', 15, 18);
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(`Payment #${pd.id}`, 15, 28);
    const statusLabel = (pd.paymentStatus || '').toUpperCase();
    doc.setFontSize(9);
    doc.text(statusLabel, pageWidth - 15, 23, { align: 'right' });
    doc.setTextColor(0, 0, 0);

    // Amount banner
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text(`Total Amount: ${pd.currency} ${parseFloat(pd.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 15, 50);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    doc.text(`Gateway: ${(pd.paymentGateway || '').replace(/_/g, ' ').toUpperCase()}`, 15, 58);

    let y = 68;

    // Invoice & PO info
    if (pd.Invoice) {
      doc.setFont(undefined, 'bold');
      doc.setFontSize(11);
      doc.setTextColor(0, 133, 219);
      doc.text('INVOICE & PURCHASE ORDER', 15, y);
      doc.setTextColor(0, 0, 0);
      doc.setFont(undefined, 'normal');
      doc.setFontSize(10);
      y += 7;
      doc.text(`Invoice Number: ${pd.Invoice.invoiceNumber || '—'}`, 15, y); y += 6;
      if (pd.Invoice.purchaseOrder) {
        doc.text(`PO Number: ${pd.Invoice.purchaseOrder.poNumber || '—'}`, 15, y); y += 6;
      }
      if (pd.Invoice.invoiceDate) {
        doc.text(`Invoice Date: ${new Date(pd.Invoice.invoiceDate).toLocaleDateString('en-IN')}`, 15, y); y += 6;
      }
      y += 4;
    }

    // PO Items table
    if (pd.Invoice?.purchaseOrder?.items?.length > 0) {
      const poItems = pd.Invoice.purchaseOrder.items;
      const taxMode = getPoTaxMode(poItems);
      const poHead = ['#', 'Item Description', 'Qty', 'Unit Price', 'GST%'];
      if (taxMode === 'cgst_sgst') {
        poHead.push('CGST', 'SGST');
      } else if (taxMode === 'igst') {
        poHead.push('IGST');
      }
      poHead.push('Total');

      doc.setFont(undefined, 'bold');
      doc.setFontSize(11);
      doc.setTextColor(0, 133, 219);
      doc.text('PURCHASE ORDER ITEMS', 15, y);
      doc.setTextColor(0, 0, 0);
      y += 4;
      autoTable(doc, {
        startY: y,
        head: [poHead],
        body: poItems.map((item, i) => {
          const tax = getItemTax(item);
          const row = [
            i + 1,
            item.itemDescription || '—',
            item.quantity,
            `₹${getItemUnitPrice(item).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
            tax.gstRate ? `${tax.gstRate}%` : '—',
          ];

          if (taxMode === 'cgst_sgst') {
            row.push(
              `₹${tax.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
              `₹${tax.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
            );
          } else if (taxMode === 'igst') {
            row.push(`₹${tax.igst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`);
          }

          row.push(`₹${getItemTotal(item).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`);
          return row;
        }),
        foot: [[...new Array(poHead.length - 2).fill(''), 'Total PO Value', `₹${getPoGrandTotal(pd.Invoice.purchaseOrder).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`]],
        headStyles: { fillColor: [0, 133, 219], fontStyle: 'bold', fontSize: 9 },
        footStyles: { fillColor: [240, 249, 255], textColor: [0, 133, 219], fontStyle: 'bold' },
        styles: { fontSize: 9 },
        theme: 'grid'
      });
      y = doc.lastAutoTable.finalY + 8;
    }

    // Supplier details
    if (pd.supplier) {
      doc.setFont(undefined, 'bold');
      doc.setFontSize(11);
      doc.setTextColor(0, 133, 219);
      doc.text('SUPPLIER DETAILS', 15, y);
      doc.setTextColor(0, 0, 0);
      doc.setFont(undefined, 'normal');
      doc.setFontSize(10);
      y += 7;
      doc.text(`Supplier Name: ${pd.supplier.name || '—'}`, 15, y); y += 6;
      if (pd.supplier.address) { doc.text(`Address: ${pd.supplier.address}`, 15, y); y += 6; }
      y += 4;
    }

    // Payment info
    doc.setFont(undefined, 'bold');
    doc.setFontSize(11);
    doc.setTextColor(0, 133, 219);
    doc.text('PAYMENT INFORMATION', 15, y);
    doc.setTextColor(0, 0, 0);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    y += 7;
    doc.text(`Currency: ${pd.currency || '—'}`, 15, y); y += 6;
    if (pd.dueDate) { doc.text(`Due Date: ${new Date(pd.dueDate).toLocaleDateString('en-IN')}`, 15, y); y += 6; }
    if (pd.gatewayPaymentId || pd.transactionId) { doc.text(`Transaction ID: ${pd.gatewayPaymentId || pd.transactionId}`, 15, y); y += 6; }
    if (pd.paidAt) { doc.text(`Paid At: ${new Date(pd.paidAt).toLocaleDateString('en-IN')}`, 15, y); y += 6; }
    if (pd.paidByUser) { doc.text(`Paid By: ${(pd.paidByUser.firstName || '') + ' ' + (pd.paidByUser.lastName || '')}`.trim(), 15, y); y += 6; }
    if (pd.description) { y += 4; doc.setFont(undefined, 'bold'); doc.text('Notes:', 15, y); y += 6; doc.setFont(undefined, 'normal'); doc.text(pd.description, 15, y); }

    doc.save(`Payment_${pd.id}_${pd.Invoice?.invoiceNumber || 'receipt'}.pdf`);
  };

  const handleViewDetails = async (payment) => {
    setPaymentDetailsOpen(true);
    setPaymentDetails(null);
    setExpandedPoItemId(null);
    setDetailsLoading(true);
    try {
      const res = await api.get(`/payments/${payment.id}`);
      setPaymentDetails(res.data.data.payment);
    } catch {
      setPaymentDetails(payment); // fallback to list data
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleCancelPayment = (paymentId) => {
    const payment = payments.find(p => p.id === paymentId);
    setPaymentToCancel(payment || { id: paymentId });
    setCancelPaymentDialogOpen(true);
  };

  const handleConfirmCancelPayment = async () => {
    if (!paymentToCancel) return;
    try {
      setLoading(true);
      await api.post(`/payments/${paymentToCancel.id}/cancel`, {
        reason: 'Cancelled by finance team'
      });
      setSuccess('Payment cancelled successfully');
      fetchPayments();
    } catch (err) {
      setError('Failed to cancel payment');
    } finally {
      setLoading(false);
      setCancelPaymentDialogOpen(false);
      setPaymentToCancel(null);
    }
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


  const getGatewayIcon = (gateway) => {
    const icons = {
      razorpay: <CreditCardIcon />,
      stripe: <CreditCardIcon />,
      paypal: <CreditCardIcon />,
      bank_transfer: <BankIcon />,
      cheque: <ReceiptIcon />,
      cash: <CashIcon />
    };
    return icons[gateway] || <PaymentIcon />;
  };

  if (user && user.role !== 'CEO' && user.role !== 'FinanceManager') {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <Box sx={{ p: 3 }}>
      {loading && <LinearProgress sx={{ mb: 2 }} />}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' }, mb: 3, gap: { xs: 1.5, md: 0 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, backgroundColor: 'transparent' }}>
          <Box
            component="img"
            src="/assets/Payment.svg"
            sx={{
              width: isUltraCompact ? '100px' : '150px',
              height: isUltraCompact ? '100px' : '150px',
              backgroundColor: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          />
          <Box>
            <Typography variant="h4" sx={{
              fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.2, textTransform: 'uppercase',
              fontSize: isUltraCompact ? '25px' : '30px',
            }}>
              PAYMENT MANAGEMENT
            </Typography>
            <Typography variant="body1" sx={{ color: '#5A6A85', fontWeight: 400, mt: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Manage and track all organizational payments and transactions
            </Typography>
          </Box>
        </Box>
        {canManagePayments && (
          <Button
            variant="contained"
            startIcon={<PlusIcon />}
            onClick={() => setOpenPaymentDialog(true)}
            sx={{
              alignSelf: { xs: 'flex-start', md: 'center' },
              borderRadius: '12px',
              px: 3.5,
              py: 1.5,
              width: { xs: "100%", sm: 'auto' },
              mt: { xs: 1, md: 0 },
              backgroundColor: '#0085db',
              boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
              '&:hover': { backgroundColor: '#006bbd', transform: 'translateY(-2px)' },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '15px',
              fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}
          >
            Create Payment
          </Button>
        )}
      </Box>

      <Box
        className="mesh-surface"
        sx={{
          backgroundColor: 'transparent',
          borderRadius: '16px',
          p: 4,
          border: '1px solid rgba(255, 255, 255, 0.4)',
          mb: 4
        }}
      >
        <Grid container spacing={4} alignItems="flex-end">
          <Grid item xs={12} md={3}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '0.5px' }}>STATUS</Typography>
              <CustomTailwindSelect
                value={filterStatus}
                label="All Statuses"
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'processing', label: 'Processing' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'failed', label: 'Failed' },
                  { value: 'refunded', label: 'Refunded' },
                  { value: 'cancelled', label: 'Cancelled' }
                ]}
                onChange={(e) => setFilterStatus(e.target.value)}
              />
            </Box>
          </Grid>
          <Grid item xs={12} md={3}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '0.5px' }}>PAYMENT GATEWAY</Typography>
              <CustomTailwindSelect
                value={filterGateway}
                label="All Gateways"
                options={[
                  { value: 'all', label: 'All Gateways' },
                  ...gateways.map(gw => ({ value: gw.id, label: gw.name }))
                ]}
                onChange={(e) => setFilterGateway(e.target.value)}
              />
            </Box>
          </Grid>
          <Grid item xs={12} md={3}>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={fetchPayments}
              sx={{
                height: '56px',
                borderRadius: '12px',
                px: 3,
                color: '#0085db',
                borderColor: '#0085db',
                '&:hover': {
                  backgroundColor: '#ECF2FF',
                  borderColor: '#006bbd'
                },
                textTransform: 'none',
                fontWeight: 700,
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                fontSize: '15px'
              }}
              fullWidth
            >
              Refresh Transactions
            </Button>
          </Grid>
          <Grid item xs={12} md={3}>
            <Button
              variant="outlined"
              startIcon={<SortIcon />}
              onClick={handleSortMenuOpen}
              sx={{
                height: '56px',
                borderRadius: '12px',
                px: 3,
                color: '#5A6A85',
                borderColor: '#E2E8F0',
                bgcolor: 'white',
                '&:hover': {
                  backgroundColor: '#F8FAFC',
                  borderColor: '#CBD5E1'
                },
                textTransform: 'none',
                fontWeight: 700,
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                fontSize: '15px'
              }}
              fullWidth
            >
              Sort
            </Button>
            <Menu anchorEl={sortAnchorEl} open={Boolean(sortAnchorEl)} onClose={handleSortMenuClose}>
              <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
                Sort By
              </Typography>
              {[
                { key: 'date', label: 'Due Date' },
                { key: 'amount', label: 'Amount' },
                { key: 'invoiceNumber', label: 'Invoice Number' },
                { key: 'supplier', label: 'Supplier' },
                { key: 'status', label: 'Status' },
              ].map((opt) => (
                <MenuItem key={opt.key} onClick={() => handleSortSelect(opt.key)}>
                  {sortBy === opt.key ? '✓ ' : ''}{opt.label}
                </MenuItem>
              ))}
              <Box sx={{ borderTop: '1px solid #F1F5F9', my: 0.5 }} />
              {[
                { key: 'asc', label: 'Ascending' },
                { key: 'desc', label: 'Descending' },
              ].map((opt) => (
                <MenuItem key={opt.key} onClick={() => handleOrderSelect(opt.key)}>
                  {sortOrder === opt.key ? '✓ ' : ''}{opt.label}
                </MenuItem>
              ))}
            </Menu>
          </Grid>
        </Grid>
      </Box>

      {/* Payments Table */}
      <TableContainer component={Paper}>
        <Table size="small" sx={{ minWidth: { xs: 300, md: 800 } }}>
          <TableHead sx={{
            backgroundColor: '#0085db',
            '& .MuiTableCell-head': {
              backgroundColor: '#0085db',
              color: 'white !important',
              fontWeight: 700,
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: { xs: '11px', md: '13px' },
              textTransform: 'uppercase',
            }
          }}>
            <TableRow>
              <TableCell sx={{ width: { xs: 50, md: 'auto' } }}>S.no </TableCell>
              <TableCell>Inv No.</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Supplier</TableCell>
              <TableCell sx={{
                display: isIphoneCompact ? 'none' : 'table-cell'
              }}>
                Amount
              </TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Gateway</TableCell>
              <TableCell>Status</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Date</TableCell>
              <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Actions</TableCell>
              <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: 40 }}></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedPayments.map((payment, index) => {
              const isExpanded = expandedId === payment.id;
              return (
                <React.Fragment key={payment.id}>
                  <TableRow>
                    <TableCell sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '12px', md: '0.875rem' } }}>
                      {(page - 1) * itemsPerPage + index + 1}
                    </TableCell>
                    <TableCell sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '12px', md: '0.875rem' } }}>{payment.Invoice?.invoiceNumber || '-'}</TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{payment.supplier?.name || '-'}</TableCell>
                    <TableCell sx={{
                      display: isIphoneCompact ? 'none' : 'table-cell',
                      fontFamily: "'Plus Jakarta Sans', sans-serif"
                    }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '12px', md: '14px' } }}>
                        {payment.currency} {parseFloat(payment.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        {getGatewayIcon(payment.paymentGateway)}
                        <Typography variant="caption" sx={{ fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'uppercase' }}>
                          {payment.paymentGateway}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      <Chip
                        label={payment.paymentStatus}
                        color={getStatusColor(payment.paymentStatus)}
                        size="small"
                        sx={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '10px', borderRadius: '6px' }}
                      />
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      {new Date(payment.dueDate).toLocaleDateString()}
                    </TableCell>
                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Tooltip title="View Details">
                          <IconButton
                            size="small"
                            sx={{ color: '#0085db', backgroundColor: 'rgba(0, 133, 219, 0.08)', '&:hover': { backgroundColor: 'rgba(0, 133, 219, 0.15)' } }}
                            onClick={() => handleViewDetails(payment)}
                          >
                            <ReceiptIcon size={18} />
                          </IconButton>
                        </Tooltip>
                        {user?.role === 'CEO' && (
                          <Tooltip title="Delete Payment">
                            <IconButton
                              size="small"
                              sx={{ color: '#DC2626', backgroundColor: 'rgba(220, 38, 38, 0.08)', '&:hover': { backgroundColor: 'rgba(220, 38, 38, 0.15)' } }}
                              onClick={() => handleDeletePayment(payment.id)}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {canManagePayments && payment.paymentStatus === 'pending' &&
                          ['bank_transfer', 'cheque', 'cash'].includes(payment.paymentGateway) && (
                            <Tooltip title="Confirm Payment">
                              <IconButton
                                size="small"
                                color="success"
                                sx={{ backgroundColor: 'rgba(19, 222, 185, 0.08)', '&:hover': { backgroundColor: 'rgba(19, 222, 185, 0.15)' } }}
                                onClick={() => {
                                  setSelectedPayment(payment);
                                  setOpenConfirmDialog(true);
                                }}
                              >
                                <CheckCircleIcon size={18} />
                              </IconButton>
                            </Tooltip>
                          )}
                        {canManagePayments && ['pending', 'processing'].includes(payment.paymentStatus) && (
                          <Tooltip title="Cancel Payment">
                            <IconButton
                              size="small"
                              color="error"
                              sx={{ backgroundColor: 'rgba(250, 137, 107, 0.08)', '&:hover': { backgroundColor: 'rgba(250, 137, 107, 0.15)' } }}
                              onClick={() => handleCancelPayment(payment.id)}
                            >
                              <CancelIcon size={18} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                      <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : payment.id)}>
                        {isExpanded ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
                      </IconButton>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={8}>
                      <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                        <Box sx={{ p: 2, bgcolor: '#f8fafc', display: { xs: 'block', md: 'none' }, borderBottom: '1px solid #e2e8f0' }}>
                          <Grid container spacing={2}>
                            {isIphoneCompact && (
                              <Grid item xs={6}>
                                <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85' }}>AMOUNT</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 700, color: '#10b981' }}>
                                  {payment.currency} {parseFloat(payment.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </Typography>
                              </Grid>
                            )}
                            <Grid item xs={6}>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85' }}>SUPPLIER</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{payment.supplier?.name || '-'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85' }}>GATEWAY</Typography>
                              <Stack direction="row" spacing={1} alignItems="center">
                                {getGatewayIcon(payment.paymentGateway)}
                                <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>{payment.paymentGateway}</Typography>
                              </Stack>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85' }}>DUE DATE</Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{new Date(payment.dueDate).toLocaleDateString()}</Typography>
                            </Grid>
                            <Grid item xs={12}>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: '#5A6A85', mb: 1, display: 'block' }}>ACTIONS</Typography>
                              <Stack direction="row" spacing={1}>
                                <Button size="small" variant="outlined" onClick={() => handleViewDetails(payment)} startIcon={<ReceiptIcon fontSize="small" />}>Details</Button>
                                {user?.role === 'CEO' && (
                                  <Button size="small" variant="outlined" sx={{ color: '#DC2626', borderColor: '#DC2626', '&:hover': { bgcolor: 'rgba(220,38,38,0.06)' } }} onClick={() => handleDeletePayment(payment.id)} startIcon={<DeleteIcon fontSize="small" />}>Delete</Button>
                                )}
                                {canManagePayments && payment.paymentStatus === 'pending' &&
                                  ['bank_transfer', 'cheque', 'cash'].includes(payment.paymentGateway) && (
                                    <Button size="small" variant="contained" color="success" onClick={() => {
                                      setSelectedPayment(payment);
                                      setOpenConfirmDialog(true);
                                    }} startIcon={<CheckCircleIcon fontSize="small" />}>Confirm</Button>
                                  )}
                                {canManagePayments && ['pending', 'processing'].includes(payment.paymentStatus) && (
                                  <Button size="small" variant="outlined" color="error" onClick={() => handleCancelPayment(payment.id)} startIcon={<CancelIcon fontSize="small" />}>Cancel</Button>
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
            {payments.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography color="text.secondary">No payments found</Typography>
                </TableCell>
              </TableRow>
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
          count={Math.ceil(sortedPayments.length / itemsPerPage)}
          page={page}
          onChange={(e, v) => setPage(v)}
          color="primary"
          shape="rounded"
          sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
        />
      </Box>

      <Grid container spacing={3} sx={{ mt: 1, mb: 4 }}>
        <Grid item xs={12} md={6}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: '18px',
              border: '1px solid #EAEFF4',
              boxShadow: '0 10px 30px rgba(15,23,42,0.05)',
              height: '100%'
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
              <Box>
                <Typography sx={{ fontSize: '0.78rem', fontWeight: 800, color: '#5A6A85', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Month Wise Completed Payments
                </Typography>
                <Typography sx={{ fontSize: '1.7rem', fontWeight: 800, color: '#2A3547', mt: 0.5 }}>
                  {paymentAnalytics.totalCompleted}
                </Typography>
              </Box>
              <Chip label="Completed" color="success" sx={{ fontWeight: 700 }} />
            </Box>

            <Box sx={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paymentAnalytics.monthlyCompleted} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <ReTooltip
                    formatter={(value) => [value, 'Completed Payments']}
                    contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0' }}
                  />
                  <Bar dataKey="completed" fill="#13DEB9" radius={[8, 8, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: '18px',
              border: '1px solid #EAEFF4',
              boxShadow: '0 10px 30px rgba(15,23,42,0.05)',
              height: '100%'
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
              <Box>
                <Typography sx={{ fontSize: '0.78rem', fontWeight: 800, color: '#5A6A85', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Pending Payments by Invoice
                </Typography>
                <Typography sx={{ fontSize: '1.7rem', fontWeight: 800, color: '#2A3547', mt: 0.5 }}>
                  {paymentAnalytics.totalPending}
                </Typography>
              </Box>
              <Chip label="Pending" color="warning" sx={{ fontWeight: 700 }} />
            </Box>

            {paymentAnalytics.pendingByInvoice.length === 0 ? (
              <Box sx={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Typography sx={{ color: '#94A3B8', fontWeight: 600 }}>No pending payments.</Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'grid', gap: 1.2 }}>
                {paymentAnalytics.pendingByInvoice.map((row) => (
                  <Box
                    key={row.invoiceNumber}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      p: 1.3,
                      borderRadius: '10px',
                      bgcolor: '#F8FAFC',
                      border: '1px solid #E2E8F0'
                    }}
                  >
                    <Typography sx={{ fontWeight: 700, color: '#334155', fontSize: '0.88rem' }}>
                      {row.invoiceNumber}
                    </Typography>
                    <Chip
                      label={`${row.count} pending`}
                      size="small"
                      sx={{ bgcolor: 'rgba(255, 174, 31, 0.15)', color: '#B45309', fontWeight: 800 }}
                    />
                  </Box>
                ))}
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Create Payment Dialog */}
      <Dialog
        open={openPaymentDialog}
        onClose={() => !loading && setOpenPaymentDialog(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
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
          Create New Payment
          <IconButton onClick={() => setOpenPaymentDialog(false)} disabled={loading} size="small" sx={{ color: '#5A6A85' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>INVOICE NUMBER</Typography>
                <CustomTailwindSelect
                  value={newPayment.invoiceID}
                  label="Select Invoice"
                  options={invoices.map(invoice => ({ value: invoice.id, label: invoice.invoice_number }))}
                  onChange={(e) => setNewPayment({ ...newPayment, invoiceID: e.target.value })}
                />
              </Box>
            </Grid>
            <Grid item xs={12} md={6}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>SUPPLIER NAME</Typography>
                <CustomTailwindSelect
                  value={newPayment.supplierId}
                  label="Select Supplier"
                  options={(Array.isArray(suppliers) ? suppliers : []).map(supplier => ({ value: supplier.id, label: supplier.name }))}
                  onChange={(e) => setNewPayment({ ...newPayment, supplierId: e.target.value })}
                />
              </Box>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Amount"
                type="number"
                value={newPayment.amount}
                onChange={(e) => setNewPayment({ ...newPayment, amount: e.target.value })}
                required
                InputProps={{
                  startAdornment: <MoneyIcon sx={{ mr: 1, color: '#5A6A85' }} />,
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>CURRENCY</Typography>
                <CustomTailwindSelect
                  value={newPayment.currency}
                  label="Select Currency"
                  options={[
                    { value: 'INR', label: 'INR' },
                    { value: 'USD', label: 'USD' },
                    { value: 'EUR', label: 'EUR' }
                  ]}
                  onChange={(e) => setNewPayment({ ...newPayment, currency: e.target.value })}
                />
              </Box>
            </Grid>
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>PAYMENT GATEWAY</Typography>
                <CustomTailwindSelect
                  value={newPayment.paymentGateway}
                  label="Select Gateway"
                  options={gateways.map(gw => ({ value: gw.id, label: gw.name }))}
                  onChange={(e) => setNewPayment({ ...newPayment, paymentGateway: e.target.value })}
                />
              </Box>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                multiline
                rows={2}
                value={newPayment.description}
                onChange={(e) =>
                  setNewPayment({ ...newPayment, description: e.target.value })
                }
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Due Date"
                type="date"
                value={newPayment.dueDate}
                onChange={(e) => setNewPayment({ ...newPayment, dueDate: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3, gap: 1 }}>
          <Button
            onClick={() => setOpenPaymentDialog(false)}
            disabled={loading}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              color: '#5A6A85',
              px: 3,
              fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleCreatePayment}
            variant="contained"
            disabled={loading}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              bgcolor: '#0085db',
              px: 4,
              boxShadow: 'none',
              '&:hover': { bgcolor: '#006bbd', boxShadow: 'none' },
              fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}
          >
            {loading ? 'Creating...' : 'Create Payment'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Payment Dialog */}
      <Dialog
        open={openConfirmDialog}
        onClose={() => !loading && setOpenConfirmDialog(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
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
          Confirm Offline Payment
          <IconButton onClick={() => setOpenConfirmDialog(false)} disabled={loading} size="small" sx={{ color: '#5A6A85' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Transaction ID / Reference Number"
                value={confirmData.transactionId}
                onChange={(e) =>
                  setConfirmData({ ...confirmData, transactionId: e.target.value })
                }
                required
              />
            </Grid>
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>PAYMENT METHOD</Typography>
                <CustomTailwindSelect
                  value={confirmData.paymentMethod}
                  label="Select Method"
                  options={[
                    { value: 'bank_transfer', label: 'Bank Transfer' },
                    { value: 'cheque', label: 'Cheque' },
                    { value: 'cash', label: 'Cash' }
                  ]}
                  onChange={(e) => setConfirmData({ ...confirmData, paymentMethod: e.target.value })}
                />
              </Box>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Payment Date"
                type="date"
                value={confirmData.paidAt}
                onChange={(e) => setConfirmData({ ...confirmData, paidAt: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Notes"
                multiline
                rows={3}
                value={confirmData.notes}
                onChange={(e) => setConfirmData({ ...confirmData, notes: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3, gap: 1 }}>
          <Button
            onClick={() => setOpenConfirmDialog(false)}
            disabled={loading}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              color: '#5A6A85',
              px: 3,
              fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirmPayment}
            variant="contained"
            disabled={loading}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              bgcolor: '#13DEB9',
              px: 4,
              boxShadow: 'none',
              '&:hover': { bgcolor: '#10b981', boxShadow: 'none' },
              fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}
          >
            {loading ? 'Confirming...' : 'Confirm Payment'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Payment Details Dialog */}
      <Dialog
        open={paymentDetailsOpen}
        onClose={() => setPaymentDetailsOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: '20px', overflow: 'hidden' } }}
      >
        {/* Header */}
        <Box sx={{ background: 'linear-gradient(135deg, #0085db 0%, #006bbd 100%)', px: 4, py: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Box>
              <Typography sx={{ color: 'rgba(255,255,255,0.75)', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Payment Details
              </Typography>
              <Typography sx={{ color: 'white', fontSize: '22px', fontWeight: 800, fontFamily: "'Plus Jakarta Sans', sans-serif", mt: 0.5 }}>
                {paymentDetails ? `#${paymentDetails.id}` : '...'}
              </Typography>
              {paymentDetails && (
                <Chip
                  label={paymentDetails.paymentStatus?.toUpperCase()}
                  size="small"
                  sx={{
                    mt: 1,
                    bgcolor: {
                      completed: '#13DEB9',
                      pending: '#FFAE1F',
                      processing: '#5D87FF',
                      failed: '#FA896B',
                      cancelled: 'rgba(255,255,255,0.2)',
                      refunded: '#E2E8F0'
                    }[paymentDetails.paymentStatus] || 'rgba(255,255,255,0.2)',
                    color: ['cancelled', 'refunded'].includes(paymentDetails.paymentStatus) ? '#475569' : '#fff',
                    fontWeight: 800,
                    fontSize: '10px',
                    borderRadius: '6px'
                  }}
                />
              )}
            </Box>
            <IconButton onClick={() => setPaymentDetailsOpen(false)} sx={{ color: 'rgba(255,255,255,0.8)', bgcolor: 'rgba(255,255,255,0.1)', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' } }}>
              <CloseIcon />
            </IconButton>
          </Box>
        </Box>

        <DialogContent sx={{ p: 0 }}>
          {detailsLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8 }}>
              <CircularProgress sx={{ color: '#0085db' }} />
            </Box>
          ) : paymentDetails ? (
            <Box>
              {/* Amount Banner */}
              <Box sx={{ bgcolor: '#F0F9FF', px: 4, py: 2.5, borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
                <Box>
                  <Typography sx={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.5px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Total Amount</Typography>
                  <Typography sx={{ fontSize: '28px', fontWeight: 800, color: '#0085db', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.2 }}>
                    {paymentDetails.currency} {parseFloat(paymentDetails.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ bgcolor: 'white', px: 2, py: 1, borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                  {getGatewayIcon(paymentDetails.paymentGateway)}
                  <Typography sx={{ fontWeight: 700, fontSize: '13px', textTransform: 'uppercase', color: '#475569', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {paymentDetails.paymentGateway?.replace(/_/g, ' ')}
                  </Typography>
                </Stack>
              </Box>

              <Box sx={{ px: 4, py: 3 }}>
                {/* Invoice & PO Section */}
                {paymentDetails.Invoice && (
                  <Box sx={{ mb: 3 }}>
                    <Typography sx={{ fontSize: '12px', fontWeight: 800, color: '#0085db', textTransform: 'uppercase', letterSpacing: '1px', mb: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'flex', alignItems: 'center', gap: 1 }}>
                      <ReceiptIcon sx={{ fontSize: 16 }} /> Invoice & Purchase Order
                    </Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
                      <Box sx={{ bgcolor: '#F8FAFC', borderRadius: '12px', p: 2, border: '1px solid #E2E8F0' }}>
                        <Typography sx={{ fontSize: '10px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.5px', mb: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Invoice Number</Typography>
                        <Typography sx={{ fontWeight: 700, color: '#1E293B', fontSize: '14px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                          {paymentDetails.Invoice.invoiceNumber || '—'}
                        </Typography>
                      </Box>
                      {paymentDetails.Invoice.purchaseOrder && (
                        <Box sx={{ bgcolor: '#F0F9FF', borderRadius: '12px', p: 2, border: '1px solid #BAE6FD' }}>
                          <Typography sx={{ fontSize: '10px', fontWeight: 700, color: '#0369A1', textTransform: 'uppercase', letterSpacing: '0.5px', mb: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>PO Number</Typography>
                          <Typography sx={{ fontWeight: 800, color: '#0085db', fontSize: '14px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            {paymentDetails.Invoice.purchaseOrder.poNumber || '—'}
                          </Typography>
                        </Box>
                      )}
                      {paymentDetails.Invoice.invoiceDate && (
                        <Box sx={{ bgcolor: '#F8FAFC', borderRadius: '12px', p: 2, border: '1px solid #E2E8F0' }}>
                          <Typography sx={{ fontSize: '10px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.5px', mb: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Invoice Date</Typography>
                          <Typography sx={{ fontWeight: 700, color: '#1E293B', fontSize: '14px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            {new Date(paymentDetails.Invoice.invoiceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  </Box>
                )}



                {/* Supplier Section */}
                {paymentDetails.supplier && (
                  <Box sx={{ mb: 3 }}>
                    <Typography sx={{ fontSize: '12px', fontWeight: 800, color: '#0085db', textTransform: 'uppercase', letterSpacing: '1px', mb: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'flex', alignItems: 'center', gap: 1 }}>
                      <BankIcon sx={{ fontSize: 16 }} /> Supplier Details
                    </Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                      {[
                        { label: 'Supplier Name', value: paymentDetails.supplier.name },
                        paymentDetails.supplier.address && { label: 'Address', value: paymentDetails.supplier.address }
                      ].filter(Boolean).map(({ label, value }) => (
                        <Box key={label} sx={{ bgcolor: '#F8FAFC', borderRadius: '10px', p: 2, border: '1px solid #E2E8F0' }}>
                          <Typography sx={{ fontSize: '10px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.5px', mb: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{label}</Typography>
                          <Typography sx={{ fontWeight: 600, color: '#1E293B', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{value || '—'}</Typography>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                )}
                {/* PO Items */}
                {paymentDetails.Invoice?.purchaseOrder?.items?.length > 0 && (
                  <Box sx={{ mb: 3 }}>
                    {(() => {
                      const poItems = paymentDetails.Invoice.purchaseOrder.items;
                      const taxMode = getPoTaxMode(poItems);
                      const desktopLabelColSpan = taxMode === 'cgst_sgst' ? 6 : taxMode === 'igst' ? 5 : 4;

                      return (
                        <>
                          <Typography sx={{ fontSize: '12px', fontWeight: 800, color: '#0085db', textTransform: 'uppercase', letterSpacing: '1px', mb: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'flex', alignItems: 'center', gap: 1 }}>
                            <MoneyIcon sx={{ fontSize: 16 }} /> Purchase Order Items
                          </Typography>
                          <TableContainer sx={{ borderRadius: '12px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                            <Table size="small" sx={{ minWidth: { xs: 100, sm: 200, md: 520, lg: 500 } }}>
                              <TableHead>
                                <TableRow sx={{ bgcolor: '#0085db' }}>
                                  <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>#</TableCell>
                                  <TableCell sx={{ color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>Item Name</TableCell>
                                  <TableCell sx={{ color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>Qty</TableCell>
                                  <TableCell sx={{ color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>Unit Price</TableCell>
                                  <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>GST%</TableCell>
                                  {taxMode === 'cgst_sgst' && (
                                    <>
                                      <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>CGST</TableCell>
                                      <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>SGST</TableCell>
                                    </>
                                  )}
                                  {taxMode === 'igst' && (
                                    <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>IGST</TableCell>
                                  )}
                                  <TableCell sx={{ color: 'white', fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif", py: 1.5, borderBottom: 'none', whiteSpace: 'nowrap' }}>Total Price</TableCell>
                                  <TableCell sx={{ display: { xs: 'table-cell', lg: 'none' }, color: 'white', fontWeight: 800, fontSize: '11px', py: 1.5, borderBottom: 'none', width: 42 }}></TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {poItems.map((item, i) => {
                                  const rowId = item.id ?? i;
                                  const isExpanded = expandedPoItemId === rowId;
                                  const tax = getItemTax(item);
                                  return (
                                    <React.Fragment key={rowId}>
                                      <TableRow sx={{ bgcolor: i % 2 === 0 ? '#fff' : '#F8FAFC', '&:hover': { bgcolor: '#F0F9FF' } }}>
                                        <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 700, color: '#64748B', fontSize: '12px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{i + 1}</TableCell>
                                        <TableCell sx={{ fontWeight: 600, color: '#1E293B', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{item.itemDescription || '—'}</TableCell>
                                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{item.quantity}</TableCell>
                                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>₹{getItemUnitPrice(item).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</TableCell>
                                        <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 600, color: '#475569', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{tax.gstRate ? `${tax.gstRate}%` : '—'}</TableCell>
                                        {taxMode === 'cgst_sgst' && (
                                          <>
                                            <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 600, color: '#475569', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>₹{tax.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</TableCell>
                                            <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 600, color: '#475569', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>₹{tax.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</TableCell>
                                          </>
                                        )}
                                        {taxMode === 'igst' && (
                                          <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontWeight: 600, color: '#475569', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>₹{tax.igst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</TableCell>
                                        )}
                                        <TableCell sx={{ fontWeight: 800, color: '#0085db', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>₹{getItemTotal(item).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</TableCell>
                                        <TableCell sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 0.5 }}>
                                          <IconButton size="small" onClick={() => setExpandedPoItemId(isExpanded ? null : rowId)}>
                                            {isExpanded ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                                          </IconButton>
                                        </TableCell>
                                      </TableRow>
                                      <TableRow sx={{ display: { xs: 'table-row', lg: 'none' } }}>
                                        <TableCell colSpan={5} sx={{ p: 0, borderBottom: 'none' }}>
                                          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                            <Box sx={{ p: 1.5, bgcolor: '#F8FAFC', borderTop: '1px dashed #CBD5E1' }}>
                                              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                                                <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700 }}>GST%: <span style={{ color: '#1E293B' }}>{tax.gstRate ? `${tax.gstRate}%` : '—'}</span></Typography>
                                                {taxMode === 'igst' ? (
                                                  <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700 }}>IGST: <span style={{ color: '#1E293B' }}>₹{tax.igst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></Typography>
                                                ) : (
                                                  <>
                                                    <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700 }}>CGST: <span style={{ color: '#1E293B' }}>₹{tax.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></Typography>
                                                    <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700 }}>SGST: <span style={{ color: '#1E293B' }}>₹{tax.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></Typography>
                                                  </>
                                                )}
                                              </Box>
                                            </Box>
                                          </Collapse>
                                        </TableCell>
                                      </TableRow>
                                    </React.Fragment>
                                  );
                                })}
                                <TableRow sx={{ bgcolor: '#F0F9FF', display: { xs: 'none', lg: 'table-row' } }}>
                                  <TableCell colSpan={desktopLabelColSpan} sx={{ fontWeight: 800, color: '#1E293B', fontSize: '13px', textAlign: 'right', fontFamily: "'Plus Jakarta Sans', sans-serif", borderTop: '2px solid #BAE6FD' }}>Total PO Value</TableCell>
                                  <TableCell sx={{ fontWeight: 800, color: '#0085db', fontSize: '14px', fontFamily: "'Plus Jakarta Sans', sans-serif", borderTop: '2px solid #BAE6FD' }}>
                                    ₹{getPoGrandTotal(paymentDetails.Invoice.purchaseOrder).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </TableCell>
                                </TableRow>
                                <TableRow sx={{ bgcolor: '#F0F9FF', display: { xs: 'table-row', lg: 'none' } }}>
                                  <TableCell colSpan={3} sx={{ fontWeight: 800, color: '#1E293B', fontSize: '13px', textAlign: 'right', fontFamily: "'Plus Jakarta Sans', sans-serif", borderTop: '2px solid #BAE6FD' }}>Total PO Value</TableCell>
                                  <TableCell sx={{ fontWeight: 800, color: '#0085db', fontSize: '14px', fontFamily: "'Plus Jakarta Sans', sans-serif", borderTop: '2px solid #BAE6FD' }}>
                                    ₹{getPoGrandTotal(paymentDetails.Invoice.purchaseOrder).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </TableCell>
                                  <TableCell sx={{ borderTop: '2px solid #BAE6FD' }}></TableCell>
                                </TableRow>
                              </TableBody>
                            </Table>
                          </TableContainer>
                        </>
                      );
                    })()}
                  </Box>
                )}

                {/* Payment Info */}
                <Box sx={{ mb: 1 }}>
                  <Typography sx={{ fontSize: '12px', fontWeight: 800, color: '#0085db', textTransform: 'uppercase', letterSpacing: '1px', mb: 2, fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PaymentIcon sx={{ fontSize: 16 }} /> Payment Information
                  </Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
                    {[
                      { label: 'Currency', value: paymentDetails.currency },
                      { label: 'Due Date', value: paymentDetails.dueDate ? new Date(paymentDetails.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : null },
                      { label: 'Transaction ID', value: paymentDetails.gatewayPaymentId || paymentDetails.transactionId },
                      { label: 'Created', value: paymentDetails.createdAt ? new Date(paymentDetails.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : null },
                      paymentDetails.paidAt && { label: 'Paid At', value: new Date(paymentDetails.paidAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
                      paymentDetails.paidByUser && { label: 'Paid By', value: `${paymentDetails.paidByUser.firstName || ''} ${paymentDetails.paidByUser.lastName || ''}`.trim() }
                    ].filter(Boolean).map(({ label, value }) => value ? (
                      <Box key={label} sx={{ bgcolor: '#F8FAFC', borderRadius: '10px', p: 2, border: '1px solid #E2E8F0' }}>
                        <Typography sx={{ fontSize: '10px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.5px', mb: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{label}</Typography>
                        <Typography sx={{ fontWeight: 600, color: '#1E293B', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{value}</Typography>
                      </Box>
                    ) : null)}
                  </Box>
                  {paymentDetails.description && (
                    <Box sx={{ mt: 2, bgcolor: '#FFFBEB', borderRadius: '10px', p: 2, border: '1px solid #FDE68A' }}>
                      <Typography sx={{ fontSize: '10px', fontWeight: 700, color: '#92400E', textTransform: 'uppercase', letterSpacing: '0.5px', mb: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Description / Notes</Typography>
                      <Typography sx={{ fontWeight: 500, color: '#78350F', fontSize: '13px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{paymentDetails.description}</Typography>
                    </Box>
                  )}
                </Box>
              </Box>
            </Box>
          ) : null}
        </DialogContent>

        <DialogActions sx={{ px: 4, py: 3, borderTop: '1px solid #E2E8F0', gap: 1 }}>
          {paymentDetails && canManagePayments && paymentDetails.paymentStatus === 'pending' &&
            ['bank_transfer', 'cheque', 'cash'].includes(paymentDetails.paymentGateway) && (
              <Button
                variant="contained"
                onClick={() => {
                  setSelectedPayment(paymentDetails);
                  setOpenConfirmDialog(true);
                  setPaymentDetailsOpen(false);
                }}
                startIcon={<CheckCircleIcon />}
                sx={{ bgcolor: '#13DEB9', '&:hover': { bgcolor: '#10b981' }, borderRadius: '10px', textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", boxShadow: 'none' }}
              >
                Confirm Payment
              </Button>
            )}
          {paymentDetails && canManagePayments && ['pending', 'processing'].includes(paymentDetails.paymentStatus) && (
            <Button
              variant="outlined"
              color="error"
              onClick={() => {
                handleCancelPayment(paymentDetails.id);
                setPaymentDetailsOpen(false);
              }}
              startIcon={<CancelIcon />}
              sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Cancel Payment
            </Button>
          )}
          <Button
            onClick={() => setPaymentDetailsOpen(false)}
            sx={{ ml: 'auto', borderRadius: '10px', textTransform: 'none', fontWeight: 700, color: '#64748B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deletePaymentDialogOpen} onClose={() => setDeletePaymentDialogOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Payment</DialogTitle>
        <DialogContent>
          <Typography>
            Permanently delete payment <strong>#{paymentToDelete?.id}</strong>? This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDeletePaymentDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleConfirmDeletePayment}>Delete</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={cancelPaymentDialogOpen} onClose={() => setCancelPaymentDialogOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Cancel Payment</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to cancel payment <strong>#{paymentToCancel?.id}</strong>?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setCancelPaymentDialogOpen(false)}>Back</Button>
          <Button variant="contained" color="warning" onClick={handleConfirmCancelPayment}>Cancel Payment</Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
};

export default React.memo(PaymentManagement);
