import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Typography, Button, Grid, TextField, IconButton,
  Chip, Stepper, Step, StepLabel, Divider, Alert,
  RadioGroup, FormControlLabel, Radio, CircularProgress, Link
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import api from '../services/api';

const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

// ─── Workflow steps (9 steps, matches user's exact flow) ─────────────────────
// Staff raises → Manager Approval → Assigned Approval → Pending (admin uploads quotes)
// → Admin Quote Review (admin picks best) → Quote Review (assigned picks final)
// → Invoice Pending (admin uploads) → Accounts Approval → Pending Return → Returned
const ALL_REPAIR_STEPS = [
  { status: 'Manager Approval', label: 'Manager\nApproval' },
  { status: 'Assigned Approval', label: 'Assigned\nApproval' },
  { status: 'Pending', label: 'Quotes\nUploaded' },
  { status: 'Admin Quote Review', label: 'Admin\nApproved' },
  { status: 'Quote Review', label: 'Quote\nSelected' },
  { status: 'Payment Verification', label: 'Payment\nVerification' },
  { status: 'Invoice Pending', label: 'Invoice\nUploaded' },
  { status: 'Accounts Final Approval', label: 'Accounts\nFinal Approve' },
  { status: 'Pending Return', label: 'Asset\nReturned' },
  { status: 'Returned', label: 'Completed' },
];

// Manager Approval only ever happens when a STAFF member raised the repair.
// Manager/Accounts Manager/CEO/Admin raised repairs skip straight to Assigned Approval,
// so that step is dropped from the stepper for those.
const getStepsFor = (repair) =>
  repair?.created_by_role === 'STAFF'
    ? ALL_REPAIR_STEPS
    : ALL_REPAIR_STEPS.filter(s => s.status !== 'Manager Approval');

const getActiveStep = (status, steps) => {
  const idx = steps.findIndex(s => s.status === status);
  return idx === -1 ? 0 : idx;
};

const statusChipStyle = (status) => {
  const map = {
    'Manager Approval': { bg: '#FFF4E5', color: '#FF9900' },
    'Assigned Approval': { bg: '#FFF4E5', color: '#FF9900' },
    'Pending': { bg: '#FEF5E5', color: '#FFAE1F' },
    'Admin Quote Review': { bg: '#ECF2FF', color: '#5D87FF' },
    'Quote Review': { bg: '#E8F4FD', color: '#0085db' },
    'Accounts Pre-Approval': { bg: '#ECF2FF', color: '#5D87FF' },
    'Invoice Pending': { bg: '#E8F4FD', color: '#0085db' },
    'Accounts Final Approval': { bg: '#ECF2FF', color: '#5D87FF' },
    'Pending Return': { bg: '#EBF9F1', color: '#13DEB9' },
    'Returned': { bg: '#EBF9F1', color: '#13DEB9' },
    'Unrepairable': { bg: '#FDE9E9', color: '#FA896B' },
    'Rejected': { bg: '#FDE9E9', color: '#FA896B' },
  };
  return map[status] || { bg: '#f5f5f5', color: '#666' };
};

const emptyQuote = () => ({ price: '', vendor_name: '', remarks: '', file: null });

// ─── Quote List display (reusable) ───────────────────────────────────────────
const QuoteList = ({ quotes, selectedIndex, onSelect, adminApprovedIndex }) => (
  <RadioGroup value={selectedIndex} onChange={(e) => onSelect(Number(e.target.value))}>
    {(quotes || []).map((q, i) => (
      <Box key={i} onClick={() => onSelect(i)} sx={{
        mb: 1.5, p: 2,
        display: 'flex',
        alignItems: 'flex-start',
        border: `2px solid ${selectedIndex === i ? '#0085db' : '#e2e8f0'}`,
        borderRadius: 2,
        bgcolor: selectedIndex === i ? '#E8F4FD' : '#f8fafc',
        cursor: 'pointer', transition: 'all 0.2s',
        position: 'relative'
      }}>
        {adminApprovedIndex === i && (
          <Chip label="Admin's Pick" size="small"
            sx={{ position: 'absolute', top: 8, right: 8, bgcolor: '#5D87FF', color: 'white', fontSize: '10px', fontWeight: 700 }} />
        )}
        <Radio
          size="small"
          checked={selectedIndex === i}
          onChange={() => onSelect(i)}
          sx={{ p: 0, mt: 0.3, mr: 1.5, flexShrink: 0 }}
        />
        <Box>
          <Typography fontWeight={700} color="#2A3547">{q.vendor_name} — ₹{q.price}</Typography>
          {q.remarks && <Typography variant="caption" color="#5A6A85" display="block">{q.remarks}</Typography>}
          {q.quote_image && (
            <Link href={`${API_BASE}/${q.quote_image}`} target="_blank" rel="noopener"
              sx={{ display: 'block', fontSize: '12px', mt: 0.5 }}>View Quote Image</Link>
          )}
        </Box>
      </Box>
    ))}
  </RadioGroup>
);

