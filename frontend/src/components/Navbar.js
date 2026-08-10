import React, { useEffect, useState } from 'react';
import { FiGrid, FiBox, FiPackage, FiTruck, FiUsers, FiSettings, FiBell, FiLogOut, FiCheckCircle, FiTrash2 } from 'react-icons/fi';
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
} from '@mui/material';
import {
  Menu as MenuIcon,
  AccountCircle,
  Logout,
  Settings,
  Notifications as NotificationsIcon,
  ExpandLess,
  ExpandMore,
  Search as SearchIcon
} from '@mui/icons-material';
import { Snackbar, Alert as MuiAlert } from '@mui/material';
import { X } from 'lucide-react';

import {
  LayoutDashboard,
  BarChart2,
  Package,
  MapPin,
  Laptop,
  TrainFront,
  MonitorSmartphone,
  ShoppingCart,
  Trash2,
  Box as BoxIcon,
  Users,
  Building2,
  FileText,
  CreditCard,
  Contact,
  ClipboardList,
  PackageCheck,
  GitMerge, Tag, Store, ShoppingBag,
  Receipt, FilePlus, FileStack,
  UsersRound,
  Settings as SettingsLucide,
  LogOut,
  SlidersHorizontal,
  Mail,
  Plus
} from 'lucide-react';
import { logout } from '../store/slices/authSlice';
import { fetchNotifications, markNotificationRead } from '../store/slices/notificationsSlice';
import { useThemeMode } from '../theme/ThemeContext';
import { canAccessExpenses, canAccessInventory } from '../utils/moduleAccess';

const drawerWidth = 290;

