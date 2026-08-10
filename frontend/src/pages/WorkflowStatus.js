import React, { useEffect, useState } from 'react';
import {
  Grid,
  Paper,
  Box,
  Typography,
  Chip,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Alert,
  Tooltip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  IconButton,
  Badge,
  useMediaQuery,
  useTheme,
  Select,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup
} from '@mui/material';
import { useDispatch } from 'react-redux';
import {
  fetchProcurementWorkflow,
  fetchPurchaseRequestApprovers,
  fetchProducts,
  fetchPurchaseOrders
} from '../store/slices/procurementSlice';
import { useSelector } from 'react-redux';
import api, { chatAPI } from '../services/api';
import ChatIcon from '@mui/icons-material/Chat';
import DescriptionIcon from '@mui/icons-material/Description';
import CloseIcon from '@mui/icons-material/Close';

const workflowSteps = [
  'PR Created',
  'PR Approved',
  'Quote',
  'Quote Approved',
  'PO',
  'PO Approved',
  'Product'
];

const statusFilterOptions = [
  'SUBMITTED',
  'APPROVED',
  'QUOTE_PENDING',
  'QUOTE_SUBMITTED',
  'QUOTE_APPROVED',
  'PO_CREATED',
  'PO_PENDING',
  'ORDERED',
  'PRODUCT_RECEIVED',
  'PRODUCT DELIVERED',
  'QUOTE_REJECTED',
  'REJECTED',
  'PO_REJECTED'
];

