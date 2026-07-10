import { configureStore } from '@reduxjs/toolkit';
import authSlice from './slices/authSlice';
import dashboardSlice from './slices/dashboardSlice';
import inventorySlice from './slices/inventorySlice';
import supplierSlice from './slices/supplierSlice';
import procurementSlice from './slices/procurementSlice';
import userSlice from './slices/userSlice';
import notificationsSlice from './slices/notificationsSlice';
import locationSlice from './slices/locationSlice';
import assetSlice from './slices/assetSlice';
import invoiceSlice from './slices/invoiceSlice';
import assetTypeSlice from './slices/assetTypeSlice';
import servicesSlice from './slices/servicesSlice';
import hoAssetsSlice from './slices/hoAssetsSlice';
import supplierAuthSlice from './slices/supplierAuthSlice';
import supplierNotificationSlice from './slices/supplierNotificationSlice';
import supplierProductsSlice from './slices/supplierProductsSlice';
import poDesignSlice from './slices/poDesignSlice';

const store = configureStore({
  reducer: {
    auth: authSlice,
    dashboard: dashboardSlice,
    inventory: inventorySlice,
    suppliers: supplierSlice,
    procurement: procurementSlice,
    invoice: invoiceSlice,
    users: userSlice,
    notifications: notificationsSlice,
    locations: locationSlice,
    assets: assetSlice,
    assetsType: assetTypeSlice,
    services: servicesSlice,
    hoAssets: hoAssetsSlice,
    supplierAuth: supplierAuthSlice,
    supplierNotifications: supplierNotificationSlice,
    supplierProduct: supplierProductsSlice,
    poDesign: poDesignSlice
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST'],
      },
    }),
});

export default store;