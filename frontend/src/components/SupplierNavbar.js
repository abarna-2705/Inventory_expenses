import React, { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Avatar,
  Box,
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemButton,
  useTheme,
  useMediaQuery,
  Badge,
  Divider,
} from '@mui/material';
import {
  Menu as MenuIcon,
  AccountCircle,
  Logout,
} from '@mui/icons-material';

import {
  LayoutDashboard,
  Box as BoxIcon,
  FileText,
  UsersRound,
  LogOut,
  SlidersHorizontal,
  Search,
  Bell,
  User,
  X,
  Plus,
  ShoppingCart
} from 'lucide-react';
import { FiBell, FiSearch, FiLogOut, FiUser, FiSettings, FiCheckCircle, FiTrash2 } from 'react-icons/fi';
import { logout, clearError } from '../store/slices/supplierAuthSlice';
import { fetchNotifications, markNotificationRead } from '../store/slices/supplierNotificationSlice';

const drawerWidth = 290;

const SupplierNavbar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const profileDropdownRef = useRef(null);
  const notificationDropdownRef = useRef(null);

  const { supplier } = useSelector((state) => state.supplierAuth);
  const { items: notifications, unreadCount } = useSelector((state) => state.supplierNotifications);
  
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [expandedNotificationId, setExpandedNotificationId] = useState(null);
  const [hiddenNotificationIds, setHiddenNotificationIds] = useState(new Set());
  const [mobileOpen, setMobileOpen] = useState(false);

  // Periodic notification fetch
  useEffect(() => {
    if (!supplier?.id) return;
    dispatch(fetchNotifications({ limit: 20 }));
    const intervalId = setInterval(() => {
      dispatch(fetchNotifications({ limit: 20 }));
    }, 60000);
    return () => clearInterval(intervalId);
  }, [dispatch, supplier?.id]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setShowProfileDropdown(false);
      }
      if (notificationDropdownRef.current && !notificationDropdownRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/supplier-login');
    setShowProfileDropdown(false);
  };

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      dispatch(markNotificationRead(notification.id));
    }
    setExpandedNotificationId(expandedNotificationId === notification.id ? null : notification.id);
  };

  const getNotificationRoute = (notification) => {
    const entityType = notification?.entityType;
    const title = notification?.title?.toLowerCase() || '';
    const message = notification?.message?.toLowerCase() || '';
    const text = `${title} ${message}`;

    // Supplier module specific
    if (entityType === 'purchaseRequest' || entityType === 'purchase_request') return '/supplier_purchase_requests';
    if (entityType === 'purchaseOrder' || entityType === 'purchaseOrders' || entityType === 'purchase_order') return '/supplier_ordered_products';
    if (entityType === 'supplierInvoice' || entityType === 'invoice' || entityType === 'invoices') return '/supplier_invoices';
    if (entityType === 'deliveredProduct' || entityType === 'delivery') return '/supplier_delivered_products';
    if (entityType === 'catalog' || entityType === 'product') return '/supplier_catalog';

    // Keyword fallback
    if (text.includes('purchase request') || text.includes('request')) return '/supplier_purchase_requests';
    if (text.includes('purchase order') || text.includes('order')) return '/supplier_ordered_products';
    if (text.includes('invoice')) return '/supplier_invoices';
    if (text.includes('deliver') || text.includes('delivery')) return '/supplier_delivered_products';
    if (text.includes('catalog') || text.includes('product')) return '/supplier_catalog';

    return null;
  };

  const navigateFromNotificationTitle = (notification) => {
    const route = getNotificationRoute(notification);
    if (!route) return;
    if (!notification.isRead) {
      dispatch(markNotificationRead(notification.id));
    }
    setNotificationsOpen(false);
    setExpandedNotificationId(null);
    navigate(route);
  };

  const handleClearNotification = (e, notificationId) => {
    e.stopPropagation();
    setHiddenNotificationIds(prev => new Set(prev).add(notificationId));
  };

  const handleClearAll = () => {
    setHiddenNotificationIds(new Set(notifications.map(n => n.id)));
  };

  const iconProps = { size: 24, strokeWidth: 2 };

  const menuItems = [
    { text: 'Dashboard', icon: <LayoutDashboard {...iconProps} />, path: '/supplier_dashboard' },
    // { text: 'Purchase Requests', icon: <BoxIcon {...iconProps} />, path: '/supplier_purchase_requests' },
    { text: 'Purchase Orders', icon: <BoxIcon {...iconProps} />, path: '/supplier_ordered_products' },
    { text: 'Delivered Products', icon: <BoxIcon {...iconProps} />, path: '/supplier_delivered_products' },
    { text: 'My Product Catalog', icon: <BoxIcon {...iconProps} />, path: '/supplier_catalog' },
    { text: 'Product Cart Items', icon: <ShoppingCart {...iconProps} />, path: '/supplier_cartItems' },
    // { text: 'My Price Quotes', icon: <BoxIcon {...iconProps} />, path: '/supplier_price_quotes' },
    { text: 'Invoices', icon: <FileText {...iconProps} />, path: '/supplier_invoices' },
    { text: 'Add Invoice', icon: <FileText {...iconProps} />, path: '/supplier_addInvoices2' },
    { text: 'Your Profile', icon: <UsersRound {...iconProps} />, path: '/supplier_profile' }
  ];

  const drawer = (
    <div className="h-full flex flex-col bg-white text-spike-text-dark transition-all">
      {/* Logo Area */}
      <div className="px-[16px] pt-[32px] pb-[16px] flex flex-col items-center justify-center w-full">
        <div 
          className="cursor-pointer transition-transform hover:scale-105 flex items-center justify-center p-2 mb-1" 
          onClick={() => navigate('/supplier_dashboard')}
        >
          
        </div>
        <h1
          className="text-[18px] font-[800] tracking-tight text-[#2A3547] cursor-pointer font-['Plus_Jakarta_Sans',sans-serif] text-center"
          onClick={() => navigate('/supplier_dashboard')}
        >
          NINJA INVENTORY
        </h1>
      </div>

      <List sx={{ flexGrow: 1, pr: '16px', pt: 2, overflowY: 'auto' }} className="[&::-webkit-scrollbar]:hidden">
        {menuItems.map((item) => {
          const selected = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
          
          return (
            <React.Fragment key={item.text}>
              <ListItem disablePadding sx={{ mb: '4px' }}>
                <ListItemButton
                  selected={selected}
                  onClick={() => {
                    navigate(item.path);
                    if (isMobile) setMobileOpen(false);
                  }}
                  disableRipple
                  sx={{
                    color: selected ? '#000000' : '#1F2937',
                    borderRadius: '8px', 
                    padding: '10px 16px',
                    mx: '16px',
                    minHeight: '44px',
                    transition: 'all 0.2s',
                    bgcolor: selected ? '#F3F4F6' : 'transparent',
                    '&.Mui-selected': {
                      bgcolor: '#F3F4F6',
                      '&:hover': { bgcolor: '#F3F4F6' }
                    },
                    '&:hover': {
                      bgcolor: '#F3F4F6',
                      color: '#000000',
                    }
                  }}
                >
                  <ListItemIcon sx={{ color: 'inherit', minWidth: '36px' }}>
                    {React.cloneElement(item.icon, { size: 24, strokeWidth: selected ? 2.5 : 2 })}
                  </ListItemIcon>
                  <ListItemText
                      primary={item.text.toUpperCase()}
                      primaryTypographyProps={{
                        fontWeight: selected ? 600 : 500,
                        fontSize: '14px',
                        color: 'inherit',
                        fontFamily: "'Inter', system-ui, sans-serif"
                      }}
                    />
                </ListItemButton>
              </ListItem>
            </React.Fragment>
          );
        })}
      </List>
      
      {/* Bottom Profile Section */}
      <div className="mt-auto flex flex-col p-4 w-full">
        <div className="bg-[#ECF2FF] rounded-[12px] p-3 flex items-center justify-between w-full">
          <div className="flex items-center gap-3">
            <div className="w-[40px] h-[40px] rounded-full overflow-hidden flex-shrink-0 bg-white shadow-sm flex items-center justify-center font-bold text-gray-500 relative">
              {supplier?.profile_image ? (
                <img src={process.env.REACT_APP_API_URL?.replace('/api', '') + '/' + supplier.profile_image} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-white text-[#2A3547]">
                  {supplier?.name?.charAt(0).toUpperCase() || 'S'}
                </div>
              )}
            </div>
            <div>
              <p className="font-[600] text-[14px] text-[#2A3547] leading-tight font-['Plus_Jakarta_Sans',sans-serif]">
                {supplier?.name || 'Supplier'}
              </p>
              <p className="text-[12px] text-[#5A6A85] mt-0.5 font-[400] font-['Plus_Jakarta_Sans',sans-serif]">
                Supplier Portal
              </p>
            </div>
          </div>
          <div 
            className="text-[#5D87FF] bg-transparent rounded-full p-2 hover:bg-white transition-colors cursor-pointer flex items-center justify-center" 
            onClick={handleLogout}
          >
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
          {/* Left Greeting area */}
          <div className="flex items-center gap-4">
            {/* Left side empty to match modern style */}
          </div>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            

            {/* Notification Icon & Dropdown (Desktop) */}
            <div className="relative" ref={notificationDropdownRef}>
              <button 
                onClick={() => {
                  setNotificationsOpen(!notificationsOpen);
                  setShowProfileDropdown(false);
                }}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-xl transition-all relative"
              >
                <Badge 
                  badgeContent={notifications.filter(n => !n.isRead).length}
                  color="warning" 
                  invisible={!notifications.some(n => !n.isRead)}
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
                    <Bell size={28} strokeWidth={2} />
                </Badge>
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-full mt-3 w-[360px] bg-white rounded-[20px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2">
                  <div className="flex items-center justify-between px-4 py-2 mb-2">
                    <h3 className="text-[17px] font-[600] text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">Notifications</h3>
                    <div className="bg-[#5D87FF] text-white text-[11px] font-[600] px-2 py-0.5 rounded-full font-['Plus_Jakarta_Sans',sans-serif]">
                      {notifications.filter(n => !n.isRead).length} new
                    </div>
                  </div>

                  <div className="max-h-[350px] overflow-y-auto [&::-webkit-scrollbar]:hidden">
                    {(() => {
                      const visibleNotifications = notifications.filter(n => !hiddenNotificationIds.has(n.id));

                      if (visibleNotifications.length === 0) {
                        return <div className="px-4 py-6 text-center text-sm text-[#5A6A85] italic font-['Plus_Jakarta_Sans',sans-serif]">No new notifications</div>;
                      }

                      return visibleNotifications.map((notification) => (
                        <div
                          key={notification.id}
                          onClick={() => {
                              setExpandedNotificationId(expandedNotificationId === notification.id ? null : notification.id);
                            }}
                          className={`px-4 py-3 rounded-xl mb-1 cursor-pointer transition-all ${expandedNotificationId === notification.id || !notification.isRead ? 'bg-[#ECF2FF]/50' : 'hover:bg-gray-50'}`}
                        >
                          <div className="flex items-start gap-4">
                            <div className="w-10 h-10 rounded-full bg-[#ECF2FF] flex items-center justify-center shrink-0 text-[#5D87FF]">
                               <Bell size={18} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigateFromNotificationTitle(notification);
                                }}
                                className={`text-[14px] font-[600] text-[#2A3547] truncate font-['Plus_Jakarta_Sans',sans-serif] ${expandedNotificationId === notification.id ? 'whitespace-normal' : ''}`}
                              >
                                {notification.title}
                              </p>
                              <p className={`text-[13px] text-[#5A6A85] truncate font-['Plus_Jakarta_Sans',sans-serif] ${expandedNotificationId === notification.id ? 'whitespace-normal mt-1' : ''}`}>
                                {notification.message}
                              </p>
                            </div>
                          </div>
                        </div>
                      ));
                    })()}
                  </div>

                  <div className="px-4 mt-3 mb-2 flex items-center gap-2">
                    <button 
                      onClick={() => navigate('/all-notifications?module=supplier')}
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
              )}
            </div>

            {/* Profile Section with Dropdown Trigger */}
            <div className="relative" ref={profileDropdownRef}>
                <div 
                    onClick={() => {
                      setShowProfileDropdown(!showProfileDropdown);
                      setNotificationsOpen(false);
                    }}
                    className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-1.5 pr-3 rounded-2xl transition-all group"
                >
                    <div className="relative">
                        <div className="w-[42px] h-[42px] rounded-full overflow-hidden border border-gray-100 shadow-sm">
                            {supplier?.profile_image ? (
                                <img src={process.env.REACT_APP_API_URL?.replace('/api', '') + '/' + supplier.profile_image} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-[#ECF2FF] text-[#5D87FF] font-bold">
                                    {supplier?.name?.charAt(0).toUpperCase() || 'S'}
                                </div>
                            )}
                        </div>
                        <span className="absolute bottom-0.5 right-0.5 w-3 h-3 bg-[#00D4B2] border-2 border-white rounded-full"></span>
                    </div>
                    {/* User Name and Role */}
                    <div className="hidden sm:block">
                        <p className="text-[15px] font-[600] text-[#2A3547] leading-tight font-['Plus_Jakarta_Sans',sans-serif]">
                            {supplier?.name || 'Supplier'}
                        </p>
                        <p className="text-[13px] text-[#5A6A85] font-[400] font-['Plus_Jakarta_Sans',sans-serif] mt-[2px]">
                            Supplier Portal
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
                            {supplier?.profile_image ? (
                              <img src={process.env.REACT_APP_API_URL?.replace('/api', '') + '/' + supplier.profile_image} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-[#ECF2FF] text-[#5D87FF] font-bold text-lg">
                                {supplier?.name?.charAt(0).toUpperCase() || 'S'}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[16px] font-[600] text-[#2A3547] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                              {supplier?.name || 'Supplier'}
                            </p>
                            <p className="text-[13px] text-[#5A6A85] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                              {supplier?.ownerName || 'CEO'}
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
                            navigate('/supplier_profile');
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[#5A6A85] hover:bg-[#F2F6FA] hover:text-spike-primary transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                        >
                          <AccountCircle sx={{ fontSize: 20 }} />
                          <span className="text-[14px] font-[500]">My Profile</span>
                        </button>
                      </div>
  
                      <Divider sx={{ my: 1, borderColor: '#EAEFF4' }} />
  
                      <button
                        onClick={handleLogout}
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
            minHeight: '64px !important', 
            display: { md: 'none' }, 
            pointerEvents: 'auto', 
            bgcolor: 'white', 
            mt: 5, 
            mx: 1,
            borderRadius: '12px', 
            boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
            justifyContent: 'space-between'
          }}
        >
          <div className="flex items-center gap-2">
            <IconButton
              color="inherit"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ color: '#374151' }}
            >
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" sx={{ color: '#2A3547', fontWeight: 800, fontSize: '1.1rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              NINJA
            </Typography>
          </div>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <div className="relative">
              <IconButton color="inherit" onClick={() => { setNotificationsOpen(!notificationsOpen); setShowProfileDropdown(false); }} sx={{ color: '#5A6A85' }}>
                <Badge 
                  badgeContent={notifications.filter(n => !n.isRead).length} 
                  color="error"
                  sx={{ '& .MuiBadge-badge': { fontSize: '10px', height: '16px', minWidth: '16px' } }}
                >
                   <Bell size={24} />
                </Badge>
              </IconButton>
              
              {notificationsOpen && (
                <div className="absolute right-[-10px] top-full mt-3 w-[320px] bg-white rounded-[20px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2">
                  <div className="flex items-center justify-between px-4 py-2 mb-1">
                    <h3 className="text-[16px] font-[600] text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">Notifications</h3>
                    <div className="bg-[#5D87FF] text-white text-[10px] font-[600] px-2 py-0.5 rounded-full">{notifications.filter(n => !n.isRead).length} new</div>
                  </div>
                  <div className="max-h-[300px] overflow-y-auto [&::-webkit-scrollbar]:hidden">
                    {notifications.filter(n => !hiddenNotificationIds.has(n.id)).map((notification) => (
                      <div key={notification.id} onClick={() => setExpandedNotificationId(expandedNotificationId === notification.id ? null : notification.id)} className={`px-3 py-2 rounded-xl mb-1 cursor-pointer transition-all ${!notification.isRead ? 'bg-[#ECF2FF]/50' : 'hover:bg-gray-50' }`}>
                        <p
                          onClick={(e) => {
                            e.stopPropagation();
                            navigateFromNotificationTitle(notification);
                          }}
                          className={`text-[13px] font-[600] text-[#2A3547] ${expandedNotificationId === notification.id ? '' : 'truncate'}`}
                        >
                          {notification.title}
                        </p>
                        <p className={`text-[12px] text-[#5A6A85] ${expandedNotificationId === notification.id ? '' : 'truncate'}`}>{notification.message}</p>
                        {expandedNotificationId === notification.id && (
                          <div className="flex gap-3 mt-2 pt-2 border-t border-[#EAEFF4]">
                            {!notification.isRead && <button onClick={(e) => { e.stopPropagation(); dispatch(markNotificationRead(notification.id)); }} className="text-[11px] font-bold text-[#5D87FF]">Read</button>}
                            <button onClick={(e) => { e.stopPropagation(); handleClearNotification(e, notification.id); }} className="text-[11px] font-bold text-[#FA896B]">Clear</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="px-3 mt-2 flex gap-2">
                    <button onClick={() => navigate('/all-notifications?module=supplier')} className="flex-1 border border-[#5D87FF] text-[#5D87FF] rounded-full py-1.5 text-[12px] font-[600]">All</button>
                    <button onClick={handleClearAll} className="flex-1 bg-gray-50 border border-[#EAEFF4] text-[#5A6A85] rounded-full py-1.5 text-[12px] font-[600]">Clear All</button>
                  </div>
                </div>
              )}
            </div>

            <Avatar 
              onClick={() => { setShowProfileDropdown(!showProfileDropdown); setNotificationsOpen(false); }}
              src={supplier?.profile_image ? process.env.REACT_APP_API_URL?.replace('/api', '') + '/' + supplier.profile_image : undefined} 
              sx={{ width: 32, height: 32, cursor: 'pointer', bgcolor: '#5D87FF', fontSize: '0.875rem' }}
            >
               {!supplier?.profile_image && (supplier?.name?.charAt(0) || 'S')}
            </Avatar>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Mobile Drawer */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={handleDrawerToggle}
        ModalProps={{
          keepMounted: true,
        }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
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
            border: 'none',
            borderRight: '1px solid #EAEFF4',
          },
        }}
        PaperProps={{
          style: {
            width: drawerWidth,
            overflowX: 'hidden',
          },
        }}
        open
      >
        {drawer}
      </Drawer>
    </>
  );
};

export default React.memo(SupplierNavbar);