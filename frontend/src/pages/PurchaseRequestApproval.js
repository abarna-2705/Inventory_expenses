import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Paper,
  Typography,
  Card,
  CardContent,
  Grid,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  List,
  ListItem,
  ListItemText,
  Alert,
  CircularProgress,
  Stack,
  Divider,
  IconButton,
  Tooltip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Snackbar,
  Collapse,
  Avatar,
} from '@mui/material';
import {
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  Visibility as ViewIcon,
  PlayArrow as PlayIcon,
  Refresh as RefreshIcon,
  PictureAsPdf as PictureAsPdfIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon,
} from '@mui/icons-material';
import {
  fetchPurchaseRequests,
  approvePurchaseRequest,
  rejectPurchaseRequest,
} from '../store/slices/procurementSlice';
import { procurementAPI } from '../services/api';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import NinjaLogo from '../assets/images/Ninja_media_logo.png';

const PurchaseRequestApproval = () => {
  const dispatch = useDispatch();
  const { purchaseRequests, loading, error } = useSelector((state) => state.procurement);
  const { user } = useSelector((state) => state.auth);

  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [voiceNoteAudio, setVoiceNoteAudio] = useState({});
  const [loadingVoiceNote, setLoadingVoiceNote] = useState({});
  const [expandedRequestId, setExpandedRequestId] = useState(null);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success'
  });

  const handleCloseSnackbar = (event, reason) => {
    if (reason === 'clickaway') return;
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  useEffect(() => {
    dispatch(fetchPurchaseRequests());
  }, [dispatch]);

  const refreshData = useCallback(() => {
    dispatch(fetchPurchaseRequests());
  }, [dispatch]);

  // Derived logic for selected request details
  let allUploadedQuotes = [];
  let approvedQuotes = [];
  let approvedByNames = [];

  if (selectedRequest?.quoteDocument) {
    try {
      const parsed =
        typeof selectedRequest.quoteDocument === "string"
          ? JSON.parse(selectedRequest.quoteDocument)
          : selectedRequest.quoteDocument;

      allUploadedQuotes = parsed?.quotes || [];
      approvedQuotes = parsed?.quotes?.filter((q) => q.status === "ACCOUNTS_APPROVED") || [];

    } catch (err) {
      console.error("Invalid quoteDocument JSON", err);
    }
  }

  if (selectedRequest?.approvals?.length) {
    approvedByNames = selectedRequest.approvals
      .filter((a) => a.status === "APPROVED")
      .map((a) =>
        a.approver
          ? `${a.approver.firstName} ${a.approver.lastName}`
          : null
      )
      .filter(Boolean);
  }

  const quoteApprovedRequests = (purchaseRequests || []).filter((request) => {
    return request.status === 'QUOTE_APPROVED';
  });

  const rejectedRequests = (purchaseRequests || []).filter((request) => {
    return request.approvals?.some(
      (approval) => approval.approverId === user?.id && approval.status === 'REJECTED'
    );
  });

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount || 0);
  };

  const getPriorityColor = (priority) => {
    const colors = {
      LOW: 'info',
      MEDIUM: 'warning',
      HIGH: 'error',
      URGENT: 'error',
    };
    return colors[priority?.toUpperCase()] || 'default';
  };

  const getApprovalLevelName = (level, approver) => {
    const role = approver?.role?.toUpperCase();
    if (role === 'CEO') return 'CEO';
    if (role === 'ADMIN') return 'Admin';
    if (role === 'MANAGER') {
      const dept = approver?.department || '';
      if (/accounts|finance/i.test(dept)) return 'Finance';
      return 'Manager';
    }
    if (role === 'STAFF') return 'Staff';

    const levelMap = { 1: 'Manager', 2: 'Admin', 3: 'CEO', 4: 'Manager', 5: 'Finance', 6: 'CEO' };
    return levelMap[level] || `Step ${level}`;
  };

  const handleViewDetails = (request) => {
    setSelectedRequest(request);
    setDetailsOpen(true);
  };

  const handleCloseDetails = () => {
    setDetailsOpen(false);
    setSelectedRequest(null);
  };

  const handleOpenApprove = (request) => {
    setSelectedRequest(request);
    setApproveDialogOpen(true);
    setActionError('');
  };

  const handleCloseApprove = () => {
    setApproveDialogOpen(false);
    setSelectedRequest(null);
    setActionError('');
  };

  const handleOpenReject = (request) => {
    setSelectedRequest(request);
    setRejectDialogOpen(true);
    setRejectionReason('');
    setActionError('');
  };

  const handleCloseReject = () => {
    setRejectDialogOpen(false);
    setSelectedRequest(null);
    setRejectionReason('');
    setActionError('');
  };

  const handleDownloadPDF = async (requestToDownload = selectedRequest) => {
    if (!requestToDownload) return;

    try {
      const doc = new jsPDF("p", "mm", "a4");
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 15;
      const colWidth = (pageWidth - margin * 3) / 2;
      let yPosition = margin;

      /* ---------------- LOGO SECTION ---------------- */
      try {
        doc.addImage(NinjaLogo, "PNG", pageWidth - 40, 5, 25, 25);
      } catch (err) {
        console.error("Logo failed to load for PDF");
      }

      /* ---------------- TITLE ---------------- */
      doc.setFontSize(18);
      doc.setTextColor(41, 128, 185);
      doc.setFont(undefined, "bold");
      doc.text("Purchase Request Report", margin, yPosition);
      yPosition += 10;

      doc.setFontSize(11);
      doc.setTextColor(100, 100, 100);
      doc.setFont(undefined, "normal");
      doc.text("Ninja Media Procurement System", margin, yPosition);
      yPosition += 8;

      doc.setDrawColor(41, 128, 185);
      doc.line(margin, yPosition, pageWidth - margin, yPosition);
      yPosition += 10;

      /* ---------------- BASIC DETAILS ---------------- */
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.setFont(undefined, "bold");
      doc.text("Request Details", margin, yPosition);
      yPosition += 8;

      const leftCol = [
        ["PR Number:", requestToDownload.prNumber || `PR-${requestToDownload.id}`],
        ["Department:", requestToDownload.department || "-"],
        ["Priority:", requestToDownload.priority || "-"],
        ["Requested By:", `${requestToDownload.requester?.firstName || ""} ${requestToDownload.requester?.lastName || ""}`],
      ];

      const rightCol = [
        ["Created At:", formatDateTime(requestToDownload.createdAt || requestToDownload.created_at)],
        ["Required Date:", formatDate(requestToDownload.requiredDate)],
        ["Total Amount:", formatCurrency(requestToDownload.totalAmount)],
        ["Status:", requestToDownload.status || "-"],
      ];

      const startY = yPosition;
      leftCol.forEach(([l, v], i) => {
        doc.setFont(undefined, "bold");
        doc.text(l, margin, startY + i * 7);
        doc.setFont(undefined, "normal");
        doc.text(String(v), margin + 35, startY + i * 7);
      });

      rightCol.forEach(([l, v], i) => {
        doc.setFont(undefined, "bold");
        doc.text(l, margin + colWidth + 15, startY + i * 7);
        doc.setFont(undefined, "normal");
        doc.text(String(v), margin + colWidth + 50, startY + i * 7);
      });

      yPosition = startY + 35;

      /* ---------------- ITEMS TABLE ---------------- */
      doc.setFont(undefined, "bold");
      doc.text("Items", margin, yPosition);
      yPosition += 5;

      const itemRows = (requestToDownload.items || []).map((it, i) => [
        i + 1,
        it.itemDescription,
        it.quantity,
        formatCurrency(it.unitPrice),
        formatCurrency(it.totalAmount)
      ]);

      autoTable(doc, {
        startY: yPosition,
        head: [["S.No", "Description", "Qty", "Unit Price", "Total"]],
        body: itemRows,
        theme: "grid",
        headStyles: { fillColor: [41, 128, 185] },
        styles: { fontSize: 9 }
      });

      yPosition = doc.lastAutoTable.finalY + 10;

      /* ---------------- APPROVAL WORKFLOW ---------------- */
      doc.setFont(undefined, "bold");
      doc.text("Approval History", margin, yPosition);
      yPosition += 8;

      const approvals = [...(requestToDownload.approvals || [])].sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0));
      approvals.forEach((app) => {
        if (yPosition > pageHeight - 20) { doc.addPage(); yPosition = margin; }
        doc.setFont(undefined, "bold");
        doc.text(`${getApprovalLevelName(app.approvalLevel, app.approver)}: ${app.approver?.firstName} ${app.approver?.lastName}`, margin, yPosition);
        doc.setFont(undefined, "normal");
        doc.text(`Status: ${app.status} ${app.decidedAt ? `- ${formatDateTime(app.decidedAt)}` : ""}`, margin + 5, yPosition + 5);
        yPosition += 12;
      });

      doc.save(`${requestToDownload.prNumber || 'PR'}_Report.pdf`);
    } catch (err) {
      console.error("PDF Fail", err);
      setSnackbar({ open: true, message: "Failed to generate PDF", severity: 'error' });
    }
  };

  const handleApprove = async () => {
    if (!selectedRequest) return;
    setActionLoading(true);
    setActionError('');
    try {
      await dispatch(approvePurchaseRequest(selectedRequest.id)).unwrap();
      handleCloseApprove();
      dispatch(fetchPurchaseRequests());
      setSnackbar({ open: true, message: "Purchase request approved successfully", severity: 'success' });
    } catch (err) {
      setActionError(err.message || 'Failed to approve');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest || !rejectionReason.trim()) return;
    setActionLoading(true);
    setActionError('');
    try {
      await dispatch(rejectPurchaseRequest({ id: selectedRequest.id, rejectionReason: rejectionReason.trim() })).unwrap();
      handleCloseReject();
      dispatch(fetchPurchaseRequests());
      setSnackbar({ open: true, message: "Purchase request rejected", severity: 'error' });
    } catch (err) {
      setActionError(err.message || 'Failed to reject');
    } finally {
      setActionLoading(false);
    }
  };

  const renderResponsiveTable = (data) => {
    return (
      <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
        <Table sx={{ minWidth: { xs: 300, md: 800 } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>#</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>PR Number</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Department</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Requested By</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Priority</TableCell>
              <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '11px', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none' }}>Amount</TableCell>
              <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', pr: 3 }}>Actions</TableCell>
              <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, bgcolor: '#0085db !important', color: 'white !important', py: 2.5, borderBottom: 'none', width: 40 }}></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((request, index) => {
              const isExpanded = expandedRequestId === request.id;
              const userApproval = request.approvals?.find((a) => a.approverId === user?.id);
              const canApprove = userApproval?.status === 'PENDING';

              return (
                <React.Fragment key={request.id}>
                  <TableRow hover>
                    <TableCell sx={{ fontSize: '0.75rem' }}>{index + 1}</TableCell>
                    <TableCell sx={{ fontWeight: 600, color: '#1e40af', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                      {request.prNumber || `PR-${request.id}`}
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      {request.department || 'N/A'}
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      {request.requester ? `${request.requester.firstName} ${request.requester.lastName}` : 'Unknown'}
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      <Chip label={request.priority} size="small" color={getPriorityColor(request.priority)} sx={{ fontWeight: 700 }} />
                    </TableCell>
                    <TableCell sx={{ fontWeight: 700, color: '#10b981', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                      {formatCurrency(request.totalAmount)}
                    </TableCell>
                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Tooltip title="View Details">
                          <IconButton size="small" onClick={() => handleViewDetails(request)}>
                            <ViewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {canApprove && (
                          <>
                            <Tooltip title="Approve">
                              <IconButton size="small" color="success" onClick={() => handleOpenApprove(request)}>
                                <ApproveIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Reject">
                              <IconButton size="small" color="error" onClick={() => handleOpenReject(request)}>
                                <RejectIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                        <Tooltip title="Download PDF">
                          <IconButton size="small" color="primary" onClick={() => handleDownloadPDF(request)}>
                            <PictureAsPdfIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                    <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                      <IconButton size="small" onClick={() => setExpandedRequestId(isExpanded ? null : request.id)}>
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
                              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Department</Typography>
                              <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{request.department || 'N/A'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Priority</Typography>
                              <Box sx={{ mt: 0.5 }}>
                                <Chip label={request.priority} size="small" color={getPriorityColor(request.priority)} sx={{ fontWeight: 700 }} />
                              </Box>
                            </Grid>
                            <Grid item xs={12}>
                              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Requested By</Typography>
                              <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>
                                {request.requester ? `${request.requester.firstName} ${request.requester.lastName}` : 'Unknown'}
                              </Typography>
                            </Grid>
                            <Grid item xs={12}>
                              <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 800, textTransform: 'uppercase', mb: 1, display: 'block' }}>Actions</Typography>
                              <Stack direction="row" spacing={1}>
                                <Button size="small" variant="outlined" sx={{ textTransform: 'none', fontWeight: 700, borderColor: '#0085db', color: '#0085db' }} onClick={() => handleViewDetails(request)} startIcon={<ViewIcon sx={{ fontSize: 14 }} />}>Details</Button>
                                {canApprove && (
                                  <>
                                    <Button size="small" variant="contained" color="success" sx={{ textTransform: 'none', fontWeight: 700 }} onClick={() => handleOpenApprove(request)} startIcon={<ApproveIcon sx={{ fontSize: 14 }} />}>Approve</Button>
                                    <Button size="small" variant="contained" color="error" sx={{ textTransform: 'none', fontWeight: 700 }} onClick={() => handleOpenReject(request)} startIcon={<RejectIcon sx={{ fontSize: 14 }} />}>Reject</Button>
                                  </>
                                )}
                                <Button size="small" variant="outlined" color="primary" sx={{ textTransform: 'none', fontWeight: 700 }} onClick={() => handleDownloadPDF(request)} startIcon={<PictureAsPdfIcon sx={{ fontSize: 14 }} />}>PDF</Button>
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
      </TableContainer>
    );
  };

  const pendingRequests = (purchaseRequests || []).filter((request) => {
    return request.approvals?.some(
      (approval) => approval.approverId === user?.id && approval.status === 'PENDING'
    );
  });

  return (
    <Box sx={{ p: { xs: 2.5, md: 3 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, color: '#1e293b' }}>
          Purchase Request Approvals
        </Typography>
        <Tooltip title="Refresh Data">
          <IconButton onClick={refreshData} disabled={loading}>
            <RefreshIcon />
          </IconButton>
        </Tooltip>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }}>
          {error}
        </Alert>
      )}

      {loading && purchaseRequests.length === 0 ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Box sx={{ mb: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, color: '#475569' }}>
              Pending My Approval ({pendingRequests.length})
            </Typography>
            {pendingRequests.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: '12px' }}>
                No purchase requests pending your approval.
              </Alert>
            ) : (
              renderResponsiveTable(pendingRequests)
            )}
          </Box>

          <Box sx={{ mb: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, color: '#475569' }}>
              Rejected Requests ({rejectedRequests.length})
            </Typography>
            {rejectedRequests.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: '12px' }}>
                No rejected purchase requests.
              </Alert>
            ) : (
              renderResponsiveTable(rejectedRequests)
            )}
          </Box>

          <Box sx={{ mb: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, color: '#475569' }}>
              Quote Approved ({quoteApprovedRequests.length})
            </Typography>
            {quoteApprovedRequests.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: '12px' }}>
                No quote approved requests.
              </Alert>
            ) : (
              renderResponsiveTable(quoteApprovedRequests)
            )}
          </Box>
        </>
      )}

      {/* Details Dialog */}
      <Dialog open={detailsOpen} onClose={handleCloseDetails} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
        <DialogTitle sx={{ fontWeight: 800, color: '#1e3a8a', borderBottom: '1px solid #e2e8f0', py: 2 }}>
          Purchase Request Details - {selectedRequest?.prNumber || `PR-${selectedRequest?.id}`}
        </DialogTitle>
        <DialogContent dividers sx={{ py: 3 }}>
          {selectedRequest && (
            <Box sx={{ position: "relative" }}>
              <Box
                component="img"
                src={NinjaLogo}
                alt="Ninja Logo"
                sx={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  height: 60,
                  objectFit: "contain",
                  opacity: 0.8,
                  display: { xs: 'none', sm: 'block' }
                }}
              />
              <Grid container spacing={3}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
                    Department
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>{selectedRequest.department}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
                    Priority
                  </Typography>
                  <Box sx={{ mt: 0.5 }}>
                    <Chip label={selectedRequest.priority} color={getPriorityColor(selectedRequest.priority)} size="small" sx={{ fontWeight: 700 }} />
                  </Box>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
                    Requested By
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>
                    {selectedRequest.requester ? `${selectedRequest.requester.firstName} ${selectedRequest.requester.lastName}` : 'Unknown'}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
                    Created Date
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>{formatDateTime(selectedRequest.createdAt || selectedRequest.created_at)}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
                    Required Date
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>{formatDate(selectedRequest.requiredDate)}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
                    Total Estimated Amount
                  </Typography>
                  <Typography variant="h6" color="primary" sx={{ fontWeight: 800 }}>
                    {formatCurrency(selectedRequest.totalAmount)}
                  </Typography>
                </Grid>
              </Grid>

              <Divider sx={{ my: 3 }} />

              <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, color: '#1e293b' }}>
                Items List
              </Typography>
              <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f1f5f9' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Description</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Qty</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Estimated Price</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Total</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedRequest.items?.map((item, idx) => (
                      <TableRow key={idx}>
                        <TableCell>{item.itemDescription}</TableCell>
                        <TableCell align="right">{item.quantity}</TableCell>
                        <TableCell align="right">{formatCurrency(item.unitPrice)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{formatCurrency(item.totalAmount)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ bgcolor: '#f8fafc' }}>
                      <TableCell colSpan={3} sx={{ fontWeight: 800 }}>Grand Total</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: '#0085db' }}>{formatCurrency(selectedRequest.totalAmount)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>

              <Divider sx={{ my: 3 }} />

              <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, color: '#1e293b' }}>
                Approval Status
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {selectedRequest.approvals?.slice().sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0)).map((approval, idx) => (
                  <Paper 
                    key={idx} 
                    elevation={0} 
                    sx={{ 
                      p: 2, 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      bgcolor: approval.status === 'APPROVED' ? '#f0fdf4' : approval.status === 'REJECTED' ? '#fef2f2' : '#fffbeb',
                      borderRadius: '12px',
                      border: '1px solid',
                      borderColor: approval.status === 'APPROVED' ? '#dcfce7' : approval.status === 'REJECTED' ? '#fee2e2' : '#fef3c7'
                    }}
                  >
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        Level {approval.approvalLevel}: {getApprovalLevelName(approval.approvalLevel, approval.approver)}
                      </Typography>
                      <Chip label={approval.status} size="small" color={approval.status === 'APPROVED' ? 'success' : approval.status === 'REJECTED' ? 'error' : 'warning'} />
                    </Box>
                  </Paper>
                ))}
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, bgcolor: '#f8fafc' }}>
          <Button variant="contained" onClick={() => handleDownloadPDF()} startIcon={<PictureAsPdfIcon />}>PDF</Button>
          <Button onClick={handleCloseDetails}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={approveDialogOpen} onClose={handleCloseApprove} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>Approve Purchase Request</DialogTitle>
        <DialogContent>
          {actionError && <Alert severity="error" sx={{ mb: 2 }}>{actionError}</Alert>}
          <Typography>Are you sure you want to approve PR <strong>{selectedRequest?.prNumber}</strong>?</Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseApprove} disabled={actionLoading}>Cancel</Button>
          <Button onClick={handleApprove} variant="contained" color="success" disabled={actionLoading}>Approve</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={rejectDialogOpen} onClose={handleCloseReject} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>Reject Purchase Request</DialogTitle>
        <DialogContent>
          {actionError && <Alert severity="error" sx={{ mb: 2 }}>{actionError}</Alert>}
          <TextField fullWidth multiline rows={4} label="Rejection Reason" value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} helperText="Minimum 10 characters" sx={{ mt: 2 }} />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseReject} disabled={actionLoading}>Cancel</Button>
          <Button onClick={handleReject} variant="contained" color="error" disabled={actionLoading || rejectionReason.trim().length < 10}>Reject</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={handleCloseSnackbar}>
        <Alert severity={snackbar.severity} sx={{ width: '100%', borderRadius: '12px' }}>{snackbar.message}</Alert>
      </Snackbar>
    </Box >
  );
};

export default React.memo(PurchaseRequestApproval);
