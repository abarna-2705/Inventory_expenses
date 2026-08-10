import React, { useEffect, Suspense, lazy, useRef } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import Layout from './components/Layout';
import Navbar from './components/Navbar';
import ExpenseNavbar from './components/ExpenseNavbar';
import SupplierLayout from "./components/SupplierLayout";
import SupplierNavbar from './components/SupplierNavbar';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingSpinner from './components/LoadingSpinner';
import { verifyToken, setLoading as setAuthLoading } from './store/slices/authSlice';
import { verifyTokenSupplier, setLoading as setSupplierLoading } from './store/slices/supplierAuthSlice';
import { requestNotificationPermission, onMessageListener } from './firebase';
import { fetchNotifications } from './store/slices/notificationsSlice';
import { fetchNotifications as fetchSupplierNotifications } from './store/slices/supplierNotificationSlice';
import PurchaseOrderApproval from './pages/PurchaseOrderApproval';
import InvoiceApproved from './pages/InvoiceApproved';
import AssetsType from './pages/AssetsType';
import ProductView from './pages/ProductView';
import { canAccessExpenses, canAccessInventory } from './utils/moduleAccess';

// Lazy load pages for code splitting and better performance
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./components/Auth/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Analytics = lazy(() => import('./pages/Analytics'));
const InventoryManagement = lazy(() => import('./pages/InventoryManagement'));
const LocationManagement = lazy(() => import('./pages/LocationManagement'));
const AssetsDetails = lazy(() => import('./pages/AssetsDetails'));
const HoAssetsDetails = lazy(() => import('./pages/HoAssetsDetails'));
const SalesAssetsDetails = lazy(() => import('./pages/SalesAssetsDetails'));
const AddStationAssets = lazy(() => import('./pages/AddStationAssets'));
const AddEmployeeAssets = lazy(() => import('./pages/AddEmployeeAssets'));
const UpdateStationAssets = lazy(() => import('./pages/UpdateStationAssets'));
const UpdateEmpAssets = lazy(() => import('./pages/UpdateEmpAssets'));
const ProcurementWorkflow = lazy(() => import('./pages/ProcurementWorkflow'));
const PurchaseRequestApproval = lazy(() => import('./pages/PurchaseRequestApproval'));
const PurchaseOrder = lazy(() => import('./pages/PurchaseOrder'));
const RejectedProcurement = lazy(() => import('./pages/RejectedProcurement'));
const ProcurementLayout = lazy(() => import('./pages/ProcurementLayout'));
const ProductDetails = lazy(() => import('./pages/ProductDetails'));
const DesignShare = lazy(() => import('./pages/DesignShare'));
const SupplierManagement = lazy(() => import('./pages/SupplierManagement'));
const AllSupplier = lazy(() => import('./pages/AllSupplier'));
const SupplierCategory = lazy(() => import('./pages/SupplierCategory'));
const DepartmentManagement = lazy(() => import('./pages/DepartmentManagement'));
const AddInvoice = lazy(() => import('./pages/AddInvoice'));
const ViewInvoice = lazy(() => import('./pages/ViewInvoice'));
const ApprovedInvoice = lazy(() => import('./pages/InvoiceApproved'));
const UserManagement = lazy(() => import('./pages/UserManagement'));
const Profile = lazy(() => import('./pages/Profile'));
const SupplierProfile = lazy(() => import('./pages/SupplierProfile'));
const Settings = lazy(() => import('./pages/Settings'));
const PaymentManagement = lazy(() => import('./pages/PaymentManagement'));
const PurchaseOrderTemplate = lazy(() => import('./pages/PurchaseOrderTemplate'));
const UserTemplate1 = lazy(() => import('./pages/UserTemplate1'));
const UserTemplate2 = lazy(() => import('./pages/UserTemplate2'));
const AssetsUsers = lazy(() => import('./pages/AssetsUsers'));
const UserDefinedTemplate = lazy(() => import('./pages/UserDefinedTemplate'));
const AddAssetsType = lazy(() => import('./pages/AddAssetsType'));
const RenewalPlan = lazy(() => import('./pages/RenewalPlan'));
const AddRenewalPlan = lazy(() => import('./pages/AddRenewalPlan'));
const EditRenewalPlan = lazy(() => import('./pages/EditRenewalPlan'));
const ServerPlans = lazy(() => import('./pages/ServerPlans'));
const AddServerPlan = lazy(() => import('./pages/AddServerPlan'));
const EditServerPlan = lazy(() => import('./pages/EditServerPlan'));
const CreateUser = lazy(() => import('./pages/CreateUser'));
const SignUp = lazy(() => import('./pages/SignUp'));
const EditInvoice = lazy(() => import('./pages/EditInvoice'));
const RailwayLetterDetail = lazy(() => import('./pages/RailwayLetterDetail'));
const CreateRailwayLetter = lazy(() => import('./pages/CreateRailwayLetter'));
const SupplierDashboard = lazy(() => import('./pages/SupplierDashboard'));
const SupplierLogin = lazy(() => import('./pages/SupplierLogin'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const SupplierRegistration = lazy(() => import('./pages/SupplierRegistration'));
const SupplierDeliveredProducts = lazy(() => import('./pages/SupplierDeliveredProduct'));
const SupplierCatalog = lazy(() => import('./pages/SupplierCatalog'));
const SupplierProductsCatalog = lazy(() => import('./pages/SupplierProductsCatalog'));
const CardProduct = lazy(() => import('./pages/CardProduct'));
const SupplierInvoices = lazy(() => import('./pages/SupplierInvoices'));
const SupplierProductDetails = lazy(() => import('./pages/SupplierProductDetails'));
const SupplierInvoiceDetails = lazy(() => import('./pages/SupplierInvoiceDetails'));
const SupplierOrderedProducts = lazy(() => import('./pages/SupplierOrderedProducts'));
const SupplierPurchaseRequest = lazy(() => import('./pages/SupplierPurchaseRequest'));
const SupplierPriceQuotes = lazy(() => import('./pages/SupplierPriceQuotes'));
const SupplierPODetails = lazy(() => import('./pages/SupplierPODetails'));
const SupplierCartItems = lazy(() => import('./pages/SupplierCartItems'));
const SupplierProductView = lazy(() => import('./pages/SupplierProductView'));
const SupplierDepartment = lazy(() => import('./pages/SupplierDepartment'));
const SupplierAddInvoice = lazy(() => import('./pages/SupplierAddInvoice'));
const InvoiceSupplier = lazy(() => import('./pages/InvoiceSupplier'));
const SupplierAddInvoice2 = lazy(() => import('./pages/SupplierAddInvoice2'));
const InvoiceSupDetails = lazy(() => import('./pages/InvoiceSupDetails'));
const PODesignOpen = lazy(() => import('./pages/PODesignOpen'));
const UpdatePO = lazy(() => import('./pages/UpdatePO'));
// Expenses
const ExpensesDashboard = lazy(() => import('./pages/Expenses/ExpensesDashboard'));
const CreateExpenses = lazy(() => import('./pages/Expenses/CreateExpenses'));
const DraftExpenses = lazy(() => import('./pages/Expenses/DraftExpenses'));
const ReturnedExpenses = lazy(() => import('./pages/Expenses/ReturnedExpenses'));
const PendingExpenses = lazy(() => import('./pages/Expenses/PendingExpenses'));
const OnHoldExpenses = lazy(() => import('./pages/Expenses/OnHoldExpenses'));
const RejectedExpenses = lazy(() => import('./pages/Expenses/RejectedExpenses'));
const ImageExtractExpenses = lazy(() => import('./pages/Expenses/ImageExtractExpenses'));
const AddExpenses = lazy(() => import('./pages/Expenses/AddExpenses'));
const ViewExpenses = lazy(() => import('./pages/Expenses/ViewExpenses'));
const DeletedExpenses = lazy(() => import('./pages/Expenses/DeletedExpenses'));
const PettyCash = lazy(() => import('./pages/Expenses/PettyCash'));
const ExpenseUsers = lazy(() => import('./pages/Expenses/ExpensesUser'));
const ApprovalManagement = lazy(() => import('./pages/Expenses/ApprovalManagement'));
const SheetExpenses = lazy(() => import('./pages/Expenses/SheetExpenses'));
const MyExpenses = lazy(() => import('./pages/Expenses/MyExpenses'));
const ApprovedExpenses = lazy(() => import('./pages/Expenses/ApprovedExpenses'));
const EditExpenses = lazy(() => import('./pages/Expenses/EditExpenses'));
const ReviewExpenses = lazy(() => import('./pages/Expenses/ReviewExpenses'));
const RenewalPlanExpenses = lazy(() => import('./pages/Expenses/RenewalPlanExpenses'));
const ServerPlanExpenses = lazy(() => import('./pages/Expenses/ServerPlanExpenses'));
const ExpenseReqCreation = lazy(() => import('./pages/Expenses/ExpenseReqCreation'));
const ExpenseReqDetails = lazy(() => import('./pages/Expenses/ExpenseReqDetails'));
const TravelReqDetails = lazy(() => import('./pages/Expenses/TravelReqDetails'));
const AdvanceReqDetail = lazy(() => import('./pages/Expenses/AdvanceReqDetail'));
const MakeMyTripDetail = lazy(() => import('./pages/Expenses/MakeMyTripDetail'));
const AccommodationReqDetail = lazy(() => import('./pages/Expenses/AccommodationReqDetail'));
const ExpensePermissionRequests = lazy(() => import('./pages/Expenses/ExpensePermissionRequests'));
const ExpenseAccessGuard = lazy(() => import('./components/ExpenseAccessGuard'));



const AllNotifications = lazy(() => import('./pages/AllNotifications'));
const AddSupplier = lazy(() => import('./pages/AddSupplier'));

const DeleteGooglePlayPage = lazy(() => import('./pages/DeleteGooglePlayPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicy'));

// Loading fallback componentt
const PageLoader = () => <LoadingSpinner message="Loading page..." />;

const resolveDefaultHomePath = (user) => {
  if (!user) return '/dashboard';

  if (!canAccessInventory(user) && canAccessExpenses(user)) {
    return '/expenses_dashboard';
  }

  return '/dashboard';
};

const ModuleRouteAccessGuard = React.memo(({ module, children }) => {
  const { user } = useSelector((state) => state.auth);

  if (!user) return children;

  if (module === 'expenses' && !canAccessExpenses(user)) {
    return <Navigate to="/expenses_dashboard" replace />;
  }

  if (module === 'inventory' && !canAccessInventory(user)) {
    return <ExpenseAccessGuard module="INVENTORY"><div /></ExpenseAccessGuard>;
  }

  return children;
});

ModuleRouteAccessGuard.displayName = 'ModuleRouteAccessGuard';

const RaisePermissionPage = React.memo(() => {
  const location = useLocation();
  const requestedModule = new URLSearchParams(location.search).get('module') || 'EXPENSES';

  return <ExpenseAccessGuard module={requestedModule}><div /></ExpenseAccessGuard>;
});

RaisePermissionPage.displayName = 'RaisePermissionPage';

const DefaultHomeRedirect = React.memo(() => {
  const user = useSelector((state) => state.auth.user);
  return <Navigate to={resolveDefaultHomePath(user)} replace />;
});

DefaultHomeRedirect.displayName = 'DefaultHomeRedirect';

// Admin-side management paths that shouldn't show the SupplierNavbar
const ADMIN_SUPPLIER_PATHS = ['/suppliers', '/all-suppliers', '/supplier-category', '/supplier-departments', '/supplier_products_catalog','/add-supplier','/product_view/:id','/supplier_product_details','/supplier_invoice_details','/supplier_po_details','/supplier_invoices','/supplier_addInvoices','/supplier_addInvoices2','/supplier_cartItems','/supplier_product_view'];

// Memoized Protected Layout to prevent unnecessary re-renders
// Memoized Protected Layout to prevent unnecessary re-renders and switch navbar for supplier pages
const ProtectedLayout = React.memo(() => {
  const location = useLocation();

  const isSupplierAuthenticated = useSelector(
    (state) => state.supplierAuth.isSupplierAuthenticated
  );
  
  const isAuthenticated = useSelector(
    (state) => state.auth.isAuthenticated
  );
  const user = useSelector((state) => state.auth.user);

  // Explicitly identify admin management pages starting with "supplier"
  const isAdminSupplierPage = ['/suppliers', '/all-suppliers', '/supplier-category', '/supplier-departments', '/supplier_products_catalog', '/product_view/:id'].some(path => 
    location.pathname === path || location.pathname.startsWith(path + '/')
  );
  
  // A page is a Supplier Portal page if it starts with /supplier but IS NOT an admin management page
  const isSupplierPath = location.pathname.startsWith("/supplier") && !isAdminSupplierPage;
  
  // Determine if we should show the supplier layout
  // 1. If only supplier is authenticated, use supplier layout unless it's an admin page
  // 2. If both are authenticated, use path prefix as tie-breaker
  // 3. If only admin is authenticated, use admin/standard layout
  let useSupplierLayout = false;
  
  if (isSupplierAuthenticated && !isAuthenticated) {
    useSupplierLayout = !isAdminSupplierPage;
  } else if (isSupplierAuthenticated && isAuthenticated) {
    useSupplierLayout = isSupplierPath;
  }

  const expenseRoutes = [
    '/expenses',
    '/expenses_dashboard', '/create_expenses', '/draft_expenses','/sheet_expenses',
    '/returned_expenses', '/pending_expenses', '/on_hold_expenses','/rejected_expenses','/expense_req_details',
    '/view_expenses', '/deleted_expenses', '/petty_cash','/approval_management', '/expense_users', '/my_expenses', '/approved_expenses',
    '/edit_expenses', '/image_extract_expenses', '/review_expenses', '/add_expenses','/expense_request',
    '/renewal_plan_expenses', '/server_plan_expenses', '/travel_expenses_req', '/advance_request',
    '/travel_req_details', '/advance_req_details','/accommodation_req_details', '/create_accommodation_req','/make_my_trip_acc'
  ];
  const taskModule = new URLSearchParams(location.search).get('module');
  
  // Robust module detection
  const isSupplierContext = useSupplierLayout || 
                           isSupplierPath || 
                           location.state?.module === 'supplier' || 
                           taskModule === 'supplier';

  const isExpensesContext = expenseRoutes.some(path => location.pathname.startsWith(path)) || 
                           location.state?.module === 'expenses' || 
                           taskModule === 'expenses';

  const canUseExpensesLayout = !isAuthenticated || canAccessExpenses(user);

  if (isSupplierContext) {
    return (
      <>
        <SupplierNavbar />
        <SupplierLayout>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </SupplierLayout>
      </>
    );
  }

  return (
    <>
      {isExpensesContext && canUseExpensesLayout ? <ExpenseNavbar /> : <Navbar />}
      <Layout>
        <Suspense fallback={<PageLoader />}> 
          <Outlet />
        </Suspense>
      </Layout>
    </>
  );
});

ProtectedLayout.displayName = 'ProtectedLayout';

function App() {
  const dispatch = useDispatch();
  const location = useLocation();
  const { isAuthenticated, loading: authLoading, user } = useSelector((state) => state.auth);
  const { isSupplierAuthenticated, loading: supplierLoading, supplier } = useSelector((state) => state.supplierAuth);

  const loading = authLoading || supplierLoading;
  const reloadTriggeredRef = useRef(false);

  // Verify tokens on mount independently to allow concurrent sessions
  useEffect(() => {
    const userToken = localStorage.getItem('userToken');
    const supplierToken = localStorage.getItem('supplierToken');

    if (userToken) {
      dispatch(verifyToken());
    } else {
      dispatch(setAuthLoading(false));
    }

    if (supplierToken) {
      dispatch(verifyTokenSupplier());
    } else {
      dispatch(setSupplierLoading(false));
    }
  }, [dispatch]);

  // Request FCM Push Notification permission when user/supplier is logged in
  useEffect(() => {
    if (isAuthenticated || isSupplierAuthenticated) {
      requestNotificationPermission();
    }
  }, [isAuthenticated, isSupplierAuthenticated]);


  // Listen for foreground FCM messages and instantly refresh notifications
  useEffect(() => {
    if (!isAuthenticated && !isSupplierAuthenticated) return;

    const unsubscribe = onMessageListener((payload) => {
      console.log('[FCM Foreground] Message received:', payload);
      // Immediately refresh all navbar notification counts
      dispatch(fetchNotifications({ limit: 20 }));
      dispatch(fetchSupplierNotifications({ limit: 20 }));

      // Also show a browser Notification if the tab is visible
      if (Notification.permission === 'granted') {
        const title = payload?.notification?.title || 'Ninja Inventory';
        const body = payload?.notification?.body || '';
        try {
          new Notification(title, {
            body,
            icon: '/ninjalogo-black.png',
          });
        } catch (_) {}
      }
    });

    return () => { if (typeof unsubscribe === 'function') unsubscribe(); };
  }, [isAuthenticated, isSupplierAuthenticated, dispatch]);


  if (loading) {
    return <LoadingSpinner message="Verifying authentication..." size="large" />;
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route
            path="/"
            element={
              loading ? (
                <LoadingSpinner message="Verifying session..." size="large" />
              ) : isAuthenticated ? (
                <Navigate to={resolveDefaultHomePath(user)} replace />
              ) : isSupplierAuthenticated ? (
                <Navigate to="/supplier_dashboard" replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/login"
            element={
              isAuthenticated ? (
                user?.department === 'Technical Operation' ? (
                  <Navigate to="/inventory/station_assets" replace />
                ) : (
                  <Navigate to={resolveDefaultHomePath(user)} replace />
                )
              ) : (
                <Login />
              )
            }
          />
          <Route
            path="/supplier-login"
            element={
              isSupplierAuthenticated ? (
                <Navigate to="/supplier_dashboard" replace />
              ) : (
                <SupplierLogin />
              )
            }
          />
          <Route
            path="/forgot-password"
            element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <ForgotPassword accountType="user" />}
          />
          <Route
            path="/reset-password"
            element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <ResetPassword accountType="user" />}
          />
          <Route
            path="/supplier-forgot-password"
            element={isSupplierAuthenticated ? <Navigate to="/supplier_dashboard" replace /> : <ForgotPassword accountType="supplier" />}
          />
          <Route
            path="/supplier-reset-password"
            element={isSupplierAuthenticated ? <Navigate to="/supplier_dashboard" replace /> : <ResetPassword accountType="supplier" />}
          />
          <Route
            path="/sign_up"
            element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <SignUp />}
          />

          <Route
            path="/supplier_registration"
            element={isSupplierAuthenticated ? <Navigate to="/supplier_dashboard" replace /> : <SupplierRegistration />}
          />

          <Route
            element={
              (isAuthenticated || isSupplierAuthenticated) ? (
                <ProtectedLayout />
              ) : (
                <Navigate
                  to={
                    (location.pathname.startsWith("/supplier") && 
                     !['/suppliers', '/all-suppliers','/add-supplier', '/supplier-category', '/supplier-departments', '/supplier_products_catalog','/product_view/:id'].some(path => location.pathname === path || location.pathname.startsWith(path + '/')))
                      ? "/supplier-login" 
                      : "/login"
                  }
                  replace
                />
              )
            }
          >
            <Route path="dashboard" element={<ModuleRouteAccessGuard module="inventory"><Dashboard /></ModuleRouteAccessGuard>} />
            <Route path="supplier_dashboard" element={<SupplierDashboard />} />
            <Route path="supplier_delivered_products" element={<SupplierDeliveredProducts />} />
            <Route path="supplier_catalog" element={<SupplierCatalog />} />
            <Route path="/product_view/:id" element={<ProductView />} />
            <Route path="supplier_products_catalog" element={<SupplierProductsCatalog />} />
            <Route path="card_product" element={<CardProduct />} />
            <Route path="supplier_ordered_products" element={<SupplierOrderedProducts />} />
            <Route path="supplier_purchase_requests" element={<SupplierPurchaseRequest />} />
            <Route path='supplier_price_quotes' element={<SupplierPriceQuotes />} />
            <Route path="supplier_product_details/:id" element={<SupplierProductDetails />} />
            <Route path="supplier_invoice_details/:id" element={<SupplierInvoiceDetails />} />
            <Route path="supplier-departments" element={<SupplierDepartment />} />
            <Route path="supplier_invoices" element={<SupplierInvoices />} />
            <Route path="supplier_addInvoices" element={<SupplierAddInvoice />} />
            <Route path="supplier_addInvoices2" element={<SupplierAddInvoice2 />} />
            <Route path="supplier_po_details/:id" element={<SupplierPODetails />} />
            <Route path="supplier_cartItems" element={<SupplierCartItems />} />
            <Route path="supplier_product_view/:id" element={<SupplierProductView />} />
            {/* <Route path="supplier_invoices_all/" element={<S />} /> */}
            <Route path="analytics" element={<ModuleRouteAccessGuard module="inventory"><Analytics /></ModuleRouteAccessGuard>} />
            <Route path="inventory" element={<ModuleRouteAccessGuard module="inventory"><InventoryManagement /></ModuleRouteAccessGuard>} />
            <Route path="inventory/locations" element={<ModuleRouteAccessGuard module="inventory"><LocationManagement /></ModuleRouteAccessGuard>} />
            <Route path="inventory/assets_type" element={<ModuleRouteAccessGuard module="inventory"><AssetsType /></ModuleRouteAccessGuard>} />
            <Route path="inventory/renewal_plans" element={<ModuleRouteAccessGuard module="inventory"><RenewalPlan /></ModuleRouteAccessGuard>} />
            <Route path="inventory/renewal_plans/add" element={<ModuleRouteAccessGuard module="inventory"><AddRenewalPlan /></ModuleRouteAccessGuard>} />
            <Route path="inventory/renewal_plans/edit/:id" element={<ModuleRouteAccessGuard module="inventory"><EditRenewalPlan /></ModuleRouteAccessGuard>} />
            <Route path="inventory/server_plans" element={<ModuleRouteAccessGuard module="inventory"><ServerPlans /></ModuleRouteAccessGuard>} />
            <Route path="inventory/server_plans/add" element={<ModuleRouteAccessGuard module="inventory"><AddServerPlan /></ModuleRouteAccessGuard>} />
            <Route path="inventory/server_plans/edit/:id" element={<ModuleRouteAccessGuard module="inventory"><EditServerPlan /></ModuleRouteAccessGuard>} />
            <Route path="inventory/station_assets" element={<ModuleRouteAccessGuard module="inventory"><AssetsDetails /></ModuleRouteAccessGuard>} />
            <Route path="inventory/ho_assets" element={<ModuleRouteAccessGuard module="inventory"><HoAssetsDetails /></ModuleRouteAccessGuard>} />
            <Route path="inventory/sales_personnel_assets" element={<ModuleRouteAccessGuard module="inventory"><SalesAssetsDetails /></ModuleRouteAccessGuard>} />
            <Route path="inventory/assets_users" element={<ModuleRouteAccessGuard module="inventory"><AssetsUsers /></ModuleRouteAccessGuard>} />
            <Route path="inventory/add-stationAssets" element={<ModuleRouteAccessGuard module="inventory"><AddStationAssets /></ModuleRouteAccessGuard>} />
            <Route path="inventory/add-EmpAssets" element={<ModuleRouteAccessGuard module="inventory"><AddEmployeeAssets /></ModuleRouteAccessGuard>} />
            <Route path='inventory/update_assets/:id' element={<ModuleRouteAccessGuard module="inventory"><UpdateStationAssets /></ModuleRouteAccessGuard>} />
            <Route path="inventory/update_EMPassets/:id" element={<ModuleRouteAccessGuard module="inventory"><UpdateEmpAssets /></ModuleRouteAccessGuard>} />
            <Route path="procurement" element={<ModuleRouteAccessGuard module="inventory"><ProcurementLayout /></ModuleRouteAccessGuard>} />
            <Route path="rejected_procurement" element={<ModuleRouteAccessGuard module="inventory"><Navigate to="/procurement?tab=requests&status=rejected" replace /></ModuleRouteAccessGuard>} />
            <Route path="products" element={<ModuleRouteAccessGuard module="inventory"><ProductDetails /></ModuleRouteAccessGuard>} />
            <Route path="approvals" element={<ModuleRouteAccessGuard module="inventory"><Navigate to="/procurement?tab=requests&status=approved" replace /></ModuleRouteAccessGuard>} />
            <Route path="order_approval" element={<ModuleRouteAccessGuard module="inventory"><Navigate to="/procurement?tab=orders&status=approved" replace /></ModuleRouteAccessGuard>} />
            <Route path="purchaseOrder" element={<ModuleRouteAccessGuard module="inventory"><PurchaseOrder /></ModuleRouteAccessGuard>} />
            <Route path="update_po/:poId" element={<ModuleRouteAccessGuard module="inventory"><UpdatePO /></ModuleRouteAccessGuard>} />
            <Route path='design-share' element={<ModuleRouteAccessGuard module="inventory"><DesignShare /></ModuleRouteAccessGuard>} />
            <Route path='po-design-open/:poId' element={<ModuleRouteAccessGuard module="inventory"><PODesignOpen /></ModuleRouteAccessGuard>} />
            <Route path='user-template1' element={<ModuleRouteAccessGuard module="inventory"><UserTemplate1 /></ModuleRouteAccessGuard>} />
            <Route path='user-template2' element={<ModuleRouteAccessGuard module="inventory"><UserTemplate2 /></ModuleRouteAccessGuard>} />
            <Route path='user-defined-template/:poId' element={<ModuleRouteAccessGuard module="inventory"><UserDefinedTemplate /></ModuleRouteAccessGuard>} />
            <Route path="suppliers" element={<ModuleRouteAccessGuard module="inventory"><SupplierManagement /></ModuleRouteAccessGuard>} />
            <Route path="all-suppliers" element={<ModuleRouteAccessGuard module="inventory"><AllSupplier /></ModuleRouteAccessGuard>} />
            <Route path="add-supplier" element={<ModuleRouteAccessGuard module="inventory"><AddSupplier /></ModuleRouteAccessGuard>} />
            <Route path="supplier-category" element={<ModuleRouteAccessGuard module="inventory"><SupplierCategory /></ModuleRouteAccessGuard>} />
            <Route path="departments" element={<ModuleRouteAccessGuard module="inventory"><DepartmentManagement /></ModuleRouteAccessGuard>} />
            <Route path="invoices/add" element={<ModuleRouteAccessGuard module="inventory"><AddInvoice /></ModuleRouteAccessGuard>} />
            <Route path="invoices/view" element={<ModuleRouteAccessGuard module="inventory"><ViewInvoice /></ModuleRouteAccessGuard>} />
            <Route path="invoices/approval" element={<ModuleRouteAccessGuard module="inventory"><InvoiceApproved /></ModuleRouteAccessGuard>} />
            <Route path="invoices/edit/:id" element={<ModuleRouteAccessGuard module="inventory"><EditInvoice /></ModuleRouteAccessGuard>} />
            <Route path="invoices/invoice_supplier" element={<ModuleRouteAccessGuard module="inventory"><InvoiceSupplier /></ModuleRouteAccessGuard>} />
            <Route path="invoices/invoice_sup_details/:id" element={<ModuleRouteAccessGuard module="inventory"><InvoiceSupDetails /></ModuleRouteAccessGuard>} />
            <Route path="users" element={<ModuleRouteAccessGuard module="inventory"><UserManagement /></ModuleRouteAccessGuard>} />
            <Route path="create_users" element={<ModuleRouteAccessGuard module="inventory"><CreateUser /></ModuleRouteAccessGuard>} />
            {/* <Route path="sign_up" element={<SignUp />} /> */}
            <Route path="profile" element={<Profile />} />
            <Route path="supplier_profile" element={<SupplierProfile />} />
            <Route path="settings" element={<Settings />} />
            <Route path="payments" element={<ModuleRouteAccessGuard module="inventory"><PaymentManagement /></ModuleRouteAccessGuard>} />
            <Route path="inventory/add_assets_type" element={<ModuleRouteAccessGuard module="inventory"><AddAssetsType /></ModuleRouteAccessGuard>} />
            {/* Expense Permission Requests Management for CEO / Accounts Manager */}
            <Route path="expense_permission_requests" element={<ExpensePermissionRequests />} />
            <Route path="raise_permission" element={<RaisePermissionPage />} />

            {/* Expenses Access Guard */}
            <Route element={<ExpenseAccessGuard module="EXPENSES"><Outlet /></ExpenseAccessGuard>}>
              <Route path="expenses" element={<ExpensesDashboard />} />
              <Route path="expenses_dashboard" element={<ExpensesDashboard />} />
              <Route path="create_expenses" element={<CreateExpenses />} />
              <Route path="draft_expenses" element={<DraftExpenses />} />
              <Route path="returned_expenses" element={<ReturnedExpenses />} />
              <Route path="pending_expenses" element={<PendingExpenses />} />
              <Route path="on_hold_expenses" element={<OnHoldExpenses />} />
              <Route path="rejected_expenses" element={<RejectedExpenses />} />
              <Route path="view_expenses" element={<ViewExpenses />} />
              <Route path="deleted_expenses" element={<DeletedExpenses />} />
              <Route path="petty_cash" element={<PettyCash />} />
              <Route path="approval_management" element={<ApprovalManagement />} />
              <Route path="sheet_expenses" element={<SheetExpenses />} />
              <Route path="expense_users" element={<ExpenseUsers />} />
              <Route path="my_expenses/:id" element={<MyExpenses />} />
              <Route path="approved_expenses" element={<ApprovedExpenses />} />
              <Route path="edit_expenses/:id" element={<EditExpenses />} />
              <Route path="image_extract_expenses" element={<ImageExtractExpenses />} />
              <Route path="add_expenses" element={<AddExpenses />} />
              <Route path="renewal_plan_expenses" element={<RenewalPlanExpenses />} />
              <Route path="server_plan_expenses" element={<ServerPlanExpenses />} />
              <Route path="review_expenses" element={<ReviewExpenses />} />
              <Route path="travel_expenses_req" element={<ExpenseReqCreation />} />
              <Route path="expense_request" element={<ExpenseReqCreation />} />
              <Route path="expense_req_details" element={<ExpenseReqDetails />} />
              <Route path="travel_req_details" element={<TravelReqDetails />} />
              <Route path="advance_request" element={<ExpenseReqCreation />} />
              <Route path="advance_req_details" element={<AdvanceReqDetail />} />
              <Route path="accommodation_req_details" element={<AccommodationReqDetail />} />
              <Route path="create_accommodation_req" element={<ExpenseReqCreation />} />
              <Route path="make_my_trip_acc" element={<MakeMyTripDetail />} />
            </Route>

            <Route path="railway-letters" element={<ModuleRouteAccessGuard module="inventory"><RailwayLetterDetail /></ModuleRouteAccessGuard>} />
            <Route path="create-railway-letter" element={<ModuleRouteAccessGuard module="inventory"><CreateRailwayLetter /></ModuleRouteAccessGuard>} />
            <Route
              path="/purchase-order-template"
              element={<ModuleRouteAccessGuard module="inventory"><PurchaseOrderTemplate /></ModuleRouteAccessGuard>}
            />
            <Route path="all-notifications" element={<AllNotifications />} />
            <Route path="*" element={<DefaultHomeRedirect />} />

            <Route path="delete-google-page" element={<DeleteGooglePlayPage />} />
            <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default App;