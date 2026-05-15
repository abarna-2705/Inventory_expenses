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
  InputAdornment,
  Badge,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { useDispatch } from 'react-redux';
import {
  fetchProcurementWorkflow,
  fetchPurchaseRequestApprovers,
  fetchProducts
} from '../store/slices/procurementSlice';
import { useSelector } from 'react-redux';
import api, { chatAPI } from '../services/api';
import ChatIcon from '@mui/icons-material/Chat';
import DescriptionIcon from '@mui/icons-material/Description';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';

const workflowSteps = [
  'PR Created',
  'PR Approved',
  'Quote',
  'Quote Approved',
  'PO',
  'PO Approved',
  'Product'
];

const WorkflowStatus = () => {

  const dispatch = useDispatch();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [open, setOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionUsers, setMentionUsers] = useState([]);
  const [showMentionBox, setShowMentionBox] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadCounts, setUnreadCounts] = useState({});

  const { purchaseRequests, purchaseOrders, products } = useSelector((state) => state.procurement);
  const { user } = useSelector((state) => state.auth);

  const filteredRequests = React.useMemo(() => {
    let requests = purchaseRequests || [];

    if (user) {
      const userRole = (user.role || '').toUpperCase();
      const userDept = (user.department || '').toUpperCase();
      const isAccounts = userDept.includes('ACCOUNTS');

      if (userRole === 'ADMIN' || userRole === 'CEO' || isAccounts) {
        // Can see all PRs - no filter needed
      } else if (userRole === 'MANAGER') {
        // Manager can see their own PRs AND their department's PRs
        requests = requests.filter(req => 
          Number(req.requesterId || req.requestedBy) === Number(user.id) || 
          (req.department || '').toUpperCase() === userDept
        );
      } else {
        // Staff can only see their own PRs
        requests = requests.filter(req => Number(req.requesterId || req.requestedBy) === Number(user.id));
      }
    }

    if (searchQuery.trim()) {
      const lowerQuery = searchQuery.toLowerCase().trim();
      requests = requests.filter((req) => {
        const prNumber = (req.prNumber || `PR-${req.id}`).toLowerCase();
        return prNumber.includes(lowerQuery);
      });
    }
    return requests;
  }, [purchaseRequests, searchQuery, user]);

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
    dispatch(fetchPurchaseRequestApprovers());
    dispatch(fetchProducts());
    fetchUnreadCounts();

    const interval = setInterval(() => {
      dispatch(fetchProcurementWorkflow());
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

    const res = await api.post(
      `/chat/${selectedRequest.id}`,
      { message: newMessage }
    );

    setChatMessages(prev => [...prev, res.data]);
    setNewMessage('');
  };

  const handleClose = () => {
    setOpen(false);
    setSelectedRequest(null);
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
    return [...request.approvals]
      .filter(a => a.approvalLevel === 1 || a.approvalLevel === 2)
      .sort((a, b) => a.approvalLevel - b.approvalLevel)
      .map((approval) => ({
        role: approval.approver?.role,
        name: `${approval.approver?.firstName} ${approval.approver?.lastName}`,
        status: approval.status
      }));
  };

  const getQuoteApprovalFlow = (request) => {
    if (!request.approvals?.length) return [];
    return [...request.approvals]
      .filter(a => a.approvalLevel >= 1)
      .sort((a, b) => a.approvalLevel - b.approvalLevel)
      .map((approval) => ({
        name: `${approval.approver?.firstName} ${approval.approver?.lastName}`,
        role: approval.approver?.role,
        status: approval.status
      }));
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
    const updatedText = newMessage.replace(/@\w*$/, `@${user.firstName} `);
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
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'flex-end' }}>
        <TextField
          size="small"
          placeholder="Search by PR Number..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            minWidth: { xs: '100%', sm: '300px' },
            '& .MuiOutlinedInput-root': {
              borderRadius: '8px',
              backgroundColor: 'white',
            }
          }}
        />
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
              <Box sx={{ borderBottom: '1px solid #eee', pb: 1, mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                <Typography variant="subtitle2" fontWeight={700} color="primary">
                  {request.prNumber} ({request.createdByName})
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Dept:{request.department},
                  
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Items: {request.items[0]?.itemDescription}
                </Typography>
                </Box>
                <Chip 
                  size="small" 
                  label={getDisplayStatus(request)} 
                  color={getDisplayStatus(request) === 'ORDERED' || getDisplayStatus(request) === 'PRODUCT DELIVERED' ? 'success' : 'warning'}
                />
              </Box>

              <Stepper
                activeStep={getActiveStep(getDisplayStatus(request))}
                alternativeLabel
                sx={{ '& .MuiStepLabel-label': { fontSize: '0.65rem' } }}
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
                              {getPRApprovalFlow(selectedRequest).map((item, i) => (
                                <Box key={i} sx={{ width: "100%", mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <Typography variant="body2">{item.role} - {item.name}</Typography>
                                  <Chip size="small" label={item.status} color={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'error' : 'warning'} />
                                </Box>
                              ))}
                            </Box>
                          )}

                          {label === 'PR Approved' && (
                            <Box sx={{ ml: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Typography variant="body2">ADMIN Upload Quote -</Typography>
                              <Chip size="small" label={selectedRequest.quoteDocument ? 'Quote Uploaded' : 'Pending'} color={selectedRequest.quoteDocument ? 'success' : 'warning'} />
                            </Box>
                          )}

                          {label === 'Quote' && (
                            <Box sx={{ ml: 2 }}>
                              {getQuoteApprovalFlow(selectedRequest).map((item, i) => (
                                <Box key={i} sx={{ mt: 1 }}>
                                  <Typography variant="body2">{item.role} - {item.name}</Typography>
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
                              </Box>
                            );
                          })()}

                          {label === 'PO' && (() => {
                            const po = getPOForPR(selectedRequest.id);
                            if (!po) return null;
                            return (
                              <Box sx={{ ml: 2 }}>
                                <Typography variant="body2">Created By: {po.requester?.firstName} {po.requester?.lastName}</Typography>
                                {po.approvals?.map((item, i) => (
                                  <Box key={i} sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Typography variant="body2">{item.approver?.role} - {item.approver?.firstName} {item.approver?.lastName}</Typography>
                                    <Chip size="small" label={item.status} color={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'error' : 'warning'} />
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