// ─── Main Component ───────────────────────────────────────────────────────────
const RepairWorkflowDialog = ({ open, onClose, asset, repair, user, onRefresh, setSnackbar, onSoftDeleted }) => {
  const [loading, setLoading] = useState(false);
  const [quotes, setQuotes] = useState([emptyQuote()]);
  const [selectedQuoteIndex, setSelectedQuoteIndex] = useState(null);
  const [invoiceFile, setInvoiceFile] = useState(null);
  const [invoiceVendor, setInvoiceVendor] = useState('');
  const [invoiceCost, setInvoiceCost] = useState('');
  const [returnedToUser, setReturnedToUser] = useState('true');
  const [returnNote, setReturnNote] = useState('');
  const [accountsActionReason, setAccountsActionReason] = useState('');
  // ✅ moved up here — must be declared before any early return
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    if (!repair) return;
    const currentStatus = repair.repair_status === 'Sent' ? 'Manager Approval' : (repair.repair_status || 'Manager Approval');
    if (currentStatus === 'Invoice Pending' && repair.approved_quote_index !== null && repair.approved_quote_index !== undefined) {
      const approvedQ = repair.quotes?.[repair.approved_quote_index];
      if (approvedQ) {
        setInvoiceVendor(approvedQ.vendor_name || '');
        setInvoiceCost(approvedQ.price || '');
      }
    }
  }, [repair?.id, repair?.repair_status, repair?.approved_quote_index]);

  if (!repair) return null;

  // Normalise status (old records may say 'Sent')
  const status = repair.repair_status === 'Sent' ? 'Manager Approval' : (repair.repair_status || 'Manager Approval');
  const REPAIR_STEPS = getStepsFor(repair);
  const activeStep = getActiveStep(status, REPAIR_STEPS);
  const role = user?.role?.toUpperCase();

  const isAdmin = role === 'ADMIN';
  const isManager = role === 'MANAGER' || role === 'CEO';
  const isAccountsManager = role === 'MANAGER' &&
    (user?.department || '').toLowerCase().match(/account|finance/);
  const isAssignedBy = !!(asset?.assigned_by && user?.firstName && user?.lastName &&
    asset.assigned_by.trim().toLowerCase() === `${user.firstName} ${user.lastName}`.trim().toLowerCase());

  const isActualStaffManager = !!(repair?.createdByUser?.managerId && Number(repair.createdByUser.managerId) === Number(user?.id));
  const isRepairsActualManager = !!(repair?.manager_approved_by && Number(repair.manager_approved_by) === Number(user?.id));

  // ─── API helpers ────────────────────────────────────────────────────────────
  const apiAction = async (fn, successMsg) => {
    setLoading(true);
    try {
      await fn();
      setSnackbar({ open: true, message: successMsg, severity: 'success' });
      onRefresh(); onClose();
    } catch (e) {
      setSnackbar({ open: true, message: e?.response?.data?.message || 'Action failed', severity: 'error' });
    } finally { setLoading(false); }
  };

  const handlePreApprove = () => apiAction(
    () => api.put(`/assets/${asset.id}/repair/${repair.id}/pre-approve`),
    'Approved successfully!'
  );

  const handleReject = () => {
    if (!rejectReason.trim()) {
      setSnackbar({ open: true, message: 'Please enter a reason for rejecting', severity: 'error' });
      return;
    }
    apiAction(
      () => api.put(`/assets/${asset.id}/repair/${repair.id}/reject`, { reason: rejectReason.trim() }),
      'Repair request rejected.'
    );
  };



  // Step 3: Admin uploads quotes
  const handleUploadQuotes = async () => {
    const valid = quotes.filter(q => q.price && q.vendor_name);
    if (!valid.length) {
      setSnackbar({ open: true, message: 'Please add at least one quote with price and vendor', severity: 'error' });
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('quotes', JSON.stringify(quotes.map(({ file, ...rest }) => rest)));
      quotes.forEach((q, i) => { if (q.file) fd.append(`quote_image_${i}`, q.file); });
      await api.post(`/assets/${asset.id}/repair/${repair.id}/quotes`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSnackbar({ open: true, message: 'Quotes uploaded! Now select the best quote.', severity: 'success' });
      onRefresh(); onClose();
    } catch (e) {
      setSnackbar({ open: true, message: e?.response?.data?.message || 'Failed to upload quotes', severity: 'error' });
    } finally { setLoading(false); }
  };

  // Step 4: Admin selects best quote → moves to Quote Review
  // Step 5: Assigned user picks final quote → moves to Invoice Pending
  const handleApproveQuote = () => {
    if (selectedQuoteIndex === null) {
      setSnackbar({ open: true, message: 'Please select a quote first', severity: 'error' });
      return;
    }
    const successMsg = status === 'Admin Quote Review'
      ? 'Quote selection sent to Assigned User for final approval!'
      : 'Quote approved! Admin can now upload the invoice.';
    apiAction(
      () => api.put(`/assets/${asset.id}/repair/${repair.id}/approve-quote`, { quote_index: selectedQuoteIndex }),
      successMsg
    );
  };

  const isCreator = Number(repair.created_by) === Number(user?.id);
  const isCEO = role === 'CEO';

  const handleSoftDelete = () => {
    setConfirmAction('softDelete');
    setConfirmDialogOpen(true);
  };

  const handleHardDelete = () => {
    setConfirmAction('hardDelete');
    setConfirmDialogOpen(true);
  };

  const handleConfirmAction = async () => {
    setConfirmDialogOpen(false);

    if (confirmAction === 'softDelete') {
      setLoading(true);
      try {
        await api.delete(`/assets/${asset.id}/repair/${repair.id}/soft-delete`);
        setSnackbar({ open: true, message: 'Repair request removed. You can raise a new one.', severity: 'success' });
        onRefresh();
        onClose();
        if (onSoftDeleted) onSoftDeleted(asset); // ✅ let the parent open the raise-repair form
      } catch (e) {
        setSnackbar({ open: true, message: e?.response?.data?.message || 'Failed to remove repair request', severity: 'error' });
      } finally {
        setLoading(false);
      }
    }

    if (confirmAction === 'hardDelete') {
      apiAction(
        () => api.delete(`/assets/${asset.id}/repair/${repair.id}`),
        'Repair request permanently deleted.'
      );
    }
  };

  // Step 6: Admin uploads invoice
  const handleUploadInvoice = async () => {
    if (!invoiceFile) {
      setSnackbar({ open: true, message: 'Please select an invoice document', severity: 'error' });
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('invoice_document', invoiceFile);
      if (invoiceVendor) fd.append('repair_vendor', invoiceVendor);
      if (invoiceCost) fd.append('repair_cost', invoiceCost);
      await api.post(`/assets/${asset.id}/repair/${repair.id}/invoice`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSnackbar({ open: true, message: 'Invoice uploaded! Accounts Manager notified.', severity: 'success' });
      onRefresh(); onClose();
    } catch (e) {
      setSnackbar({ open: true, message: e?.response?.data?.message || 'Failed to upload invoice', severity: 'error' });
    } finally { setLoading(false); }
  };

  const handleAccountsPreApprove = () => apiAction(
    () => api.put(`/assets/${asset.id}/repair/${repair.id}/accounts-pre-approve`),
    'Pre-approved! Admin can now upload invoice.'
  );

  // Step 8: Accounts Manager final approves (after invoice)
  const handleAccountsApprove = () => apiAction(
    () => api.put(`/assets/${asset.id}/repair/${repair.id}/accounts-approve`),
    'Final payment approved! Admin will now confirm asset return.'
  );

  const handleAccountsReject = () => {
    if (!accountsActionReason.trim()) {
      setSnackbar({ open: true, message: 'Please enter a reason to reject', severity: 'error' });
      return;
    }
    apiAction(
      () => api.put(`/assets/${asset.id}/repair/${repair.id}/accounts-reject`, { reason: accountsActionReason.trim() }),
      'Repair request rejected.'
    );
  };

  const handleAccountsReturn = () => {
    if (!accountsActionReason.trim()) {
      setSnackbar({ open: true, message: 'Please enter a reason to return', severity: 'error' });
      return;
    }
    apiAction(
      () => api.put(`/assets/${asset.id}/repair/${repair.id}/accounts-return`, { reason: accountsActionReason.trim() }),
      'Sent back to Admin for a new quote.'
    );
  };

  // Step 8: Admin confirms return
  const handleConfirmReturn = () => apiAction(
    () => api.put(`/assets/${asset.id}/repair/${repair.id}/confirm-return`, {
      asset_returned_to_user: returnedToUser === 'true',
      asset_returned_note: returnNote
    }),
    'Return status confirmed! Repair complete.'
  );

  // ─── Action panel per role & status ─────────────────────────────────────────
  const renderActionPanel = () => {
    // Terminal states
    if (status === 'Returned') {
      return (
        <Alert severity="success" sx={{ mt: 2 }}>
          ✅ Repair completed. {repair.asset_returned_to_user ? 'Asset returned to user.' : 'Asset kept in store.'}
        </Alert>
      );
    }
    if (status === 'Unrepairable') {
      return <Alert severity="warning" sx={{ mt: 2 }}>This asset has been marked as unrepairable.</Alert>;
    }
    if (status === 'Rejected') {
      const rejecterName = repair?.rejectedByUser
        ? `${repair.rejectedByUser.firstName || ''} ${repair.rejectedByUser.lastName || ''}`.trim()
        : 'Approver';

      const rejectReasonText =
        repair?.rejected_reason ||
        repair?.accounts_rejected_reason ||
        repair?.remarks ||
        '';

      return (
        <Alert severity="error" sx={{ mt: 2 }}>
          This Repair Request was rejected by <strong>{rejecterName}</strong> for the reason:
          {' '}
          <strong>"{rejectReasonText}"</strong>
        </Alert>
      );
    }

    // ── Step 1: Manager approves ──────────────────────────────────────────────
    if (status === 'Manager Approval' && !repair.manager_approved_by && (isAdmin || isActualStaffManager)) {
      return (
        <Box sx={{ mt: 2 }}>
          <Alert severity="info" sx={{ mb: 2 }}>A repair has been raised. Please review and approve or reject this request.</Alert>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button fullWidth variant="contained" onClick={handlePreApprove} disabled={loading}
              sx={{ borderRadius: '10px', textTransform: 'none', bgcolor: '#13DEB9', '&:hover': { bgcolor: '#0cbfa2' } }}>
              {loading ? <CircularProgress size={20} color="inherit" /> : '✓ Approve'}
            </Button>
            <Button fullWidth variant="outlined" color="error" onClick={() => setRejectDialogOpen(true)} disabled={loading}
              sx={{ borderRadius: '10px', textTransform: 'none' }}>
              ✗ Reject
            </Button>
          </Box>
        </Box>
      );
    }

    // ── Step 2: Assigned By user approves ────────────────────────────────────
    if (status === 'Assigned Approval' && !repair.assigned_by_approved_by && (isAssignedBy || isAdmin)) {
      return (
        <Box sx={{ mt: 2 }}>
          <Alert severity="info" sx={{ mb: 2 }}>
            {repair.manager_approved_by ? 'Manager has approved. ' : ''}Please review and approve this repair request.
          </Alert>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button fullWidth variant="contained" onClick={handlePreApprove} disabled={loading}
              sx={{ borderRadius: '10px', textTransform: 'none', bgcolor: '#13DEB9', '&:hover': { bgcolor: '#0cbfa2' } }}>
              {loading ? <CircularProgress size={20} color="inherit" /> : '✓ Approve'}
            </Button>
            <Button fullWidth variant="outlined" color="error" onClick={() => setRejectDialogOpen(true)} disabled={loading}
              sx={{ borderRadius: '10px', textTransform: 'none' }}>
              ✗ Reject
            </Button>
          </Box>
        </Box>
      );
    }

    // ── Step 3: Admin uploads multiple vendor quotes ──────────────────────────
    if (status === 'Pending' && isAdmin) {
      return (
        <Box sx={{ mt: 2 }}>
          {repair.accounts_returned_reason && (
            <Alert severity="warning" sx={{ mb: 2 }}
              icon={<span>↩</span>}>
              <strong>Returned by Accounts Manager</strong>
              {repair.accounts_returned_by_name && (
                <> ({repair.accounts_returned_by_name})</>
              )}
              {': '}
              {repair.accounts_returned_reason}
            </Alert>
          )}
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: '#0085db' }}>
            Upload Vendor Quotes
          </Typography>
          {quotes.map((q, i) => (
            <Box key={i} sx={{ mb: 2, p: 2, border: '1px solid #e2e8f0', borderRadius: 2, bgcolor: '#f8fafc' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="caption" fontWeight={700} color="#5A6A85">Quote {i + 1}</Typography>
                {quotes.length > 1 && (
                  <IconButton size="small" onClick={() => setQuotes(quotes.filter((_, idx) => idx !== i))}>
                    <CloseIcon fontSize="small" />
                  </IconButton>
                )}
              </Box>
              <Grid container spacing={1.5}>
                <Grid item xs={6}>
                  <TextField fullWidth size="small" label="Quote Price *" type="number"
                    value={q.price} onChange={(e) => { const n = [...quotes]; n[i].price = e.target.value; setQuotes(n); }} />
                </Grid>
                <Grid item xs={6}>
                  <TextField fullWidth size="small" label="Vendor Name *"
                    value={q.vendor_name} onChange={(e) => { const n = [...quotes]; n[i].vendor_name = e.target.value; setQuotes(n); }} />
                </Grid>
                <Grid item xs={12}>
                  <TextField fullWidth size="small" label="Remarks"
                    value={q.remarks} onChange={(e) => { const n = [...quotes]; n[i].remarks = e.target.value; setQuotes(n); }} />
                </Grid>
                <Grid item xs={12}>
                  <Button component="label" size="small" variant="outlined" startIcon={<UploadFileIcon />}
                    sx={{ textTransform: 'none', borderRadius: '8px' }}>
                    {q.file ? q.file.name : 'Attach Quote Image (Optional)'}
                    <input type="file" hidden accept="image/*,application/pdf"
                      onChange={(e) => { const n = [...quotes]; n[i].file = e.target.files[0]; setQuotes(n); }} />
                  </Button>
                </Grid>
              </Grid>
            </Box>
          ))}
          {quotes.length < 5 && (
            <Button size="small" onClick={() => setQuotes([...quotes, emptyQuote()])}
              sx={{ mb: 2, textTransform: 'none', color: '#0085db' }}>
              + Add Another Quote
            </Button>
          )}
          <Button fullWidth variant="contained" onClick={handleUploadQuotes} disabled={loading}
            sx={{ borderRadius: '10px', textTransform: 'none', bgcolor: '#0085db' }}>
            {loading ? <CircularProgress size={20} color="inherit" /> : 'Upload Quotes'}
          </Button>
        </Box>
      );
    }

    // ── Step 4: Admin selects the best quote to send to Assigned User ─────────
    if (status === 'Admin Quote Review' && isAdmin) {
      return (
        <Box sx={{ mt: 2 }}>
          <Alert severity="info" sx={{ mb: 2 }}>Select the best quote. The assigned user will then make the final pick.</Alert>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1, color: '#0085db' }}>
            Select Best Quote
          </Typography>
          <QuoteList quotes={repair.quotes} selectedIndex={selectedQuoteIndex} onSelect={setSelectedQuoteIndex} />
          <Button fullWidth variant="contained" onClick={handleApproveQuote} disabled={loading || selectedQuoteIndex === null}
            sx={{ mt: 1, borderRadius: '10px', textTransform: 'none', bgcolor: '#5D87FF', '&:hover': { bgcolor: '#4a74f0' } }}>
            {loading ? <CircularProgress size={20} color="inherit" /> : 'Approve & Send to Assigned User'}
          </Button>
        </Box>
      );
    }

    // ── Step 5: Assigned user picks the final quote ───────────────────────────
    if (status === 'Quote Review' && isAssignedBy) {
      return (
        <Box sx={{ mt: 2 }}>
          <Alert severity="info" sx={{ mb: 2 }}>Admin has reviewed the quotes. Please select one for final approval.</Alert>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1, color: '#0085db' }}>
            Select & Approve a Quote
          </Typography>
          <QuoteList
            quotes={repair.quotes}
            selectedIndex={selectedQuoteIndex}
            onSelect={setSelectedQuoteIndex}
            adminApprovedIndex={repair.admin_approved_by ? repair.approved_quote_index : undefined}
          />
          <Button fullWidth variant="contained" onClick={handleApproveQuote} disabled={loading || selectedQuoteIndex === null}
            sx={{ mt: 1, borderRadius: '10px', textTransform: 'none', bgcolor: '#13DEB9', color: 'white', '&:hover': { bgcolor: '#0cbfa2' } }}>
            {loading ? <CircularProgress size={20} color="inherit" /> : 'Approve Selected Quote'}
          </Button>
        </Box>
      );
    }

    // ── Step 6: Admin uploads invoice ─────────────────────────────────────────
    if (status === 'Invoice Pending' && isAdmin) {
      const approvedQ = repair.quotes?.[repair.approved_quote_index];
      return (
        <Box sx={{ mt: 2 }}>
          {approvedQ && (
            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#ECF2FF', borderRadius: 2, border: '1px solid #d0dcff' }}>
              <Typography variant="caption" color="#5A6A85" fontWeight={700}>Approved Quote</Typography>
              <Typography fontWeight={700} color="#2A3547">{approvedQ.vendor_name} — ₹{approvedQ.price}</Typography>
            </Box>
          )}
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: '#0085db' }}>
            Upload Repair Invoice
          </Typography>
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            <Grid item xs={6}>
              <TextField fullWidth size="small" label="Final Vendor Name"
                value={invoiceVendor} onChange={(e) => setInvoiceVendor(e.target.value)} />
            </Grid>
            <Grid item xs={6}>
              <TextField fullWidth size="small" label="Final Repair Cost" type="number"
                value={invoiceCost} onChange={(e) => setInvoiceCost(e.target.value)} />
            </Grid>
          </Grid>
          <Button component="label" fullWidth variant="outlined" startIcon={<UploadFileIcon />}
            sx={{ borderRadius: '10px', textTransform: 'none', mb: 2 }}>
            {invoiceFile ? invoiceFile.name : 'Select Invoice Document'}
            <input type="file" hidden accept="image/*,application/pdf" onChange={(e) => setInvoiceFile(e.target.files[0])} />
          </Button>
          <Button fullWidth variant="contained" onClick={handleUploadInvoice} disabled={loading || !invoiceFile}
            sx={{ borderRadius: '10px', textTransform: 'none', bgcolor: '#0085db' }}>
            {loading ? <CircularProgress size={20} color="inherit" /> : 'Upload Invoice'}
          </Button>
        </Box>
      );
    }

    // ── Step 6: Accounts Manager PRE-approves (before invoice) ────────────────
    if (status === 'Accounts Pre-Approval' && isAccountsManager) {
      const approvedQ = repair.quotes?.[repair.approved_quote_index];
      return (
        <Box sx={{ mt: 2 }}>
          <Alert severity="info" sx={{ mb: 2 }}>Please review the approved quote, then pre-approve for invoice upload, reject, or return for new quotes.</Alert>
          {approvedQ && (
            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#f8fafc', borderRadius: 2, border: '1px solid #e2e8f0' }}>
              <Typography variant="caption" color="#5A6A85" fontWeight={700}>Approved Quote</Typography>
              <Typography fontWeight={600}>{approvedQ.vendor_name} — ₹{approvedQ.price}</Typography>
              {approvedQ.remarks && <Typography variant="caption" color="#5A6A85" display="block">{approvedQ.remarks}</Typography>}
              {approvedQ.quote_image && (
                <Link href={`${API_BASE}/${approvedQ.quote_image}`} target="_blank" rel="noopener" sx={{ display: 'block', fontSize: '12px', mt: 0.5 }}>View Quote Image</Link>
              )}
            </Box>
          )}
          <Button fullWidth variant="contained" onClick={handleAccountsPreApprove} disabled={loading}
            startIcon={<AssignmentTurnedInIcon />}
            sx={{ mb: 2, borderRadius: '10px', textTransform: 'none', bgcolor: '#13DEB9', color: 'white', '&:hover': { bgcolor: '#0cbfa2' } }}>
            {loading ? <CircularProgress size={20} color="inherit" /> : 'Approve for Payment'}
          </Button>

          <Divider sx={{ mb: 2 }} />
          <Typography variant="caption" fontWeight={700} color="#5A6A85" sx={{ mb: 1, display: 'block' }}>
            Reject or Return (remarks required)
          </Typography>
          <TextField fullWidth size="small" multiline rows={2} label="Remarks *"
            value={accountsActionReason} onChange={(e) => setAccountsActionReason(e.target.value)}
            sx={{ mb: 1.5 }} />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button fullWidth variant="outlined" onClick={handleAccountsReturn} disabled={loading || !accountsActionReason.trim()}
              sx={{ borderRadius: '10px', textTransform: 'none', color: '#FFAE1F', borderColor: '#FFAE1F' }}>
              ↩ Return for New Quote
            </Button>
            <Button fullWidth variant="outlined" color="error" onClick={() => setRejectDialogOpen(true)} disabled={loading}
              sx={{ borderRadius: '10px', textTransform: 'none' }}>
              ✗ Reject
            </Button>
          </Box>
        </Box>
      );
    }

    // ── Step 8: Accounts Manager FINAL approves (after invoice) ───────────────
    if (status === 'Accounts Final Approval' && isAccountsManager) {
      const approvedQ = repair.quotes?.[repair.approved_quote_index];
      return (
        <Box sx={{ mt: 2 }}>
          <Alert severity="info" sx={{ mb: 2 }}>Please review the uploaded invoice, then give final approval, reject, or return.</Alert>
          {repair.invoice_document && (
            <Button component={Link} href={`${API_BASE}/${repair.invoice_document}`} target="_blank"
              variant="outlined" fullWidth sx={{ mb: 2, textTransform: 'none', borderRadius: '10px' }}>
              📄 Download/View Invoice Document
            </Button>
          )}
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button fullWidth variant="contained" onClick={handleAccountsApprove} disabled={loading}
              startIcon={<AssignmentTurnedInIcon />}
              sx={{ mb: 2, borderRadius: '10px', textTransform: 'none', bgcolor: '#13DEB9', color: 'white', '&:hover': { bgcolor: '#0cbfa2' } }}>
              {loading ? <CircularProgress size={20} color="inherit" /> : 'Approve'}
            </Button>
          </Box>

          <Divider sx={{ mb: 2 }} />
          <Typography variant="caption" fontWeight={700} color="#5A6A85" sx={{ mb: 1, display: 'block' }}>
            Reject or Return (remarks required)
          </Typography>
          <TextField fullWidth size="small" multiline rows={2} label="Remarks *"
            value={accountsActionReason} onChange={(e) => setAccountsActionReason(e.target.value)}
            sx={{ mb: 1.5 }} />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button fullWidth variant="outlined" onClick={handleAccountsReturn} disabled={loading || !accountsActionReason.trim()}
              sx={{ borderRadius: '10px', textTransform: 'none', color: '#FFAE1F', borderColor: '#FFAE1F' }}>
              ↩ Return for New Quote
            </Button>
            <Button fullWidth variant="outlined" color="error" onClick={() => setRejectDialogOpen(true)} disabled={loading}
              sx={{ borderRadius: '10px', textTransform: 'none' }}>
              ✗ Reject
            </Button>
          </Box>
        </Box>
      );
    }

    // ── Step 9: Admin confirms asset return ───────────────────────────────────
    if (status === 'Pending Return' && isAdmin) {
      return (
        <Box sx={{ mt: 2 }}>
          <Alert severity="success" sx={{ mb: 2 }}>Payment approved by Accounts. Please confirm the asset return status.</Alert>
          {repair.invoice_document && (
            <Button component={Link} href={`${API_BASE}/${repair.invoice_document}`} target="_blank"
              variant="outlined" fullWidth sx={{ mb: 2, textTransform: 'none', borderRadius: '10px' }}>
              📄 Download/View Invoice Document
            </Button>
          )}
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: '#0085db' }}>
            Confirm Asset Return
          </Typography>
          <RadioGroup value={returnedToUser} onChange={(e) => setReturnedToUser(e.target.value)} row sx={{ mb: 2 }}>
            <FormControlLabel value="true" control={<Radio />} label="Yes, user received" />
            <FormControlLabel value="false" control={<Radio />} label="No, kept in store" />
          </RadioGroup>
          <TextField fullWidth size="small" label="Notes (Optional)" multiline rows={2}
            value={returnNote} onChange={(e) => setReturnNote(e.target.value)} sx={{ mb: 2 }} />
          <Button fullWidth variant="contained" onClick={handleConfirmReturn} disabled={loading}
            sx={{ borderRadius: '10px', textTransform: 'none', bgcolor: '#0085db' }}>
            {loading ? <CircularProgress size={20} color="inherit" /> : 'Confirm & Complete Repair'}
          </Button>
        </Box>
      );
    }

    // ── Waiting state for other roles ─────────────────────────────────────────
    const waitingMessages = {
      'Manager Approval': 'Waiting for Staff Manager to approve the repair request.',
      'Assigned Approval': 'Waiting for the Assigned By user to approve the repair request.',
      'Pending': repair.accounts_returned_reason
        ? 'Admin is uploading new quotes as requested by Accounts Manager.'
        : 'Waiting for Admin to upload vendor quotes.',
      'Admin Quote Review': 'Admin is selecting the best quote. Please wait.',
      'Quote Review': 'Waiting for the Assigned By user to select and approve a quote.',
      'Accounts Pre-Approval': 'Waiting for Accounts Manager to pre-approve the quote before invoice upload.',
      'Invoice Pending': 'Waiting for Admin to upload the repair invoice.',
      'Accounts Final Approval': 'Invoice submitted. Waiting for Accounts Manager final approval.',
      'Pending Return': 'Payment approved. Waiting for Admin to verify and confirm asset return.',
    };
    return (
      <Box sx={{ mt: 2 }}>
        {/* Show accounts-returned reason to everyone when applicable */}
        {status === 'Pending' && repair.accounts_returned_reason && (
          <Alert severity="warning" sx={{ mb: 2 }} icon={<span>↩</span>}>
            <strong>Returned by Accounts Manager</strong>
            {repair.accounts_returned_by_name && (
              <> ({repair.accounts_returned_by_name})</>
            )}
            {': '}
            {repair.accounts_returned_reason}
          </Alert>
        )}
        <Alert severity="info">
          {waitingMessages[status] || 'Processing...'}
        </Alert>
      </Box>
    );
  };

  const chip = statusChipStyle(status);

  const getRejectedStepIndex = () => {
    if (status !== 'Rejected') return -1;

    const rejectedRole = repair?.rejectedByUser?.role?.toUpperCase();

    // Admin rejected while uploading quotes
    if (rejectedRole === 'ADMIN') {
      return REPAIR_STEPS.findIndex(
        (step) => step.status === 'Pending'
      );
    }

    // Accounts Manager rejected
    if (
      rejectedRole === 'MANAGER' &&
      repair?.accounts_rejected_by
    ) {
      // It can either be at Accounts Pre-Approval or Accounts Final Approval
      if (repair.accounts_approved_by || repair.repair_status === 'Accounts Final Approval' || repair.invoice_document) {
        return REPAIR_STEPS.findIndex(
          (step) => step.status === 'Accounts Final Approval'
        );
      }
      return REPAIR_STEPS.findIndex(
        (step) => step.status === 'Accounts Pre-Approval'
      );
    }

    // Assigned By user rejected
    if (repair?.assigned_by_approved_by === null) {
      return REPAIR_STEPS.findIndex(
        (step) => step.status === 'Assigned Approval'
      );
    }

    // Staff Manager rejected
    return REPAIR_STEPS.findIndex(
      (step) => step.status === 'Manager Approval'
    );
  };

  const rejectedStepIndex = getRejectedStepIndex();

  return (
    <>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"
        PaperProps={{ sx: { borderRadius: '16px', overflow: 'hidden' } }}>

        {/* ── Header ── */}
        <DialogTitle sx={{ p: 0, background: 'linear-gradient(135deg, #0085db 0%, #1e40af 100%)' }}>
          <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Box>
              <Typography variant="h6" fontWeight={700} color="white" sx={{ mb: 0.5 }}>
                Repair Workflow
              </Typography>
              <Typography variant="caption" color="rgba(255,255,255,0.8)">
                Asset: {asset?.assets_code} • {asset?.assets_type}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Chip label={status}
                sx={{ bgcolor: 'rgba(255,255,255,0.15)', color: 'white', fontWeight: 700, fontSize: '11px' }} />
              <IconButton onClick={onClose} sx={{ color: 'white' }}>
                <CloseIcon />
              </IconButton>
            </Box>
          </Box>
        </DialogTitle>

        <DialogContent sx={{ p: 2.5 }}>
          {/* ── Stepper ── */}
          <Box sx={{ mt: 1, mb: 2 }}>
            <Stepper
              activeStep={
                status === 'Rejected'
                  ? rejectedStepIndex
                  : activeStep
              }
              alternativeLabel
              sx={{
                '& .MuiStepLabel-label': { fontSize: '9px', mt: 0.5, whiteSpace: 'pre-line', lineHeight: 1.3 },
                '& .MuiStepIcon-root.Mui-completed': {
                  color: '#0085db',
                },
                '& .MuiStepIcon-root.Mui-active': { color: '#0085db' },
                '& .MuiStepLabel-root.Mui-error .MuiStepIcon-root': { color: '#FA896B' },
              }}>
              {REPAIR_STEPS.map((step, index) => {
                const isRejected = status === 'Rejected';
                const isCompleted = isRejected
                  ? index < rejectedStepIndex
                  : index < activeStep;

                const showRejectedIcon = isRejected && index >= rejectedStepIndex;

                return (
                  <Step
                    key={step.status}
                    completed={isCompleted}
                  >
                    <StepLabel error={showRejectedIcon}>
                      {step.label}
                    </StepLabel>
                  </Step>
                );
              })}
            </Stepper>
          </Box>

          <Divider sx={{ mb: 2 }} />

          {/* ── Issue Summary ── */}
          <Box sx={{ mb: 2, p: 2, bgcolor: '#f8fafc', borderRadius: 2, border: '1px solid #EAEFF4' }}>
            <Typography variant="caption" fontWeight={700} color="#5A6A85" sx={{ textTransform: 'uppercase' }}>
              Issue Description
            </Typography>
            <Typography fontWeight={600} color="#2A3547" sx={{ mt: 0.5 }}>
              {repair.issue_description}
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, mt: 1, flexWrap: 'wrap' }}>
              <Typography variant="caption" color="#5A6A85">
                Raised: {repair.sent_date ? new Date(repair.sent_date).toLocaleDateString('en-GB') : '-'}
              </Typography>
              {repair.repair_vendor && (
                <Typography variant="caption" color="#5A6A85">Vendor: {repair.repair_vendor}</Typography>
              )}
              {repair.repair_cost && (
                <Typography variant="caption" color="#5A6A85">Cost: ₹{repair.repair_cost}</Typography>
              )}
              {repair.approved_quote_index !== null && repair.approved_quote_index !== undefined &&
                repair.quotes?.[repair.approved_quote_index] && (
                  <Typography variant="caption" color="#0085db" fontWeight={600}>
                    Approved: {repair.quotes[repair.approved_quote_index]?.vendor_name}
                    {' '}(₹{repair.quotes[repair.approved_quote_index]?.price})
                  </Typography>
                )}
            </Box>
            {repair.invoice_document && (
              <Box sx={{ mt: 1 }}>
                <Chip label="Invoice ✓" size="small" sx={{ bgcolor: '#EBF9F1', color: '#13DEB9', fontWeight: 600 }}
                  component="a" href={`${API_BASE}/${repair.invoice_document}`} target="_blank" clickable />
              </Box>
            )}
          </Box>

          {/* ── Role-based action panel ── */}
          {renderActionPanel()}
        </DialogContent>

        <DialogActions sx={{ px: 2.5, pb: 2.5, justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {isCreator && (
              <Button onClick={handleSoftDelete} color="error" variant="text" sx={{ textTransform: 'none' }}>
                Remove
              </Button>
            )}
            {isCEO && (
              <Button onClick={handleHardDelete} color="error" variant="text" sx={{ textTransform: 'none' }}>
                Delete Permanently
              </Button>
            )}
          </Box>
          <Button onClick={onClose} variant="outlined" sx={{ borderRadius: '10px', textTransform: 'none' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={rejectDialogOpen} onClose={() => setRejectDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Reject Repair Request</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="#5A6A85" sx={{ mb: 2 }}>
            Please provide a reason. This will be shown to everyone viewing this repair.
          </Typography>
          <TextField
            autoFocus
            fullWidth
            multiline
            rows={3}
            label="Reason for rejection *"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectDialogOpen(false)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={loading || !rejectReason.trim()}
            onClick={() => { setRejectDialogOpen(false); handleReject(); }}
          >
            {loading ? <CircularProgress size={20} color="inherit" /> : 'Confirm Reject'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={confirmDialogOpen}
        onClose={() => {
          if (!loading) {
            setConfirmDialogOpen(false);
            setConfirmAction(null);
          }
        }}
        fullWidth
        maxWidth="xs"
        PaperProps={{
          sx: {
            borderRadius: '16px',
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          {confirmAction === 'hardDelete'
            ? 'Permanently Delete Repair?'
            : 'Remove Repair Request?'}
        </DialogTitle>

        <DialogContent>
          <Typography variant="body2" color="#5A6A85">
            {confirmAction === 'hardDelete'
              ? 'Are you sure you want to permanently delete this repair request? This action cannot be undone.'
              : 'Are you sure you want to remove this repair request from your view? It will remain visible to the CEO.'}
          </Typography>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            variant="outlined"
            onClick={() => {
              setConfirmDialogOpen(false);
              setConfirmAction(null);
            }}
            disabled={loading}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
            }}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmAction}
            disabled={loading}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
            }}
          >
            {loading ? (
              <CircularProgress size={20} color="inherit" />
            ) : confirmAction === 'hardDelete' ? (
              'Delete Permanently'
            ) : (
              'Remove'
            )}
          </Button>
        </DialogActions>
      </Dialog>

    </>


  );
};

export default RepairWorkflowDialog;
