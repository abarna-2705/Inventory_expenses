import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Stack,
  Typography,
  Alert,
  CircularProgress,
  Box,
  useTheme,
} from '@mui/material';
import {
  Payment as PaymentIcon,
  CreditCard as CreditCardIcon,
  AccountBalance as BankIcon,
  Receipt as ReceiptIcon,
  LocalAtm as CashIcon,
} from '@mui/icons-material';
import api from '../services/api';

const PaymentDialog = ({ open, onClose, purchaseRequest, onPaymentComplete }) => {
  const theme = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedMethod, setSelectedMethod] = useState(null);
  const [paymentData, setPaymentData] = useState({
    purchaseRequestId: purchaseRequest?.id || '',
    supplierId: purchaseRequest?.supplierId || '',
    amount: purchaseRequest?.estimatedCost || '',
    currency: 'INR',
    paymentGateway: 'razorpay',
    paymentMethod: '',
    description: `Payment for PR ${purchaseRequest?.prNumber}`,
    invoiceNumber: '',
    dueDate: '',
    // Card details
    cardNumber: '',
    cardExpiry: '',
    cardCVV: '',
    cardName: '',
    cardType: 'credit_card',
    // UPI details
    upiId: '',
    // Net Banking details
    bankCode: ''
  });

  const gateways = [
    {
      id: 'razorpay',
      name: 'Razorpay',
      description: 'UPI, Cards, Net Banking, Wallets',
      icon: <CreditCardIcon />,
      type: 'online',
      methods: [
        { id: 'card', name: 'Card Payment', subMethods: ['credit_card', 'debit_card', 'amex_card'] },
        { id: 'upi', name: 'UPI Payment', subMethods: [] },
        { id: 'netbanking', name: 'Net Banking', subMethods: ['hdfc', 'icici', 'sbi', 'axis', 'kotak', 'other'] }
      ]
    },
    {
      id: 'stripe',
      name: 'Stripe',
      description: 'Credit/Debit Cards',
      icon: <CreditCardIcon />,
      type: 'online',
      methods: [
        { id: 'card', name: 'Card Payment', subMethods: ['credit_card', 'debit_card', 'amex_card'] }
      ]
    },
    {
      id: 'paypal',
      name: 'PayPal',
      description: 'PayPal Account',
      icon: <CreditCardIcon />,
      type: 'online',
      methods: []
    },
    {
      id: 'bank_transfer',
      name: 'Bank Transfer',
      description: 'Direct Bank Transfer (Manual)',
      icon: <BankIcon />,
      type: 'offline',
      methods: []
    },
    {
      id: 'cheque',
      name: 'Cheque',
      description: 'Cheque Payment (Manual)',
      icon: <ReceiptIcon />,
      type: 'offline',
      methods: []
    },
    {
      id: 'cash',
      name: 'Cash',
      description: 'Cash Payment (Manual)',
      icon: <CashIcon />,
      type: 'offline',
      methods: []
    }
  ];

  const selectedGateway = gateways.find(gw => gw.id === paymentData.paymentGateway);
  const cardTypes = [
    { id: 'credit_card', name: 'Credit Card' },
    { id: 'debit_card', name: 'Debit Card' },
    { id: 'amex_card', name: 'American Express' }
  ];
  const banks = [
    { id: 'hdfc', name: 'HDFC Bank' },
    { id: 'icici', name: 'ICICI Bank' },
    { id: 'sbi', name: 'State Bank of India' },
    { id: 'axis', name: 'Axis Bank' },
    { id: 'kotak', name: 'Kotak Mahindra Bank' },
    { id: 'other', name: 'Other Banks' }
  ];

  const handleCreatePayment = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await api.post('/payments/create-order', paymentData);
      const { payment, gatewayOrder } = response.data.data;

      // For online gateways, initiate payment
      if (['razorpay', 'stripe', 'paypal'].includes(payment.paymentGateway)) {
        if (payment.paymentGateway === 'razorpay') {
          openRazorpayCheckout(payment, gatewayOrder);
        } else if (payment.paymentGateway === 'stripe') {
          alert('Stripe integration coming soon. Payment order created.');
          onPaymentComplete?.();
          onClose();
        } else if (payment.paymentGateway === 'paypal') {
          alert('PayPal integration coming soon. Payment order created.');
          onPaymentComplete?.();
          onClose();
        }
      } else {
        // Offline payment created
        alert('Payment order created. Please complete the offline payment and mark it as paid from the Payments page.');
        onPaymentComplete?.();
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create payment');
    } finally {
      setLoading(false);
    }
  };

  const openRazorpayCheckout = (payment, order) => {
    const options = {
      key: 'rzp_test_demo_key', // This is a demo key - replace with actual key
      amount: order.amount,
      currency: order.currency,
      name: 'Ninja Media Inventory',
      description: payment.description || 'Payment for Purchase Request',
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
      },
      modal: {
        ondismiss: function() {
          setLoading(false);
          setError('Payment cancelled');
        }
      }
    };

    if (window.Razorpay) {
      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } else {
      setError('Razorpay SDK not loaded. Please refresh the page.');
      setLoading(false);
    }
  };

  const verifyPayment = async (paymentId, verificationData) => {
    try {
      await api.post('/payments/verify', {
        paymentId,
        ...verificationData
      });
      alert('Payment completed successfully!');
      onPaymentComplete?.();
      onClose();
    } catch (err) {
      setError('Payment verification failed: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1} alignItems="center">
          <PaymentIcon />
          <Typography variant="h6">Initiate Payment</Typography>
        </Stack>
      </DialogTitle>
      
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <Grid container spacing={2} sx={{ mt: 1 }}>
          <Grid item xs={12}>
            <Alert severity="info">
              <Typography variant="body2">
                <strong>Purchase Request:</strong> {purchaseRequest?.prNumber}
                <br />
                <strong>Requester:</strong> {purchaseRequest?.requester?.firstName} {purchaseRequest?.requester?.lastName}
                <br />
                <strong>Department:</strong> {purchaseRequest?.department?.name}
              </Typography>
            </Alert>
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Amount"
              type="number"
              value={paymentData.amount}
              onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })}
              required
              InputProps={{
                startAdornment: <Typography sx={{ mr: 1, color: 'text.secondary' }}>₹</Typography>
              }}
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel>Currency</InputLabel>
              <Select
                value={paymentData.currency}
                label="Currency"
                onChange={(e) => setPaymentData({ ...paymentData, currency: e.target.value })}
              >
                <MenuItem value="INR">INR (₹)</MenuItem>
                <MenuItem value="USD">USD ($)</MenuItem>
                <MenuItem value="EUR">EUR (€)</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12}>
            <FormControl fullWidth>
              <InputLabel>Payment Gateway</InputLabel>
              <Select
                value={paymentData.paymentGateway}
                label="Payment Gateway"
                onChange={(e) => {
                  setPaymentData({ ...paymentData, paymentGateway: e.target.value, paymentMethod: '' });
                  setSelectedMethod(null);
                }}
              >
                {gateways.map((gw) => (
                  <MenuItem key={gw.id} value={gw.id}>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 0.5 }}>
                      {gw.icon}
                      <Box>
                        <Typography variant="body2" fontWeight="medium">
                          {gw.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {gw.description}
                        </Typography>
                      </Box>
                    </Stack>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {/* Payment Method Selection */}
          {selectedGateway?.methods && selectedGateway.methods.length > 0 && (
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Payment Method</InputLabel>
                <Select
                  value={paymentData.paymentMethod}
                  label="Payment Method"
                  onChange={(e) => {
                    setPaymentData({ ...paymentData, paymentMethod: e.target.value });
                    setSelectedMethod(selectedGateway.methods.find(m => m.id === e.target.value));
                  }}
                >
                  {selectedGateway.methods.map((method) => (
                    <MenuItem key={method.id} value={method.id}>
                      {method.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          )}

          {/* Card Payment Fields */}
          {paymentData.paymentMethod === 'card' && (
            <>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Card Type</InputLabel>
                  <Select
                    value={paymentData.cardType}
                    label="Card Type"
                    onChange={(e) => setPaymentData({ ...paymentData, cardType: e.target.value })}
                  >
                    {cardTypes.map((type) => (
                      <MenuItem key={type.id} value={type.id}>
                        {type.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Card Holder Name"
                  value={paymentData.cardName}
                  onChange={(e) => setPaymentData({ ...paymentData, cardName: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Card Number"
                  value={paymentData.cardNumber}
                  onChange={(e) => setPaymentData({ ...paymentData, cardNumber: e.target.value.replace(/\s/g, '') })}
                  inputProps={{ maxLength: 16 }}
                  placeholder="1234567890123456"
                  required
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Expiry Date"
                  value={paymentData.cardExpiry}
                  onChange={(e) => setPaymentData({ ...paymentData, cardExpiry: e.target.value })}
                  placeholder="MM/YY"
                  inputProps={{ maxLength: 5 }}
                  required
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="CVV"
                  type="password"
                  value={paymentData.cardCVV}
                  onChange={(e) => setPaymentData({ ...paymentData, cardCVV: e.target.value })}
                  inputProps={{ maxLength: 4 }}
                  required
                />
              </Grid>
            </>
          )}

          {/* UPI Payment Fields */}
          {paymentData.paymentMethod === 'upi' && (
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="UPI ID"
                value={paymentData.upiId}
                onChange={(e) => setPaymentData({ ...paymentData, upiId: e.target.value })}
                placeholder="yourname@upi"
                required
                helperText="Enter your UPI ID (e.g., 9876543210@paytm, user@googlepay)"
              />
            </Grid>
          )}

          {/* Net Banking Fields */}
          {paymentData.paymentMethod === 'netbanking' && (
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Select Bank</InputLabel>
                <Select
                  value={paymentData.bankCode}
                  label="Select Bank"
                  onChange={(e) => setPaymentData({ ...paymentData, bankCode: e.target.value })}
                  required
                >
                  {banks.map((bank) => (
                    <MenuItem key={bank.id} value={bank.id}>
                      {bank.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          )}


          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Description"
              multiline
              rows={2}
              value={paymentData.description}
              onChange={(e) => setPaymentData({ ...paymentData, description: e.target.value })}
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Invoice Number (Optional)"
              value={paymentData.invoiceNumber}
              onChange={(e) => setPaymentData({ ...paymentData, invoiceNumber: e.target.value })}
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Due Date (Optional)"
              type="date"
              value={paymentData.dueDate}
              onChange={(e) => setPaymentData({ ...paymentData, dueDate: e.target.value })}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
        </Grid>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handleCreatePayment}
          variant="contained"
          disabled={loading || !paymentData.amount}
          startIcon={loading ? <CircularProgress size={20} /> : <PaymentIcon />}
        >
          {loading ? 'Processing...' : 'Proceed to Payment'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PaymentDialog;
