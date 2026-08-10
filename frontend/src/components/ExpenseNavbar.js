import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Menu,
  MenuItem,
  Avatar,
  Box,
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemButton,
  Divider,
  Dialog,
  DialogContent,
  useTheme,
  useMediaQuery,
  Button,
  Stack,
  Badge,
  Collapse
} from '@mui/material';

import {
  Menu as MenuIcon,
  AccountCircle,
  Logout,
  Settings,
  Notifications as NotificationsIcon,
  ExpandLess,
  ExpandMore,
  Search as SearchIcon,
  AddCircleOutline,
  FiberManualRecord
} from '@mui/icons-material';
import { ReactComponent as MakeMyTripIcon } from '../assets/makemytrip-svgrepo-com.svg';
import { ReactComponent as MakeMyTripHoverIcon } from '../assets/hover_makemytrip.svg';
import { FiCheckCircle, FiTrash2 } from 'react-icons/fi';
import { ReceiptIndianRupee, X } from 'lucide-react';

import {
  LayoutDashboard,
  Plane,
  PlusCircle,
  FileText,
  RotateCcw,
  Trash2,
  Clock,
  Timer,
  Eye,
  IndianRupee,
  UsersRound,
  Box as BoxIcon,
  Users,
  Building2,
  CreditCard,
  Contact,
  Settings as SettingsLucide,
  LogOut,
  SlidersHorizontal,
  Mail
} from 'lucide-react';
import { logout } from '../store/slices/authSlice';
import { expensesNavbarAPI } from '../services/api';
import { fetchNotifications, markNotificationRead } from '../store/slices/notificationsSlice';
import { useThemeMode } from '../theme/ThemeContext';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import TrainIcon from '@mui/icons-material/Train';
import HotelIcon from '@mui/icons-material/Hotel';
import { canAccessExpenses, canAccessInventory } from '../utils/moduleAccess';

const drawerWidth = 290;

