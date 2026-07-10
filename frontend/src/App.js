import React, { useEffect, Suspense, lazy } from 'react';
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
import PurchaseOrderApproval from './pages/PurchaseOrderApproval';
import InvoiceApproved from './pages/InvoiceApproved';
import AssetsType from './pages/AssetsType';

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
const ImageExtractExpenses = lazy(() => import('./pages/Expenses/ImageExtractExpenses'));
const AddExpenses = lazy(() => import('./pages/Expenses/AddExpenses'));
const ViewExpenses = lazy(() => import('./pages/Expenses/ViewExpenses'));
const DeletedExpenses = lazy(() => import('./pages/Expenses/DeletedExpenses'));
const PettyCash = lazy(() => import('./pages/Expenses/PettyCash'));
const ExpenseUsers = lazy(() => import('./pages/Expenses/ExpensesUser'));
const MyExpenses = lazy(() => import('./pages/Expenses/MyExpenses'));
const ApprovedExpenses = lazy(() => import('./pages/Expenses/ApprovedExpenses'));
const EditExpenses = lazy(() => import('./pages/Expenses/EditExpenses'));
const ReviewExpenses = lazy(() => import('./pages/Expenses/ReviewExpenses'));
const RenewalPlanExpenses = lazy(() => import('./pages/Expenses/RenewalPlanExpenses'));
const ServerPlanExpenses = lazy(() => import('./pages/Expenses/ServerPlanExpenses'));
const CreateTravelReq = lazy(() => import('./pages/Expenses/CreateTravelReq'));
const TravelReqDetails = lazy(() => import('./pages/Expenses/TravelReqDetails'));
const CreateAdvanceReq = lazy(() => import('./pages/Expenses/CreateAdvanceRequest'));
const AdvanceReqDetail = lazy(() => import('./pages/Expenses/AdvanceReqDetail'));
const MakeMyTripDetail = lazy(() => import('./pages/Expenses/MakeMyTripDetail'));
const CreateAccommodationReq = lazy(() => import('./pages/Expenses/CreateAccomdationReq'));
const AccommodationReqDetail = lazy(() => import('./pages/Expenses/AccommodationReqDetail'));

const AllNotifications = lazy(() => import('./pages/AllNotifications'));
const AddSupplier = lazy(() => import('./pages/AddSupplier'));

const DeleteGooglePlayPage = lazy(() => import('./pages/DeleteGooglePlayPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicy'));

// Loading fallback componentt
const PageLoader = () => <LoadingSpinner message="Loading page..." />;