const Navbar = () => {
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
  const [profileOpen, setProfileOpen] = useState(false);
  const [expandedNotificationId, setExpandedNotificationId] = useState(null);
  const [allNotificationsOpen, setAllNotificationsOpen] = useState(false);
  const [hiddenNotificationIds, setHiddenNotificationIds] = useState(new Set());
  const [mobileOpen, setMobileOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [invoicesOpen, setInvoicesOpen] = useState(false);
  const [suppliersOpen, setSuppliersOpen] = useState(false);
  const [procurementOpen, setProcurementOpen] = useState(false);
  const [assetsDetailsOpen, setAssetsDetailsOpen] = useState(location.pathname.startsWith('/inventory/assets_details'));
  const [toastOpen, setToastOpen] = useState(false);
  const [latestNotification, setLatestNotification] = useState(null);
  const [prevUnreadCount, setPrevUnreadCount] = useState(unreadCount);

  const API_Image = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

  useEffect(() => {
    if (!user?.id) return;

    dispatch(fetchNotifications({ limit: 20 }));
    const intervalId = setInterval(() => {
      dispatch(fetchNotifications({ limit: 20 }));
    }, 10000); // Poll every 10 seconds for real-time feel

    return () => clearInterval(intervalId);
  }, [dispatch, user?.id]);

  useEffect(() => {
    if (unreadCount > prevUnreadCount) {
      const newNotif = notifications.find(n => !n.isRead);
      if (newNotif) {
        setLatestNotification(newNotif);
        setToastOpen(true);
      }
    }
    setPrevUnreadCount(unreadCount);
  }, [unreadCount, notifications, prevUnreadCount]);

  const handleProfileToggle = () => {
    setProfileOpen((prev) => !prev);
    if (!profileOpen) setNotificationsOpen(false);
  };

  const handleProfileClose = () => {
    setProfileOpen(false);
  };

  const canViewLocations =
    user?.role === 'CEO' ||
    user?.role === 'ADMIN' ||
    (
      ['MANAGER', 'STAFF'].includes(user?.role) &&
      user?.department === 'Technical Operation'
    );

  const hasInventoryModule = canAccessInventory(user);
  const hasExpensesModule = canAccessExpenses(user);
  const isCeo = String(user?.role || '').toUpperCase() === 'CEO';
  const showBothModuleToggle = (hasInventoryModule && hasExpensesModule) || isCeo;
  const expenseRoutes = [
    '/expenses',
    '/expenses_dashboard', '/create_expenses', '/draft_expenses',
    '/returned_expenses', '/pending_expenses', '/on_hold_expenses', '/rejected_expenses',
    '/view_expenses', '/deleted_expenses', '/petty_cash', '/expense_users'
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

  const getNotificationRoute = (notification) => {
    const entityType = notification?.entityType;
    const entityTypeLower = String(entityType || '').toLowerCase();
    const title = notification?.title?.toLowerCase() || '';
    const message = notification?.message?.toLowerCase() || '';

    // Expense Permission Requests
    if (
      entityType === 'ExpensePermissionRequest' ||
      entityType === 'EXPENSE_PERMISSION_REQUEST' ||
      title.includes('expense access') ||
      title.includes('expense permission') ||
      message.includes('expenses module')
    ) {
      return '/expense_permission_requests';
    }

    // Workflow Status (must be first so chat notifications are not swallowed by purchaseRequest matching)

    if (
      entityType === 'New message in' ||
      entityType === 'workflowStatus' ||
      entityTypeLower === 'workflowstatus' ||
      title.startsWith('new message in ') ||
      message.startsWith('new message in ') ||
      title.includes('new message in pr') ||
      message.includes('new message in pr')
    ) {
      return '/procurement?tab=workflow';
    }

    // Purchase Requests (ProcurementVoice)
    if (
      entityType === 'purchaseRequest' ||
      entityType === 'purchase_request' ||
      entityType === 'PURCHASE_REQUEST'
    ) {
      return '/procurement?tab=requests';
    }
    // Purchase Orders
    if (
      entityType === 'purchaseOrder' ||
      entityType === 'purchaseOrders' ||
      entityType === 'purchase_order'
    ) {
      return '/procurement?tab=orders';
    }
    // Invoices
    if (entityType === 'invoices' || entityType === 'invoice') {
      return '/invoices/view';
    }
    // Payments
    if (entityType === 'payment') return '/payments';
    // Products
    if (entityType === 'product') return '/products';
    // Inventory
    if (entityType === 'inventoryItem' || entityType === 'inventory') return '/inventory';
    // Suppliers
    if (entityType === 'supplier') return '/suppliers';
    // Users
    if (entityType === 'user') return '/users';
    // Travel Requests
    if (entityType === 'TravelRequest' || entityType === 'travelRequest') return '/travel_req_details';
    // Accommodation Requests
    if (entityType === 'AccommodationRequest' || entityType === 'accommodationRequest') return '/accommodation_req_details';
    // Fallback from title / message keywords
    if (title.includes('purchase order') || message.includes('purchase order')) return '/procurement?tab=orders';
    if (title.includes('purchase request') || message.includes('purchase request') || title.includes('price quote') || title.includes('quote')) return '/procurement?tab=requests';
    if (title.includes('invoice')) return '/invoices/view';
    if (title.includes('payment')) return '/payments';
    if (title.includes('product')) return '/products';
    if (title.includes('inventory') || message.includes('inventory')) return '/inventory';
    if (title.includes('supplier') || message.includes('supplier')) return '/suppliers';
    if (title.includes('travel') || message.includes('travel request')) return '/travel_req_details';
    if (title.includes('accommodation') || message.includes('accommodation')) return '/accommodation_req_details';
    return null;
  };

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      dispatch(markNotificationRead(notification.id));
    }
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
    {
      text: 'Dashboard',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" d="M7.142 18.97c-1.957-.07-3.142-.313-3.97-1.142C2 16.657 2 14.771 2 11s0-5.657 1.172-6.828S6.229 3 10 3h4c3.771 0 5.657 0 6.828 1.172S22 7.229 22 11s0 5.657-1.172 6.828c-.808.809-1.956 1.06-3.828 1.137" opacity="0.5" /><path d="M9.95 16.05c.93-.93 1.396-1.396 1.97-1.427q.08-.003.159 0c.574.03 1.04.496 1.971 1.427c2.026 2.026 3.039 3.039 2.755 3.913a1.5 1.5 0 0 1-.09.218C16.297 21 14.865 21 12 21s-4.298 0-4.715-.819a1.5 1.5 0 0 1-.09-.218c-.284-.874.729-1.887 2.755-3.913Z" /></g></svg>
      ),
      path: '/dashboard'
    },
    // { 
    //   text: 'Analytics', 
    //   icon: (
    //     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" d="M22 22H2"/><path d="M21 22v-7.5a1.5 1.5 0 0 0-1.5-1.5h-3a1.5 1.5 0 0 0-1.5 1.5V22" opacity="0.5"/><path d="M15 22V5c0-1.414 0-2.121-.44-2.56C14.122 2 13.415 2 12 2s-2.121 0-2.56.44C9 2.878 9 3.585 9 5v17"/><path d="M9 22V9.5A1.5 1.5 0 0 0 7.5 8h-3A1.5 1.5 0 0 0 3 9.5V22" opacity="0.5"/></g></svg>
    //   ), 
    //   path: '/analytics' 
    // },
    {
      text: 'Inventory',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" d="M21.984 10c-.037-1.311-.161-2.147-.581-2.86c-.598-1.015-1.674-1.58-3.825-2.708l-2-1.05C13.822 2.461 12.944 2 12 2s-1.822.46-3.578 1.382l-2 1.05C4.271 5.56 3.195 6.125 2.597 7.14C2 8.154 2 9.417 2 11.942v.117c0 2.524 0 3.787.597 4.801c.598 1.015 1.674 1.58 3.825-2.709l2 1.049C10.178 21.539 11.056 22 12 22s1.822-.46 3.578-1.382l2-1.05c2.151-1.129 3.227-1.693 3.825-2.708c.42-.713.544-1.549.581-2.86M21 7.5l-4 2M12 12L3 7.5m9 4.5v9.5m0-9.5l4.5-2.25l.5-.25m0 0V13m0-3.5l-9.5-5" /></svg>
      ),
      path: '/inventory',
      submenu: [
        ...(
          (
            user?.department === 'Technical Operation' ||
            ['CEO', 'ADMIN'].includes(user?.role) ||
            (user?.department !== 'Technical Operation' && user?.role === 'MANAGER')
          )
            ? [{
              text: 'Locations',
              icon: <MapPin {...iconProps} size={18} />,
              path: '/inventory/locations'
            }]
            : []
        ),
        { text: 'Assets Types', icon: <MonitorSmartphone {...iconProps} size={18} />, path: '/inventory/assets_type', roles: ['CEO', 'ADMIN', 'MANAGER'] },
        {
          text: 'Assets Details',
          icon: <Laptop {...iconProps} size={18} />,
          path: '/inventory/assets_details',
          submenu: [
            ...(
              (['CEO', 'ADMIN', 'MANAGER'].includes(user?.role) || user?.department === 'Technical Operation' || (user?.department && (user.department.includes('Account') || user.department.includes('Finance'))))
                ? [{ text: 'Station Assets', icon: <TrainFront {...iconProps} size={16} />, path: '/inventory/station_assets' }]
                : []
            ),
            // Employee Assets is visible to ALL users with no restriction
            { text: 'Employee Assets', icon: <MonitorSmartphone {...iconProps} size={16} />, path: '/inventory/ho_assets' },
          ]

        },

        // { text: 'Renewal Plans', icon: <MonitorSmartphone {...iconProps} size={18} />, path: '/inventory/renewal_plans', roles: ['CEO', 'ADMIN', 'MANAGER'] },
        // { text: 'Server Plans', icon: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect><rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect><line x1="6" y1="6" x2="6.01" y2="6"></line><line x1="6" y1="18" x2="6.01" y2="18"></line></svg>, path: '/inventory/server_plans' , roles: ['ADMIN', 'MANAGER', 'CEO']},
      ]
    },
    {
      text: 'Procurement',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" fillRule="evenodd" d="M1.289 2.763a.75.75 0 0 1 .948-.475l.265.089l.04.013c.626.209 1.155.385 1.572.579c.442.206.826.46 1.117.865c.291.403.412.848.467 1.333c.052.456.052 1.014.052 1.674V9.5c0 1.435.002 2.437.103 3.192c.099.734.28 1.122.556 1.399c.277.277.666.457 1.4.556c.755.101 1.756.103 3.191.103h7a.75.75 0 0 1 0 1.5h-7.055c-1.367 0-2.47 0-3.337-.116c-.9-.122-1.658-.38-2.26-.982s-.86-1.36-.981-2.26c-.117-.867-.117-1.97-.117-3.337V6.883c0-.713 0-1.185-.042-1.546c-.04-.342-.107-.506-.194-.626c-.086-.12-.221-.237-.533-.382c-.33-.153-.777-.304-1.453-.53l-.265-.087a.75.75 0 0 1-.474-.95" clipRule="evenodd" /><path fill="currentColor" d="M5.745 6q.006.39.005.841V9.5c0 1.435.002 2.437.103 3.192q.023.165.05.308h10.12c.959 0 1.438 0 1.814-.248s.565-.688.942-1.57l.43-1c.809-1.89 1.213-2.834.769-3.508S18.506 6 16.45 6z" opacity="0.5" /><path fill="currentColor" d="M7.25 9A.75.75 0 0 1 8 8.25h3a.75.75 0 0 1 0 1.5H8A.75.75 0 0 1 7.25 9m.25 9a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3M18 19.5a1.5 1.5 0 1 0-3 0a1.5 1.5 0 0 0 3 0" /></svg>
      ),
      path: '/procurement',
      roles: ['ADMIN', 'MANAGER', 'CEO', 'finance', 'STAFF'],
      submenu: [
        { text: 'Purchase Requests', icon: <ClipboardList size={16} />, path: '/procurement?tab=requests' },
        { text: 'Purchase Orders', icon: <PackageCheck size={16} />, path: '/procurement?tab=orders' },
        { text: 'Workflow Status', icon: <GitMerge size={16} />, path: '/procurement?tab=workflow' }
      ]
    },
    {
      text: 'Products',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" fillRule="evenodd" d="M12 2.75A2.25 2.25 0 0 0 9.75 5v.254q.626-.005 1.355-.004h1.79q.73-.001 1.355.004V5A2.25 2.25 0 0 0 12 2.75m3.75 2.557V5a3.75 3.75 0 0 0-7.5 0v.307q-.202.014-.391.035c-.878.095-1.613.293-2.265.74a5 5 0 0 0-.63.516c-.566.552-.905 1.234-1.17 2.076c-.257.819-.465 1.859-.727 3.166l-.019.095c-.376 1.883-.673 3.367-.758 4.549c-.088 1.208.034 2.223.606 3.104q.288.442.664.81c.752.734 1.724 1.052 2.925 1.204c1.176.148 2.69.148 4.61.148h1.81c1.921 0 3.434 0 4.61-.148c1.201-.152 2.174-.47 2.925-1.204a4.8 4.8 0 0 0 .664-.81c.572-.88.694-1.896.607-3.104c-.086-1.182-.382-2.666-.76-4.549l-.018-.095c-.261-1.307-.47-2.347-.727-3.166c-.265-.842-.604-1.524-1.17-2.076a5 5 0 0 0-.63-.516c-.652-.447-1.387-.645-2.265-.74a11 11 0 0 0-.39-.035M8.02 6.833c-.747.08-1.208.233-1.578.486a3.3 3.3 0 0 0-.431.354c-.321.313-.56.735-.786 1.451c-.23.733-.424 1.693-.695 3.052c-.39 1.948-.667 3.34-.744 4.416c-.077 1.062.052 1.693.368 2.179q.196.302.454.554c.415.405 1.008.655 2.065.789c1.07.135 2.49.136 4.476.136h1.703c1.986 0 3.404-.001 4.475-.136c1.057-.134 1.65-.384 2.065-.789a3.3 3.3 0 0 0 .454-.554c.316-.486.445-1.117.369-2.18c-.078-1.076-.355-2.467-.744-4.415c-.272-1.359-.465-2.32-.696-3.052c-.225-.716-.465-1.138-.786-1.451a3 3 0 0 0-.43-.354c-.37-.253-.832-.405-1.579-.486c-.763-.082-1.743-.083-3.129-.083H11.15c-1.386 0-2.366.001-3.13.083m.901 7.46a.75.75 0 0 1 .957.457a2.251 2.251 0 0 0 4.244 0a.75.75 0 1 1 1.415.5a3.751 3.751 0 0 1-7.073 0a.75.75 0 0 1 .457-.957" clipRule="evenodd" /></svg>
      ),
      path: '/products'
    },
    {
      text: 'Suppliers',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><g fill="currentColor" fillRule="evenodd" clipRule="evenodd"><path d="M9.25 9a2.75 2.75 0 1 1 5.5 0a2.75 2.75 0 0 1-5.5 0M12 7.75a1.25 1.25 0 1 0 0 2.5a1.25 1.25 0 0 0 0-2.5m0 4.5c-1.196 0-2.315.24-3.164.665c-.803.402-1.586 1.096-1.586 2.085v.063c-.002.51-.004 1.37.81 1.959c.378.273.877.448 1.495.559c.623.112 1.422.169 2.445.169s1.822-.057 2.445-.169c.618-.111 1.117-.286 1.495-.56c.814-.589.812-1.448.81-1.959V15c0-.99-.783-1.683-1.586-2.085c-.849-.424-1.968-.665-3.164-.665M8.75 15c0-.115.113-.421.757-.743c.6-.3 1.48-.507 2.493-.507s1.894.207 2.493.507c.644.322.757.628.757.743c0 .604-.039.697-.19.807c-.122.088-.373.206-.88.298c-.502.09-1.203.145-2.18.145s-1.678-.055-2.18-.145c-.507-.092-.758-.21-.88-.298c-.152-.11-.19-.203-.19-.807" /><path d="M8.723 2.051c1.444-.494 2.34-.801 3.277-.801s1.833.307 3.277.801l.727.25c1.481.506 2.625.898 3.443 1.23c.412.167.767.33 1.052.495c.275.16.55.359.737.626c.185.263.281.587.341.9c.063.324.1.713.125 1.16c.048.886.048 2.102.048 3.678v1.601c0 6.101-4.608 9.026-7.348 10.224l-.027.011c-.34.149-.66.288-1.027.382c-.387.1-.799.142-1.348.142c-.55 0-.96-.042-1.348-.142c-.367-.094-.687-.233-1.027-.382l-.027-.011C6.858 21.017 2.25 18.092 2.25 11.99v-1.6c0-1.576 0-2.792.048-3.679c.025-.446.062-.835.125-1.16c.06-.312.156-.636.34-.9c.188-.266.463-.465.738-.625c.285-.165.64-.328 1.052-.495c.818-.332 1.962-.724 3.443-1.23zM12 2.75c-.658 0-1.305.212-2.92.764l-.572.196c-1.513.518-2.616.896-3.39 1.21a7 7 0 0 0-.864.404a2 2 0 0 0-.208.139a.4.4 0 0 0-.055.05a.4.4 0 0 0-.032.074q-.03.082-.063.248a7 7 0 0 0-.1.958c-.046.841-.046 2.015-.046 3.624v1.574c0 5.176 3.87 7.723 6.449 8.849c.371.162.586.254.825.315c.228.059.506.095.976.095s.748-.036.976-.095c.24-.06.454-.153.825-.315c2.58-1.126 6.449-3.674 6.449-8.849v-1.574c0-1.609 0-2.783-.046-3.624a7 7 0 0 0-.1-.958a2 2 0 0 0-.063-.248a.4.4 0 0 0-.032-.074a.4.4 0 0 0-.055-.05a2 2 0 0 0-.208-.14a7 7 0 0 0-.864-.402c-.774-.315-1.877-.693-3.39-1.21l-.573-.197C13.305 2.962 12.658 2.75 12 2.75" /></g></svg>
      ),
      path: '/suppliers',
      roles: ['ADMIN', 'MANAGER', 'CEO', 'STAFF'],
      submenu: [
        { text: 'All Suppliers', icon: <FileText {...iconProps} size={18} />, path: '/all-suppliers', roles: ['CEO', 'ADMIN', 'MANAGER'] },
        { text: 'Supplier Category', icon: <FileText {...iconProps} size={18} />, path: '/supplier-category', roles: ['CEO', 'ADMIN', 'MANAGER'] },
        { text: 'Supplier Kart', icon: <FileText {...iconProps} size={18} />, path: '/supplier_products_catalog' },
        { text: 'My Cart', icon: <ShoppingCart {...iconProps} size={18} />, path: '/card_product' },
      ]
    },
    {
      text: 'Departments',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" d="M22 22H2" /><path d="M21 22V6c0-1.886 0-2.828-.586-3.414S18.886 2 17 2h-2c-1.886 0-2.828 0-3.414.586c-.472.471-.564 1.174-.582 2.414" opacity="0.5" /><path d="M15 22V9c0-1.886 0-2.828-.586-3.414S12.886 5 11 5H7c-1.886 0-2.828 0-3.414.586S3 7.114 3 9v13" /><path strokeLinecap="round" d="M9 22v-3" /><path strokeLinecap="round" d="M6 8h6m-6 3h6m-6 3h6" opacity="0.5" /></g></svg>
      ),
      path: '/departments'
    },

    {
      text: 'Invoices',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><g fill="none"><path fill="currentColor" d="m15.393 4.054l-.502.557zm3.959 3.563l-.502.557zm2.302 2.537l-.685.305zM3.172 20.828l.53-.53zm17.656 0l-.53-.53zM14 21.25h-4v1.5h4zM2.75 14v-4h-1.5v4zm18.5-.437V14h1.5v-.437zM14.891 4.61l3.959 3.563l1.003-1.115l-3.958-3.563zm7.859 8.952c0-1.689.015-2.758-.41-3.714l-1.371.61c.266.598.281 1.283.281 3.104zm-3.9-5.389c1.353 1.218 1.853 1.688 2.119 2.285l1.37-.61c-.426-.957-1.23-1.66-2.486-2.79zM10.03 2.75c1.582 0 2.179.012 2.71.216l.538-1.4c-.852-.328-1.78-.316-3.248-.316zm5.865.746c-1.086-.977-1.765-1.604-2.617-1.93l-.537 1.4c.532.204.98.592 2.15 1.645zM10 21.25c-1.907 0-3.261-.002-4.29-.14c-1.005-.135-1.585-.389-2.008-.812l-1.06 1.06c.748.75 1.697 1.081 2.869 1.239c1.15.155 2.625.153 4.489.153zM1.25 14c0 1.864-.002 3.338.153 4.489c.158 1.172.49 2.121 1.238 2.87l1.06-1.06c-.422-.424-.676-1.004-.811-2.01c-.138-1.027-.14-2.382-.14-4.289zM14 22.75c1.864 0 3.338.002 4.489-.153c1.172-.158 2.121-.49 2.87-1.238l-1.06-1.06c-.424.422-1.004.676-2.01.811c-1.027.138-2.382.14-4.289.14zM21.25 14c0 1.907-.002 3.262-.14 4.29c-.135 1.005-.389 1.585-.812 2.008l1.06 1.06c.75-.748 1.081-1.697 1.239-2.869c.155-1.15.153-2.625.153-4.489zm-18.5-4c0-1.907.002-3.261.14-4.29c.135-1.005.389-1.585.812-2.008l-1.06-1.06c-.75.748-1.081-1.697-1.239 2.869C1.248 6.661 1.25 8.136 1.25 10zm7.28-8.75c-1.875 0-3.356-.002-4.511.153c-1.177.158-2.129.49-2.878 1.238l1.06 1.06c.424-.422 1.005-.676 2.017-.811c1.033-.138 2.395-.14 4.312-.14z" /><path stroke="currentColor" strokeWidth="2" d="M13 2.5V5c0 2.357 0 3.536.732 4.268S15.643 10 18 10h4" /><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m7 14l-1 1l1 1m4.5 0l1 1l-1 1M10 14l-1.5 4" /></g></svg>
      ),
      path: '/invoices',
      roles: ['ADMIN', 'MANAGER', 'CEO'],
      submenu: [
        { text: 'Add Invoice', icon: <FileText {...iconProps} size={18} />, path: '/invoices/add' },
        // { text: 'View Invoice', icon: <FileText {...iconProps} size={18} />, path: '/invoices/approval' },
        // { text: 'Approved Invoice', icon: <FileText {...iconProps} size={18} />, path: '/invoices/view' },
        { text: 'All Invoices', icon: <FileText {...iconProps} size={18} />, path: '/invoices/invoice_supplier' },
      ]
    },
    // {
    //   text: 'Railways Letter',
    //   icon: (
    //     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    //       <rect x="4" y="3" width="16" height="13" rx="2" />
    //       <path d="M4 11h16" />
    //       <path d="M8 3v8" />
    //       <path d="M16 3v8" />
    //       <path d="M8 19l-2 3" />
    //       <path d="M16 19l2 3" />
    //       <path d="M6 22h12" />
    //       <circle cx="9" cy="15.5" r="1" fill="currentColor" />
    //       <circle cx="15" cy="15.5" r="1" fill="currentColor" />
    //     </svg>
    //   ),
    //   path: '/railway-letters'
    // },
    {
      text: 'Payments',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="m9 13.4l1.714 1.6L15 11" /><path strokeLinecap="round" d="M21 16c0 2.829 0 4.243-.879 5.122C19.243 22 17.828 22 15 22H9c-2.828 0-4.243 0-5.121-.878C3 20.242 3 18.829 3 16v-3m13-8.998c2.175.012 3.353.109 4.121.877C21 5.758 21 7.172 21 10v2M8 4.002c-2.175.012-3.353.109-4.121.877S3.014 6.825 3.002 9" /><path d="M8 3.5A1.5 1.5 0 0 1 9.5 2h5A1.5 1.5 0 0 1 16 3.5v1A1.5 1.5 0 0 1 14.5 6h-5A1.5 1.5 0 0 1 8 4.5z" /></g></svg>
      ),
      path: '/payments', roles: ['CEO', 'FinanceManager']
    },

    {
      text: 'Users',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" fillRule="evenodd" d="M9 1.25a4.75 4.75 0 1 0 0 9.5a4.75 4.75 0 0 0 0-9.5M5.75 6a3.25 3.25 0 1 1 6.5 0a3.25 3.25 0 0 1-6.5 0" clipRule="evenodd" /><path fill="currentColor" d="M15 2.25a.75.75 0 0 0 0 1.5a2.25 2.25 0 0 1 0 4.5a.75.75 0 0 0 0 1.5a3.75 3.75 0 1 0 0-7.5" /><path fill="currentColor" fillRule="evenodd" d="M3.678 13.52c1.4-.8 3.283-1.27 5.322-1.27s3.922.47 5.322 1.27c1.378.788 2.428 1.99 2.428 3.48s-1.05 2.692-2.428 3.48c-1.4.8-3.283 1.27-5.322 1.27s-3.922-.47-5.322-1.27C2.3 19.692 1.25 18.49 1.25 17s1.05-2.692 2.428-3.48m.744 1.303C3.267 15.483 2.75 16.28 2.75 17s.517 1.517 1.672 2.177C5.556 19.825 7.173 20.25 9 20.25s3.444-.425 4.578-1.073c1.155-.66 1.672-1.458 1.672-2.177s-.517-1.517-1.672-2.177C12.444 14.175 10.827 13.75 9 13.75s-3.444.425-4.578 1.073" clipRule="evenodd" /><path fill="currentColor" d="M18.16 13.267a.75.75 0 0 0-.32 1.466c.792.173 1.425.472 1.843.814s.567.677.567.953c0 .25-.12.545-.453.854c-.335.311-.85.598-1.513.798a.75.75 0 1 0 .432 1.437c.823-.248 1.558-.631 2.102-1.136c.546-.507.932-1.174.932-1.953c0-.865-.474-1.588-1.117-2.114c-.644-.527-1.51-.908-2.472-1.119" /></svg>
      ),
      path: '/users', roles: ['CEO', 'ADMIN', 'MANAGER', 'STAFF']
    },
    ...(
      !hasExpensesModule
        ? [{
            text: 'Raise Permission',
            icon: <Plus size={20} />,
            path: '/raise_permission?module=EXPENSES',
            roles: ['ADMIN', 'MANAGER', 'STAFF']
          }]
        : []
    ),
    ...(
      (
        user?.role === 'CEO' 
      )
        ? [{
            text: 'Expense Permissions',
            icon: (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            ),
            path: '/expense_permission_requests?module=inventory'
          }]
        : []
    )
  ];


  const normalizedRole = user?.role ? user.role.toUpperCase() : null;

  const filteredMenuItems = menuItems.filter((item) => {
    const roleMatch = !item.roles || item.roles.some((role) => role === normalizedRole);
    const departmentMatch = item.text === 'Suppliers' && user?.department === 'Accounts';
    return roleMatch || departmentMatch;
  });

  const drawer = (
    <div className="h-full flex flex-col text-spike-text-dark transition-all" style={{ background: 'linear-gradient(180deg, #ffffff 0%, #f8faff 100%)' }}>
      {/* Logo Area */}
      <div className="px-[16px] pt-[28px] pb-[20px] flex flex-col items-center justify-center w-full relative">
        {/* Top accent line */}
        <div className="absolute top-0 left-0 right-0 h-[3px] rounded-b-full" style={{ background: 'linear-gradient(90deg, #0085db, #5D87FF, #00a3ff)' }} />
        <div
          className="cursor-pointer transition-all hover:scale-105 flex items-center justify-center p-2 mb-2 relative"
          onClick={() => navigate('/dashboard')}
        >
          {/* Subtle glow behind logo */}
          <div className="absolute inset-0 rounded-2xl opacity-0 hover:opacity-100 transition-opacity" style={{ background: 'radial-gradient(circle, rgba(0,133,219,0.08) 0%, transparent 70%)' }} />
          <img
            src="/Ninja_media_logo.png"
            alt="Ninja Inventory"
            className="h-[72px] w-auto object-contain drop-shadow-sm"
          />
        </div>
        <div onClick={() => navigate('/dashboard')} className="cursor-pointer text-center">
          <h1 className="text-[16px] font-[800] tracking-widest text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">
            NINJA INVENTORY
          </h1>
          <p className="text-[10px] font-[500] tracking-wider text-[#8c9ab0] mt-0.5 uppercase">Management System</p>
        </div>
        {/* Divider */}
        <div className="mt-4 w-full h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(93,135,255,0.2), transparent)' }} />
      </div>

      <List sx={{ flexGrow: 1, pr: '16px', pt: 2, overflowY: 'auto' }} className="[&::-webkit-scrollbar]:hidden">
        {filteredMenuItems.map((item) => {
          const selected = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
          const hasSubmenu = item.submenu && item.submenu.length > 0;
          const isOpen = item.text === 'Inventory' ? inventoryOpen :
            (item.text === 'Invoices' ? invoicesOpen :
              (item.text === 'Suppliers' ? suppliersOpen :
                (item.text === 'Procurement' ? procurementOpen : false)));

          if (hasSubmenu) {
            // GROUP HEADER
            return (
              <React.Fragment key={item.text}>
                <ListItem disablePadding sx={{ mt: 1.5, mb: 0.5 }}>
                  <ListItemButton
                    onClick={() => {
                      if (item.text === 'Inventory') setInventoryOpen(!inventoryOpen);
                      else if (item.text === 'Invoices') setInvoicesOpen(!invoicesOpen);
                      else if (item.text === 'Suppliers') setSuppliersOpen(!suppliersOpen);
                      else if (item.text === 'Procurement') setProcurementOpen(!procurementOpen);
                    }}
                    disableRipple
                    sx={{
                      color: '#1F2937',
                      padding: '6px 16px',
                      mx: '16px',
                      minHeight: '44px',
                      borderRadius: '12px',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        bgcolor: 'rgba(93,135,255,0.06)',
                        color: '#5D87FF',
                      }
                    }}
                  >
                    <ListItemIcon sx={{ color: 'inherit', minWidth: '32px' }}>
                      {React.cloneElement(item.icon, { size: 24, strokeWidth: 2 })}
                    </ListItemIcon>
                    <ListItemText
                      primary={item.text.toUpperCase()}
                      primaryTypographyProps={{
                        fontWeight: selected ? 500 : 500,
                        fontSize: '14px',
                        color: 'inherit',
                        fontFamily: "'Plus Jakarta Sans', sans-serif"
                      }}
                    />
                    {isOpen
                      ? <ExpandLess sx={{ fontSize: 20, opacity: 0.7 }} />
                      : <ExpandMore sx={{ fontSize: 20, opacity: 0.7 }} />
                    }
                  </ListItemButton>
                </ListItem>

                {/* Submenu items */}
                {isOpen && (
                  <List component="div" disablePadding sx={{ position: 'relative', ml: '32px', pl: '5px', borderLeft: '1.5px solid #000000', mr: '16px' }}>
                    {item.submenu.filter(subItem => !subItem.roles || subItem.roles.some(r => r === normalizedRole)).map((subItem) => {
                      const hasInner = subItem.submenu && subItem.submenu.length > 0;
                      const subSelected = location.pathname === subItem.path ||
                        location.pathname.startsWith(subItem.path + '/') ||
                        (subItem.path.includes('?') && location.pathname === subItem.path.split('?')[0] && location.search.includes(subItem.path.split('?')[1]));

                      return (
                        <React.Fragment key={subItem.text}>
                          <ListItem disablePadding sx={{ mb: '4px' }}>
                            <ListItemButton
                              selected={subSelected}
                              onClick={() => {
                                if (hasInner) {
                                  setAssetsDetailsOpen((prev) => !prev);
                                } else {
                                  navigate(subItem.path);
                                  if (isMobile) setMobileOpen(false);
                                }
                              }}
                              disableRipple
                              sx={{
                                color: subSelected ? '#5D87FF' : '#2A3547',
                                padding: '10px 14px',
                                minHeight: '40px',
                                borderRadius: '12px',
                                position: 'relative',
                                bgcolor: subSelected ? '#ECF2FF' : 'transparent',
                                mb: '4px',
                                transition: 'all 0.15s ease',
                                '&.Mui-selected': {
                                  bgcolor: '#ECF2FF',
                                  color: '#5D87FF',
                                  '&:hover': { bgcolor: '#F6F9FF' }
                                },
                                '&:hover': {
                                  bgcolor: subSelected ? '#ECF2FF' : '#F6F9FF',
                                  color: '#5D87FF',
                                }
                              }}
                            >
                              {subItem.icon && (
                                <ListItemIcon sx={{ color: 'inherit', minWidth: '28px' }}>
                                  {subItem.icon}
                                </ListItemIcon>
                              )}
                              <ListItemText
                                primary={subItem.text.toUpperCase()}
                                sx={{ m: 0 }}
                                primaryTypographyProps={{
                                  fontSize: '14px',
                                  fontWeight: subSelected ? 500 : 500,
                                  color: 'inherit',
                                  fontFamily: "'Plus Jakarta Sans', sans-serif"
                                }}
                              />
                              {hasInner && (
                                assetsDetailsOpen
                                  ? <ExpandLess sx={{ fontSize: 20 }} />
                                  : <ExpandMore sx={{ fontSize: 20 }} />
                              )}
                            </ListItemButton>
                          </ListItem>

                          {/* Inner submenu for Assets Details */}
                          {hasInner && assetsDetailsOpen && (
                            <List component="div" disablePadding sx={{ ml: '12px', pl: '5px', borderLeft: '1.5px solid #000000' }}>
                              {subItem.submenu.map((inner) => {
                                const innerSelected = location.pathname === inner.path;
                                return (
                                  <ListItem key={inner.text} disablePadding sx={{ mb: '2px' }}>
                                    <ListItemButton
                                      selected={innerSelected}
                                      onClick={() => {
                                        navigate(inner.path);
                                        if (isMobile) setMobileOpen(false);
                                      }}
                                      disableRipple
                                      sx={{
                                        color: innerSelected ? '#5D87FF' : '#2A3547',
                                        padding: '8px 16px',
                                        minHeight: '32px',
                                        borderRadius: '12px',
                                        position: 'relative',
                                        bgcolor: innerSelected ? '#ECF2FF' : 'transparent',
                                        mb: '2px',
                                        transition: 'all 0.15s ease',
                                        '&.Mui-selected': {
                                          bgcolor: '#ECF2FF',
                                          color: '#5D87FF',
                                          '&:hover': { bgcolor: '#F6F9FF' }
                                        },
                                        '&:hover': {
                                          bgcolor: innerSelected ? '#ECF2FF' : '#F6F9FF',
                                          color: '#5D87FF',
                                        }
                                      }}
                                    >
                                      {/* ADD THIS */}
                                      {inner.icon && (
                                        <ListItemIcon sx={{ color: 'inherit', minWidth: '24px' }}>
                                          {inner.icon}
                                        </ListItemIcon>
                                      )}
                                      <ListItemText
                                        primary={inner.text.toUpperCase()}
                                        sx={{ m: 0 }}
                                        primaryTypographyProps={{
                                          fontSize: '14px',
                                          fontWeight: innerSelected ? 500 : 500,
                                          color: 'inherit',
                                          fontFamily: "'Plus Jakarta Sans', sans-serif"
                                        }}
                                      />
                                    </ListItemButton>
                                  </ListItem>
                                );
                              })}
                            </List>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </List>
                )}
              </React.Fragment>
            );
          }

          // NORMAL TOP-LEVEL ITEM (NO SUBMENU)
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
                    color: selected ? '#5D87FF' : '#2A3547',
                    borderRadius: '12px',
                    padding: '12px 16px',
                    mx: '16px',
                    minHeight: '48px',
                    transition: 'all 0.2s ease',
                    position: 'relative',
                    overflow: 'hidden',
                    background: selected ? 'linear-gradient(135deg, #ECF2FF 0%, #e8f0fe 100%)' : 'transparent',
                    borderLeft: selected ? '3px solid #5D87FF' : '3px solid transparent',
                    boxShadow: selected ? '0 2px 8px rgba(93,135,255,0.15)' : 'none',
                    '&.Mui-selected': {
                      background: 'linear-gradient(135deg, #ECF2FF 0%, #e8f0fe 100%)',
                      color: '#5D87FF',
                      '&:hover': { background: 'linear-gradient(135deg, #e8f0fe 0%, #dce8ff 100%)' }
                    },
                    '&:hover': {
                      background: selected ? 'linear-gradient(135deg, #e8f0fe 0%, #dce8ff 100%)' : 'rgba(93,135,255,0.06)',
                      color: '#5D87FF',
                    }
                  }}
                >
                  <ListItemIcon sx={{ color: 'inherit', minWidth: '40px' }}>
                    {React.cloneElement(item.icon, { size: 22, strokeWidth: selected ? 2.5 : 2 })}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.text.toUpperCase()}
                    primaryTypographyProps={{
                      fontWeight: selected ? 500 : 500,
                      fontSize: '14px',
                      color: 'inherit',
                      fontFamily: "'Plus Jakarta Sans', sans-serif"
                    }}
                  />
                </ListItemButton>
              </ListItem>
            </React.Fragment>
          );
        })}
      </List>
      <div className="mt-auto flex flex-col px-4 pb-4 pt-2 w-full">
        {/* Divider */}
        <div className="h-px mb-3 mx-2" style={{ background: 'linear-gradient(90deg, transparent, rgba(93,135,255,0.2), transparent)' }} />
        <div className="rounded-[14px] p-3 flex items-center justify-between w-full relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #ECF2FF 0%, #e8f0fe 100%)', border: '1px solid rgba(93,135,255,0.15)' }}>
          {/* bg decoration */}
          <div className="absolute right-[-15px] top-[-15px] w-[70px] h-[70px] rounded-full opacity-10"
            style={{ background: '#5D87FF' }} />
          <div className="flex items-center gap-3 relative z-10">
            <div className="relative">
              <div className="w-[38px] h-[38px] rounded-full overflow-hidden flex-shrink-0 ring-2 ring-white shadow-md flex items-center justify-center">
                {user?.profileImage ? (
                  <img src={`${API_Image}/${user.profileImage}`} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <img src="https://i.ibb.co/6nd5hBf/user-1.jpg" alt="Profile" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                )}
              </div>
              <div className="absolute bottom-0 right-0 w-[9px] h-[9px] bg-[#13DEB9] border-2 border-white rounded-full" />
            </div>
            <div>
              <p className="font-[700] text-[13px] text-[#2A3547] leading-tight font-['Plus_Jakarta_Sans',sans-serif]">{user?.firstName || 'Ranjith'}</p>
              <p className="text-[11px] text-[#5D87FF] mt-0.5 font-[600] font-['Plus_Jakarta_Sans',sans-serif] uppercase tracking-wide">{user?.role || 'CEO'}</p>
            </div>
          </div>
          <div className="text-[#5D87FF] bg-white/60 rounded-full p-2 hover:bg-white hover:shadow-sm transition-all cursor-pointer flex items-center justify-center relative z-10" onClick={(e) => { e.stopPropagation(); handleLogout(); }}>
            <LogOut size={16} strokeWidth={2} />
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
                  {hasInventoryModule ? 'Inventory' : 'Expenses'}
                </span>
              )}
            </div>

            <div className="relative">
              <IconButton
                onClick={handleNotificationsToggle}
                className="p-1 bg-transparent text-[#5A6A85] hover:text-[#5D87FF] transition-all relative"
              >
                <Badge
                  badgeContent={notifications.filter(n =>
                    !n.isRead &&
                    !['expense', 'petty', 'spend', 'travel', 'supplier', 'vendor', 'invoice'].some(key =>
                      n.title?.toLowerCase().includes(key) ||
                      n.message?.toLowerCase().includes(key)
                    )
                  ).length}
                  color="warning"
                  invisible={!notifications.some(n =>
                    !n.isRead &&
                    !['expense', 'petty', 'spend', 'travel', 'supplier', 'vendor', 'invoice'].some(key =>
                      n.title?.toLowerCase().includes(key) ||
                      n.message?.toLowerCase().includes(key)
                    )
                  )}
                  sx={{
                    '& .MuiBadge-badge': {
                      border: '2px solid white',
                      backgroundColor: '#FA896B',
                      color: 'white',
                      fontSize: '10px',
                      fontWeight: 500,
                      height: '18px',
                      minWidth: '18px',
                      padding: '0 4px',
                      right: 2,
                      top: 2
                    }
                  }}
                >
                  <NotificationsIcon sx={{ fontSize: 28 }} />
                </Badge>
              </IconButton>

              {/* Desktop Notification Dropdown */}
              {notificationsOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={handleNotificationsClose}></div>
                  <div className="absolute right-0 top-full mt-[12px] w-[360px] bg-white rounded-[16px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2 transform origin-top-right transition-all">
                    <div className="flex items-center justify-between px-4 py-2 mb-2">
                      <h3 className="text-[18px] font-[600] text-[#2A3547] font-['Plus_Jakarta_Sans',sans-serif]">Notifications</h3>
                      <button onClick={handleNotificationsClose} className="text-[#5A6A85] hover:text-[#FA896B] p-1 rounded-full"><X size={18} /></button>
                    </div>
                    {/* ... (rest of notification list logic can be shared or re-inserted) ... */}
                    <div className="max-h-[380px] overflow-y-auto">
                      {/* Using existing notification mapping logic */}
                      {(() => {
                        const excludeKeywords = ['expense', 'petty', 'spend', 'travel', 'supplier', 'vendor', 'invoice'];
                        const visibleNotifications = notifications.filter(n =>
                          !hiddenNotificationIds.has(n.id) &&
                          !excludeKeywords.some(key =>
                            n.title?.toLowerCase().includes(key) ||
                            n.message?.toLowerCase().includes(key)
                          )
                        );
                        if (visibleNotifications.length === 0) return <div className="p-4 text-center text-sm text-gray-500">No new notifications</div>;
                        return visibleNotifications.map(n => (
                          <div
                            key={n.id}
                            onClick={() => {
                              const route = getNotificationRoute(n);
                              if (route) {
                                handleNotificationClick(n);
                                handleNotificationsClose();
                                navigate(route);
                              } else {
                                setExpandedNotificationId(expandedNotificationId === n.id ? null : n.id);
                              }
                            }}
                            className={`p-4 rounded-xl mb-1 cursor-pointer transition-all ${!n.isRead ? 'bg-[#ECF2FF]/50' : 'hover:bg-gray-50'}`}
                          >
                            <p className="text-[14px] font-[600] text-[#2A3547]">{n.title}</p>
                            <p className="text-[13px] text-[#5A6A85] truncate">{n.message}</p>
                          </div>
                        ));
                      })()}
                    </div>
                    <div className="px-4 mt-3 mb-2 flex items-center gap-2">
                      <button
                        onClick={() => navigate('/all-notifications?module=inventory')}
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

            {/* Profile Avatar, Name & Dropdown */}
            <div className="relative">
              <div
                className="flex items-center gap-[12px] cursor-pointer"
                onClick={handleProfileToggle}
              >
                {/* Avatar with Status Dot */}
                <div className="relative">
                  <div className="w-[42px] h-[42px] rounded-full overflow-hidden flex items-center justify-center bg-gray-100 border border-[#EAEFF4]">
                    {user?.profileImage ? (
                      <img src={`${API_Image}/${user.profileImage}`} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <img src="https://i.ibb.co/6nd5hBf/user-1.jpg" alt="Profile" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                    )}
                  </div>
                  {/* Active Status Dot */}
                  <div className="absolute top-0 right-[-2px] w-[12px] h-[12px] bg-[#13DEB9] border-2 border-white rounded-full"></div>
                </div>

                {/* User Name and Role - Hidden on smaller mobile header if needed, but here we add it for desktop */}
                <div className="hidden sm:block">
                  <p className="text-[15px] font-[600] text-[#2A3547] leading-tight font-['Plus_Jakarta_Sans',sans-serif]">
                    {user?.firstName || 'Mike Nielsen'}
                  </p>
                  <p className="text-[13px] text-[#5A6A85] font-[400] font-['Plus_Jakarta_Sans',sans-serif] mt-[2px]">
                    {user?.role || 'Admin'}
                  </p>
                </div>
              </div>

              {/* Inline Tailwind Profile Dropdown */}
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={handleProfileClose}></div>
                  <div className="absolute right-0 top-full mt-[12px] w-[280px] bg-white rounded-[16px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2 transform origin-top-right transition-all">
                    {/* Header with Avatar and Close Button */}
                    <div className="flex items-start justify-between px-3 py-3 mb-1">
                      <div className="flex items-center gap-3">
                        <div className="w-[45px] h-[45px] rounded-full overflow-hidden flex items-center justify-center bg-gray-100 border border-[#EAEFF4]">
                          {user?.profileImage ? (
                            <img src={`${API_Image}/${user.profileImage}`} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <img src="https://i.ibb.co/6nd5hBf/user-1.jpg" alt="Profile" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[16px] font-[600] text-[#2A3547] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                            {user?.firstName || 'Mike Nielsen'}
                          </p>
                          <p className="text-[13px] text-[#5A6A85] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                            {user?.role || 'Admin'}
                          </p>
                        </div>
                      </div>
                      <button onClick={handleProfileClose} className="text-[#5A6A85] hover:text-[#FA896B] transition-colors p-1 rounded-full hover:bg-gray-100 mt-1">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-[18px] h-[18px]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    <Divider sx={{ my: 1, borderColor: '#EAEFF4' }} />

                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          handleProfileClose();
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
              INV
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
                  {hasInventoryModule ? 'Inv' : 'Exp'}
                </span>
              )}
            </div>

            <div className="relative">
              <IconButton color="inherit" onClick={handleNotificationsToggle} sx={{ color: '#5A6A85' }}>
                <Badge
                  badgeContent={notifications.filter(n =>
                    !n.isRead &&
                    !['expense', 'petty', 'spend', 'travel', 'supplier', 'vendor', 'invoice'].some(key =>
                      n.title?.toLowerCase().includes(key) ||
                      n.message?.toLowerCase().includes(key)
                    )
                  ).length}
                  color="warning"
                  sx={{
                    '& .MuiBadge-badge': {
                      fontSize: '10px',
                      height: '16px',
                      minWidth: '16px',
                      backgroundColor: '#FA896B',
                      color: 'white',
                      fontWeight: 500,
                      border: '1.5px solid white'
                    }
                  }}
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
                          {notifications.filter(n => !n.isRead && !['expense', 'petty', 'spend', 'travel', 'supplier', 'vendor', 'invoice'].some(key => n.title?.toLowerCase().includes(key) || n.message?.toLowerCase().includes(key))).length} new
                        </div>
                      </div>
                      <button onClick={handleNotificationsClose} className="text-[#5A6A85] hover:text-[#FA896B] transition-colors p-1 rounded-full hover:bg-gray-100">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-[18px] h-[18px]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    {(() => {
                      const excludeKeywords = ['expense', 'petty', 'spend', 'travel', 'supplier', 'vendor', 'invoice'];
                      const visibleNotifications = notifications.filter(n =>
                        !hiddenNotificationIds.has(n.id) &&
                        !excludeKeywords.some(key =>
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
                                onClick={() => {
                                  const route = getNotificationRoute(notification);
                                  if (route) {
                                    handleNotificationClick(notification);
                                    handleNotificationsClose();
                                    navigate(route);
                                  } else {
                                    setExpandedNotificationId(isExpanded ? null : notification.id);
                                  }
                                }}
                                className={`px-[12px] py-[10px] rounded-[8px] mb-[4px] cursor-pointer transition-all ${isExpanded || !notification.isRead ? 'bg-[#ECF2FF]' : 'hover:bg-[#F9FAFB]'
                                  }`}
                              >
                                <div className="flex items-start w-full gap-3">
                                  <div className="w-[36px] h-[36px] rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: bgColor, color: iconColor }}>
                                    {isEvent && <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[18px] h-[18px]"><path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg>}
                                    {isLaunch && <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-[18px] h-[18px]"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" /></svg>}
                                  </div>
                                  <div className="flex-1 min-w-0 pr-1">
                                    <h4 className={`text-[14px] font-[600] text-[#2A3547] ${isExpanded ? '' : 'truncate'}`}>{notification.title}</h4>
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
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                    <div className="px-4 mt-2 mb-1 flex items-center gap-2">
                      <button onClick={() => navigate('/all-notifications?module=inventory')} className="flex-1 border border-[#5D87FF] text-[#5D87FF] rounded-full py-[6px] text-[12px] font-[600] hover:bg-[#F2F6FA]">See All</button>
                      <button onClick={handleClearAll} className="flex-1 bg-gray-50 text-[#5A6A85] border border-[#EAEFF4] rounded-full py-[6px] text-[12px] font-[600] hover:bg-gray-100">Clear All</button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile Avatar (Mobile) */}
            <div className="relative">
              <Avatar
                onClick={handleProfileToggle}
                src={user?.profileImage}
                sx={{ width: 32, height: 32, cursor: 'pointer', border: '1px solid #EAEFF4' }}
              />

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={handleProfileClose}></div>
                  <div className="absolute right-0 top-full mt-[12px] w-[280px] bg-white rounded-[16px] border border-[#EAEFF4] shadow-[0px_4px_18px_0px_rgba(47,43,61,0.05)] z-50 p-2 transform origin-top-right transition-all">
                    {/* Header with Avatar and Close Button */}
                    <div className="flex items-start justify-between px-3 py-3 mb-1">
                      <div className="flex items-center gap-3">
                        <div className="w-[45px] h-[45px] rounded-full overflow-hidden flex items-center justify-center bg-gray-100 border border-[#EAEFF4]">
                          {user?.profileImage ? (
                            <img src={`${API_Image}/${user.profileImage}`} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <img src="https://i.ibb.co/6nd5hBf/user-1.jpg" alt="Profile" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none'; }} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[16px] font-[600] text-[#2A3547] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                            {user?.firstName || 'User'}
                          </p>
                          <p className="text-[13px] text-[#5A6A85] truncate font-['Plus_Jakarta_Sans',sans-serif]">
                            {user?.role || 'Staff'}
                          </p>
                        </div>
                      </div>
                      <button onClick={handleProfileClose} className="text-[#5A6A85] hover:text-[#FA896B] transition-colors p-1 rounded-full hover:bg-gray-100 mt-1">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-[18px] h-[18px]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    <Divider sx={{ my: 1, borderColor: '#EAEFF4' }} />

                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          handleProfileClose();
                          navigate('/profile');
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[#5A6A85] hover:bg-[#F2F6FA] hover:text-spike-primary transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                      >
                        <AccountCircle sx={{ fontSize: 20 }} />
                        <span className="text-[14px] font-[500]">My Profile</span>
                      </button>

                      {/* <button
                        onClick={() => {
                          handleProfileClose();
                          navigate('/settings');
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[#5A6A85] hover:bg-[#F2F6FA] hover:text-spike-primary transition-all font-['Plus_Jakarta_Sans',sans-serif]"
                      >
                        <Settings sx={{ fontSize: 20 }} />
                        <span className="text-[14px] font-[500]">Settings</span>
                      </button> */}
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
            const excludeKeywords = ['expense', 'petty', 'spend', 'travel', 'supplier', 'vendor', 'invoice'];
            const filteredNotifications = notifications.filter(n =>
              !excludeKeywords.some(key =>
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

                                <div className="flex items-center gap-2">
                                  {getNotificationRoute(notification) && (
                                    <button
                                      onClick={() => {
                                        handleNotificationClick(notification);
                                        handleCloseAllNotifications();
                                        navigate(getNotificationRoute(notification));
                                      }}
                                      className="flex items-center gap-1 text-[13px] font-[600] text-[#5D87FF] hover:text-blue-700 transition-colors py-1 px-2 rounded hover:bg-blue-50"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-[14px] h-[14px]"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" /></svg>
                                      Go to page
                                    </button>
                                  )}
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

      {/* Toast Notification */}
      <Snackbar
        open={toastOpen}
        autoHideDuration={6000}
        onClose={() => setToastOpen(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ mt: 10 }}
      >
        <MuiAlert
          onClose={() => setToastOpen(false)}
          severity="info"
          variant="filled"
          sx={{ width: '100%', cursor: 'pointer', borderRadius: '12px' }}
          onClick={() => {
            if (latestNotification?.entityId) {
              // Logic to open workflow status or navigate
              navigate('/procurement?tab=workflow');
              setToastOpen(false);
            }
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            {latestNotification?.title}
          </Typography>
          <Typography variant="body2">
            {latestNotification?.message}
          </Typography>
        </MuiAlert>
      </Snackbar>
    </>
  );
};

export default React.memo(Navbar);