const ExpenseNavbar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { mode, toggleTheme } = useThemeMode();

  const { user } = useSelector((state) => state.auth);
  const { items: notifications, unreadCount } = useSelector((state) => state.notifications);
  const [anchorEl, setAnchorEl] = useState(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [expandedNotificationId, setExpandedNotificationId] = useState(null);
  const [allNotificationsOpen, setAllNotificationsOpen] = useState(false);
  const [hiddenNotificationIds, setHiddenNotificationIds] = useState(new Set());
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [invoicesOpen, setInvoicesOpen] = useState(false);
  const [suppliersOpen, setSuppliersOpen] = useState(false);
  const [createExpensesOpen, setCreateExpensesOpen] = useState(false);
  const [expensesRequestOpen, setExpensesRequestOpen] = useState(false);
  const [bookingRequestOpen, setBookingRequestOpen] = useState(false);
  const [assetsDetailsOpen, setAssetsDetailsOpen] = useState(location.pathname.startsWith('/inventory/assets_details'));

  const API_Image = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

  useEffect(() => {
    if (!user?.id) return;

    dispatch(fetchNotifications({ limit: 20 }));
    const intervalId = setInterval(() => {
      dispatch(fetchNotifications({ limit: 20 }));
    }, 60000);

    return () => clearInterval(intervalId);
  }, [dispatch, user?.id]);

  const [statusCounts, setStatusCounts] = useState({ pending: 0, returned: 0, onHold: 0 });

  useEffect(() => {
    if (!user?.id) return;

    const fetchStatusCounts = async () => {
      try {
        const res = await expensesNavbarAPI.getStatusCounts();
        if (res?.data?.success) {
          setStatusCounts(res.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch expense status counts:', err);
      }
    };

    fetchStatusCounts();
    const countsIntervalId = setInterval(fetchStatusCounts, 60000);

    return () => clearInterval(countsIntervalId);
  }, [user?.id]);

  const handleProfileMenuOpen = () => {
    setShowProfileDropdown(!showProfileDropdown);
    setNotificationsOpen(false);
  };

  const canViewLocations =
    user?.role === 'CEO' ||
    user?.role === 'ADMIN' ||
    (
      ['MANAGER', 'STAFF'].includes(user?.role) &&
      user?.department === 'Operations'
    );

  const hasInventoryModule = canAccessInventory(user);
  const hasExpensesModule = canAccessExpenses(user);
  const isCeo = String(user?.role || '').toUpperCase() === 'CEO';
  const showBothModuleToggle = (hasInventoryModule && hasExpensesModule) || isCeo;

  const expenseRoutes = [
    '/expenses',
    '/expenses_dashboard', '/create_expenses', '/draft_expenses', '/sheet_expenses',
    '/returned_expenses', '/pending_expenses', '/on_hold_expenses', '/rejected_expenses', '/expense_req_details',
    '/view_expenses', '/deleted_expenses', '/petty_cash', '/approval_management', '/expense_users', '/my_expenses', '/approved_expenses',
    '/edit_expenses', '/image_extract_expenses', '/review_expenses', '/add_expenses', '/expense_request',
    '/renewal_plan_expenses', '/server_plan_expenses', '/travel_expenses_req', '/advance_request',
    '/travel_req_details', '/advance_req_details', '/accommodation_req_details', '/create_accommodation_req', '/make_my_trip_acc'
  ];

  const isExpensesPage = expenseRoutes.some(path => location.pathname.startsWith(path)) ||
    new URLSearchParams(location.search).get('module') === 'expenses' ||
    location.state?.module === 'expenses';

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
    handleMenuClose();
  };

  const handleNotificationsToggle = () => {
    setNotificationsOpen((prev) => !prev);
    if (!notificationsOpen && user) {
      dispatch(fetchNotifications({ limit: 20 }));
    }
  };

  const handleNotificationsClose = () => {
    setNotificationsOpen(false);
    setExpandedNotificationId(null);
  };

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      dispatch(markNotificationRead(notification.id));
    }
  };



  const getNotificationRoute = (notification) => {
    const entityType = notification?.entityType;
    const title = notification?.title?.toLowerCase() || '';
    const message = notification?.message?.toLowerCase() || '';
    const text = `${title} ${message}`;

    // Expense Permission Requests
    if (
      entityType === 'ExpensePermissionRequest' ||
      entityType === 'EXPENSE_PERMISSION_REQUEST' ||
      text.includes('expense access') ||
      text.includes('expense permission')
    ) {
      return '/expense_permission_requests';
    }

    // Travel Requests

    if (entityType === 'TravelRequest' || entityType === 'travelRequest') return '/travel_req_details';
    // Accommodation Requests
    if (entityType === 'AccommodationRequest' || entityType === 'accommodationRequest') return '/accommodation_req_details';
    // Advance Requests
    if (entityType === 'AdvanceRequest' || entityType === 'advanceRequest') return '/advance_req_details';
    // Expense notification title/message based routing
    if (text.includes('expense returned') || text.includes('returned the expense')) return '/returned_expenses';
    if (text.includes('expense deleted') || text.includes('deleted an expense')) return '/deleted_expenses';
    if (text.includes('expense fully approved') || (text.includes('fully approved') && text.includes('expense'))) return '/approved_expenses';
    if (
      text.includes('expense approval update') ||
      text.includes('approved by') ||
      (text.includes('approval') && text.includes('updated'))
    ) {
      return '/pending_expenses';
    }
    if (text.includes('expense approval needed') || (text.includes('approval needed') && text.includes('expense'))) return '/view_expenses';
    if (
      text.includes('new expense submitted') ||
      text.includes('new expense submited') ||
      text.includes('expense submitted') ||
      text.includes('submitted an expense')
    ) {
      return '/view_expenses';
    }
    // Purchase Requests
    if (
      entityType === 'purchaseRequest' ||
      entityType === 'purchase_request' ||
      entityType === 'PURCHASE_REQUEST'
    ) return '/procurement?tab=requests';
    // Purchase Orders
    if (
      entityType === 'purchaseOrder' ||
      entityType === 'purchaseOrders' ||
      entityType === 'purchase_order'
    ) return '/procurement?tab=orders';
    // Invoices
    if (entityType === 'invoices' || entityType === 'invoice') return '/invoices/view';
    // Payments
    if (entityType === 'payment') return '/payments';
    // Fallback from title / message keywords
    if (title.includes('travel') || message.includes('travel request')) return '/travel_req_details';
    if (title.includes('accommodation') || message.includes('accommodation')) return '/accommodation_req_details';
    if (title.includes('advance') || message.includes('advance request')) return '/advance_req_details';
    if (title.includes('petty cash') || message.includes('petty cash')) return '/petty_cash';
    if (title.includes('expense') || message.includes('expense')) return '/view_expenses';
    if (title.includes('purchase order') || message.includes('purchase order')) return '/procurement?tab=orders';
    if (title.includes('purchase request') || message.includes('purchase request')) return '/procurement?tab=requests';
    if (title.includes('invoice')) return '/invoices/view';
    if (title.includes('payment')) return '/payments';
    return null;
  };

  const navigateFromNotificationTitle = (notification) => {
    const route = getNotificationRoute(notification);
    if (!route) return;
    handleNotificationClick(notification);
    handleNotificationsClose();
    navigate(route);
  };

  const handleClearNotification = (e, notificationId) => {
    e.stopPropagation();
    // Just locally hide it from dropdown, it will still show in "See All"
    setHiddenNotificationIds(prev => new Set(prev).add(notificationId));
  };

  const handleClearAll = () => {
    setHiddenNotificationIds(new Set(notifications.map(n => n.id)));
  };

  const handleOpenAllNotifications = () => {
    handleNotificationsClose();
    if (user) dispatch(fetchNotifications({ limit: 100 })); // load more for the modal
    setAllNotificationsOpen(true);
  };

  const handleCloseAllNotifications = () => {
    setAllNotificationsOpen(false);
  };

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };
  const iconProps = { size: 20, strokeWidth: 2 };

  const menuItems = [
    { text: 'Dashboard', icon: <LayoutDashboard {...iconProps} />, path: '/expenses_dashboard' },
    {
      text: 'Expenses Request',
      icon: <IndianRupee {...iconProps} />,
      children: [
        { text: 'Create Request', icon: <Plane {...iconProps} />, path: '/expense_request' },
        { text: 'Booking Details', icon: <CreditCard {...iconProps} />, path: '/expense_req_details' },
        // { text: 'Advance Request', icon: <CreditCard {...iconProps} />, path: '/advance_req_details' },
        // {
        //   text: 'Booking Request',
        //   icon: <Plane {...iconProps} />,
        //   children: [
        //     { text: 'Travel Booking', icon: <TrainIcon />, path: '/travel_req_details' },
        //     { text: 'Accommodation Booking', icon: <HotelIcon />, path: '/accommodation_req_details' },
        //   ]
        // },
        { text: 'MakeMy Trip Acc', path: '/make_my_trip_acc' },
      ]
    },
    // {
    //   text: 'Create Expenses',
    //   icon: <AddCircleOutline {...iconProps} />,
    //   path: '/image_extract_expenses',
    //   roles: ['MANAGER', 'STAFF', 'CEO', 'ADMIN'],
    //   children: [
    //     { text: 'Expense Scanner', icon: <SearchIcon {...iconProps} />, path: '/image_extract_expenses', roles: ['MANAGER', 'STAFF', 'CEO', 'ADMIN'] },
    //     // { text: 'Renewal Plan', icon: <RotateCcw {...iconProps} />, path: '/renewal_plan_expenses', roles: ['MANAGER', 'STAFF', 'CEO', 'ADMIN'] },
    //     // { text: 'Server Plan', icon: <Timer {...iconProps} />, path: '/server_plan_expenses', roles: ['MANAGER', 'STAFF', 'CEO', 'ADMIN'] },
    //   ]
    // },
    { text: 'Create Expenses', icon: <AddCircleOutline {...iconProps} />, path: '/image_extract_expenses', roles: ['CEO', 'MANAGER', 'STAFF', 'ADMIN'] },
    { text: 'Approved Expenses', icon: <CheckCircleOutline {...iconProps} />, path: '/approved_expenses', roles: ['CEO', 'MANAGER', 'STAFF', 'ADMIN'] },
    { text: 'Expense Overview', icon: <FileText {...iconProps} />, path: '/sheet_expenses', roles: ['MANAGER', 'STAFF', 'CEO', 'ADMIN'] },
    { text: 'Draft Expenses', icon: <FileText {...iconProps} />, path: '/draft_expenses', roles: ['MANAGER', 'STAFF', 'CEO', 'ADMIN'] },
    { text: 'Returned Expenses', icon: <RotateCcw {...iconProps} />, path: '/returned_expenses', roles: ['MANAGER', 'STAFF', 'CEO'] },
    { text: 'Pending Expenses', icon: <Clock {...iconProps} />, path: '/pending_expenses', roles: ['MANAGER', 'STAFF', 'CEO'] },
    { text: 'On Hold Expenses', icon: <Timer {...iconProps} />, path: '/on_hold_expenses' },
    { text: 'Rejected Expenses', icon: <X {...iconProps} />, path: '/rejected_expenses' },
    { text: 'View Expenses', icon: <Eye {...iconProps} />, path: '/view_expenses' },
    { text: 'Deleted Expenses', icon: <Trash2 {...iconProps} />, path: '/deleted_expenses', roles: ['ADMIN', 'MANAGER', 'CEO', 'STAFF'] },
    { text: 'Petty Cash', icon: <ReceiptIndianRupee {...iconProps} />, path: '/petty_cash', roles: ['ADMIN', 'CEO'] },
    { text: 'Approval Management', icon: <SlidersHorizontal {...iconProps} />, path: '/approval_management', roles: ['CEO'] },
    ...(
      !hasInventoryModule
        ? [{ text: 'Raise Permission', icon: <AddCircleOutline {...iconProps} />, path: '/raise_permission?module=INVENTORY', roles: ['CEO', 'ADMIN', 'MANAGER', 'STAFF'] }]
        : []
    ),
    ...(
      user?.role === 'CEO'
        ? [{ text: 'Expense Permissions', icon: <SlidersHorizontal {...iconProps} />, path: '/expense_permission_requests?module=expenses' }]
        : []
    ),
  ];

  const normalizedRole = user?.role ? user.role.toUpperCase() : null;

  const filteredMenuItems = menuItems.filter((item) => {
    const roleMatch = !item.roles || item.roles.some((role) => role === normalizedRole);
    const departmentMatch = item.text === 'Suppliers' && user?.department === 'Accounts';
    return roleMatch || departmentMatch;
  });

  const drawer = (
    <div className="h-full flex flex-col bg-white text-spike-text-dark transition-all">
      {/* Logo Area */}
      <div className="px-[16px] pt-[32px] pb-[16px] flex flex-col items-center justify-center w-full">
        <div
          className="cursor-pointer transition-transform hover:scale-105 flex items-center justify-center p-2 mb-1"
          onClick={() => navigate('/dashboard')}
        >
          <img
            src="/Ninja_media_logo.png"
            alt="Ninja Inventory"
            className="h-[80px] w-auto object-contain"
          />
        </div>
        <h1
          className="text-[18px] font-[800] tracking-tight text-[#2A3547] cursor-pointer font-['Plus_Jakarta_Sans',sans-serif] text-center"
          onClick={() => navigate('/dashboard')}
        >
          EXPENSES MANAGEMENT
        </h1>
      </div>

      <List sx={{ flexGrow: 1, pr: '16px', pt: 2, overflowY: 'auto' }} className="[&::-webkit-scrollbar]:hidden">
        {filteredMenuItems.map((item) => {
          const selected = item.path
            ? location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path))
            : false;
          const hasActiveChild = item.children?.some((child) => location.pathname === child.path);
          const isExpanded = item.text === 'Create Expenses' ? createExpensesOpen :
            item.text === 'Expenses Request' ? expensesRequestOpen :
              item.text === 'Booking Request' ? bookingRequestOpen :
                false;

          return (
            <React.Fragment key={item.text}>
              <ListItem disablePadding sx={{ mb: '4px' }}>
                <ListItemButton
                  selected={item.children ? false : selected}
                  onClick={() => {
                    if (item.children) {
                      if (item.text === 'Create Expenses') {
                        setCreateExpensesOpen(!createExpensesOpen);
                      } else if (item.text === 'Expenses Request') {
                        setExpensesRequestOpen(!expensesRequestOpen);
                      } else if (item.text === 'Booking Request') {
                        setBookingRequestOpen(!bookingRequestOpen);
                      }
                    } else {
                      navigate(item.path);
                      if (isMobile) setMobileOpen(false);
                    }
                  }}
                  disableRipple
                  sx={{
                    color: selected || hasActiveChild || (item.children && isExpanded) ? '#2A3547' : '#2A3547',
                    borderRadius: '12px',
                    padding: '12px 16px',
                    mx: '16px',
                    minHeight: '48px',
                    transition: 'all 0.2s',
                    bgcolor: (selected && !item.children) ? '#3d5af1' : 'transparent',
                    '&.Mui-selected': {
                      bgcolor: '#3d5af1',
                      color: '#fff',
                      '&:hover': { bgcolor: '#1138ff' }
                    },
                    '&:hover': {
                      bgcolor: selected ? '#3d5af1' : '#F3F4F6',
                      color: selected ? '#fff' : '#000000',
                    }
                  }}
                >
                  <ListItemIcon sx={{ color: 'inherit', minWidth: '37px' }}>
                    {React.cloneElement(item.icon, { size: 22, strokeWidth: selected ? 2.5 : 2 })}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.text.toUpperCase()}
                    primaryTypographyProps={{
                      fontWeight: selected ? 700 : 500,
                      fontSize: '14px',
                      color: 'inherit',
                      fontFamily: "'Plus Jakarta Sans', sans-serif"
                    }}
                  />
                  {!!item.badgeCount && (
                    <Box
                      sx={{
                        bgcolor: selected ? 'rgba(255,255,255,0.25)' : '#FA896B',
                        color: selected ? '#fff' : '#fff',
                        fontSize: 11,
                        fontWeight: 700,
                        minWidth: 20,
                        height: 20,
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        px: 0.7,
                        ml: 1,
                      }}
                    >
                      {item.badgeCount > 99 ? '99+' : item.badgeCount}
                    </Box>
                  )}
                  {item.children && (isExpanded ? <ExpandLess /> : <ExpandMore />)}
                </ListItemButton>
              </ListItem>

              {item.children && (
                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                  <List component="div" disablePadding sx={{ mx: '16px' }}>
                    {item.children
                      .filter(child => {
                        if (child.text === 'MakeMy Trip Acc') {
                          const role = user?.role?.toUpperCase();
                          const dept = (user?.department || '').toLowerCase();
                          return role === 'CEO' || (['MANAGER', 'STAFF'].includes(role) && dept === 'accounts') || role === 'ADMIN';
                        }
                        return !child.roles || child.roles.some(role => role === normalizedRole);
                      })
                      .map((child) => {
                        const childSelected = location.pathname === child.path;
                        const hasChildNested = child.children && child.children.length > 0;
                        const isChildExpanded = child.text === 'Booking Request' ? bookingRequestOpen : false;

                        return (
                          <React.Fragment key={child.text}>
                            <ListItemButton
                              selected={childSelected}
                              onClick={() => {
                                if (hasChildNested) {
                                  if (child.text === 'Booking Request') {
                                    setBookingRequestOpen(!bookingRequestOpen);
                                  }
                                } else {
                                  navigate(child.path);
                                  if (isMobile) setMobileOpen(false);
                                }
                              }}
                              sx={{
                                pl: 4,
                                borderRadius: '12px',
                                mb: '4px',
                                color: childSelected ? '#2A3547' : '#2A3547',
                                bgcolor: childSelected ? '#3d5af1' : 'transparent',
                                '&.Mui-selected': {
                                  bgcolor: '#3d5af1',
                                  color: '#fff',
                                  '&:hover': { bgcolor: '#1e40af' }
                                },
                                '&:hover': {
                                  bgcolor: childSelected ? '#1e40af' : '#F3F4F6',
                                }
                              }}
                            >
                              <ListItemIcon sx={{ color: 'inherit', minWidth: '32px' }}>
                                {child.text === 'MakeMy Trip Acc' ? (
                                  childSelected
                                    ? <MakeMyTripHoverIcon style={{ width: 18, height: 18 }} />
                                    : <MakeMyTripIcon style={{ width: 18, height: 18 }} />
                                ) : child.icon
                                  ? React.cloneElement(child.icon, { size: 18 })
                                  : <FiberManualRecord sx={{ fontSize: 10, color: childSelected ? '#3d5af1' : '#bdbdbd' }} />}
                              </ListItemIcon>
                              <ListItemText
                                primary={child.text}
                                primaryTypographyProps={{
                                  fontSize: '14px',
                                  fontWeight: childSelected ? 600 : 400,
                                  fontFamily: "'Plus Jakarta Sans', sans-serif"
                                }}
                              />
                              {hasChildNested && (isChildExpanded ? <ExpandLess /> : <ExpandMore />)}
                            </ListItemButton>

                            {hasChildNested && (
                              <Collapse in={isChildExpanded} timeout="auto" unmountOnExit>
                                <List component="div" disablePadding sx={{ ml: 4 }}>
                                  {child.children.map((nestedChild) => {
                                    const nestedSelected = location.pathname === nestedChild.path;
                                    return (
                                      <ListItemButton
                                        key={nestedChild.text}
                                        selected={nestedSelected}
                                        onClick={() => {
                                          navigate(nestedChild.path);
                                          if (isMobile) setMobileOpen(false);
                                        }}
                                        sx={{
                                          pl: 4,
                                          borderRadius: '12px',
                                          mb: '4px',
                                          color: nestedSelected ? '#2A3547' : '#2A3547',
                                          bgcolor: nestedSelected ? '#3d5af1' : 'transparent',
                                          '&.Mui-selected': {
                                            bgcolor: '#3d5af1',
                                            color: '#fff',
                                            '&:hover': { bgcolor: '#1e40af' }
                                          },
                                          '&:hover': {
                                            bgcolor: nestedSelected ? '#1e40af' : '#F3F4F6',
                                          }
                                        }}
                                      >
                                        <ListItemText
                                          primary={nestedChild.text}
                                          primaryTypographyProps={{
                                            fontSize: '13px',
                                            fontWeight: nestedSelected ? 600 : 400,
                                            fontFamily: "'Plus Jakarta Sans', sans-serif"
                                          }}
                                        />
                                      </ListItemButton>
                                    );
                                  })}
                                </List>
                              </Collapse>
                            )}
                          </React.Fragment>
                        );
                      })}
                  </List>
                </Collapse>
              )}
            </React.Fragment>
          );
        })}
      </List>

      <div className="mt-auto flex flex-col p-4 w-full">
        <div className="bg-[#ECF2FF] rounded-[12px] p-3 flex items-center justify-between w-full">
          <div className="flex items-center gap-3">
            <div className="w-[40px] h-[40px] rounded-full overflow-hidden flex-shrink-0 bg-white shadow-sm flex items-center justify-center font-bold text-gray-500">
              {user?.profileImage ? (
                <img src={`${API_Image}/${user.profileImage}`} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <img src="https://i.ibb.co/6nd5hBf/user-1.jpg" alt="Profile" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
              )}
            </div>
            <div>
              <p className="font-[600] text-[14px] text-[#2A3547] leading-tight font-['Plus_Jakarta_Sans',sans-serif]">{user?.firstName || 'Ranjith'}</p>
              <p className="text-[12px] text-[#5A6A85] mt-0.5 font-[400] font-['Plus_Jakarta_Sans',sans-serif]">{user?.role || 'CEO'}</p>
            </div>
          </div>
          <div className="text-[#5D87FF] bg-transparent rounded-full p-2 hover:bg-white transition-colors cursor-pointer flex items-center justify-center" onClick={(e) => { e.stopPropagation(); handleLogout(); }}>
            <LogOut size={18} strokeWidth={2} />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (muiTheme) => muiTheme.zIndex.drawer - 1,
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
          px: { xs: '12px', lg: '16px' },
          bgcolor: 'transparent !important',
          backgroundImage: 'none !important',
          boxShadow: 'none !important',
          pointerEvents: 'none',
        }}
      >
        {/* Desktop Header Card */}
        <Box
          sx={{
            display: { xs: 'none', md: 'flex' },
            justifyContent: 'space-between',
            alignItems: 'center',
            px: '24px',
            py: '14px',
            pointerEvents: 'auto',
            width: '100%',
            maxWidth: '100%',
            margin: '12px auto 0 auto',
            bgcolor: '#ffffff',
            minHeight: '80px',
            borderRadius: '16px',
            boxShadow: '0px 4px 18px 0px rgba(47, 43, 61, 0.05)',
          }}
        >
          {/* Left Actions / Menu Toggles */}
          <div className="flex items-center gap-4">
            <IconButton
              color="inherit"
              aria-label="open drawer"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ display: { md: 'none' }, color: '#374151' }}
            >
              <MenuIcon />
            </IconButton>
          </div>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {/* App Toggle */}
            <div className="flex items-center mr-2 bg-[#F2F6FA] rounded-full p-1 border border-[#EAEFF4]">
              {showBothModuleToggle ? (
                <>
                  <button
                    onClick={() => navigate('/dashboard')}
                    className={`px-4 py-1.5 rounded-full text-[14px] font-[600] font-['Plus_Jakarta_Sans',sans-serif] transition-all ${!isExpensesPage ? 'bg-white text-[#5D87FF] shadow-[0px_2px_4px_rgba(0,0,0,0.05)]' : 'text-[#5A6A85] hover:text-[#2A3547]'}`}
                  >
                    Inventory
                  </button>
                  <button
                    onClick={() => navigate('/expenses_dashboard')}
                    className={`px-4 py-1.5 rounded-full text-[14px] font-[600] font-['Plus_Jakarta_Sans',sans-serif] transition-all ${isExpensesPage ? 'bg-white text-[#5D87FF] shadow-[0px_2px_4px_rgba(0,0,0,0.05)]' : 'text-[#5A6A85] hover:text-[#2A3547]'}`}
                  >
                    Expenses
                  </button>
                </>
              ) : (
                <span className="px-4 py-1.5 rounded-full text-[14px] font-[600] font-['Plus_Jakarta_Sans',sans-serif] bg-white text-[#5D87FF] shadow-[0px_2px_4px_rgba(0,0,0,0.05)]">
                  {hasExpensesModule ? 'Expenses' : 'Inventory'}
                </span>
              )}
            </div>

            <div className="relative">
              <button
                onClick={handleNotificationsToggle}
                className="p-1 bg-transparent text-[#5A6A85] hover:text-[#5D87FF] transition-all relative"
              >
                <Badge
                  badgeContent={notifications.filter(n =>
                    !n.isRead &&
                    ['expense', 'petty', 'spend', 'travel', 'accommodation', 'booking'].some(key =>
                      n.title?.toLowerCase().includes(key) ||
                      n.message?.toLowerCase().includes(key)
                    )
                  ).length}
                  color="warning"
                  invisible={!notifications.some(n => !n.isRead && ['expense', 'petty', 'spend', 'travel', 'accommodation', 'booking'].some(key => n.title?.toLowerCase().includes(key) || n.message?.toLowerCase().includes(key)))}
                  sx={{
                    '& .MuiBadge-badge': {
                      border: '2px solid white',
                      backgroundColor: '#FA896B',
                      color: 'white',
                      fontSize: '10px',
                      fontWeight: 700,
                      height: '18px',
                      minWidth: '18px',
                      padding: '0 4px',
                      right: 2,
                      top: 2
                    }
                  }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-[28px] h-[28px] text-[#5A6A85] hover:text-[#5D87FF] transition-colors">
                    <path d="M12.75 6a.75.75 0 0 0-1.5 0v4a.75.75 0 0 0 1.5 0z" /><path fillRule="evenodd" d="M4.25 9a7.75 7.75 0 1 1 15.5 0v.704c0 .697.206 1.378.593 1.958l1.148 1.723c1.334 2 .316 4.718-2.003 5.35q-1.133.309-2.284.523l-.002.005c-.769 2.052-2.824 3.487-5.202 3.487s-4.433-1.435-5.202-3.487l-.002-.005a29 29 0 0 1-2.284-.523c-2.319-.632-3.337-3.35-2.003-5.35l1.148-1.723a3.53 3.53 0 0 0 .593-1.958zm4.373 10.537a28.5 28.5 0 0 0 6.753 0c-.71 1.021-1.947 1.713-3.376 1.713s-2.666-.692-3.377-1.713M12 2.75A6.25 6.25 0 0 0 5.75 9v.704a5.03 5.03 0 0 1-.845 2.79l-1.148 1.723a2.02 2.02 0 0 0 1.15 3.071a26.96 26.96 0 0 0 14.187 0a2.02 2.02 0 0 0 1.15-3.07l-1.15-1.724a5.03 5.03 0 0 1-.844-2.79V9A6.25 6.25 0 0 0 12 2.75" clipRule="evenodd" />
                  </svg>
                </Badge>
              </button>

              {/* Desktop Notification Dropdown */}
              {notificationsOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={handleNotificationsClose}></div>
                  <div className="absolute right-0 top-full mt-[12px] w-[360px] bg-white rounded-[16px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2 transform origin-top-right transition-all">
                    <div className="flex items-center justify-between px-4 py-2 mb-2">
                      <h3 className="text-[18px] font-[600] text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">Notifications</h3>
                      <button onClick={handleNotificationsClose} className="text-[#5A6A85] hover:text-[#FA896B] p-1 rounded-full"><X size={18} /></button>
                    </div>
                    <div className="max-h-[380px] overflow-y-auto">
                      {(() => {
                        const expenseKeywords = ['expense', 'petty', 'spend', 'travel', 'accommodation', 'booking'];
                        const visibleNotifications = notifications.filter(n =>
                          !hiddenNotificationIds.has(n.id) &&
                          expenseKeywords.some(key =>
                            n.title?.toLowerCase().includes(key) ||
                            n.message?.toLowerCase().includes(key)
                          )
                        );
                        if (visibleNotifications.length === 0) return <div className="p-4 text-center text-sm text-[#5A6A85]">No new notifications</div>;
                        return visibleNotifications.map(n => {
                          const isExpanded = expandedNotificationId === n.id;
                          return (
                            <div
                              key={n.id}
                              onClick={() => setExpandedNotificationId(isExpanded ? null : n.id)}
                              className={`p-4 rounded-xl mb-1 cursor-pointer transition-all ${!n.isRead || isExpanded ? 'bg-[#ECF2FF]/50 border border-[#D1E1FF]' : 'hover:bg-gray-50 border border-transparent'}`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex-1 min-w-0">
                                  <p
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigateFromNotificationTitle(n);
                                    }}
                                    style={{ textDecoration: 'underline' }}
                                    className="text-[14px] font-bold text-[#1E293B] leading-snug"
                                  >
                                    {n.title}
                                  </p>
                                  <p className={`text-[13px] text-[#64748B] mt-1.5 leading-relaxed ${isExpanded ? 'whitespace-normal' : 'truncate'}`}>
                                    {n.message}
                                  </p>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedNotificationId(isExpanded ? null : n.id);
                                  }}
                                  className="text-[#94A3B8] shrink-0 mt-0.5"
                                >
                                  {isExpanded ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
                                </button>
                              </div>
                              {isExpanded && (
                                <div className="flex flex-row gap-3 mt-3 pt-3 border-t border-[#D1E1FF]/50">
                                  {!n.isRead && (
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleNotificationClick(n); }}
                                      className="text-[11px] font-black uppercase tracking-wider text-[#0085db] hover:underline"
                                    >
                                      Mark as Read
                                    </button>
                                  )}
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleClearNotification(e, n.id); }}
                                    className="text-[11px] font-black uppercase tracking-wider text-[#EF4444] hover:underline"
                                  >
                                    Hide
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        });
                      })()}
                    </div>
                    <div className="px-4 mt-3 mb-2 flex items-center gap-2">
                      <button
                        onClick={() => navigate('/all-notifications?module=expenses')}
                        className="flex-1 border border-[#5D87FF] text-[#5D87FF] rounded-full py-[8px] text-[13px] font-[600] font-['Plus_Jakarta_Sans',sans-serif] hover:bg-[#F2F6FA] transition-colors text-center"
                      >
                        See All
                      </button>
                      <button
                        onClick={handleClearAll}
                        className="flex-1 bg-gray-50 text-[#5A6A85] border border-[#EAEFF4] rounded-full py-[8px] text-[13px] font-[600] font-['Plus_Jakarta_Sans',sans-serif] hover:bg-gray-100 transition-colors text-center"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile Section with Dropdown Trigger */}
            <div className="relative">
              <div
                className="flex items-center gap-[12px] cursor-pointer"
                onClick={handleProfileMenuOpen}
              >
                <div className="w-[42px] h-[42px] rounded-full overflow-hidden flex items-center justify-center bg-gray-100 border border-[#EAEFF4]">
                  {user?.profileImage ? (
                    <img src={`${API_Image}/${user.profileImage}`} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#ECF2FF] text-[#5D87FF] font-bold text-lg">
                      {user?.firstName?.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                </div>
                {/* User Name and Role */}
                <div className="hidden sm:block">
                  <p className="text-[15px] font-[600] text-[#2A3547] leading-tight font-['Plus_Jakarta_Sans',sans-serif]">
                    {user?.firstName || 'User'}
                  </p>
                  <p className="text-[13px] text-[#5A6A85] font-[400] font-['Plus_Jakarta_Sans',sans-serif] mt-[2px]">
                    {user?.role || 'STAFF'}
                  </p>
                </div>
              </div>

              {/* Inline Tailwind Profile Dropdown */}
              {showProfileDropdown && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowProfileDropdown(false)}></div>
                  <div className="absolute right-0 top-full mt-[12px] w-[280px] bg-white rounded-[16px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2 transform origin-top-right transition-all">
                    {/* Header with Avatar and Close Button */}
                    <div className="flex items-start justify-between px-3 py-3 mb-1">
                      <div className="flex items-center gap-3">
                        <div className="w-[45px] h-[45px] rounded-full overflow-hidden flex items-center justify-center bg-gray-100 border border-[#EAEFF4]">
                          {user?.profileImage ? (
                            <img src={`${API_Image}/${user.profileImage}`} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#ECF2FF] text-[#5D87FF] font-bold text-xl uppercase font-['Plus_Jakarta_Sans',sans-serif]">
                              {user?.firstName?.charAt(0) || 'U'}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[16px] font-[600] text-[#2A3547] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                            {user?.firstName || 'User'}
                          </p>
                          <p className="text-[13px] text-[#5A6A85] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                            {user?.role || 'STAFF'}
                          </p>
                        </div>
                      </div>
                      <button onClick={() => setShowProfileDropdown(false)} className="text-[#5A6A85] hover:text-[#FA896B] transition-colors p-1 rounded-full hover:bg-gray-100 mt-1">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-[18px] h-[18px]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    <Divider sx={{ my: 1, borderColor: '#EAEFF4' }} />

                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          setShowProfileDropdown(false);
                          navigate('/profile');
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[#5A6A85] hover:bg-[#F2F6FA] hover:text-spike-primary transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                      >
                        <AccountCircle sx={{ fontSize: 20 }} />
                        <span className="text-[14px] font-[500]">My Profile</span>
                      </button>
                    </div>

                    <Divider sx={{ my: 1, borderColor: '#EAEFF4' }} />

                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[#FA896B] hover:bg-[#FDEDE8] transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                    >
                      <Logout sx={{ fontSize: 20 }} />
                      <span className="text-[14px] font-[600]">Logout</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </Box>
        </Box>

        {/* Mobile Header Toolbar */}
        <Toolbar
          sx={{
            display: { xs: 'flex', md: 'none' },
            justifyContent: 'space-between',
            bgcolor: 'white',
            borderRadius: '12px',
            mt: 5,
            mx: 1,
            boxShadow: '0px 2px 10px rgba(0,0,0,0.05)',
            pointerEvents: 'auto'
          }}
        >
          <div className="flex items-center gap-2">
            <IconButton
              color="inherit"
              aria-label="open drawer"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ color: '#374151' }}
            >
              <MenuIcon />
            </IconButton>
            <Typography
              variant="h6"
              noWrap
              sx={{
                fontWeight: 800,
                color: '#2A3547',
                fontSize: '1.1rem',
                fontFamily: "'Plus Jakarta Sans', sans-serif"
              }}
            >
              EXP
            </Typography>
          </div>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {/* App Toggle (Mobile) */}
            <div className="flex items-center bg-[#F2F6FA] rounded-full p-0.5 border border-[#EAEFF4]">
              {showBothModuleToggle ? (
                <>
                  <button
                    onClick={() => navigate('/dashboard')}
                    className={`px-3 py-1 rounded-full text-[12px] font-[600] transition-all ${!isExpensesPage ? 'bg-white text-[#5D87FF] shadow-sm' : 'text-[#5A6A85]'}`}
                  >
                    Inv
                  </button>
                  <button
                    onClick={() => navigate('/expenses_dashboard')}
                    className={`px-3 py-1 rounded-full text-[12px] font-[600] transition-all ${isExpensesPage ? 'bg-white text-[#5D87FF] shadow-sm' : 'text-[#5A6A85]'}`}
                  >
                    Exp
                  </button>
                </>
              ) : (
                <span className="px-3 py-1 rounded-full text-[12px] font-[600] bg-white text-[#5D87FF] shadow-sm">
                  {hasExpensesModule ? 'Exp' : 'Inv'}
                </span>
              )}
            </div>

            <div className="relative">
              <IconButton color="inherit" onClick={handleNotificationsToggle} sx={{ color: '#5A6A85' }}>
                <Badge
                  badgeContent={notifications.filter(n => !n.isRead && ['expense', 'petty', 'spend', 'travel', 'accommodation', 'booking'].some(key => n.title?.toLowerCase().includes(key) || n.message?.toLowerCase().includes(key))).length}
                  color="error"
                  sx={{ '& .MuiBadge-badge': { fontSize: '10px', height: '16px', minWidth: '16px' } }}
                >
                  <NotificationsIcon />
                </Badge>
              </IconButton>

              {/* Inline Tailwind Dropdown Menu (Mobile) */}
              {notificationsOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={handleNotificationsClose}></div>
                  <div className="absolute right-[-10px] top-full mt-[12px] w-[320px] bg-white rounded-[16px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2 transform origin-top-right transition-all">
                    <div className="flex items-center justify-between px-4 py-2 mb-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[18px] font-[600] text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">Notifications</h3>
                        <div className="bg-[#5D87FF] text-white text-[11px] font-[600] px-2 py-0.5 rounded-full font-['Plus_Jakarta_Sans',sans-serif]">
                          {notifications.filter(n => !n.isRead && ['expense', 'petty', 'spend', 'travel', 'accommodation', 'booking'].some(key => n.title?.toLowerCase().includes(key) || n.message?.toLowerCase().includes(key))).length} new
                        </div>
                      </div>
                      <button onClick={handleNotificationsClose} className="text-[#5A6A85] hover:text-[#FA896B] transition-colors p-1 rounded-full hover:bg-gray-100">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-[18px] h-[18px]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    {(() => {
                      const expenseKeywords = ['expense', 'petty', 'spend', 'travel', 'accommodation', 'booking'];
                      const visibleNotifications = notifications.filter(n =>
                        !hiddenNotificationIds.has(n.id) &&
                        expenseKeywords.some(key =>
                          n.title?.toLowerCase().includes(key) ||
                          n.message?.toLowerCase().includes(key)
                        )
                      );

                      if (visibleNotifications.length === 0) {
                        return <div className="px-4 py-3 text-[14px] text-[#5A6A85] font-['Plus_Jakarta_Sans',sans-serif]">No new notifications</div>;
                      }

                      return (
                        <div className="max-h-[350px] overflow-y-auto [&::-webkit-scrollbar]:hidden">
                          {visibleNotifications.map((notification) => {
                            const isEvent = notification.title?.toLowerCase().includes('event');
                            const isSettings = notification.title?.toLowerCase().includes('settings');
                            const isLaunch = !isEvent && !isSettings;
                            const isExpanded = expandedNotificationId === notification.id;

                            const iconColor = isEvent ? '#49BEFF' : isSettings ? '#5A6A85' : '#FA896B';
                            const bgColor = isEvent ? '#E8F7FF' : isSettings ? '#F2F6FA' : '#FDEDE8';

                            return (
                              <div
                                key={notification.id}
                                onClick={() => setExpandedNotificationId(isExpanded ? null : notification.id)}
                                className={`px-[12px] py-[10px] rounded-[8px] mb-[4px] cursor-pointer transition-all ${isExpanded || !notification.isRead ? 'bg-[#ECF2FF]' : 'hover:bg-[#F9FAFB]'
                                  }`}
                              >
                                <div className="flex items-start w-full gap-3">
                                  <div className="w-[36px] h-[36px] rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: bgColor, color: iconColor }}>
                                    {isEvent && <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[18px] h-[18px]"><path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg>}
                                    {isLaunch && <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[18px] h-[18px]"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" /></svg>}
                                  </div>
                                  <div className="flex-1 min-w-0 pr-1">
                                    <h4
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        navigateFromNotificationTitle(notification);
                                      }}
                                      className={`text-[14px] font-[600] text-[#2A3547] ${isExpanded ? '' : 'truncate'}`}
                                    >
                                      {notification.title}
                                    </h4>
                                    <p className={`text-[12px] text-[#5A6A85] ${isExpanded ? 'whitespace-normal' : 'truncate'}`}>{notification.message}</p>
                                    {isExpanded && (
                                      <div className="flex flex-row gap-3 mt-2 pt-2 border-t border-[#EAEFF4]">
                                        {!notification.isRead && (
                                          <button onClick={(e) => { e.stopPropagation(); handleNotificationClick(notification); }} className="text-[12px] font-[600] text-[#5D87FF] hover:underline">Read</button>
                                        )}
                                        <button onClick={(e) => { e.stopPropagation(); handleClearNotification(e, notification.id); }} className="text-[12px] font-[600] text-[#FA896B] hover:underline">Clear</button>
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setExpandedNotificationId(isExpanded ? null : notification.id);
                                    }}
                                    className="text-[#94A3B8] shrink-0 mt-0.5"
                                  >
                                    {isExpanded ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                    <div className="px-4 mt-2 mb-1 flex items-center gap-2">
                      <button onClick={() => navigate('/all-notifications?module=expenses')} className="flex-1 border border-[#5D87FF] text-[#5D87FF] rounded-full py-[6px] text-[12px] font-[600] hover:bg-[#F2F6FA]">See All</button>
                      <button onClick={handleClearAll} className="flex-1 bg-gray-50 text-[#5A6A85] border border-[#EAEFF4] rounded-full py-[6px] text-[12px] font-[600] hover:bg-gray-100">Clear All</button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile Avatar (Mobile) */}
            <div className="relative">
              <Avatar
                onClick={handleProfileMenuOpen}
                src={user?.profileImage}
                sx={{ width: 32, height: 32, cursor: 'pointer', border: '1px solid #EAEFF4' }}
              />

              {/* Inline Tailwind Profile Dropdown (Mobile) */}
              {showProfileDropdown && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowProfileDropdown(false)}></div>
                  <div className="absolute right-0 top-full mt-[12px] w-[280px] bg-white rounded-[16px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2 transform origin-top-right transition-all">
                    {/* Header with Avatar and Close Button */}
                    <div className="flex items-start justify-between px-3 py-3 mb-1">
                      <div className="flex items-center gap-3">
                        <div className="w-[45px] h-[45px] rounded-full overflow-hidden flex items-center justify-center bg-gray-100 border border-[#EAEFF4]">
                          {user?.profileImage ? (
                            <img src={`${API_Image}/${user.profileImage}`} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#ECF2FF] text-[#5D87FF] font-bold text-xl uppercase font-['Plus_Jakarta_Sans',sans-serif]">
                              {user?.firstName?.charAt(0) || 'U'}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[16px] font-[600] text-[#2A3547] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                            {user?.firstName || 'User'}
                          </p>
                          <p className="text-[13px] text-[#5A6A85] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                            {user?.role || 'STAFF'}
                          </p>
                        </div>
                      </div>
                      <button onClick={() => setShowProfileDropdown(false)} className="text-[#5A6A85] hover:text-[#FA896B] transition-colors p-1 rounded-full hover:bg-gray-100 mt-1">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-[18px] h-[18px]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    <Divider sx={{ my: 1, borderColor: '#EAEFF4' }} />

                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          setShowProfileDropdown(false);
                          navigate('/profile');
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[#5A6A85] hover:bg-[#F2F6FA] hover:text-spike-primary transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                      >
                        <AccountCircle sx={{ fontSize: 20 }} />
                        <span className="text-[14px] font-[500]">My Profile</span>
                      </button>
                    </div>

                    <Divider sx={{ my: 1, borderColor: '#EAEFF4' }} />

                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[#FA896B] hover:bg-[#FDEDE8] transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                    >
                      <Logout sx={{ fontSize: 20 }} />
                      <span className="text-[14px] font-[600]">Logout</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Mobile Drawer */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={handleDrawerToggle}
        ModalProps={{
          keepMounted: true, // Better open performance on mobile
        }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth, bgcolor: '#f9fafb', borderRadius: 0 },
        }}
      >
        {drawer}
      </Drawer>



      {/* Desktop Drawer */}
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            bgcolor: 'transparent',
            backgroundImage: 'none !important',
          },
        }}
        PaperProps={{
          style: {
            width: drawerWidth,
            border: 'none',
            backgroundColor: '#ffffff',
            borderRadius: '0px 20px 20px 0px', // Right side rounded only
            boxShadow: '4px 0px 18px 0px rgba(47, 43, 61, 0.05)',
            margin: '0', // Removed margins to stick to left
            height: '100%',
            overflow: 'hidden'
          },
        }}
        open
      >
        {drawer}
      </Drawer>


      {/* All Notifications Modal */}
      <Dialog
        open={allNotificationsOpen}
        onClose={handleCloseAllNotifications}
        maxWidth="md"
        fullWidth
        PaperProps={{
          style: {
            borderRadius: '16px',
            backgroundColor: '#F2F6FA',
            boxShadow: '0px 4px 18px 0px rgba(47, 43, 61, 0.05)',
            maxHeight: '80vh',
          }
        }}
      >
        <div className="flex items-center justify-between p-6 bg-white border-b border-[#EAEFF4]">
          <div>
            <h2 className="text-[20px] font-[600] text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">All Notifications</h2>
            <p className="text-[14px] text-[#5A6A85] font-['Plus_Jakarta_Sans',sans-serif] mt-1">Review your entire notification history</p>
          </div>
          <button onClick={handleCloseAllNotifications} className="p-2 text-[#5A6A85] hover:bg-gray-100 rounded-full transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[24px] h-[24px]">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <DialogContent sx={{ p: '24px' }}>
          {(() => {
            const expenseKeywords = ['expense', 'petty', 'spend', 'travel'];
            const filteredNotifications = notifications.filter(n =>
              expenseKeywords.some(key =>
                n.title?.toLowerCase().includes(key) ||
                n.message?.toLowerCase().includes(key)
              )
            );

            if (filteredNotifications.length === 0) {
              return (
                <div className="text-center py-10 bg-white rounded-2xl shadow-sm">
                  <div className="w-16 h-16 bg-[#ECF2FF] rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="#5D87FF" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" /></svg>
                  </div>
                  <p className="text-[16px] font-[600] text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">You're all caught up!</p>
                  <p className="text-[14px] text-[#5A6A85] font-['Plus_Jakarta_Sans',sans-serif] mt-1">No notifications found right now.</p>
                </div>
              );
            }

            return (
              <div className="flex flex-col gap-6">
                {/* Note: This is a pseudo-grouping map for the sake of UI structure since we don't have extensive backend groupings yet */}
                {[
                  {
                    label: "Today",
                    color: "#5D87FF",
                    items: filteredNotifications.filter(n => {
                      const today = new Date().toDateString();
                      return new Date(n.createdAt).toDateString() === today;
                    })
                  },
                  {
                    label: "Yesterday",
                    color: "#FFAE1F",
                    items: filteredNotifications.filter(n => {
                      const yesterday = new Date();
                      yesterday.setDate(yesterday.getDate() - 1);
                      return new Date(n.createdAt).toDateString() === yesterday.toDateString();
                    })
                  },
                  {
                    label: "Earlier",
                    color: "#5A6A85",
                    items: filteredNotifications.filter(n => {
                      const today = new Date().toDateString();
                      const yesterday = new Date();
                      yesterday.setDate(yesterday.getDate() - 1);
                      const notDate = new Date(n.createdAt).toDateString();
                      return notDate !== today && notDate !== yesterday.toDateString();
                    })
                  }
                ].map((group, idx) => (
                  group.items.length > 0 && (
                    <div key={idx} className="bg-white rounded-2xl shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] overflow-hidden">
                      <div className="px-6 py-4 border-b border-[#EAEFF4] flex items-center gap-2">
                        <div className="w-[8px] h-[8px] rounded-full" style={{ backgroundColor: group.color }}></div>
                        <h3 className="text-[16px] font-[600] text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">{group.label}</h3>
                      </div>
                      <div>
                        {group.items.map((notification, i) => {
                          const isEvent = notification.title?.toLowerCase().includes('event');
                          const isSettings = notification.title?.toLowerCase().includes('settings');
                          const isLaunch = !isEvent && !isSettings;
                          const iconColor = isEvent ? '#49BEFF' : isSettings ? '#5A6A85' : '#FA896B';
                          const bgColor = isEvent ? '#E8F7FF' : isSettings ? '#F2F6FA' : '#FDEDE8';

                          return (
                            <div
                              key={notification.id}
                              className={`flex items-start justify-between gap-4 p-6 ${i !== group.items.length - 1 ? 'border-b border-[#EAEFF4]' : ''} hover:bg-[#F9FAFB] transition-colors relative ${getNotificationRoute(notification) ? 'cursor-pointer' : ''}`}
                              onClick={() => {
                                const route = getNotificationRoute(notification);
                                if (route) {
                                  handleNotificationClick(notification);
                                  handleCloseAllNotifications();
                                  navigate(route);
                                }
                              }}
                            >

                              {/* Unread indicator line */}
                              {!notification.isRead && (
                                <div className="absolute left-0 top-0 bottom-0 w-[4px] bg-[#5D87FF]"></div>
                              )}

                              <div className="flex items-start gap-4 flex-1">
                                <div className="w-[48px] h-[48px] rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: bgColor, color: iconColor }}>
                                  {isEvent && <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[24px] h-[24px]"><path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg>}
                                  {isSettings && <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[24px] h-[24px]"><path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>}
                                  {isLaunch && <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[24px] h-[24px]"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" /></svg>}
                                </div>

                                <div className="flex-1 mt-1">
                                  <h4 className={`text-[15px] font-[600] font-['Plus_Jakarta_Sans',sans-serif] mb-1 ${!notification.isRead ? 'text-[#2A3547]' : 'text-[#5A6A85]'}`}>
                                    {notification.title}
                                  </h4>
                                  <p className="text-[14px] font-[400] text-[#5A6A85] font-['Plus_Jakarta_Sans',sans-serif]">
                                    {notification.message}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-3 shrink-0">
                                <div className="text-[13px] text-[#5A6A85] font-['Plus_Jakarta_Sans',sans-serif]">
                                  {notification.createdAt ? new Date(notification.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '9:30 AM'}
                                </div>

                                <button
                                  onClick={(e) => handleClearNotification(e, notification.id)}
                                  className="flex items-center gap-1 text-[13px] font-[600] text-[#FA896B] hover:text-red-700 transition-colors py-1 px-2 rounded hover:bg-red-50"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[16px] h-[16px]">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                                  </svg>
                                  Delete
                                </button>
                              </div>

                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )
                ))}
              </div>
            )
          })}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default React.memo(ExpenseNavbar);