// Admin-side management paths that shouldn't show the SupplierNavbar
const ADMIN_SUPPLIER_PATHS = ['/suppliers', '/all-suppliers', '/supplier-category', '/supplier-departments', '/supplier_products_catalog','/add-supplier'];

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

  // Explicitly identify admin management pages starting with "supplier"
  const isAdminSupplierPage = ['/suppliers', '/all-suppliers', '/supplier-category', '/supplier-departments', '/supplier_products_catalog'].some(path => 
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
    '/expenses_dashboard', '/create_expenses', '/draft_expenses',
    '/returned_expenses', '/pending_expenses', '/on_hold_expenses',
    '/view_expenses', '/deleted_expenses', '/petty_cash', '/expense_users', '/my_expenses', '/approved_expenses',
    '/edit_expenses', '/image_extract_expenses', '/review_expenses', '/add_expenses',
    '/renewal_plan_expenses', '/server_plan_expenses', '/travel_expenses_req', '/advance_request',
    '/travel_req_details', '/advance_req_details','/accommodation_req_details', '/create_accommodation_req','/make_my_trip_acc',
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
      {isExpensesContext ? <ExpenseNavbar /> : <Navbar />}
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
                <Navigate to="/dashboard" replace />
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
                  <Navigate to="/dashboard" replace />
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
                     !['/suppliers', '/all-suppliers','/add-supplier', '/supplier-category', '/supplier-departments', '/supplier_products_catalog'].some(path => location.pathname === path || location.pathname.startsWith(path + '/')))
                      ? "/supplier-login" 
                      : "/login"
                  }
                  replace
                />
              )
            }
          >
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="supplier_dashboard" element={<SupplierDashboard />} />
            <Route path="supplier_delivered_products" element={<SupplierDeliveredProducts />} />
            <Route path="supplier_catalog" element={<SupplierCatalog />} />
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
            {/* <Route path="supplier_invoices_all/" element={<S />} /> */}
            <Route path="analytics" element={<Analytics />} />
            <Route path="inventory" element={<InventoryManagement />} />
            <Route path="inventory/locations" element={<LocationManagement />} />
            <Route path="inventory/assets_type" element={<AssetsType />} />
            <Route path="inventory/renewal_plans" element={<RenewalPlan />} />
            <Route path="inventory/renewal_plans/add" element={<AddRenewalPlan />} />
            <Route path="inventory/renewal_plans/edit/:id" element={<EditRenewalPlan />} />
            <Route path="inventory/server_plans" element={<ServerPlans />} />
            <Route path="inventory/server_plans/add" element={<AddServerPlan />} />
            <Route path="inventory/server_plans/edit/:id" element={<EditServerPlan />} />
            <Route path="inventory/station_assets" element={<AssetsDetails />} />
            <Route path="inventory/ho_assets" element={<HoAssetsDetails />} />
            <Route path="inventory/sales_personnel_assets" element={<SalesAssetsDetails />} />
            <Route path="inventory/assets_users" element={<AssetsUsers />} />
            <Route path="inventory/add-stationAssets" element={<AddStationAssets />} />
            <Route path="inventory/add-EmpAssets" element={<AddEmployeeAssets />} />
            <Route path='inventory/update_assets/:id' element={<UpdateStationAssets />} />
            <Route path="inventory/update_EMPassets/:id" element={<UpdateEmpAssets />} />
            <Route path="procurement" element={<ProcurementLayout />} />
            <Route path="rejected_procurement" element={<Navigate to="/procurement?tab=requests&status=rejected" replace />} />
            <Route path="products" element={<ProductDetails />} />
            <Route path="approvals" element={<Navigate to="/procurement?tab=requests&status=approved" replace />} />
            <Route path="order_approval" element={<Navigate to="/procurement?tab=orders&status=approved" replace />} />
            <Route path="purchaseOrder" element={<PurchaseOrder />} />
            <Route path="update_po/:poId" element={<UpdatePO />} />
            <Route path='design-share' element={<DesignShare />} />
            <Route path='po-design-open/:poId' element={<PODesignOpen />} />
            <Route path='user-template1' element={<UserTemplate1 />} />
            <Route path='user-template2' element={<UserTemplate2 />} />
            <Route path='user-defined-template/:poId' element={<UserDefinedTemplate />} />
            <Route path="suppliers" element={<SupplierManagement />} />
            <Route path="all-suppliers" element={<AllSupplier />} />
            <Route path="add-supplier" element={<AddSupplier />} />
            <Route path="supplier-category" element={<SupplierCategory />} />
            <Route path="departments" element={<DepartmentManagement />} />
            <Route path="invoices/add" element={<AddInvoice />} />
            <Route path="invoices/view" element={<ViewInvoice />} />
            <Route path="invoices/approval" element={<InvoiceApproved />} />
            <Route path="invoices/edit/:id" element={<EditInvoice />} />
            <Route path="invoices/invoice_supplier" element={<InvoiceSupplier />} />
            <Route path="invoices/invoice_sup_details/:id" element={<InvoiceSupDetails />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="create_users" element={<CreateUser />} />
            {/* <Route path="sign_up" element={<SignUp />} /> */}
            <Route path="profile" element={<Profile />} />
            <Route path="supplier_profile" element={<SupplierProfile />} />
            <Route path="settings" element={<Settings />} />
            <Route path="payments" element={<PaymentManagement />} />
            <Route path="inventory/add_assets_type" element={<AddAssetsType />} />
            {/* Expenses */}
            <Route path="expenses" element={<ExpensesDashboard />} />
            <Route path="expenses_dashboard" element={<ExpensesDashboard />} />
            <Route path="create_expenses" element={<CreateExpenses />} />
            <Route path="draft_expenses" element={<DraftExpenses />} />
            <Route path="returned_expenses" element={<ReturnedExpenses />} />
            <Route path="pending_expenses" element={<PendingExpenses />} />
            <Route path="on_hold_expenses" element={<OnHoldExpenses />} />
            <Route path="view_expenses" element={<ViewExpenses />} />
            <Route path="deleted_expenses" element={<DeletedExpenses />} />
            <Route path="petty_cash" element={<PettyCash />} />
            <Route path="expense_users" element={<ExpenseUsers />} />
            <Route path="my_expenses/:id" element={<MyExpenses />} />
            <Route path="approved_expenses" element={<ApprovedExpenses />} />
            <Route path="edit_expenses/:id" element={<EditExpenses />} />
            <Route path="image_extract_expenses" element={<ImageExtractExpenses />} />
            <Route path="add_expenses" element={<AddExpenses />} />
            <Route path="renewal_plan_expenses" element={<RenewalPlanExpenses />} />
            <Route path="server_plan_expenses" element={<ServerPlanExpenses />} />
            <Route path="review_expenses" element={<ReviewExpenses />} />
            <Route path="travel_expenses_req" element={<CreateTravelReq />} />
            <Route path="travel_req_details" element={<TravelReqDetails />} />
            <Route path="advance_request" element={<CreateAdvanceReq />} />
            <Route path="advance_req_details" element={<AdvanceReqDetail />} />
            <Route path="accommodation_req_details" element={<AccommodationReqDetail />} />
            <Route path="create_accommodation_req" element={<CreateAccommodationReq />} />
            <Route path="make_my_trip_acc" element={<MakeMyTripDetail />} />
            <Route path="railway-letters" element={<RailwayLetterDetail />} />
            <Route path="create-railway-letter" element={<CreateRailwayLetter />} />
            <Route
              path="/purchase-order-template"
              element={<PurchaseOrderTemplate />}
            />
            <Route path="all-notifications" element={<AllNotifications />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />

            <Route path="delete-google-page" element={<DeleteGooglePlayPage />} />
            <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default App;