const WorkflowStatus = () => {

  const dispatch = useDispatch();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isUltraCompact = useMediaQuery('(max-width:320px)');

  const [open, setOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionUsers, setMentionUsers] = useState([]);
  const [showMentionBox, setShowMentionBox] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [prNumberFilter, setPrNumberFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [itemFilter, setItemFilter] = useState('');
  const [unreadCounts, setUnreadCounts] = useState({});

  // --- NEW filters ---
  const [progressFilter, setProgressFilter] = useState(''); // '', 'PENDING', 'DELIVERED'
  const [ownerFilter, setOwnerFilter] = useState('');       // '', 'MINE', 'STAFF', 'APPROVER'

  // --- Selectors MUST come before anything that uses `user` ---
  const { purchaseRequests, purchaseOrders, products } = useSelector((state) => state.procurement);
  const { user } = useSelector((state) => state.auth);

  const userRoleUpper = (user?.role || '').toUpperCase();
  const userDeptUpper = (user?.department || '').toUpperCase();
  const isAccountsUser = userDeptUpper.includes('ACCOUNTS');
  const isElevatedRole = userRoleUpper === 'ADMIN' || userRoleUpper === 'CEO' || isAccountsUser;
  const isManagerRole = userRoleUpper === 'MANAGER';

  const isRequestApprover = (req) =>
    Array.isArray(req.approvals) &&
    req.approvals.some((a) => Number(a.approver?.id) === Number(user?.id));

  const ownerFilterOptions = React.useMemo(() => {
    if (!user) return [];
    if (isElevatedRole) {
      return [
        { value: '', label: 'All PRs' },
        { value: 'MINE', label: 'Created By Me' },
        { value: 'APPROVER', label: 'Approved / Pending My Approval' },
      ];
    }
    if (isManagerRole) {
      return [
        { value: '', label: 'All (Dept + Mine)' },
        { value: 'MINE', label: 'Created By Me' },
        { value: 'STAFF', label: 'My Department Staff' },
        { value: 'APPROVER', label: 'Approved By Me' },
      ];
    }
    return [];
  }, [user, isElevatedRole, isManagerRole]);

  const roleScopedRequests = React.useMemo(() => {
    let requests = purchaseRequests || [];

    if (user) {
      const userRole = (user.role || '').toUpperCase();
      const userDept = (user.department || '').toUpperCase();
      const isAccounts = userDept.includes('ACCOUNTS');

      if (userRole === 'ADMIN' || userRole === 'CEO' || isAccounts) {
        // Can see all PRs - no filter needed
      } else if (userRole === 'MANAGER') {
        requests = requests.filter(req =>
          Number(req.requesterId || req.requestedBy) === Number(user.id) ||
          (req.department || '').toUpperCase() === userDept
        );
      } else {
        requests = requests.filter(req => Number(req.requesterId || req.requestedBy) === Number(user.id));
      }
    }

    return requests;
  }, [purchaseRequests, user]);

  const departmentOptions = React.useMemo(() => {
    return Array.from(
      new Set(
        roleScopedRequests
          .map((req) => (req.department || '').trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [roleScopedRequests]);

  const prNumberOptions = React.useMemo(() => {
    return Array.from(
      new Set(
        roleScopedRequests
          .map((req) => (req.prNumber || `PR-${req.id}`).trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [roleScopedRequests]);

  const itemOptions = React.useMemo(() => {
    return Array.from(
      new Set(
        roleScopedRequests
          .flatMap((req) => (Array.isArray(req.items) ? req.items : []))
          .map((item) => (item.itemDescription || '').trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [roleScopedRequests]);

  const filteredRequests = React.useMemo(() => {
    let requests = [...roleScopedRequests];

    const getDisplayStatusForFilter = (request) => {
      const isDelivered = products?.some(
        (p) => Number(p.pr_id) === Number(request.id) && p.status === 'DELIVERED'
      );
      if (isDelivered) return 'PRODUCT DELIVERED';

      const po = purchaseOrders?.find((item) => Number(item.prId) === Number(request.id));
      if (po) {
        if (po.status === 'PENDING') return 'PO_PENDING';
        if (po.status === 'ORDERED') return 'ORDERED';
        if (po.status === 'REJECTED') return 'PO_REJECTED';
      }

      return request.status;
    };

    if (departmentFilter) {
      requests = requests.filter(
        (req) => (req.department || '').toUpperCase() === departmentFilter.toUpperCase()
      );
    }

    if (prNumberFilter) {
      requests = requests.filter((req) => (req.prNumber || `PR-${req.id}`) === prNumberFilter);
    }

    if (statusFilter) {
      requests = requests.filter((req) => getDisplayStatusForFilter(req) === statusFilter);
    }

    if (itemFilter) {
      requests = requests.filter((req) =>
        Array.isArray(req.items) &&
        req.items.some((item) =>
          (item.itemDescription || '').toLowerCase() === itemFilter.toLowerCase()
        )
      );
    }

    if (progressFilter === 'DELIVERED') {
      requests = requests.filter((req) => getDisplayStatusForFilter(req) === 'PRODUCT DELIVERED');
    } else if (progressFilter === 'PENDING') {
      requests = requests.filter((req) => getDisplayStatusForFilter(req) !== 'PRODUCT DELIVERED');
    }

    if (ownerFilter === 'MINE') {
      requests = requests.filter((req) => Number(req.requesterId || req.requestedBy) === Number(user.id));
    } else if (ownerFilter === 'STAFF') {
      requests = requests.filter((req) =>
        Number(req.requesterId || req.requestedBy) !== Number(user.id) &&
        (req.department || '').toUpperCase() === userDeptUpper
      );
    } else if (ownerFilter === 'APPROVER') {
      requests = requests.filter(isRequestApprover);
    }

    return requests;
  }, [
    roleScopedRequests,
    departmentFilter,
    prNumberFilter,
    statusFilter,
    itemFilter,
    progressFilter,
    ownerFilter,
    purchaseOrders,
    products,
    user
  ]);

  const fetchUnreadCounts = async () => {
    try {
      const res = await chatAPI.getUnreadCounts();
      setUnreadCounts(res.data);
    } catch (error) {
      console.error('Failed to fetch unread counts:', error);
    }
  };

  useEffect(() => {
    dispatch(fetchProcurementWorkflow());
    dispatch(fetchPurchaseOrders());
    dispatch(fetchPurchaseRequestApprovers());
    dispatch(fetchProducts());
    fetchUnreadCounts();

    const interval = setInterval(() => {
      dispatch(fetchProcurementWorkflow());
      dispatch(fetchPurchaseOrders());
      fetchUnreadCounts();
    }, 30000);

    return () => clearInterval(interval);
  }, [dispatch]);

  const handleOpen = async (request) => {
    setSelectedRequest(request);
    setOpen(true);
    setNewMessage('');

    // Mark as read immediately when opening
    try {
      await chatAPI.markAsRead(request.id);
      setUnreadCounts(prev => ({ ...prev, [request.id]: 0 }));
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }

    const res = await api.get(`/chat/${request.id}`);
    setChatMessages(res.data);
  };

  useEffect(() => {
    let chatInterval;
    if (open && selectedRequest) {
      chatInterval = setInterval(async () => {
        try {
          const res = await api.get(`/chat/${selectedRequest.id}`);
          setChatMessages(res.data);
        } catch (error) {
          console.error("Chat poll error:", error);
        }
      }, 5000);
    }
    return () => clearInterval(chatInterval);
  }, [open, selectedRequest]);

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    try {
      const res = await api.post(
        `/chat/${selectedRequest.id}`,
        { message: newMessage }
      );

      setChatMessages(prev => [...prev, res.data]);
      setNewMessage('');
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setSelectedRequest(null);
  };

  const toValidDate = (rawDate) => {
    if (!rawDate) return null;
    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const formatWorkflowDate = (rawDate) => {
    const validDate = toValidDate(rawDate);
    if (!validDate) return 'Date not available';
    return validDate.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDecisionDate = (approval) => {
    if (!approval) return null;
    return toValidDate(approval.decidedAt || approval.updatedAt || approval.createdAt);
  };

  const getActiveStep = (status) => {
    switch (status) {
      case 'SUBMITTED':
        return 0;
      case 'APPROVED':
      case 'QUOTE_PENDING':
        return 1;
      case 'QUOTE_SUBMITTED':
        return 2;
      case 'QUOTE_APPROVED':
        return 4;
      case 'PO_CREATED':
      case 'PO_PENDING':
        return 5;
      case 'ORDERED':
        return 6;
      case 'PRODUCT_RECEIVED':
      case 'PRODUCT DELIVERED':
        return 7;
      case 'QUOTE_REJECTED':
        return 2;
      case 'REJECTED':
        return 0;
      case 'PO_REJECTED':
        return 4;
      default:
        return 0;
    }
  };

  const getPRApprovalFlow = (request) => {
    if (!request.approvals?.length) return [];

    const quoteUploadedAt = toValidDate(request.quoteUploadedAt);
    const hasValidQuoteUploadDate = !!quoteUploadedAt;

    return [...request.approvals]
      .filter((a) => a.approvalLevel === 1 || a.approvalLevel === 2)
      .filter((a) => {
        if (!hasValidQuoteUploadDate) {
          // No upload timestamp: keep legacy behavior but hide quote-stage negotiation rows from PR stage.
          return a.status !== 'NEGOTIATED';
        }
        const decisionDate = getDecisionDate(a);
        if (!decisionDate) return true;
        return decisionDate < quoteUploadedAt;
      })
      .sort((a, b) => {
        const aDate = getDecisionDate(a);
        const bDate = getDecisionDate(b);
        if (aDate && bDate) return aDate - bDate;
        return (a.approvalLevel || 0) - (b.approvalLevel || 0);
      })
      .map((approval) => ({
        role: approval.approver?.role,
        name: `${approval.approver?.firstName} ${approval.approver?.lastName}`,
        status: approval.status,
        date: approval.decidedAt || approval.updatedAt || approval.createdAt
      }));
  };

  const getQuoteApprovalFlow = (request) => {
    if (!request.approvals?.length) return [];

    const quoteUploadedAt = toValidDate(request.quoteUploadedAt);
    const hasValidQuoteUploadDate = !!quoteUploadedAt;

    return [...request.approvals]
      .filter((a) => a.approvalLevel >= 1)
      .filter((a) => {
        if (!hasValidQuoteUploadDate) return true;
        const decisionDate = getDecisionDate(a);
        if (!decisionDate) return false;
        return decisionDate >= quoteUploadedAt;
      })
      .sort((a, b) => {
        const aDate = getDecisionDate(a);
        const bDate = getDecisionDate(b);
        if (aDate && bDate) return aDate - bDate;
        return (a.approvalLevel || 0) - (b.approvalLevel || 0);
      })
      .map((approval) => ({
        name: `${approval.approver?.firstName} ${approval.approver?.lastName}`,
        role: approval.approver?.role,
        status: approval.status,
        date: approval.decidedAt || approval.updatedAt || approval.createdAt
      }));
  };

  const getQuoteApprovedDate = (request) => {
    if (!request?.approvals?.length) {
      return request?.approvedAt || request?.updatedAt || null;
    }

    const quoteUploadedAt = toValidDate(request.quoteUploadedAt);

    const quoteApprovals = request.approvals
      .filter((approval) => approval.status === 'APPROVED')
      .filter((approval) => {
        const decisionDate = getDecisionDate(approval);
        if (!decisionDate) return false;
        if (!quoteUploadedAt) return true;
        return decisionDate >= quoteUploadedAt;
      })
      .sort((a, b) => {
        const aDate = getDecisionDate(a);
        const bDate = getDecisionDate(b);
        if (aDate && bDate) return bDate - aDate;
        return (b.approvalLevel || 0) - (a.approvalLevel || 0);
      });

    const latest = quoteApprovals[0];
    return latest?.decidedAt || latest?.updatedAt || latest?.createdAt || request?.updatedAt || null;
  };

  const getProductTimeline = (prId) => {
    const prProducts = (products || []).filter((p) => Number(p.pr_id) === Number(prId));
    if (!prProducts.length) return [];

    const validCreatedDates = prProducts
      .map((p) => toValidDate(p.createdAt || p.created_at))
      .filter(Boolean)
      .sort((a, b) => a - b);

    const deliveredDates = prProducts
      .filter((p) => p.status === 'DELIVERED')
      .map((p) => toValidDate(p.delivered_at || p.deliveredAt || p.updatedAt || p.createdAt))
      .filter(Boolean)
      .sort((a, b) => b - a);

    const timeline = [];

    if (validCreatedDates.length) {
      timeline.push({
        label: 'Product Created',
        date: validCreatedDates[0]
      });
    }

    if (deliveredDates.length) {
      timeline.push({
        label: 'Product Delivered',
        date: deliveredDates[0]
      });
    }

    return timeline;
  };

  const getPOForPR = (prId) => {
    return purchaseOrders?.find(po => Number(po.prId) === Number(prId));
  };

  const getPOPendingCount = (prId) => {
    const po = getPOForPR(prId);
    if (!po?.approvals?.length) return 0;
    return po.approvals.filter(a => a.status === "PENDING").length;
  };

  const isProductDelivered = (prId) => {
    return products?.some(p => Number(p.pr_id) === Number(prId) && p.status === 'DELIVERED');
  };

  const getDisplayStatus = (request) => {
    if (isProductDelivered(request.id)) return "PRODUCT DELIVERED";
    const po = getPOForPR(request.id);
    if (po) {
      if (po.status === "PENDING") return "PO_PENDING";
      if (po.status === "ORDERED") return "ORDERED";
      if (po.status === "REJECTED") return "PO_REJECTED";
    }
    return request.status;
  };


  const handleMessageChange = (e) => {
    const value = e.target.value;
    setNewMessage(value);
    const match = value.match(/@(\w*)$/);
    if (match) {
      const query = match[1];
      setMentionQuery(query);
      setShowMentionBox(true);
      fetchUsers(query);
    } else {
      setShowMentionBox(false);
    }
  };

  const fetchUsers = async (query) => {
    const res = await api.get(`/chat/users/search?query=${query}`);
    setMentionUsers(res.data);
  };

  const selectMention = (user) => {
    const mentionToken = user.username || user.firstName;
    const updatedText = newMessage.replace(/@[\w.-]*$/, `@${mentionToken} `);
    setNewMessage(updatedText);
    setShowMentionBox(false);
  };

  const formatMessage = (text) => {
    const parts = text.split(/(@\w+)/g);
    return parts.map((part, index) => {
      if (part.startsWith('@')) {
        return (
          <span key={index} style={{ color: '#1976d2', fontWeight: 600 }}>
            {part}
          </span>
        );
      }
      return part;
    });
  };

  if (!purchaseRequests.length) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          py: 12,
          opacity: 0.8
        }}
      >
        <img
          src={`${process.env.PUBLIC_URL}/assets/Nodata.svg`}
          alt="No Data"
          style={{ width: '140px', height: '140px', marginBottom: '16px' }}
        />
        <Typography variant="h6" sx={{ fontWeight: 600, color: 'text.secondary', mb: 1 }}>
          No Workflow Data
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Submit a purchase request to track workflow progress here.
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 1.5,
          mb: 2
        }}
      >
        <ToggleButtonGroup
          size="small"
          exclusive
          value={progressFilter}
          onChange={(e, val) => setProgressFilter(val ?? '')}
          sx={{
            width: '100%',
            '& .MuiToggleButton-root': {
              flex: 1,
              borderRadius: '8px !important',
            }
          }}
        >
          <ToggleButton value="" sx={{ m: 1 }}>All</ToggleButton>
          <ToggleButton value="PENDING" sx={{ m: 1 }}>Pending</ToggleButton>
          <ToggleButton value="DELIVERED" sx={{ m: 1 }}>Product Received</ToggleButton>
        </ToggleButtonGroup>

        {ownerFilterOptions.length > 0 && (
          <Select
            size="small"
            displayEmpty
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            sx={{ width: '100%', borderRadius: '8px', backgroundColor: 'white' }}
          >
            {ownerFilterOptions.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
            ))}
          </Select>
        )}
      </Box>
      <Box
        sx={{
          mb: 3,
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(2, minmax(220px, 1fr))',
            md: 'repeat(4, minmax(180px, 1fr))'
          }
        }}
      >

        <Select
          size="small"
          displayEmpty
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          sx={{
            width: '100%',
            borderRadius: '8px',
            backgroundColor: 'white'
          }}
        >
          <MenuItem value="">All Departments</MenuItem>
          {departmentOptions.map((department) => (
            <MenuItem key={department} value={department}>{department}</MenuItem>
          ))}
        </Select>

        <Select
          size="small"
          displayEmpty
          value={prNumberFilter}
          onChange={(e) => setPrNumberFilter(e.target.value)}
          sx={{
            width: '100%',
            borderRadius: '8px',
            backgroundColor: 'white'
          }}
        >
          <MenuItem value="">All PR Numbers</MenuItem>
          {prNumberOptions.map((prNumber) => (
            <MenuItem key={prNumber} value={prNumber}>{prNumber}</MenuItem>
          ))}
        </Select>

        <Select
          size="small"
          displayEmpty
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          sx={{
            width: '100%',
            borderRadius: '8px',
            backgroundColor: 'white'
          }}
        >
          <MenuItem value="">All Status</MenuItem>
          {statusFilterOptions.map((status) => (
            <MenuItem key={status} value={status}>{status}</MenuItem>
          ))}
        </Select>

        <Select
          size="small"
          displayEmpty
          value={itemFilter}
          onChange={(e) => setItemFilter(e.target.value)}
          sx={{
            width: '100%',
            borderRadius: '8px',
            backgroundColor: 'white',
          }}
        >
          <MenuItem value="">All Items</MenuItem>
          {itemOptions.map((name) => (
            <MenuItem key={name} value={name}>{name}</MenuItem>
          ))}
        </Select>


      </Box>

      {filteredRequests.length === 0 ? (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            py: 12,
            opacity: 0.8
          }}
        >
          <img
            src={`${process.env.PUBLIC_URL}/assets/Nodata.svg`}
            alt="No Data"
            style={{ width: '140px', height: '140px', marginBottom: '16px' }}
          />
          <Typography variant="h6" sx={{ fontWeight: 600, color: 'text.secondary', mb: 1 }}>
            No Results Found
          </Typography>
          <Typography variant="body2" color="textSecondary">
            No workflow items match your search criteria.
          </Typography>
        </Box>
      ) : (
        <Grid container spacing={2}>
          {filteredRequests.map((request) => (
            <Grid item xs={12} sm={12} md={6} key={request.id}>
              <Paper
                className="mesh-surface"
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  '&:hover': { transform: 'translateY(-2px)', transition: 'all 0.2s' }
                }}
                onClick={() => handleOpen(request)}
              >
                <Box sx={{
                  borderBottom: '1px solid #eee',
                  pb: 1,
                  mb: 2,
                  display: 'flex',
                  flexDirection: isUltraCompact ? 'column' : 'row',
                  alignItems: isUltraCompact ? 'flex-start' : 'center',
                  justifyContent: 'space-between',
                  gap: isUltraCompact ? 1.5 : 0
                }}>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700} color="primary" sx={{ fontSize: isUltraCompact ? '0.75rem' : undefined }}>
                      {request.prNumber} ({request.createdByName})
                    </Typography>
                    <Typography variant="caption" color="textSecondary" sx={{ fontSize: isUltraCompact ? '0.7rem' : undefined }}>
                      Dept:{request.department},

                    </Typography>
                    <Typography variant="caption" color="textSecondary" sx={{ fontSize: isUltraCompact ? '0.7rem' : undefined }}>
                      Items: {request.items[0]?.itemDescription}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={getDisplayStatus(request)}
                    color={getDisplayStatus(request) === 'ORDERED' || getDisplayStatus(request) === 'PRODUCT DELIVERED' ? 'success' : 'warning'}
                    sx={{
                      alignSelf: isUltraCompact ? 'flex-start' : 'center',
                      fontSize: isUltraCompact ? '0.65rem' : undefined
                    }}
                  />
                </Box>

                <Stepper
                  activeStep={getActiveStep(getDisplayStatus(request))}
                  orientation={isUltraCompact ? 'vertical' : 'horizontal'}
                  alternativeLabel={!isUltraCompact}
                  sx={{
                    '& .MuiStepLabel-label': {
                      fontSize: isUltraCompact ? '0.75rem' : '0.65rem',
                      whiteSpace: 'normal',
                      wordBreak: 'break-word',
                      textAlign: 'center'
                    },
                    '& .MuiStep-root': {
                      flex: isUltraCompact ? 'none' : '1 1 0px !important',
                      minWidth: isUltraCompact ? 'auto' : '0 !important',
                    },
                    ...(isUltraCompact && {
                      alignItems: 'stretch',
                      '& .MuiStep-root': { pb: 1 },
                      '& .MuiStepConnector-line': {
                        minHeight: '12px'
                      },
                      '& .MuiStepContent-root': {
                        borderLeft: '1px solid #bdbdbd',
                        marginLeft: '12px',
                        paddingLeft: '10px'
                      }
                    })
                  }}
                >
                  {workflowSteps.map((label) => (
                    <Step key={label}>
                      <StepLabel>{label}</StepLabel>
                    </Step>
                  ))}
                </Stepper>

                <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                  <Badge
                    badgeContent={unreadCounts[request.id] || 0}
                    color="error"
                    sx={{ '& .MuiBadge-badge': { top: 5, right: 5 } }}
                  >
                    <Button
                      size="small"
                      variant="text"
                      startIcon={<ChatIcon fontSize="small" />}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpen(request);
                      }}
                    >
                      Workflow Trace
                    </Button>
                  </Badge>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="md"
        fullWidth

        fullScreen={isMobile}
        scroll="paper"
        PaperProps={{
          className: 'mesh-surface',
          sx: {
            backgroundColor: 'transparent',
            borderRadius: isMobile ? '0px' : '16px',
            m: isMobile ? 0 : 2,
            width: isMobile ? '100%' : undefined,
            maxHeight: isMobile ? '80%' : undefined,
            marginTop: isMobile ? 5 : 5,
            // marginBottom: isMobile ? 5 : 5,
          }
        }}
      >
        <DialogTitle sx={{
          pb: 1,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pr: 2
        }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            Full Workflow - {selectedRequest?.prNumber}
          </Typography>
          <IconButton onClick={handleClose} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent
          dividers
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            height: { xs: 'calc(100vh - 72px)', md: '85vh' },
            p: 0,
            overflow: 'hidden',
          }}
        >
          {selectedRequest && (
            <>
              {/* LEFT SIDE: WORKFLOW TRACE */}
              <Box sx={{
                flex: { xs: '0 0 52%', md: 1 },
                minHeight: { xs: 0, md: 'auto' },
                overflowY: 'auto',
                p: { xs: 2, md: 3 },
                borderRight: { xs: 'none', md: '1px solid #eee' },
                borderBottom: { xs: '1px solid #eee', md: 'none' },
                bgcolor: '#fff'
              }}>
                <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: 800, color: 'primary.main', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Workflow Timeline
                </Typography>
                <Stepper
                  activeStep={getActiveStep(getDisplayStatus(selectedRequest))}
                  orientation="vertical"
                >
                  {workflowSteps.map((label, index) => {
                    const displayStatus = getDisplayStatus(selectedRequest);
                    const activeIndex = getActiveStep(displayStatus);
                    const po = getPOForPR(selectedRequest.id);
                    const isPOCreated = !!po;
                    const isPOIndex = label === 'PO';
                    const forceBluePO = isPOIndex && isPOCreated;
                    const isPOOrdered = po?.status === "ORDERED";

                    return (
                      <Step key={label} expanded completed={
                        forceBluePO
                          ? true
                          : label === 'PO Approved' && isPOOrdered
                            ? true
                            : label === 'Product' && isProductDelivered(selectedRequest.id)
                              ? true
                              : index < activeIndex
                      }
                        active={
                          (label === 'PO Approved' && isPOOrdered) || (label === 'Product' && isProductDelivered(selectedRequest.id))
                            ? false
                            : index === activeIndex
                        }>
                        <StepLabel
                          StepIconProps={{
                            sx: {
                              color:
                                isProductDelivered(selectedRequest.id)
                                  ? 'success.main'
                                  : (label === 'PO Approved' && isPOOrdered)
                                    ? 'primary.main'
                                    : forceBluePO
                                      ? 'primary.main'
                                      : label === 'Product' && isProductDelivered(selectedRequest.id)
                                        ? 'primary.main'
                                        : undefined
                            }
                          }}>
                          <Typography fontWeight={600}>
                            {label}
                          </Typography>
                        </StepLabel>

                        <StepContent TransitionProps={{ unmountOnExit: false }}>

                          {label === 'PR Created' && (
                            <Box sx={{ ml: 2 }}>
                              <Typography variant="body2">
                                Created By: {selectedRequest.requester?.firstName} {selectedRequest.requester?.lastName}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                                Date: {formatWorkflowDate(selectedRequest.createdAt || selectedRequest.created_at)}
                              </Typography>
                              {getPRApprovalFlow(selectedRequest).map((item, i) => (
                                <Box key={i} sx={{ width: "100%", mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <Box>
                                    <Typography variant="body2">{item.role} - {item.name}</Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                      Date: {formatWorkflowDate(item.date)}
                                    </Typography>
                                  </Box>
                                  <Chip size="small" label={item.status} color={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'error' : 'warning'} />
                                </Box>
                              ))}
                            </Box>
                          )}

                          {label === 'PR Approved' && (
                            <Box sx={{ ml: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box>
                                <Typography variant="body2">ADMIN Upload Quote -</Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                  Date: {selectedRequest.quoteDocument ? formatWorkflowDate(selectedRequest.quoteUploadedAt || selectedRequest.updatedAt) : 'Date not available'}
                                </Typography>
                              </Box>
                              <Chip size="small" label={selectedRequest.quoteDocument ? 'Quote Uploaded' : 'Pending'} color={selectedRequest.quoteDocument ? 'success' : 'warning'} />
                            </Box>
                          )}

                          {label === 'Quote' && (
                            <Box sx={{ ml: 2 }}>
                              {getQuoteApprovalFlow(selectedRequest).map((item, i) => (
                                <Box key={i} sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <Box>
                                    <Typography variant="body2">{item.role} - {item.name}</Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                      Date: {formatWorkflowDate(item.date)}
                                    </Typography>
                                  </Box>
                                  <Chip size="small" label={item.status} color={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'error' : 'warning'} />
                                </Box>
                              ))}
                              {selectedRequest.status === 'QUOTE_REJECTED' && (
                                <Box sx={{ mt: 2, p: 1, bgcolor: '#fdecea', borderRadius: 1 }}>
                                  <Typography variant="body2" color="error">Quote has been Rejected</Typography>
                                </Box>
                              )}
                            </Box>
                          )}

                          {label === 'Quote Approved' && (() => {
                            const po = getPOForPR(selectedRequest.id);
                            if (po) return null;
                            return (
                              <Box sx={{ ml: 2 }}>
                                <Typography variant="body2">PO Creation Pending</Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                  Date: {formatWorkflowDate(getQuoteApprovedDate(selectedRequest))}
                                </Typography>
                              </Box>
                            );
                          })()}

                          {label === 'PO' && (() => {
                            const po = getPOForPR(selectedRequest.id);
                            if (!po) return null;
                            return (
                              <Box sx={{ ml: 2 }}>
                                <Typography variant="body2">Created By: {po.requester?.firstName} {po.requester?.lastName}</Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                                  Date: {formatWorkflowDate(po.createdAt || po.created_at || po.orderDate)}
                                </Typography>
                                {[...(po.approvals || [])].sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0)).map((item, i) => (
                                  <Box key={i} sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Box>
                                      <Typography variant="body2">{item.approver?.role} - {item.approver?.firstName} {item.approver?.lastName}</Typography>
                                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                        Date: {formatWorkflowDate(item.decidedAt || item.updatedAt || item.createdAt)}
                                      </Typography>
                                    </Box>
                                    <Chip size="small" label={item.status} color={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'error' : 'warning'} />
                                  </Box>
                                ))}
                              </Box>
                            );
                          })()}

                          {label === 'PO Approved' && (() => {
                            const po = getPOForPR(selectedRequest.id);
                            if (!po) return null;

                            const approvedLines = (po.approvals || [])
                              .filter((approval) => approval.status === 'APPROVED')
                              .sort((a, b) => (a.approvalLevel || 0) - (b.approvalLevel || 0));

                            if (!approvedLines.length) {
                              return (
                                <Box sx={{ ml: 2 }}>
                                  <Typography variant="body2">PO Approval Pending</Typography>
                                </Box>
                              );
                            }

                            // return (
                            //   <Box sx={{ ml: 2 }}>
                            //     {approvedLines.map((item, i) => (
                            //       <Box key={i} sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                            //         <Box>
                            //           <Typography variant="body2">{item.approver?.role} - {item.approver?.firstName} {item.approver?.lastName}</Typography>
                            //           <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            //             Date: {formatWorkflowDate(item.decidedAt || item.updatedAt || item.createdAt)}
                            //           </Typography>
                            //         </Box>
                            //         <Chip size="small" label={item.status} color="success" />
                            //       </Box>
                            //     ))}
                            //   </Box>
                            // );
                          })()}

                          {label === 'Product' && (() => {
                            const productTimeline = getProductTimeline(selectedRequest.id);
                            if (!productTimeline.length) return null;

                            return (
                              <Box sx={{ ml: 2 }}>
                                {productTimeline.map((event, i) => (
                                  <Box key={i} sx={{ mt: 1 }}>
                                    <Typography variant="body2">{event.label}</Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                      Date: {formatWorkflowDate(event.date)}
                                    </Typography>
                                  </Box>
                                ))}
                              </Box>
                            );
                          })()}

                        </StepContent>
                      </Step>
                    );
                  })}
                </Stepper>
              </Box>

              {/* RIGHT SIDE: CHAT AREA */}
              <Box sx={{
                flex: { xs: '1 1 auto', md: 1 },
                minHeight: { xs: 0, md: 'auto' },
                display: 'flex',
                flexDirection: 'column',
                bgcolor: '#fafafa'
              }}>
                <Box sx={{ p: 2, borderBottom: '1px solid #eee' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'primary.main', textTransform: 'uppercase', letterSpacing: '1px' }}>
                    Purchase Workflow Chat
                  </Typography>
                </Box>

                <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 3 }}>
                  {chatMessages.map((msg) => (
                    <Box key={msg.id} sx={{ mb: 2 }}>
                      <Typography variant="caption" fontWeight={800} color="primary" sx={{ display: 'block', mb: 0.5 }}>
                        {msg.sender?.firstName} {msg.sender?.lastName}
                      </Typography>
                      <Box sx={{
                        bgcolor: 'white',
                        p: 1.5,
                        borderRadius: '12px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                        border: '1px solid #f1f5f9',
                        display: 'inline-block',
                        maxWidth: '90%'
                      }}>
                        <Typography variant="body2" sx={{ wordBreak: 'break-word', color: '#1e293b' }}>
                          {formatMessage(msg.message)}
                        </Typography>
                      </Box>
                    </Box>
                  ))}
                  {chatMessages.length === 0 && (
                    <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
                      <Typography variant="body2" color="textSecondary" align="center">
                        No messages yet.
                      </Typography>
                    </Box>
                  )}
                </Box>

                <Box sx={{ p: 2, bgcolor: 'white', borderTop: '1px solid #eee' }}>
                  <Box sx={{ display: 'flex', gap: 1, position: 'relative' }}>
                    <TextField
                      size="small"
                      fullWidth
                      value={newMessage}
                      onChange={handleMessageChange}
                      placeholder="Type your message..."
                      autoComplete="off"
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                    />
                    {showMentionBox && (
                      <Box sx={{ position: 'absolute', bottom: '100%', mb: 1, left: 0, width: '250px', maxHeight: 150, overflowY: 'auto', backgroundColor: 'white', border: '1px solid #ddd', borderRadius: 1, boxShadow: 3, zIndex: 1000 }}>
                        {mentionUsers.map(user => (
                          <Box key={user.id} sx={{ cursor: 'pointer', p: 1, '&:hover': { backgroundColor: '#f5f5f5' } }} onClick={() => selectMention(user)}>{user.firstName} {user.lastName}</Box>
                        ))}
                      </Box>
                    )}
                    <Button
                      variant="contained"
                      onClick={handleSendMessage}
                      size="small"
                      sx={{ borderRadius: '10px', px: 3 }}
                    >
                      Send
                    </Button>
                  </Box>
                </Box>
              </Box>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default WorkflowStatus;
